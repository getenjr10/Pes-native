import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  FolderOpen,
  Gamepad2,
  Gauge,
  Globe,
  Heart,
  Image as ImageIcon,
  Layers,
  Play,
  Settings,
  X,
} from 'lucide-react';
import type { ComponentCategory } from '../types';

type LauncherSection =
  | 'game'
  | 'gambar'
  | 'performa'
  | 'kontrol'
  | 'patch'
  | 'sistem';

type ResolutionId = '540p' | '720p' | '900p' | '1080p';
type GraphicsQuality = 'Rendah' | 'Sedang' | 'Tinggi';
type ScreenMode = '16:9' | 'Layar penuh';
type PerfProfile = 'Kualitas' | 'Seimbang' | 'Performa';
type DriverMode = 'turnip' | 'sistem' | 'wined3d';
type BgThemeId = 'stadium_night' | 'arena_slate' | 'midnight_crimson' | 'pitch_emerald';
type LangId = 'id' | 'en';

interface HudOptions {
  fps: boolean;
  gpu: boolean;
  cpu: boolean;
  ram: boolean;
  temp: boolean;
  position: 'kiri-atas' | 'kanan-atas';
}

interface LauncherState {
  resolution: ResolutionId;
  quality: GraphicsQuality;
  screenMode: ScreenMode;
  autoResolution: boolean;
  crowd: boolean;
  profile: PerfProfile;
  fpsLimit: 30 | 60;
  hudEnabled: boolean;
  hud: HudOptions;
  driverMode: DriverMode;
  turnipVersion: string;
  dxvkVersion: string;
  box64Version: string;
  box64Preset: 'Stability' | 'Intermediate' | 'Performance';
  audioLatencyMs: number;
  bgTheme: BgThemeId;
  lang: LangId;
  patches: Array<{ name: string; sizeLabel: string; installedAt: string }>;
}

interface LauncherViewProps {
  categories: ComponentCategory[];
  onOpenEditControls: () => void;
  onOpenComponents: () => void;
}

const STORAGE_KEY = 'winlator_poco_f1_launcher_v1';

const BG_THEMES: Record<
  BgThemeId,
  { name: string; desc: string; topBg: string; pitchTop: string; pitchBottom: string }
> = {
  stadium_night: {
    name: 'Stadion Malam',
    desc: 'Biru malam dengan sorot lampu & lapangan hijau.',
    topBg:
      'radial-gradient(ellipse at 25% 0%, rgba(125,211,252,0.22) 0%, transparent 45%), radial-gradient(ellipse at 75% 0%, rgba(125,211,252,0.22) 0%, transparent 45%), linear-gradient(180deg, #102a56 0%, #153e75 58%, #1e4b8a 64%)',
    pitchTop: '#2d6a22',
    pitchBottom: '#3e842c',
  },
  arena_slate: {
    name: 'Arena Slate',
    desc: 'Gelap netral yang adem di layar IPS Poco F1.',
    topBg:
      'radial-gradient(ellipse at 50% 0%, rgba(56,189,248,0.18) 0%, transparent 55%), linear-gradient(180deg, #0f172a 0%, #1e293b 64%)',
    pitchTop: '#1b3146',
    pitchBottom: '#243e56',
  },
  midnight_crimson: {
    name: 'Malam Merah',
    desc: 'Navy tua dengan nuansa aksen merah stadion.',
    topBg:
      'radial-gradient(ellipse at 50% 0%, rgba(244,63,94,0.2) 0%, transparent 55%), linear-gradient(180deg, #16142c 0%, #271a38 64%)',
    pitchTop: '#263f2a',
    pitchBottom: '#325236',
  },
  pitch_emerald: {
    name: 'Lapangan Gelap',
    desc: 'Fokus hijau stadion dengan kontras tinggi.',
    topBg:
      'radial-gradient(ellipse at 30% 0%, rgba(74,222,128,0.16) 0%, transparent 50%), linear-gradient(180deg, #0f2922 0%, #153c31 64%)',
    pitchTop: '#235327',
    pitchBottom: '#2f6c31',
  },
};

const RESOLUTION_MAP: Record<ResolutionId, { w: number; h: number }> = {
  '540p': { w: 960, h: 544 },
  '720p': { w: 1280, h: 720 },
  '900p': { w: 1600, h: 900 },
  '1080p': { w: 1920, h: 1080 },
};

const DEFAULT_STATE: LauncherState = {
  resolution: '720p',
  quality: 'Rendah',
  screenMode: '16:9',
  autoResolution: false,
  crowd: false,
  profile: 'Seimbang',
  fpsLimit: 60,
  hudEnabled: true,
  hud: {
    fps: true,
    gpu: false,
    cpu: false,
    ram: false,
    temp: false,
    position: 'kiri-atas',
  },
  driverMode: 'turnip',
  turnipVersion: '25.0.0',
  dxvkVersion: '2.3.1',
  box64Version: '0.3.7',
  box64Preset: 'Intermediate',
  audioLatencyMs: 60,
  bgTheme: 'stadium_night',
  lang: 'id',
  patches: [],
};

