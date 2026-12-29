import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Copy,
  Download,
  MapPin,
  Monitor,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { isLocalProxy } from '../config/assets';
import { CustomPin, Lang, MapPoint, NormalizedDataset } from '../types/map';
import { GistSyncConfig, SyncServerInfo } from '../types/sync';
import {
  createPrivateGist,
  loadGistConfig,
  normalizeGistId,
  saveGistConfig,
  syncWithGist,
} from '../utils/gistSync';
import { exportBackupJson, parseImportedBackup } from '../utils/storage';
import { LeonidaSyncApi } from '../utils/syncClient';
import { PwaInstallState } from '../utils/usePwaInstall';
import { AtlasIcon } from './AtlasIcon';

interface ProgressModalProps {
  open: boolean;
  initialTab?: 'sync' | 'progress';
  focusHidden?: boolean;
  lang: Lang;
  dataset: NormalizedDataset;
  sync: LeonidaSyncApi;
  pwa?: PwaInstallState;
  onResetCollected: () => void;
  onFlyToCustomPin: (pin: CustomPin) => void;
  onDeleteCustomPin: (id: string) => void;
  onAddCustomPinAtCenter: () => void;
  onRestoreAndShowPoint?: (pt: MapPoint) => void;
  onClose: () => void;
}

