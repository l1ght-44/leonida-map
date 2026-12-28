import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import type { Connect, Plugin } from 'vite';
import QRCode from 'qrcode';
import { createEmptyProfile, mergeProfiles, summarizeProfile } from '../src/shared/crdt';
import type { BeaconPayload, ConnectedDevice, ProfileSummary, SyncProfileData } from '../src/types/sync';

interface SseClient {
  id: string;
  device: 'pc' | 'mobile';
  res: http.ServerResponse;
}

const MIME_MAP: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
};

function sendJson(res: http.ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

function readJsonBody(req: http.IncomingMessage, maxBytes = 10 * 1024 * 1024): Promise<any> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function getSortedLanIps(): string[] {
  const ifaces = os.networkInterfaces();
  const ips: string[] = [];

  for (const name of Object.keys(ifaces)) {
    const list = ifaces[name];
    if (!list) continue;
    for (const info of list) {
      if (info.family !== 'IPv4' || info.internal) continue;
      if (!ips.includes(info.address)) {
        ips.push(info.address);
      }
    }
  }

  const scoreIp = (ip: string): number => {
    // Prefer typical home Wi-Fi / LAN subnets first
    if (/^192\.168\.(0|1|2|3|10|31|50|88|100)\./.test(ip)) return 0;
    if (/^10\./.test(ip)) return 1;
    if (/^192\.168\.137\./.test(ip)) return 4; // Windows Mobile Hotspot
    if (/^192\.168\./.test(ip)) return 2;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 3;
    return 5;
  };

  return ips.sort((a, b) => scoreIp(a) - scoreIp(b));
}

function formatSseEvent(eventName: string, data: unknown): string {
  return `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
}

export function leonidaServerPlugin(): Plugin {
  const projectRoot = process.cwd();
  const userDataDir = path.join(projectRoot, 'user-data');
  const storePath = path.join(userDataDir, 'sync-profiles.json');
  const cacheBaseDir = path.join(projectRoot, '.cache', 'gta6');

  let profiles: Record<string, SyncProfileData> = {};
  let loaded = false;
  let writeChain = Promise.resolve();
  const clients = new Map<string, SseClient>();
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let activePort = 5173;

  function ensureLoaded(): void {
    if (loaded) return;
    loaded = true;
    try {
      fs.mkdirSync(userDataDir, { recursive: true });
      if (fs.existsSync(storePath)) {
        const raw = fs.readFileSync(storePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && parsed.profiles) {
          profiles = parsed.profiles;
        } else if (parsed && typeof parsed === 'object') {
          profiles = parsed;
        }
      }
    } catch {
      profiles = {};
    }

    if (!profiles.default) {
      profiles.default = createEmptyProfile('default', 'Основной', Date.now());
      persistProfiles();
    }
  }

  function persistProfiles(): void {
    const snapshot = JSON.stringify({ version: 1, profiles }, null, 2);
    writeChain = writeChain
      .then(async () => {
        await fsp.mkdir(userDataDir, { recursive: true });
        const tmpPath = `${storePath}.tmp`;
        await fsp.writeFile(tmpPath, snapshot, 'utf8');
        await fsp.rename(tmpPath, storePath);
      })
      .catch((err) => {
        console.error('[leonida-sync] persist error:', err);
      });
  }

  function getSummaries(): ProfileSummary[] {
    ensureLoaded();
    return Object.values(profiles)
      .map(summarizeProfile)
      .sort((a, b) => {
        if (a.id === 'default') return -1;
        if (b.id === 'default') return 1;
        return b.updatedAt - a.updatedAt;
      });
  }

  function getPresence(): { connectedClients: number; devices: ConnectedDevice[] } {
    const devices: ConnectedDevice[] = [];
    for (const c of clients.values()) {
      devices.push({ id: c.id, device: c.device });
    }
    return {
      connectedClients: devices.length,
      devices,
    };
  }

  function broadcast(eventName: string, data: unknown, excludeClientId?: string): number {
    const packet = formatSseEvent(eventName, data);
    let delivered = 0;
    for (const [id, client] of clients.entries()) {
      if (excludeClientId && id === excludeClientId) continue;
      try {
        client.res.write(packet);
        delivered++;
      } catch {
        clients.delete(id);
      }
    }
    return delivered;
  }

  function ensureHeartbeat(): void {
    if (heartbeatTimer) return;
    heartbeatTimer = setInterval(() => {
      for (const [id, client] of clients.entries()) {
        try {
          client.res.write(': heartbeat\n\n');
        } catch {
          clients.delete(id);
        }
      }
    }, 20000);
    if (typeof heartbeatTimer.unref === 'function') {
      heartbeatTimer.unref();
    }
  }

  function attachMiddlewares(middlewares: Connect.Server, httpServer: http.Server | null): void {
    ensureLoaded();
    ensureHeartbeat();

    if (httpServer) {
      const updatePort = () => {
        const addr = httpServer.address();
        if (addr && typeof addr === 'object' && typeof addr.port === 'number') {
          activePort = addr.port;
        }
      };
      httpServer.on('listening', updatePort);
      updatePort();
      httpServer.on('close', () => {
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        clients.clear();
      });
    }

    // 1. Sync API + SSE middleware
    middlewares.use(async (req, res, next) => {
      const rawUrl = req.url || '';
      if (!rawUrl.startsWith('/api/sync/')) {
        next();
        return;
      }

      const urlObj = new URL(rawUrl, 'http://localhost');
      const pathname = urlObj.pathname;

      try {
        // GET /api/sync/info
        if (req.method === 'GET' && pathname === '/api/sync/info') {
          const ips = getSortedLanIps();
          const lanUrls = ips.map((ip) => `http://${ip}:${activePort}/`);
          const primaryUrl = lanUrls[0] || `http://localhost:${activePort}/`;
          const qrSvg = await QRCode.toString(primaryUrl, {
            type: 'svg',
            margin: 1,
            color: {
              dark: '#f8fafc',
              light: '#00000000',
            },
          });
          const presence = getPresence();
          sendJson(res, 200, {
            serverNow: Date.now(),
            lanUrls,
            primaryUrl,
            qrSvg,
            connectedClients: presence.connectedClients,
            devices: presence.devices,
            profiles: getSummaries(),
          });
          return;
        }

        // GET /api/sync/state?profile=<id>
        if (req.method === 'GET' && pathname === '/api/sync/state') {
          const profileId = (urlObj.searchParams.get('profile') || 'default').slice(0, 64);
          if (!profiles[profileId]) {
            profiles[profileId] = createEmptyProfile(
              profileId,
              profileId === 'default' ? 'Основной' : `Профиль ${profileId}`,
              Date.now(),
            );
            persistProfiles();
          }
          sendJson(res, 200, {
            serverNow: Date.now(),
            profile: profiles[profileId],
            profiles: getSummaries(),
          });
          return;
        }

        // POST /api/sync/push
        if (req.method === 'POST' && pathname === '/api/sync/push') {
          const body = await readJsonBody(req);
          const clientId = typeof body?.clientId === 'string' ? body.clientId : '';
          const incoming: SyncProfileData | undefined = body?.profile;
          if (!incoming || typeof incoming.id !== 'string') {
            sendJson(res, 400, { error: 'Invalid profile payload' });
            return;
          }

          const pid = incoming.id.slice(0, 64);
          const existing =
            profiles[pid] || createEmptyProfile(pid, incoming.name || 'Основной', 0);
          const { profile: merged, changed } = mergeProfiles(existing, {
            ...incoming,
            id: pid,
          });
          profiles[pid] = merged;
          if (changed || !existing.updatedAt) {
            persistProfiles();
          }

          const serverNow = Date.now();
          const summaries = getSummaries();
          broadcast('sync', {
            sourceClientId: clientId,
            serverNow,
            profile: merged,
            profiles: summaries,
          });

          sendJson(res, 200, {
            ok: true,
            serverNow,
            profile: merged,
            profiles: summaries,
          });
          return;
        }

        // POST /api/sync/profile
        if (req.method === 'POST' && pathname === '/api/sync/profile') {
          const body = await readJsonBody(req);
          const action = body?.action as 'create' | 'rename' | 'delete' | undefined;
          const profileId =
            typeof body?.profileId === 'string' ? body.profileId.trim().slice(0, 64) : '';
          const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 48) : '';

          if (!action || !profileId) {
            sendJson(res, 400, { error: 'Missing action or profileId' });
            return;
          }

          let activeProfile: SyncProfileData;
          if (action === 'create') {
            activeProfile = createEmptyProfile(
              profileId,
              name || 'Новый профиль',
              Date.now(),
            );
            profiles[profileId] = activeProfile;
          } else if (action === 'rename') {
            if (!profiles[profileId]) {
              sendJson(res, 404, { error: 'Profile not found' });
              return;
            }
            profiles[profileId] = {
              ...profiles[profileId],
              name: name || profiles[profileId].name,
              updatedAt: Date.now(),
            };
            activeProfile = profiles[profileId];
          } else if (action === 'delete') {
            if (profileId === 'default') {
              profiles.default = createEmptyProfile('default', 'Основной', Date.now());
              activeProfile = profiles.default;
            } else {
              delete profiles[profileId];
              activeProfile = profiles.default;
            }
          } else {
            sendJson(res, 400, { error: 'Unknown action' });
            return;
          }

          persistProfiles();
          const summaries = getSummaries();
          broadcast('profiles', {
            action,
            profileId,
            profiles: summaries,
            activeProfile,
            serverNow: Date.now(),
          });
          sendJson(res, 200, { ok: true, profiles: summaries, activeProfile });
          return;
        }

        // POST /api/sync/beacon
        if (req.method === 'POST' && pathname === '/api/sync/beacon') {
          const body = await readJsonBody(req);
          const senderId = typeof body?.senderId === 'string' ? body.senderId : '';
          const senderDevice = body?.senderDevice === 'mobile' ? 'mobile' : 'pc';
          const pointUid = typeof body?.pointUid === 'string' ? body.pointUid : '';
          const title = typeof body?.title === 'string' ? body.title.slice(0, 120) : '';
          const lat = Number(body?.lat);
          const lng = Number(body?.lng);

          if (!pointUid || !Number.isFinite(lat) || !Number.isFinite(lng)) {
            sendJson(res, 400, { error: 'Invalid beacon payload' });
            return;
          }

          const beacon: BeaconPayload = {
            id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            senderId,
            senderDevice,
            pointUid,
            title,
            lat,
            lng,
            sentAt: Date.now(),
          };
          const delivered = broadcast('beacon', beacon, senderId);
          sendJson(res, 200, { ok: true, delivered, beacon });
          return;
        }

        // GET /api/sync/stream?clientId=<id>&device=<pc|mobile>
        if (req.method === 'GET' && pathname === '/api/sync/stream') {
          const clientId =
            urlObj.searchParams.get('clientId') ||
            `anon_${Math.random().toString(36).slice(2, 9)}`;
          const device: 'pc' | 'mobile' =
            urlObj.searchParams.get('device') === 'mobile' ? 'mobile' : 'pc';

          res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
          });

          // Close stale connection with same clientId if any
          const prev = clients.get(clientId);
          if (prev) {
            try {
              prev.res.end();
            } catch {
              // ignore
            }
          }

          clients.set(clientId, { id: clientId, device, res });
          res.write(
            formatSseEvent('hello', {
              serverNow: Date.now(),
              clientId,
              ...getPresence(),
              profiles: getSummaries(),
            }),
          );
          broadcast('presence', getPresence());

          req.on('close', () => {
            const current = clients.get(clientId);
            if (current && current.res === res) {
              clients.delete(clientId);
              broadcast('presence', getPresence());
            }
          });
          return;
        }

        sendJson(res, 404, { error: 'Not found' });
      } catch (err) {
        console.error('[leonida-sync] request error:', pathname, err);
        sendJson(res, 500, { error: err instanceof Error ? err.message : 'Server error' });
      }
    });

    // 2. Local SSD Disk Cache for /cdn-data/gta6/*
    middlewares.use(async (req, res, next) => {
      const rawUrl = req.url || '';
      if (req.method !== 'GET' || !rawUrl.startsWith('/cdn-data/gta6/')) {
        next();
        return;
      }

      const urlObj = new URL(rawUrl, 'http://localhost');
      const rel = decodeURIComponent(urlObj.pathname.replace(/^\/cdn-data\/gta6\//, ''));

      // Security: reject path traversal or empty paths
      if (!rel || rel.includes('..') || path.isAbsolute(rel)) {
        next();
        return;
      }

      const localPath = path.resolve(cacheBaseDir, rel);
      if (!localPath.startsWith(path.resolve(cacheBaseDir))) {
        next();
        return;
      }

      const ext = path.extname(localPath).toLowerCase();
      const contentType = MIME_MAP[ext] || 'application/octet-stream';

      // Cache hit
      try {
        const stat = await fsp.stat(localPath);
        if (stat.isFile() && stat.size > 0) {
          res.statusCode = 200;
          res.setHeader('Content-Type', contentType);
          res.setHeader('Content-Length', String(stat.size));
          res.setHeader('Cache-Control', 'public, max-age=3600');
          res.setHeader('X-Leonida-Cache', 'HIT');
          fs.createReadStream(localPath).pipe(res);
          return;
        }
      } catch {
        // Cache miss -> proceed to upstream fetch
      }

      // Fetch upstream & persist to SSD cache
      try {
        const upstreamUrl = `https://6i6.lol/gta6/${rel}`;
        const upstream = await fetch(upstreamUrl);
        if (!upstream.ok) {
          next();
          return;
        }

        const arrBuf = await upstream.arrayBuffer();
        const buf = Buffer.from(arrBuf);
        if (buf.length > 0) {
          fsp
            .mkdir(path.dirname(localPath), { recursive: true })
            .then(() => fsp.writeFile(localPath, buf))
            .catch(() => {
              // ignore cache write failure
            });
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', upstream.headers.get('content-type') || contentType);
        res.setHeader('Content-Length', String(buf.length));
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.setHeader('X-Leonida-Cache', 'MISS');
        res.end(buf);
      } catch {
        next();
      }
    });
  }

  return {
    name: 'leonida-sync-and-cache',
    configureServer(server) {
      attachMiddlewares(server.middlewares, server.httpServer as http.Server | null);
    },
    configurePreviewServer(server) {
      attachMiddlewares(server.middlewares, server.httpServer as http.Server | null);
    },
  };
}