function loadState(): LauncherState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<LauncherState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      hud: { ...DEFAULT_STATE.hud, ...(parsed.hud || {}) },
      patches: Array.isArray(parsed.patches) ? parsed.patches : [],
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function RingGauge({
  value,
  label,
  percent,
}: {
  value: string;
  label: string;
  percent: number;
}) {
  const r = 24;
  const circ = 2 * Math.PI * r;
  const dash = circ * (1 - Math.max(0.15, Math.min(1, percent)));
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative flex h-14 w-14 items-center justify-center">
        <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60">
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke="rgba(15,23,42,0.14)"
            strokeWidth="4"
          />
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke="#0d6efd"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={dash}
          />
        </svg>
        <span className="absolute font-mono text-[11px] font-semibold text-slate-900">
          {value}
        </span>
      </div>
      <span className="text-[11px] font-medium text-slate-600">{label}</span>
    </div>
  );
}

function SectionCard({
  title,
  badge,
  children,
  dark = false,
  className = '',
}: {
  title: string;
  badge?: string;
  children: React.ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <section
      className={`chamfer-card flex flex-col overflow-hidden border ${
        dark
          ? 'border-sky-300/40 bg-[#0d2d57]/92 text-white'
          : 'border-white/80 bg-[#d8e3ee]/92 text-slate-800'
      } shadow-lg backdrop-blur-sm ${className}`}
    >
      <div
        className={`flex items-center justify-between gap-2 px-3.5 py-2 ${
          dark ? 'bg-transparent' : 'bg-[#1f4d82] text-white'
        }`}
      >
        <div className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-1 -skew-x-12 bg-rose-500" />
          <h3 className="text-xs font-semibold tracking-wide sm:text-[13px]">
            {title}
          </h3>
        </div>
        {badge && (
          <span className="text-[10px] font-medium text-sky-100/90">
            {badge}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5">{children}</div>
    </section>
  );
}

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: Array<{ id: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      className="grid rounded-full bg-slate-400/35 p-0.5 text-xs font-semibold"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={String(opt.id)}
            type="button"
            onClick={() => onChange(opt.id)}
            className={`rounded-full px-2 py-1.5 transition ${
              active
                ? 'bg-[#0b63f6] text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-950'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export const LauncherView: React.FC<LauncherViewProps> = ({
  categories,
  onOpenEditControls,
  onOpenComponents,
}) => {
  const [state, setState] = useState<LauncherState>(loadState);
  const [section, setSection] = useState<LauncherSection>('game');
  const [clock, setClock] = useState('18:00');
  const [toast, setToast] = useState<string | null>(null);
  const [modal, setModal] = useState<
    'hud' | 'guide' | 'play' | 'licenses' | 'about' | null
  >(null);
  const patchInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes(),
        ).padStart(2, '0')}`,
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 2400);
  };

  const getVersions = (id: string, fallback: string[]) => {
    const found = categories.find((c) => c.id === id);
    if (!found || found.archives.length === 0) return fallback;
    return found.archives.map((a) => a.version);
  };

  const turnipVersions = getVersions('turnip', ['24.1.0', '25.0.0', '26.0.3']);
  const dxvkVersions = getVersions('dxvk', ['1.7.2', '2.2', '2.3.1', '2.5.2', '2.6.1']);
  const box64Versions = getVersions('box64', ['0.3.5', '0.3.7', '0.4.5']);
  const totalArchives = useMemo(
    () => categories.reduce((sum, c) => sum + c.archives.length, 0),
    [categories],
  );

  const patchState = (patch: Partial<LauncherState>) =>
    setState((prev) => ({ ...prev, ...patch }));

  const applyPerfProfile = (profile: PerfProfile) => {
    if (profile === 'Kualitas') {
      patchState({
        profile,
        resolution: '720p',
        quality: 'Sedang',
        fpsLimit: 30,
        crowd: true,
        box64Preset: 'Intermediate',
      });
    } else if (profile === 'Seimbang') {
      // Sweet spot for Poco F1 (Snapdragon 845 / Adreno 630 / 6GB)
      patchState({
        profile,
        resolution: '720p',
        quality: 'Rendah',
        fpsLimit: 60,
        crowd: false,
        box64Preset: 'Intermediate',
        audioLatencyMs: 60,
      });
    } else {
      // Max stability & cool temps when throttling on SD845
      patchState({
        profile,
        resolution: '540p',
        quality: 'Rendah',
        fpsLimit: 60,
        crowd: false,
        autoResolution: true,
        box64Preset: 'Performance',
        audioLatencyMs: 90,
      });
    }
  };

  const applyPocoF1Recommended = () => {
    patchState({
      resolution: '720p',
      quality: 'Rendah',
      screenMode: '16:9',
      autoResolution: false,
      crowd: false,
      profile: 'Seimbang',
      fpsLimit: 60,
      hudEnabled: true,
      driverMode: 'turnip',
      turnipVersion: turnipVersions.includes('25.0.0')
        ? '25.0.0'
        : turnipVersions[0],
      dxvkVersion: dxvkVersions.includes('2.3.1')
        ? '2.3.1'
        : dxvkVersions[dxvkVersions.length - 1],
      box64Version: box64Versions.includes('0.3.7')
        ? '0.3.7'
        : box64Versions[box64Versions.length - 1],
      box64Preset: 'Intermediate',
      audioLatencyMs: 60,
    });
    showToast('Preset stabil Poco F1 (SD845 / Adreno 630 / 6GB) diterapkan');
  };

  const buildWinlatorConfig = () => {
    const res = RESOLUTION_MAP[state.resolution];
    return {
      targetDevice: 'Poco F1 (Snapdragon 845 / Adreno 630 / 6GB RAM)',
      profile: state.profile,
      screenSize: `${res.w}x${res.h}`,
      forceFullscreen: state.screenMode === 'Layar penuh',
      graphicsQuality: state.quality,
      crowdEnabled: state.crowd,
      fpsLimit: state.fpsLimit,
      autoResolution: state.autoResolution,
      graphicsDriver:
        state.driverMode === 'turnip'
          ? `turnip-${state.turnipVersion}`
          : state.driverMode === 'wined3d'
            ? 'wined3d'
            : 'system-adreno-630',
      dxWrapper:
        state.driverMode === 'wined3d'
          ? 'wined3d-7.8'
          : `dxvk-${state.dxvkVersion}`,
      box64Version: state.box64Version,
      box64Preset: state.box64Preset,
      audioDriver: 'ALSA',
      audioLatencyMs: state.audioLatencyMs,
      envVars: [
        'DXVK_STATE_CACHE=1',
        `DXVK_FRAME_RATE=${state.fpsLimit}`,
        'MESA_NO_ERROR=1',
        state.driverMode === 'turnip' ? 'TU_DEBUG=noconform' : '',
      ]
        .filter(Boolean)
        .join(' '),
      hud: state.hudEnabled ? state.hud : null,
      notes:
        'Untuk RAM 6GB: tutup aplikasi latar belakang sebelum bermain. Jika suhu naik di atas 43°C, turun ke 540p atau batas 30 FPS.',
    };
  };

  const downloadJson = (data: unknown, filename: string) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportConfig = () => {
    downloadJson(buildWinlatorConfig(), 'poco-f1-sd845-winlator-config.json');
    showToast('Config Winlator Poco F1 diekspor');
  };

  const exportBackup = () => {
    downloadJson(state, 'pes-native-launcher-backup.json');
    showToast('Backup pengaturan launcher disimpan');
  };

  const handlePatchSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    patchState({
      patches: [
        ...state.patches,
        {
          name: file.name,
          sizeLabel: `${sizeMb} MB`,
          installedAt: new Date().toLocaleTimeString(),
        },
      ],
    });
    showToast(`Patch "${file.name}" dicatat di daftar`);
  };

  const handleBackupImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Partial<LauncherState>;
      setState((prev) => ({
        ...prev,
        ...parsed,
        hud: { ...prev.hud, ...(parsed.hud || {}) },
      }));
      showToast('Backup pengaturan berhasil dimuat');
    } catch {
      showToast('File backup JSON tidak valid');
    }
  };

  const bg = BG_THEMES[state.bgTheme];
  const isSettings = section !== 'game';
  const activeDriverLabel =
    state.driverMode === 'turnip'
      ? 'Turnip'
      : state.driverMode === 'wined3d'
        ? 'WineD3D'
        : 'Sistem';

  const settingTabs: Array<{
    id: Exclude<LauncherSection, 'game'>;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'gambar', label: state.lang === 'id' ? 'Gambar' : 'Graphics', icon: <ImageIcon className="h-5 w-5" /> },
    { id: 'performa', label: state.lang === 'id' ? 'Performa' : 'Performance', icon: <Gauge className="h-5 w-5" /> },
    { id: 'kontrol', label: state.lang === 'id' ? 'Kontrol' : 'Controls', icon: <Gamepad2 className="h-5 w-5" /> },
    { id: 'patch', label: state.lang === 'id' ? 'Patch & Save' : 'Patches & Saves', icon: <Layers className="h-5 w-5" /> },
    { id: 'sistem', label: state.lang === 'id' ? 'Sistem' : 'System', icon: <Settings className="h-5 w-5" /> },
  ];

  const sectionTitle =
    section === 'game'
      ? 'Pes-native'
      : settingTabs.find((t) => t.id === section)?.label || '';

  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center overflow-y-auto bg-slate-900 p-2 sm:p-4">
      {/* Landscape Launcher Frame */}
      <div
        className="relative flex min-h-[540px] w-full max-w-[1120px] flex-col overflow-hidden rounded-xl border border-slate-700/80 shadow-2xl md:aspect-video md:min-h-0"
        style={{ background: bg.topBg }}
      >
        {/* Lower pitch backdrop */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%]"
          style={{
            background: `linear-gradient(180deg, ${bg.pitchTop} 0%, ${bg.pitchBottom} 100%)`,
          }}
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-white/35" />
          <div className="absolute top-0 left-1/2 h-24 w-44 -translate-x-1/2 rounded-b-full border-2 border-t-0 border-white/25" />
          <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white/20" />
        </div>

        {/* Stadium light dots */}
        <div className="pointer-events-none absolute top-1 left-12 hidden gap-1.5 opacity-60 sm:flex">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className="h-1.5 w-1.5 rounded-full bg-white" />
          ))}
        </div>
        <div className="pointer-events-none absolute top-1 right-28 hidden gap-1.5 opacity-60 sm:flex">
          {Array.from({ length: 5 }).map((_, i) => (
            <span key={i} className="h-1.5 w-1.5 rounded-full bg-white" />
          ))}
        </div>

        {/* Top Bar: Game / Pengaturan + utility icons */}
        <div className="relative z-10 flex items-center justify-between gap-3 px-5 pt-3">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setSection('game')}
              className={`slant-tab px-5 py-1 text-base font-semibold tracking-wide transition ${
                !isSettings
                  ? 'bg-[#e6edf5] text-[#153e75] shadow'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              Game
            </button>
            <button
              type="button"
              onClick={() => setSection(isSettings ? section : 'gambar')}
              className={`slant-tab px-5 py-1 text-base font-semibold tracking-wide transition ${
                isSettings
                  ? 'bg-[#e6edf5] text-[#153e75] shadow'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              {state.lang === 'id' ? 'Pengaturan' : 'Settings'}
            </button>
          </div>

          <div className="flex items-center gap-3 text-white">
            <button
              type="button"
              onClick={() =>
                patchState({ lang: state.lang === 'id' ? 'en' : 'id' })
              }
              title="Ganti bahasa"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#153e75] hover:bg-white"
            >
              <Globe className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={exportConfig}
              title="Ekspor config Poco F1"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white/90 hover:bg-white/15"
            >
              <FolderOpen className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setSection('sistem')}
              title="Sistem"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white/90 hover:bg-white/15"
            >
              <Settings className="h-5 w-5" />
            </button>
            <span className="ml-1 font-mono text-base font-medium tabular-nums">
              {clock}
            </span>
          </div>
        </div>

        {/* Icon Quick Row + Mini Retro TV Preview */}
        <div className="relative z-10 flex items-center justify-between gap-4 px-5 pt-3 pb-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSection('game')}
              className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/40 bg-white/95 p-1.5 shadow-md"
              title="Beranda"
            >
              <img
                src="/api/logo"
                alt="Winlator"
                className="h-full w-full object-contain"
              />
            </button>

            {settingTabs.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  title={item.label}
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl transition ${
                    active
                      ? 'bg-[#0b63f6] text-white ring-2 ring-white shadow-lg'
                      : 'bg-[#d8e3ee]/92 text-[#163a66] hover:bg-white'
                  }`}
                >
                  {item.icon}
                </button>
              );
            })}

            <button
              type="button"
              onClick={applyPocoF1Recommended}
              title="Preset Stabil Poco F1"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#d8e3ee]/92 text-[#163a66] transition hover:bg-white"
            >
              <Heart className="h-5 w-5" />
            </button>
          </div>

          {/* Mini Retro TV status display */}
          <div className="hidden items-center gap-2 rounded-xl border-2 border-slate-800 bg-slate-900 p-1.5 shadow-xl lg:flex">
            <div className="relative flex h-16 w-28 flex-col items-center justify-center overflow-hidden rounded-md bg-gradient-to-br from-emerald-700 via-emerald-800 to-slate-900 px-2 text-center">
              <div className="pointer-events-none absolute inset-1.5 rounded border border-white/25" />
              <div className="font-mono text-[10px] font-bold text-emerald-200">
                POCO F1 · SD845
              </div>
              <div className="mt-0.5 font-mono text-xs font-bold text-white">
                {state.resolution} · {state.fpsLimit} FPS
              </div>
              <div className="text-[9px] text-white/80">
                {activeDriverLabel} · 6GB
              </div>
            </div>
            <div className="flex flex-col items-center gap-1 pr-0.5">
              <span className="h-2 w-2 rounded-full border border-slate-500" />
              <span className="h-2 w-2 rounded-full border border-slate-500" />
              <span className="h-0.5 w-2.5 bg-slate-500" />
              <span className="h-0.5 w-2.5 bg-slate-500" />
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
            </div>
          </div>
        </div>

        {/* Subtitle */}
        <div className="relative z-10 flex items-center justify-between px-5 pb-2">
          <div className="flex items-baseline gap-2.5 text-white">
            <span className="text-base font-medium">{sectionTitle}</span>
            {section === 'game' && (
              <span className="text-xs text-sky-100/80">
                Mode Stabil Poco F1 (Snapdragon 845 · Adreno 630 · 6 GB)
              </span>
            )}
          </div>
          {toast && (
            <span className="rounded bg-emerald-600/90 px-2.5 py-0.5 text-xs font-medium text-white shadow">
              {toast}
            </span>
          )}
        </div>

        {/* Content body */}
        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto px-5 pb-5">
          {section === 'game' && (
            <div className="grid h-full grid-cols-1 gap-3 md:grid-cols-12">
              {/* Left dark card: title + summary + MAIN */}
              <SectionCard
                title="Profil Utama"
                dark
                className="md:col-span-3"
              >
                <div className="flex flex-1 flex-col justify-between gap-4">
                  <div className="mt-2">
                    <div className="text-2xl font-extrabold tracking-tight text-white">
                      PES<span className="text-rose-500">NATIVE</span>
                    </div>
                    <div className="text-[11px] tracking-[0.2em] text-sky-200/80 uppercase">
                      ARM64 Launcher
                    </div>
                    <p className="mt-4 text-xs leading-relaxed text-sky-100/90">
                      {state.resolution} · {state.fpsLimit} FPS · Profil{' '}
                      {state.profile}
                      <br />
                      Kualitas {state.quality} ·{' '}
                      {state.crowd ? 'Penonton aktif' : 'Penonton mati'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModal('play')}
                    className="w-full rounded-full bg-[#e11d38] py-2.5 text-sm font-bold tracking-wider text-white shadow-lg transition hover:bg-[#c81830]"
                  >
                    MAIN
                  </button>
                </div>
              </SectionCard>

              {/* Second card: Performa ring gauges */}
              <SectionCard title="Performa" className="md:col-span-2">
                <div className="flex flex-1 flex-col items-center justify-center gap-4">
                  <RingGauge
                    value={state.resolution}
                    label="Resolusi"
                    percent={
                      state.resolution === '540p'
                        ? 0.45
                        : state.resolution === '720p'
                          ? 0.65
                          : state.resolution === '900p'
                            ? 0.85
                            : 1
                    }
                  />
                  <RingGauge
                    value={String(state.fpsLimit)}
                    label="FPS"
                    percent={state.fpsLimit === 60 ? 1 : 0.55}
                  />
                  <RingGauge
                    value={activeDriverLabel}
                    label="Render"
                    percent={0.8}
                  />
                </div>
              </SectionCard>

              {/* Center featured card: Poco F1 SD845 Preset */}
              <div className="flex flex-col justify-between overflow-hidden rounded-xl border-2 border-lime-400 bg-slate-950/92 p-4 text-white shadow-xl md:col-span-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-lime-300">
                    <Cpu className="h-4 w-4" />
                    Rekomendasi Poco F1 · 6 GB RAM
                  </div>
                  <h3 className="mt-1.5 text-lg font-bold tracking-tight">
                    Snapdragon 845 + Adreno 630
                  </h3>
                  <ul className="mt-3 space-y-1.5 text-xs text-slate-200">
                    <li>• Resolusi aman: 720p (atau 540p saat panas)</li>
                    <li>• Driver: Turnip {state.turnipVersion} + DXVK {state.dxvkVersion}</li>
                    <li>• Box64: {state.box64Version} ({state.box64Preset})</li>
                    <li>• Penonton: Mati (hemat VRAM &amp; stabil 60 FPS)</li>
                    <li>• Audio ALSA: {state.audioLatencyMs} ms (anti kresek)</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={applyPocoF1Recommended}
                  className="mt-4 w-full rounded-full bg-lime-400 py-2.5 text-xs font-extrabold tracking-wide text-slate-950 shadow transition hover:bg-lime-300"
                >
                  TERAPKAN PRESET SD845
                </button>
              </div>

              {/* Right stacked cards */}
              <div className="flex flex-col gap-3 md:col-span-3">
                <SectionCard title="Komponen Repo" className="flex-1">
                  <div className="flex flex-1 flex-col justify-between gap-2 text-xs">
                    <div className="space-y-1 text-slate-700">
                      <div className="font-semibold text-slate-900">
                        {totalArchives} arsip .tzst siap pakai
                      </div>
                      <div>Box64, DXVK, Turnip, VKD3D, WineD3D</div>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenComponents}
                      className="w-full rounded-full bg-[#244c7a] py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                    >
                      Lihat Komponen
                    </button>
                  </div>
                </SectionCard>

                <SectionCard title="Config Winlator" className="flex-1">
                  <div className="flex flex-1 flex-col justify-between gap-2 text-xs">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <div>
                        <div className="font-semibold text-slate-900">
                          Siap diekspor
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Preset SD845 · Adreno 630
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={exportConfig}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#244c7a] py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Ekspor Config
                    </button>
                  </div>
                </SectionCard>
              </div>
            </div>
          )}

          {section === 'gambar' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-6">
              <SectionCard
                title="Resolusi game"
                badge="Disarankan: 720p"
                className="md:col-span-3"
              >
                <Segmented<ResolutionId>
                  options={[
                    { id: '540p', label: '540p' },
                    { id: '720p', label: '720p' },
                    { id: '900p', label: '900p' },
                    { id: '1080p', label: '1080p' },
                  ]}
                  value={state.resolution}
                  onChange={(v) => patchState({ resolution: v })}
                />
                <p className="mt-2.5 text-xs text-slate-600">
                  {state.resolution === '540p'
                    ? 'Paling ringan & dingin untuk sesi panjang di Poco F1.'
                    : state.resolution === '720p'
                      ? 'Seimbang antara ketajaman dan stabilitas di SD845.'
                      : 'Lebih tajam, namun berpotensi menurunkan FPS & menaikkan suhu.'}
                </p>
              </SectionCard>

              <SectionCard
                title="Kualitas grafis"
                badge="Disarankan: Rendah"
                className="md:col-span-3"
              >
                <Segmented<GraphicsQuality>
                  options={[
                    { id: 'Rendah', label: 'Rendah' },
                    { id: 'Sedang', label: 'Sedang' },
                    { id: 'Tinggi', label: 'Tinggi' },
                  ]}
                  value={state.quality}
                  onChange={(v) => patchState({ quality: v })}
                />
                <p className="mt-2.5 text-xs text-slate-600">
                  {state.quality === 'Rendah'
                    ? 'Paling ringan, efek lebih sedikit — stabil di Adreno 630.'
                    : state.quality === 'Sedang'
                      ? 'Visual lebih halus; disarankan kunci di 30 FPS.'
                      : 'Berat untuk RAM 6GB; rawan throttling.'}
                </p>
              </SectionCard>

              <SectionCard title="Layar" className="md:col-span-2">
                <Segmented<ScreenMode>
                  options={[
                    { id: '16:9', label: '16:9' },
                    { id: 'Layar penuh', label: 'Layar penuh' },
                  ]}
                  value={state.screenMode}
                  onChange={(v) => patchState({ screenMode: v })}
                />
                <p className="mt-2.5 text-xs text-slate-600">
                  Rasio asli 16:9 atau paksa layar penuh (18.7:9 di Poco F1).
                </p>
              </SectionCard>

              <SectionCard title="Resolusi otomatis" className="md:col-span-2">
                <Segmented<'aktif' | 'mati'>
                  options={[
                    { id: 'aktif', label: 'Aktif' },
                    { id: 'mati', label: 'Mati' },
                  ]}
                  value={state.autoResolution ? 'aktif' : 'mati'}
                  onChange={(v) => patchState({ autoResolution: v === 'aktif' })}
                />
                <p className="mt-2.5 text-xs text-slate-600">
                  {state.autoResolution
                    ? 'Turun otomatis saat FPS drop karena suhu naik.'
                    : 'Selalu terkunci di resolusi pilihan.'}
                </p>
              </SectionCard>

              <SectionCard title="Penonton" className="md:col-span-2">
                <Segmented<'aktif' | 'mati'>
                  options={[
                    { id: 'aktif', label: 'Aktif' },
                    { id: 'mati', label: 'Mati' },
                  ]}
                  value={state.crowd ? 'aktif' : 'mati'}
                  onChange={(v) => patchState({ crowd: v === 'aktif' })}
                />
                <p className="mt-2.5 text-xs text-slate-600">
                  {state.crowd
                    ? 'Tribun penuh (beban GPU lebih tinggi).'
                    : 'Tribun kosong — menambah stabilitas FPS di SD845.'}
                </p>
              </SectionCard>
            </div>
          )}

          {section === 'performa' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <SectionCard title="Profil">
                <Segmented<PerfProfile>
                  options={[
                    { id: 'Kualitas', label: 'Kualitas' },
                    { id: 'Seimbang', label: 'Seimbang' },
                    { id: 'Performa', label: 'Performa' },
                  ]}
                  value={state.profile}
                  onChange={applyPerfProfile}
                />
                <p className="mt-2.5 text-xs text-slate-600">
                  {state.resolution}, kualitas {state.quality}, {state.fpsLimit}{' '}
                  FPS, Box64 {state.box64Preset}.
                </p>
              </SectionCard>

              <SectionCard title="Batas FPS">
                <Segmented<'30' | '60'>
                  options={[
                    { id: '30', label: '30' },
                    { id: '60', label: '60' },
                  ]}
                  value={String(state.fpsLimit) as '30' | '60'}
                  onChange={(v) => patchState({ fpsLimit: Number(v) as 30 | 60 })}
                />
                <p className="mt-2.5 text-xs text-slate-600">
                  {state.fpsLimit === 60
                    ? 'Paling mulus. Disarankan pakai kipas / suhu ruangan sejuk.'
                    : 'Paling dingin & stabil untuk bermain lama tanpa drop.'}
                </p>
              </SectionCard>

              <SectionCard title="HUD performa">
                <Segmented<'aktif' | 'mati'>
                  options={[
                    { id: 'aktif', label: 'Aktif' },
                    { id: 'mati', label: 'Mati' },
                  ]}
                  value={state.hudEnabled ? 'aktif' : 'mati'}
                  onChange={(v) => patchState({ hudEnabled: v === 'aktif' })}
                />
                <p className="mt-2.5 text-xs text-slate-600">
                  Menampilkan metrik aktif:{' '}
                  {[
                    state.hud.fps && 'FPS',
                    state.hud.gpu && 'GPU',
                    state.hud.cpu && 'CPU',
                    state.hud.ram && 'RAM',
                    state.hud.temp && 'Suhu',
                  ]
                    .filter(Boolean)
                    .join(', ') || 'Tidak ada'}
                  .
                </p>
              </SectionCard>

              <SectionCard title="Edit HUD">
                <p className="text-xs text-slate-600">
                  Pilih indikator selain FPS (GPU, CPU, memori, suhu) dan posisi
                  di layar.
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setModal('hud')}
                    className="rounded-full bg-[#244c7a] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Edit
                  </button>
                </div>
              </SectionCard>
            </div>
          )}

          {section === 'kontrol' && (
            <div className="flex flex-col gap-3">
              <SectionCard title="Edit kontrol">
                <p className="text-xs text-slate-600">
                  Gaya tombol (Mobile/Xbox/PlayStation), posisi, ukuran,
                  transparansi, analog, pintasan, warna tema, dan getaran.
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={onOpenEditControls}
                    className="rounded-full bg-[#244c7a] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Edit
                  </button>
                </div>
              </SectionCard>

              <SectionCard title="Panduan dan controller">
                <p className="text-xs text-slate-600">
                  Bluetooth atau USB: mendukung hingga 4 controller. Lihat daftar
                  pemetaan tombol &amp; tips stabilitas.
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setModal('guide')}
                    className="rounded-full bg-[#244c7a] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Lihat panduan
                  </button>
                </div>
              </SectionCard>
            </div>
          )}

          {section === 'patch' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <SectionCard title="Instal patch">
                <p className="text-xs text-slate-600">
                  Catat arsip patch lokal (`.zip`) untuk referensi susunan
                  container di Android.
                </p>
                <input
                  ref={patchInputRef}
                  type="file"
                  accept=".zip,.7z"
                  onChange={handlePatchSelect}
                  className="hidden"
                />
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => patchInputRef.current?.click()}
                    className="rounded-full bg-[#0b63f6] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0953cc]"
                  >
                    Pilih .zip
                  </button>
                  <button
                    type="button"
                    onClick={() => patchInputRef.current?.click()}
                    className="rounded-full bg-[#244c7a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Pilih arsip
                  </button>
                </div>
              </SectionCard>

              <SectionCard title="Terinstal">
                {state.patches.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    Belum ada patch yang ditambahkan ke daftar.
                  </p>
                ) : (
                  <ul className="space-y-1.5 text-xs">
                    {state.patches.map((p, i) => (
                      <li
                        key={`${p.name}-${i}`}
                        className="flex items-center justify-between rounded bg-white/60 px-2.5 py-1"
                      >
                        <span className="truncate font-medium text-slate-900">
                          {p.name}
                        </span>
                        <span className="ml-2 shrink-0 font-mono text-[10px] text-slate-600">
                          {p.sizeLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>

              <SectionCard title="Backup konfigurasi">
                <p className="text-xs text-slate-600">
                  Ekspor atau impor seluruh pengaturan launcher (JSON) agar aman
                  saat pindah perangkat atau instal ulang.
                </p>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleBackupImport}
                  className="hidden"
                />
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={exportBackup}
                    className="rounded-full bg-[#0b63f6] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0953cc]"
                  >
                    Ekspor
                  </button>
                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="rounded-full bg-[#244c7a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Impor
                  </button>
                </div>
              </SectionCard>

              <SectionCard title="Catatan kompatibilitas">
                <p className="text-xs leading-relaxed text-slate-600">
                  Untuk RAM 6GB di Poco F1, hindari memasang tekstur HD berat
                  secara bersamaan karena meningkatkan penggunaan memori. Selalu
                  simpan salinan cadangan sebelum mengubah file.
                </p>
              </SectionCard>
            </div>
          )}

          {section === 'sistem' && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <SectionCard title="Driver video" className="md:col-span-4">
                <p className="text-xs text-slate-700">
                  {state.driverMode === 'turnip'
                    ? `Turnip ${state.turnipVersion} + DXVK ${state.dxvkVersion}`
                    : state.driverMode === 'wined3d'
                      ? 'WineD3D (OpenGL fallback)'
                      : 'Driver Sistem'}
                  <br />
                  <span className="text-slate-600">GPU: Adreno (TM) 630</span>
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      patchState({
                        driverMode:
                          state.driverMode === 'turnip'
                            ? 'sistem'
                            : state.driverMode === 'sistem'
                              ? 'wined3d'
                              : 'turnip',
                      })
                    }
                    className="rounded-full bg-[#244c7a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Ganti
                  </button>
                  <select
                    value={state.dxvkVersion}
                    onChange={(e) => patchState({ dxvkVersion: e.target.value })}
                    className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-mono text-slate-800"
                  >
                    {dxvkVersions.map((v) => (
                      <option key={v} value={v}>
                        DXVK {v}
                      </option>
                    ))}
                  </select>
                </div>
              </SectionCard>

              <SectionCard title="Lingkungan Windows" className="md:col-span-4">
                <p className="text-xs leading-relaxed text-slate-700">
                  Box64{' '}
                  <strong className="font-mono">{state.box64Version}</strong> (
                  {state.box64Preset}) · {totalArchives} arsip `.tzst` tersedia
                  di repo.
                </p>
                <div className="mt-2.5">
                  <select
                    value={state.box64Preset}
                    onChange={(e) =>
                      patchState({
                        box64Preset: e.target.value as LauncherState['box64Preset'],
                      })
                    }
                    className="rounded-full border border-slate-300 bg-white px-3 py-1 text-[11px] font-medium text-slate-800"
                  >
                    <option value="Stability">Box64: Stability</option>
                    <option value="Intermediate">Box64: Intermediate</option>
                    <option value="Performance">Box64: Performance</option>
                  </select>
                </div>
              </SectionCard>

              <SectionCard title="Latar launcher" className="md:col-span-4">
                <p className="text-xs text-slate-700">
                  {bg.name}
                  <br />
                  <span className="text-slate-600">{bg.desc}</span>
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      const keys = Object.keys(BG_THEMES) as BgThemeId[];
                      const idx = keys.indexOf(state.bgTheme);
                      patchState({ bgTheme: keys[(idx + 1) % keys.length] });
                    }}
                    className="rounded-full bg-[#244c7a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Ganti
                  </button>
                </div>
              </SectionCard>

              <SectionCard title="Bahasa" className="md:col-span-3">
                <p className="text-xs text-slate-700">
                  {state.lang === 'id' ? 'Bahasa Indonesia' : 'English'}
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() =>
                      patchState({ lang: state.lang === 'id' ? 'en' : 'id' })
                    }
                    className="rounded-full bg-[#244c7a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Ganti
                  </button>
                </div>
              </SectionCard>

              <SectionCard title="Catatan (log)" className="md:col-span-3">
                <p className="text-xs text-slate-600">
                  Unduh ringkasan config JSON untuk cek masalah.
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={exportConfig}
                    className="rounded-full bg-[#244c7a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Simpan log
                  </button>
                </div>
              </SectionCard>

              <SectionCard title="Lisensi" className="md:col-span-3">
                <p className="text-xs text-slate-600">
                  Proyek open source Winlator, Box64, DXVK, Turnip.
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setModal('licenses')}
                    className="rounded-full bg-[#244c7a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Lihat
                  </button>
                </div>
              </SectionCard>

              <SectionCard title="Tentang" className="md:col-span-3">
                <p className="text-xs text-slate-700">
                  Pes-native Workbench
                  <br />
                  <span className="text-slate-600">Target: arm64-v8a</span>
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setModal('about')}
                    className="rounded-full bg-[#244c7a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                  >
                    Detail
                  </button>
                </div>
              </SectionCard>
            </div>
          )}
        </div>

        {/* Modals */}
        {modal && (
          <div
            className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
            onClick={() => setModal(null)}
          >
            <div
              className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between bg-[#1f4d82] px-4 py-2.5 text-white">
                <span className="text-sm font-semibold">
                  {modal === 'hud'
                    ? 'Edit HUD Performa'
                    : modal === 'guide'
                      ? 'Panduan Controller'
                      : modal === 'play'
                        ? 'Ringkasan Config Siap Pakai (Poco F1)'
                        : modal === 'licenses'
                          ? 'Lisensi Open Source'
                          : 'Tentang Pes-native Launcher'}
                </span>
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="rounded p-0.5 hover:bg-white/15"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="space-y-3 p-4 text-xs">
                {modal === 'hud' && (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      {(['fps', 'gpu', 'cpu', 'ram', 'temp'] as const).map(
                        (k) => (
                          <label
                            key={k}
                            className="flex items-center gap-2 rounded border border-slate-200 px-3 py-2"
                          >
                            <input
                              type="checkbox"
                              checked={state.hud[k]}
                              onChange={(e) =>
                                patchState({
                                  hud: { ...state.hud, [k]: e.target.checked },
                                })
                              }
                              className="accent-[#0b63f6]"
                            />
                            <span className="font-medium uppercase">{k}</span>
                          </label>
                        ),
                      )}
                    </div>
                    <Segmented<'kiri-atas' | 'kanan-atas'>
                      options={[
                        { id: 'kiri-atas', label: 'Kiri Atas' },
                        { id: 'kanan-atas', label: 'Kanan Atas' },
                      ]}
                      value={state.hud.position}
                      onChange={(pos) =>
                        patchState({ hud: { ...state.hud, position: pos } })
                      }
                    />
                  </>
                )}

                {modal === 'guide' && (
                  <ul className="space-y-1.5 leading-relaxed text-slate-700">
                    <li>• <strong>LS / D-Pad</strong>: Gerak pemain</li>
                    <li>• <strong>RS (Flick)</strong>: Trik / kontrol manual</li>
                    <li>• <strong>X / □ (Tembak)</strong>: Tendang / Pressing ke-2</li>
                    <li>• <strong>B / ○ (Crossing)</strong>: Umpan lambung / Tekel</li>
                    <li>• <strong>Y / △ (Terobosan)</strong>: Umpan terobosan / Kiper</li>
                    <li>• <strong>A / × (Operan)</strong>: Operan pendek / Pressing</li>
                    <li>• <strong>LT/LB &amp; RT/RB</strong>: Manual, Ganti, Giring, Sprint</li>
                  </ul>
                )}

                {modal === 'play' && (
                  <>
                    <p className="text-slate-600">
                      Eksekusi game Windows dilakukan di APK Android
                      (`arm64-v8a`). Ekspor JSON ini atau buka tab{' '}
                      <strong>Edit Kontrol</strong> untuk menguji tata letak
                      tombol.
                    </p>
                    <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[10px] text-sky-200">
                      {JSON.stringify(buildWinlatorConfig(), null, 2)}
                    </pre>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={exportConfig}
                        className="flex-1 rounded-full bg-[#0b63f6] py-2 text-xs font-semibold text-white hover:bg-[#0953cc]"
                      >
                        Ekspor JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setModal(null);
                          onOpenEditControls();
                        }}
                        className="flex-1 rounded-full bg-[#244c7a] py-2 text-xs font-semibold text-white hover:bg-[#1a3c63]"
                      >
                        Buka Edit Kontrol
                      </button>
                    </div>
                  </>
                )}

                {modal === 'licenses' && (
                  <p className="leading-relaxed text-slate-700">
                    Berdasarkan Winlator, Box86/Box64 (ptitSeb), Wine, Mesa
                    Turnip/Freedreno, DXVK, VKD3D-Proton, dan GLIBC patches.
                    Seluruh antarmuka launcher ini dibuat ulang secara mandiri.
                  </p>
                )}

                {modal === 'about' && (
                  <p className="leading-relaxed text-slate-700">
                    Launcher preview &amp; generator konfigurasi Winlator untuk{' '}
                    <strong>Poco F1 (Snapdragon 845 · Adreno 630 · 6 GB)</strong>.
                    Untuk membuat APK `arm64-v8a`, jalankan workflow GitHub
                    Actions di `.github/workflows/build-arm64-apk.yml`.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
