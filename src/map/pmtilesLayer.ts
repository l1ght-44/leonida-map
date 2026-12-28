import L from 'leaflet';
import { PMTiles, TileType } from 'pmtiles';

const archiveCache = new Map<string, PMTiles>();

function getPMTilesInstance(url: string): PMTiles {
  let inst = archiveCache.get(url);
  if (!inst) {
    inst = new PMTiles(url);
    archiveCache.set(url, inst);
  }
  return inst;
}

function mimeForTileType(tileType?: TileType): string {
  switch (tileType) {
    case TileType.Webp:
      return 'image/webp';
    case TileType.Jpeg:
      return 'image/jpeg';
    case TileType.Avif:
      return 'image/avif';
    default:
      return 'image/png';
  }
}

export function createLeonidaPMTilesLayer(archiveUrl: string): L.GridLayer {
  const pmtiles = getPMTilesInstance(archiveUrl);
  let detectedMime = 'image/webp';

  pmtiles
    .getHeader()
    .then((h) => {
      detectedMime = mimeForTileType(h.tileType);
    })
    .catch(() => {
      // fallback to webp
    });

  const PmtilesGrid = L.GridLayer.extend({
    createTile(coords: L.Coords, done: L.DoneCallback): HTMLElement {
      const z = coords.z;
      const s = 1 << z;

      if (z < 4 || z > 8 || coords.x < 0 || coords.x >= s || coords.y < 0 || coords.y >= s) {
        const empty = document.createElement('div');
        setTimeout(() => done(undefined, empty), 0);
        return empty;
      }

      const img = document.createElement('img');
      img.alt = '';
      img.decoding = 'async';
      img.className = 'leaflet-tile gta6-pmtile';

      const controller = new AbortController();
      (img as HTMLImageElement & { _abort?: AbortController; _blobUrl?: string })._abort =
        controller;

      const pz = z + 8;
      const px = 127 * s + coords.x;
      const py = 127 * s + coords.y;

      pmtiles
        .getZxy(pz, px, py, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          if (!res || !res.data || res.data.byteLength === 0) {
            done(undefined, img);
            return;
          }
          const blob = new Blob([res.data], { type: detectedMime });
          const blobUrl = URL.createObjectURL(blob);
          (img as HTMLImageElement & { _blobUrl?: string })._blobUrl = blobUrl;

          img.onload = () => {
            done(undefined, img);
          };
          img.onerror = () => {
            URL.revokeObjectURL(blobUrl);
            done(undefined, img);
          };
          img.src = blobUrl;
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            done(undefined, img);
          }
        });

      return img;
    },
  });

  const layer = new (PmtilesGrid as unknown as new (opts: L.GridLayerOptions) => L.GridLayer)({
    tileSize: 256,
    minZoom: 4,
    maxZoom: 8,
    noWrap: true,
    keepBuffer: 3,
    updateWhenIdle: false,
    updateWhenZooming: false,
    zIndex: 2,
    pane: 'tilePane',
  });

  layer.on('tileunload', (ev: L.TileEvent) => {
    const tile = ev.tile as HTMLImageElement & {
      _abort?: AbortController;
      _blobUrl?: string;
    };
    if (tile._abort) {
      tile._abort.abort();
      tile._abort = undefined;
    }
    if (tile._blobUrl) {
      URL.revokeObjectURL(tile._blobUrl);
      tile._blobUrl = undefined;
    }
  });

  return layer;
}