export const ProgressModal: React.FC<ProgressModalProps> = ({
  open,
  initialTab = 'sync',
  focusHidden = false,
  lang,
  dataset,
  sync,
  pwa,
  onResetCollected,
  onFlyToCustomPin,
  onDeleteCustomPin,
  onAddCustomPinAtCenter,
  onRestoreAndShowPoint,
  onClose,
}) => {
  const [tab, setTab] = useState<'sync' | 'progress'>(initialTab);
  const [serverInfo, setServerInfo] = useState<SyncServerInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [newProfileName, setNewProfileName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingText, setRenamingText] = useState('');

  const [gistOpen, setGistOpen] = useState(!isLocalProxy);
  const [gistCfg, setGistCfg] = useState<GistSyncConfig>(() => loadGistConfig());
  const [gistBusy, setGistBusy] = useState(false);
  const [gistStatus, setGistStatus] = useState<string | null>(null);
  const [copiedGistId, setCopiedGistId] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const gistBodyRef = useRef<HTMLDivElement | null>(null);
  const hiddenSectionRef = useRef<HTMLDivElement | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRestoreAll, setConfirmRestoreAll] = useState(false);
  const [hiddenSearch, setHiddenSearch] = useState('');

  useEffect(() => {
    if (open && tab === 'progress' && focusHidden && hiddenSectionRef.current) {
      setTimeout(() => {
        hiddenSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, [open, tab, focusHidden]);

  useEffect(() => {
    if (gistOpen && gistBodyRef.current) {
      gistBodyRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [gistOpen]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    if (!isLocalProxy) {
      setInfoError(
        lang === 'ru'
          ? 'Статический хостинг: синхронизация между ПК и телефоном работает через GitHub Gist ниже.'
          : 'Static hosting: sync between PC and phone via GitHub Gist below.',
      );
      setGistOpen(true);
      return;
    }
    fetch('/api/sync/info', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) throw new Error('Sync server unavailable');
        return res.json();
      })
      .then((data: SyncServerInfo) => {
        setServerInfo(data);
        setInfoError(null);
      })
      .catch(() => {
        setInfoError(
          lang === 'ru'
            ? 'Локальный сервер синхронизации сейчас недоступен (работаете в автономном режиме).'
            : 'Local sync server is unavailable (offline mode).',
        );
      });
  }, [open, initialTab, lang]);

  const stats = useMemo(() => {
    let interiors = 0;
    let events = 0;
    let eggs = 0;
    let curated = 0;
    let codes = 0;

    for (const uid of sync.collected) {
      const pt = dataset.pointByUid.get(uid);
      if (!pt) continue;
      if (pt.kind === 'curated') curated++;
      else if (pt.kind === 'code') codes++;
      else if (pt.catId === 10279) events++;
      else if (pt.catId === 10362) eggs++;
      else if (pt.catId >= 99101 && pt.catId <= 99104) interiors++;
    }

    return { interiors, events, eggs, curated, codes };
  }, [sync.collected, dataset]);

  const hiddenEntries = useMemo(() => {
    const list: { uid: string; point: MapPoint | null; title: string; cat: string }[] = [];
    for (const uid of sync.hidden) {
      const pt = dataset.pointByUid.get(uid) ?? null;
      if (pt?.isCore) continue;
      list.push({
        uid,
        point: pt,
        title: pt ? (lang === 'ru' ? pt.titleRu : pt.titleEn) : uid,
        cat: pt ? (lang === 'ru' ? pt.catRu : pt.catEn) : lang === 'ru' ? 'Метка' : 'Marker',
      });
    }
    return list;
  }, [sync.hidden, dataset, lang]);

  const filteredHiddenEntries = useMemo(() => {
    const q = hiddenSearch.trim().toLowerCase();
    if (!q) return hiddenEntries;
    return hiddenEntries.filter(
      (e) => e.title.toLowerCase().includes(q) || e.cat.toLowerCase().includes(q),
    );
  }, [hiddenEntries, hiddenSearch]);

  if (!open) return null;

  const totalItems = Math.max(0, dataset.points.length - hiddenEntries.length);
  const collectedTotal = sync.collected.size;
  const pct = totalItems > 0 ? ((collectedTotal / totalItems) * 100).toFixed(1) : '0.0';
  const totalEvents = dataset.categoryMap.get(10279)?.count ?? 0;
  const totalEggs = dataset.categoryMap.get(10362)?.count ?? 0;
  const totalInteriors = [99101, 99102, 99103, 99104].reduce(
    (sum, id) => sum + (dataset.categoryMap.get(id)?.count ?? 0),
    0,
  );

  const handleCopyUrl = (url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1600);
  };

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newProfileName.trim();
    if (!clean) return;
    await sync.createProfile(clean);
    setNewProfileName('');
  };

  const handleSaveRename = async (id: string) => {
    const clean = renamingText.trim();
    if (clean) {
      await sync.renameProfile(id, clean);
    }
    setRenamingId(null);
  };

  const handleExport = () => {
    const json = exportBackupJson(sync.collected, sync.customPins, sync.notes, sync.hidden);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leonida-${sync.activeProfileId}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(lang === 'ru' ? 'Бэкап сохранён в JSON' : 'Backup exported');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseImportedBackup(String(reader.result));
        sync.importBulk(parsed);
        setStatusMsg(
          lang === 'ru'
            ? `Импортировано отметок: ${parsed.collected.length}`
            : `Imported ${parsed.collected.length} items`,
        );
      } catch {
        setStatusMsg(
          lang === 'ru' ? 'Ошибка чтения JSON-файла' : 'Invalid JSON backup file',
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleGistCreate = async () => {
    if (!gistCfg.token.trim()) {
      setGistStatus(lang === 'ru' ? 'Введите GitHub token (scope: gist)' : 'Enter GitHub token');
      return;
    }
    setGistBusy(true);
    setGistStatus(null);
    try {
      const id = await createPrivateGist(gistCfg.token, sync.activeProfile, {
        presence: {
          [sync.clientId]: {
            id: sync.clientId,
            device: typeof window !== 'undefined' && window.innerWidth < 960 ? 'mobile' : 'pc',
            lastSeen: Date.now(),
          },
        },
        beacon: null,
      });
      const next: GistSyncConfig = {
        ...gistCfg,
        enabled: true,
        autoSync: gistCfg.autoSync !== false,
        gistId: id,
        lastSyncAt: Date.now(),
      };
      setGistCfg(next);
      saveGistConfig(next);
      setGistStatus(
        lang === 'ru'
          ? `Создан приватный Gist (${id}) — авто-синхронизация и маячок включены!`
          : `Private Gist created (${id}) — auto-sync & beacon enabled!`,
      );
    } catch (err) {
      setGistStatus(err instanceof Error ? err.message : 'Ошибка GitHub Gist');
    } finally {
      setGistBusy(false);
    }
  };

  const handleGistSync = async () => {
    const cleanId = normalizeGistId(gistCfg.gistId);
    if (!gistCfg.token.trim() || !cleanId) {
      setGistStatus(
        lang === 'ru' ? 'Заполните Token и Gist ID' : 'Fill in Token and Gist ID',
      );
      return;
    }
    setGistBusy(true);
    setGistStatus(null);
    try {
      const wasEnabled = gistCfg.enabled;
      const myDevice: 'pc' | 'mobile' =
        typeof window !== 'undefined' && window.innerWidth < 960 ? 'mobile' : 'pc';
      const result = await syncWithGist(gistCfg.token, cleanId, sync.activeProfile, {
        presence: {
          [sync.clientId]: {
            id: sync.clientId,
            device: myDevice,
            lastSeen: Date.now(),
          },
        },
        beacon: null,
      });
      sync.applyMergedProfile(result.profile, false);
      const next: GistSyncConfig = {
        ...gistCfg,
        gistId: cleanId,
        enabled: true,
        autoSync: gistCfg.autoSync !== false,
        lastSyncAt: Date.now(),
      };
      setGistCfg(next);
      // Avoid tearing down and double-PATCHing if the auto-sync loop is already running
      saveGistConfig(next, wasEnabled);
      setGistStatus(
        lang === 'ru'
          ? 'Синхронизация выполнена! Авто-режим и маячок активны.'
          : 'Sync complete! Auto-sync & beacon active.',
      );
    } catch (err) {
      setGistStatus(err instanceof Error ? err.message : 'Ошибка синхронизации Gist');
    } finally {
      setGistBusy(false);
    }
  };

  const pcCount = sync.connectedDevices.filter((d) => d.device === 'pc').length;
  const mobCount = sync.connectedDevices.filter((d) => d.device === 'mobile').length;

  return (
    <div className="modal-backdrop ui-overlay" onClick={onClose}>
      <div
        className="progress-modal-panel sync-modal-wide"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Sync and personal progress"
      >
        <div className="modal-header">
          <div className="modal-title-row">
            <span className={`sync-dot status-${sync.syncStatus}`} />
            <span>
              {lang === 'ru' ? 'Синхронизация и Прогресс' : 'Sync & Progress'}
            </span>
          </div>
          <button type="button" className="btn-close-circle" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* 2-Tab Switcher */}
        <div className="modal-tabs-bar">
          <button
            type="button"
            className={`modal-tab-btn ${tab === 'sync' ? 'active' : ''}`}
            onClick={() => setTab('sync')}
          >
            <Wifi size={15} />
            <span>{lang === 'ru' ? 'ПК ↔ Телефон' : 'PC ↔ Phone'}</span>
          </button>
          <button
            type="button"
            className={`modal-tab-btn ${tab === 'progress' ? 'active' : ''}`}
            onClick={() => setTab('progress')}
          >
            <CheckCircle2 size={15} />
            <span>
              {lang === 'ru' ? 'Прогресс и бэкап' : 'Progress & Backup'} ({collectedTotal})
            </span>
          </button>
        </div>

        <div className="progress-modal-body">
          {tab === 'sync' ? (
            <>
              {/* Live Sync Status Banner */}
              <div className={`sync-status-banner status-${sync.syncStatus}`}>
                <div className="sync-status-left">
                  {sync.syncStatus === 'offline' ? (
                    <WifiOff size={18} />
                  ) : (
                    <Wifi size={18} />
                  )}
                  <div>
                    <div className="sync-status-title">
                      {sync.syncStatus === 'paired'
                        ? lang === 'ru'
                          ? `В сети: ${sync.connectedClients} устройства (${
                              sync.syncTransport === 'gist' ? 'GitHub Gist · авто' : 'live'
                            })`
                          : `Connected: ${sync.connectedClients} devices (${
                              sync.syncTransport === 'gist' ? 'GitHub Gist · auto' : 'live'
                            })`
                        : sync.syncStatus === 'online'
                          ? sync.syncTransport === 'gist'
                            ? lang === 'ru'
                              ? 'Авто-синхронизация GitHub Gist (6 сек · маячок активен)'
                              : 'GitHub Gist auto-sync active (6s · beacon ready)'
                            : lang === 'ru'
                              ? 'Локальный сервер активен'
                              : 'Local sync server active'
                          : !isLocalProxy
                            ? lang === 'ru'
                              ? 'Облако не подключено — настройте GitHub Gist ниже'
                              : 'Cloud offline — set up GitHub Gist below'
                            : lang === 'ru'
                              ? 'Офлайн — изменения сохраняются локально'
                              : 'Offline — changes saved locally'}
                    </div>
                    <div className="sync-status-sub">
                      {sync.syncStatus !== 'offline' && (
                        <>
                          <Monitor size={12} /> {pcCount} &nbsp;·&nbsp;{' '}
                          <Smartphone size={12} /> {mobCount}
                          {sync.lastSyncedAt && (
                            <>
                              {' '}
                              &nbsp;·&nbsp;{' '}
                              {new Date(sync.lastSyncedAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                              })}
                            </>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-icon-subtle"
                  onClick={() => void sync.forceSyncNow()}
                  title={lang === 'ru' ? 'Синхронизировать сейчас' : 'Sync now'}
                >
                  <RefreshCw size={15} />
                </button>
              </div>

              {/* QR Pairing Card (LAN) or Cloud Live Tip (GitHub Pages) */}
              {isLocalProxy ? (
                <div className="qr-pairing-card">
                  {infoError ? (
                    <p className="custom-pin-tip">{infoError}</p>
                  ) : serverInfo ? (
                    <div className="qr-pairing-layout">
                      <div
                        className="qr-svg-frame"
                        dangerouslySetInnerHTML={{ __html: serverInfo.qrSvg }}
                      />
                      <div className="qr-pairing-info">
                        <div className="section-label">
                          {lang === 'ru' ? 'Открыть на телефоне' : 'Open on Phone'}
                        </div>
                        <p className="custom-pin-tip">
                          {lang === 'ru'
                            ? 'Отсканируйте QR-код камерой телефона в той же Wi-Fi сети — все отметки и заметки синхронизируются мгновенно.'
                            : 'Scan this QR code on the same Wi-Fi network — all collected markers and notes sync instantly.'}
                        </p>
                        <button
                          type="button"
                          className="lan-url-copy-btn"
                          onClick={() => handleCopyUrl(serverInfo.primaryUrl)}
                        >
                          <code>{serverInfo.primaryUrl}</code>
                          {copiedUrl ? (
                            <Check size={15} color="#10b981" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                        {serverInfo.lanUrls.length > 1 && (
                          <div className="lan-alt-list">
                            {serverInfo.lanUrls.slice(1).map((alt) => (
                              <button
                                key={alt}
                                type="button"
                                className="lan-alt-chip"
                                onClick={() => handleCopyUrl(alt)}
                              >
                                {alt}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="custom-pin-tip">
                      {lang === 'ru' ? 'Генерация QR-кода...' : 'Generating QR code...'}
                    </div>
                  )}
                </div>
              ) : (
                <div className="qr-pairing-card cloud-live-card">
                  <div className="section-label">
                    {lang === 'ru'
                      ? 'Облачная авто-синхронизация + маячок (ПК ↔ Телефон)'
                      : 'Cloud Auto-Sync + Device Beacon (PC ↔ Phone)'}
                  </div>
                  <p className="custom-pin-tip">
                    {lang === 'ru'
                      ? 'Введите один и тот же GitHub Token и Gist ID на ПК и телефоне — отметки, удаления, заметки и кнопка «Показать точку на другом устройстве» будут синхронизироваться автоматически каждые 6 сек (через ETag/304 без расхода лимита GitHub).'
                      : 'Enter the same GitHub Token and Gist ID on PC and phone — collected pins, notes, hidden duplicates, and "Send to Phone/PC" beacons sync automatically every 6s (via ETag/304 without burning API quota).'}
                  </p>
                </div>
              )}

              {/* PWA Install App Card */}
              {pwa && (
                <div className="pwa-install-card">
                  <div className="pwa-install-info">
                    <div className="section-label">
                      {lang === 'ru' ? 'Веб-приложение (PWA)' : 'Install as App (PWA)'}
                    </div>
                    {pwa.isStandalone ? (
                      <p className="custom-pin-tip pwa-installed-ok">
                        ✓{' '}
                        {lang === 'ru'
                          ? 'Установлено и запущено как отдельное приложение.'
                          : 'Installed and running in standalone app mode.'}
                      </p>
                    ) : pwa.canPrompt ? (
                      <p className="custom-pin-tip">
                        {lang === 'ru'
                          ? 'Установите карту как отдельное приложение без адресной строки (работает с кэшем на ПК и телефоне).'
                          : 'Install the map as a standalone fullscreen app on desktop or mobile.'}
                      </p>
                    ) : pwa.isIos ? (
                      <p className="custom-pin-tip">
                        {lang === 'ru'
                          ? 'На iPhone/iPad в Safari: нажмите кнопку «Поделиться» (↑) внизу → «На экран „Домой“».'
                          : 'On iPhone/iPad Safari: tap Share (↑) → "Add to Home Screen".'}
                      </p>
                    ) : (
                      <p className="custom-pin-tip">
                        {lang === 'ru'
                          ? 'В Chrome / Edge: нажмите иконку установки в адресной строке (или меню ⋮ → «Установить приложение»).'
                          : 'In Chrome / Edge: click the Install icon in the address bar (or menu ⋮ → "Install app").'}
                      </p>
                    )}
                  </div>
                  {pwa.canPrompt && (
                    <button
                      type="button"
                      className="btn-pwa-install"
                      onClick={() => void pwa.install()}
                    >
                      <Download size={15} />
                      <span>{lang === 'ru' ? 'Установить' : 'Install'}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Multi-Profile Manager */}
              <div className="profiles-section">
                <div className="section-label">
                  {lang === 'ru' ? 'Профили сохранений' : 'Save Profiles'}
                </div>

                <div className="profiles-list">
                  {sync.profilesList.map((pr) => {
                    const isActive = pr.id === sync.activeProfileId;
                    const isEditing = renamingId === pr.id;
                    return (
                      <div
                        key={pr.id}
                        className={`profile-row ${isActive ? 'active' : ''}`}
                      >
                        {isEditing ? (
                          <form
                            className="profile-rename-form"
                            onSubmit={(e) => {
                              e.preventDefault();
                              void handleSaveRename(pr.id);
                            }}
                          >
                            <input
                              type="text"
                              autoFocus
                              value={renamingText}
                              onChange={(e) => setRenamingText(e.target.value)}
                            />
                            <button type="submit" className="btn-save-inline">
                              <Check size={15} />
                            </button>
                            <button
                              type="button"
                              className="btn-icon-subtle"
                              onClick={() => setRenamingId(null)}
                            >
                              <X size={15} />
                            </button>
                          </form>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="profile-select-btn"
                              onClick={() => sync.switchProfile(pr.id)}
                            >
                              <span className="profile-name">{pr.name}</span>
                              <span className="profile-meta">
                                {pr.collectedCount} {lang === 'ru' ? 'отметок' : 'items'}
                                {pr.customPinsCount > 0 && ` · ${pr.customPinsCount} ★`}
                              </span>
                            </button>

                            <div className="profile-actions">
                              <button
                                type="button"
                                className="btn-icon-subtle sm"
                                onClick={() => {
                                  setRenamingId(pr.id);
                                  setRenamingText(pr.name);
                                }}
                                aria-label="Rename"
                              >
                                <Pencil size={14} />
                              </button>
                              {pr.id !== 'default' && (
                                <button
                                  type="button"
                                  className="btn-icon-subtle sm"
                                  onClick={() => void sync.deleteProfile(pr.id)}
                                  aria-label="Delete"
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                <form className="new-profile-form" onSubmit={handleCreateProfile}>
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder={
                      lang === 'ru'
                        ? 'Новый профиль (например, Второе прохождение)...'
                        : 'New profile name...'
                    }
                  />
                  <button type="submit" className="btn-add-profile">
                    <Plus size={16} />
                    <span>{lang === 'ru' ? 'Создать' : 'Create'}</span>
                  </button>
                </form>
              </div>

              {/* Optional GitHub Gist Cloud Sync */}
              <div className="gist-accordion">
                <button
                  type="button"
                  className="gist-accordion-toggle"
                  onClick={() => setGistOpen((v) => !v)}
                >
                  <span className="gist-title-left">
                    <Cloud size={16} color="#38bdf8" />
                    <span>
                      {lang === 'ru'
                        ? 'Облако вне дома (GitHub Gist)'
                        : 'Cloud Sync (GitHub Gist)'}
                    </span>
                  </span>
                  {gistOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {gistOpen && (
                  <div ref={gistBodyRef} className="gist-accordion-body">
                    <p className="custom-pin-tip">
                      {lang === 'ru'
                        ? 'Используйте приватный GitHub Gist с Personal Access Token (право gist), чтобы включить авто-синхронизацию и отправку точек между ПК и телефоном.'
                        : 'Use a private GitHub Gist with a Personal Access Token (gist scope) to enable auto-sync and cross-device point beacons.'}
                    </p>
                    <input
                      type="password"
                      className="gist-input"
                      value={gistCfg.token}
                      onChange={(e) => {
                        const token = e.target.value;
                        const ready = token.trim().length >= 16 && gistCfg.gistId.trim().length >= 20;
                        const next: GistSyncConfig = {
                          ...gistCfg,
                          token,
                          enabled: ready ? true : false,
                        };
                        setGistCfg(next);
                        saveGistConfig(next, !ready);
                      }}
                      placeholder="ghp_... (Personal Access Token)"
                    />
                    <div className="gist-id-row">
                      <input
                        type="text"
                        className="gist-input"
                        value={gistCfg.gistId}
                        onChange={(e) => {
                          const gistId = normalizeGistId(e.target.value);
                          const ready = gistCfg.token.trim().length >= 16 && gistId.length >= 20;
                          const next: GistSyncConfig = {
                            ...gistCfg,
                            gistId,
                            enabled: ready ? true : false,
                          };
                          setGistCfg(next);
                          saveGistConfig(next, !ready);
                        }}
                        placeholder="Gist ID (оставьте пустым чтобы создать)"
                      />
                      {gistCfg.gistId.trim() && (
                        <button
                          type="button"
                          className="btn-icon-subtle"
                          onClick={() => {
                            navigator.clipboard?.writeText(gistCfg.gistId.trim());
                            setCopiedGistId(true);
                            setTimeout(() => setCopiedGistId(false), 1600);
                          }}
                          title={lang === 'ru' ? 'Копировать Gist ID' : 'Copy Gist ID'}
                        >
                          {copiedGistId ? (
                            <Check size={15} color="#10b981" />
                          ) : (
                            <Copy size={15} />
                          )}
                        </button>
                      )}
                    </div>

                    {!isLocalProxy && (
                      <label className="gist-autosync-toggle">
                        <input
                          type="checkbox"
                          checked={gistCfg.autoSync !== false}
                          onChange={(e) => {
                            const next: GistSyncConfig = {
                              ...gistCfg,
                              autoSync: e.target.checked,
                              enabled: Boolean(
                                gistCfg.token.trim() && gistCfg.gistId.trim(),
                              ),
                            };
                            setGistCfg(next);
                            saveGistConfig(next);
                          }}
                        />
                        <span>
                          {lang === 'ru'
                            ? 'Авто-синхронизация и маячок (проверка каждые 6 сек)'
                            : 'Auto-sync & live beacon (poll every 6s)'}
                        </span>
                      </label>
                    )}

                    {!isLocalProxy && sync.gistRateRemaining !== null && (
                      <div className="custom-pin-tip" style={{ marginTop: 2 }}>
                        {lang === 'ru'
                          ? `Остаток лимита GitHub API: ${sync.gistRateRemaining} / 5000 (ответы 304 не тратят лимит)`
                          : `GitHub API quota remaining: ${sync.gistRateRemaining} / 5000 (304 responses cost 0)`}
                      </div>
                    )}

                    <div className="backup-btns-row">
                      <button
                        type="button"
                        className="btn-secondary-action"
                        disabled={gistBusy}
                        onClick={() => void handleGistCreate()}
                      >
                        <Plus size={15} />
                        <span>{lang === 'ru' ? 'Создать Gist' : 'Create Gist'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn-secondary-action"
                        disabled={gistBusy}
                        onClick={() => void handleGistSync()}
                      >
                        <RefreshCw size={15} />
                        <span>{lang === 'ru' ? 'Синхр. сейчас' : 'Sync Now'}</span>
                      </button>
                    </div>
                    {(gistStatus || sync.gistError) && (
                      <div
                        className={`backup-status-msg ${
                          sync.gistError && !gistStatus ? 'is-error' : ''
                        }`}
                      >
                        {gistStatus || sync.gistError}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Overall Progress Card */}
              <div className="overall-progress-card">
                <div className="overall-numbers">
                  <span className="big-score">
                    {collectedTotal} <small>/ {totalItems}</small>
                  </span>
                  <span className="big-pct">{pct}%</span>
                </div>
                <div className="overall-bar-track">
                  <div
                    className="overall-bar-fill"
                    style={{
                      width: `${Math.min(100, (collectedTotal / Math.max(1, totalItems)) * 100)}%`,
                    }}
                  />
                </div>

                <div className="mini-stats-grid">
                  <div className="mini-stat">
                    <span>{lang === 'ru' ? 'Топ-45 Авто' : 'Top-45 Cars'}</span>
                    <strong>{stats.curated} / 45</strong>
                  </div>
                  <div className="mini-stat">
                    <span>{lang === 'ru' ? 'Коды гаражей' : 'Garage Codes'}</span>
                    <strong>{stats.codes} / 10</strong>
                  </div>
                  <div className="mini-stat">
                    <span>{lang === 'ru' ? 'События' : 'Events'}</span>
                    <strong>
                      {stats.events} / {totalEvents}
                    </strong>
                  </div>
                  <div className="mini-stat">
                    <span>{lang === 'ru' ? 'Пасхалки' : 'Easter Eggs'}</span>
                    <strong>
                      {stats.eggs} / {totalEggs}
                    </strong>
                  </div>
                  <div className="mini-stat">
                    <span>{lang === 'ru' ? 'Помещения' : 'Interiors'}</span>
                    <strong>
                      {stats.interiors} / {totalInteriors}
                    </strong>
                  </div>
                  <div className="mini-stat">
                    <span>{lang === 'ru' ? 'Заметки' : 'Notes'}</span>
                    <strong>{Object.keys(sync.notes).length}</strong>
                  </div>
                </div>
              </div>

              {/* Backup & Restore */}
              <div className="backup-section">
                <span className="section-label">
                  {lang === 'ru'
                    ? 'Резервная копия (совместимо с JSON-бэкапами)'
                    : 'Local JSON Backup & Restore'}
                </span>
                <div className="backup-btns-row">
                  <button type="button" className="btn-secondary-action" onClick={handleExport}>
                    <Download size={16} />
                    <span>{lang === 'ru' ? 'Экспорт JSON' : 'Export JSON'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary-action"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={16} />
                    <span>{lang === 'ru' ? 'Импорт JSON' : 'Import JSON'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                </div>
                {statusMsg && <div className="backup-status-msg">{statusMsg}</div>}
              </div>

              {/* Custom Personal Pins */}
              <div className="custom-pins-section">
                <div className="custom-pins-header">
                  <span className="section-label">
                    {lang === 'ru'
                      ? `Мои метки (${sync.customPins.length})`
                      : `My Custom Pins (${sync.customPins.length})`}
                  </span>
                  <button
                    type="button"
                    className="btn-add-pin-inline"
                    onClick={() => {
                      onClose();
                      onAddCustomPinAtCenter();
                    }}
                  >
                    <Plus size={14} />
                    <span>{lang === 'ru' ? 'В центре карты' : 'At Map Center'}</span>
                  </button>
                </div>
                <p className="custom-pin-tip">
                  {lang === 'ru'
                    ? 'Совет: правый клик или долгое нажатие пальцем (0.5 сек) в любом месте карты ставит вашу личную метку.'
                    : 'Tip: right-click or long-press anywhere on the map to drop a personal pin.'}
                </p>

                {sync.customPins.length > 0 && (
                  <div className="custom-pins-list">
                    {sync.customPins.map((pin) => (
                      <div key={pin.id} className="custom-pin-item">
                        <button
                          type="button"
                          className="custom-pin-jump"
                          onClick={() => {
                            onFlyToCustomPin(pin);
                            onClose();
                          }}
                        >
                          <MapPin size={15} color={pin.color} />
                          <span>{pin.title}</span>
                        </button>
                        <button
                          type="button"
                          className="btn-icon-subtle"
                          onClick={() => onDeleteCustomPin(pin.id)}
                          aria-label="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* User-Deleted / Hidden Markers Manager (Selective & Full Restore) */}
              <div ref={hiddenSectionRef} className="hidden-pins-section">
                <div className="custom-pins-header">
                  <span className="section-label">
                    {lang === 'ru'
                      ? `Удалённые метки (${hiddenEntries.length})`
                      : `Deleted Markers (${hiddenEntries.length})`}
                  </span>
                  {hiddenEntries.length > 0 &&
                    (!confirmRestoreAll ? (
                      <button
                        type="button"
                        className="btn-restore-all"
                        onClick={() => {
                          if (hiddenEntries.length === 1) {
                            sync.restoreAllHidden();
                          } else {
                            setConfirmRestoreAll(true);
                          }
                        }}
                      >
                        <RotateCcw size={13} />
                        <span>
                          {lang === 'ru'
                            ? `Восстановить все (${hiddenEntries.length})`
                            : `Restore All (${hiddenEntries.length})`}
                        </span>
                      </button>
                    ) : (
                      <div className="restore-confirm-inline">
                        <button
                          type="button"
                          className="btn-restore-confirm-yes"
                          onClick={() => {
                            sync.restoreAllHidden();
                            setConfirmRestoreAll(false);
                            setHiddenSearch('');
                          }}
                        >
                          {lang === 'ru' ? 'Да, все' : 'Yes, all'}
                        </button>
                        <button
                          type="button"
                          className="btn-cancel-sm"
                          onClick={() => setConfirmRestoreAll(false)}
                        >
                          {lang === 'ru' ? 'Отмена' : 'Cancel'}
                        </button>
                      </div>
                    ))}
                </div>

                {hiddenEntries.length === 0 ? (
                  <p className="custom-pin-tip">
                    {lang === 'ru'
                      ? 'Вы можете точечно удалить любой дубль из дополнительных меток («Доп.») в его карточке — здесь его можно восстановить выборочно или вернуть все сразу. Оригинальные точки («Ориг.») защищены от удаления.'
                      : 'You can delete any duplicate supplementary ("Extra") marker from its card — restore them individually or all at once here. Original ("Orig.") points are protected.'}
                  </p>
                ) : (
                  <>
                    {hiddenEntries.length > 5 && (
                      <div className="cat-filter-search">
                        <Search size={14} />
                        <input
                          type="search"
                          value={hiddenSearch}
                          onChange={(e) => setHiddenSearch(e.target.value)}
                          placeholder={
                            lang === 'ru'
                              ? 'Поиск среди удалённых меток...'
                              : 'Search deleted markers...'
                          }
                        />
                        {hiddenSearch && (
                          <button
                            type="button"
                            onClick={() => setHiddenSearch('')}
                            aria-label="Clear"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                    )}

                    <div className="hidden-pins-list">
                      {filteredHiddenEntries.map((item) => (
                        <div key={item.uid} className="hidden-pin-row">
                          <button
                            type="button"
                            className="hidden-pin-info"
                            onClick={() => {
                              sync.restorePoint(item.uid);
                              if (item.point && onRestoreAndShowPoint) {
                                onRestoreAndShowPoint(item.point);
                                onClose();
                              }
                            }}
                            title={
                              lang === 'ru'
                                ? 'Восстановить и показать на карте'
                                : 'Restore and show on map'
                            }
                          >
                            {item.point && (
                              <AtlasIcon
                                rect={item.point.rect}
                                color={item.point.color}
                                size={22}
                                badgeText={item.point.badgeLabel}
                              />
                            )}
                            <div className="hidden-pin-text">
                              <span className="hidden-pin-title">{item.title}</span>
                              <span className="hidden-pin-cat">{item.cat}</span>
                            </div>
                          </button>
                          <button
                            type="button"
                            className="btn-restore-one"
                            onClick={() => sync.restorePoint(item.uid)}
                            title={lang === 'ru' ? 'Восстановить метку' : 'Restore marker'}
                          >
                            <RotateCcw size={13} />
                            <span>{lang === 'ru' ? 'Вернуть' : 'Restore'}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Safe Reset */}
              <div className="danger-zone">
                {!confirmReset ? (
                  <button
                    type="button"
                    className="btn-reset-link"
                    onClick={() => setConfirmReset(true)}
                  >
                    <RotateCcw size={14} />
                    <span>
                      {lang === 'ru'
                        ? `Сбросить отметки в «${sync.activeProfileName}»`
                        : `Reset markers in "${sync.activeProfileName}"`}
                    </span>
                  </button>
                ) : (
                  <div className="reset-confirm-box">
                    <span>
                      {lang === 'ru'
                        ? 'Точно очистить все собранные отметки в этом профиле?'
                        : 'Clear all collected markers in this profile?'}
                    </span>
                    <div className="reset-confirm-btns">
                      <button
                        type="button"
                        className="btn-danger-solid"
                        onClick={() => {
                          onResetCollected();
                          setConfirmReset(false);
                        }}
                      >
                        {lang === 'ru' ? 'Да, сбросить' : 'Reset'}
                      </button>
                      <button
                        type="button"
                        className="btn-cancel-sm"
                        onClick={() => setConfirmReset(false)}
                      >
                        {lang === 'ru' ? 'Отмена' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
