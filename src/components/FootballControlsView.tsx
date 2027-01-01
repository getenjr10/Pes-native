import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Gamepad2,
  Move,
  Pause,
  Play,
  SlidersHorizontal,
} from 'lucide-react';

type EditTab = 'semua' | 'satu' | 'pintasan';
type PadStyle = 'mobile' | 'xbox' | 'playstation';
type VibrationMode = 'semua' | 'game' | 'sentuh' | 'mati';
type ThemeId = 'emerald' | 'ocean' | 'crimson' | 'amber' | 'violet';

interface PadControlItem {
  id: string;
  kind: 'shoulder' | 'action' | 'stick' | 'dpad' | 'utility';
  x: number; // 0..1
  y: number; // 0..1
  scale: number;
  label: string;
  subLabel?: string;
  xboxBadge?: string;
  psBadge?: string;
  actionColor?: 'blue' | 'red' | 'yellow' | 'green';
  binding: string;
  subBinding?: string;
  visible: boolean;
}

interface PadLayoutState {
  controls: PadControlItem[];
  opacity: number; // 20..100
  globalScale: number; // 60..140
  padStyle: PadStyle;
  vibration: VibrationMode;
  theme: ThemeId;
}

const STORAGE_KEY = 'winlator_pes_pad_layout_v1';

const THEMES: Record<
  ThemeId,
  {
    name: string;
    pitchBg: string;
    ringColor: string;
    ringGlow: string;
    accentBg: string;
    accentText: string;
    headerBg: string;
    headerTick: string;
    panelBg: string;
  }
> = {
  ocean: {
    name: 'Biru Laut',
    pitchBg: 'radial-gradient(circle at 50% 45%, #1e3a5f 0%, #0f172a 100%)',
    ringColor: '#38bdf8',
    ringGlow: '0 0 18px rgba(56, 189, 248, 0.45)',
    accentBg: '#0284c7',
    accentText: '#ffffff',
    headerBg: '#1e3a5f',
    headerTick: '#f43f5e',
    panelBg: 'rgba(226, 236, 246, 0.94)',
  },
  emerald: {
    name: 'Hijau Lapangan',
    pitchBg: 'radial-gradient(circle at 50% 45%, #3f6a2e 0%, #2c4e1f 100%)',
    ringColor: '#38f2e6',
    ringGlow: '0 0 18px rgba(56, 242, 230, 0.5)',
    accentBg: '#0f62fe',
    accentText: '#ffffff',
    headerBg: '#1b4980',
    headerTick: '#ef4444',
    panelBg: 'rgba(218, 227, 237, 0.94)',
  },
  crimson: {
    name: 'Merah Gelap',
    pitchBg: 'radial-gradient(circle at 50% 45%, #3f1d28 0%, #170f14 100%)',
    ringColor: '#fb7185',
    ringGlow: '0 0 18px rgba(251, 113, 133, 0.45)',
    accentBg: '#e11d48',
    accentText: '#ffffff',
    headerBg: '#4c1d2b',
    headerTick: '#fbbf24',
    panelBg: 'rgba(241, 232, 235, 0.94)',
  },
  amber: {
    name: 'Emas Navy',
    pitchBg: 'radial-gradient(circle at 50% 45%, #24304a 0%, #101624 100%)',
    ringColor: '#fbbf24',
    ringGlow: '0 0 18px rgba(251, 191, 36, 0.42)',
    accentBg: '#d97706',
    accentText: '#ffffff',
    headerBg: '#1e293b',
    headerTick: '#fbbf24',
    panelBg: 'rgba(241, 238, 230, 0.94)',
  },
  violet: {
    name: 'Ungu Modern',
    pitchBg: 'radial-gradient(circle at 50% 45%, #2e204e 0%, #130f24 100%)',
    ringColor: '#c084fc',
    ringGlow: '0 0 18px rgba(192, 132, 252, 0.45)',
    accentBg: '#7c3aed',
    accentText: '#ffffff',
    headerBg: '#3b2466',
    headerTick: '#38bdf8',
    panelBg: 'rgba(235, 231, 245, 0.94)',
  },
};

const ACTION_COLORS: Record<
  NonNullable<PadControlItem['actionColor']>,
  { ring: string; fill: string; glow: string }
> = {
  blue: {
    ring: '#38bdf8',
    fill: 'rgba(14, 116, 184, 0.55)',
    glow: '0 0 20px rgba(56, 189, 248, 0.55)',
  },
  red: {
    ring: '#f87171',
    fill: 'rgba(185, 28, 28, 0.55)',
    glow: '0 0 20px rgba(248, 113, 113, 0.55)',
  },
  yellow: {
    ring: '#facc15',
    fill: 'rgba(161, 134, 12, 0.55)',
    glow: '0 0 20px rgba(250, 204, 21, 0.5)',
  },
  green: {
    ring: '#4ade80',
    fill: 'rgba(21, 128, 61, 0.55)',
    glow: '0 0 20px rgba(74, 222, 128, 0.55)',
  },
};

const DEFAULT_CONTROLS: PadControlItem[] = [
  {
    id: 'lt',
    kind: 'shoulder',
    x: 0.085,
    y: 0.165,
    scale: 1,
    label: 'Manual',
    xboxBadge: 'LT',
    psBadge: 'L2',
    binding: 'KEY_Q',
    visible: true,
  },
  {
    id: 'lb',
    kind: 'shoulder',
    x: 0.085,
    y: 0.305,
    scale: 1,
    label: 'Ganti',
    xboxBadge: 'LB',
    psBadge: 'L1',
    binding: 'KEY_L',
    visible: true,
  },
  {
    id: 'rt',
    kind: 'shoulder',
    x: 0.94,
    y: 0.165,
    scale: 1,
    label: 'Giring',
    xboxBadge: 'RT',
    psBadge: 'R2',
    binding: 'KEY_C',
    visible: true,
  },
  {
    id: 'rb',
    kind: 'shoulder',
    x: 0.94,
    y: 0.305,
    scale: 1,
    label: 'Sprint',
    xboxBadge: 'RB',
    psBadge: 'R1',
    binding: 'KEY_E',
    visible: true,
  },
  {
    id: 'dpad',
    kind: 'dpad',
    x: 0.115,
    y: 0.64,
    scale: 1,
    label: 'D-Pad',
    binding: 'KEY_W',
    visible: true,
  },
  {
    id: 'ls',
    kind: 'stick',
    x: 0.115,
    y: 0.865,
    scale: 1,
    label: 'LS',
    xboxBadge: 'LS',
    psBadge: 'L3',
    binding: 'KEY_UP',
    visible: true,
  },
  {
    id: 'rs',
    kind: 'stick',
    x: 0.665,
    y: 0.865,
    scale: 0.92,
    label: 'RS',
    subLabel: 'Flick',
    xboxBadge: 'RS',
    psBadge: 'R3',
    binding: 'KEY_I',
    visible: true,
  },
  {
    id: 'btn_x',
    kind: 'action',
    x: 0.815,
    y: 0.64,
    scale: 1,
    label: 'Tembak',
    subLabel: 'Pressing ke-2',
    xboxBadge: 'X',
    psBadge: '□',
    actionColor: 'blue',
    binding: 'KEY_A',
    subBinding: 'KEY_S',
    visible: true,
  },
  {
    id: 'btn_b',
    kind: 'action',
    x: 0.93,
    y: 0.66,
    scale: 1,
    label: 'Crossing',
    subLabel: 'Tekel',
    xboxBadge: 'B',
    psBadge: '○',
    actionColor: 'red',
    binding: 'KEY_D',
    visible: true,
  },
  {
    id: 'btn_y',
    kind: 'action',
    x: 0.795,
    y: 0.86,
    scale: 1,
    label: 'Terobosan',
    subLabel: 'Kiper',
    xboxBadge: 'Y',
    psBadge: '△',
    actionColor: 'yellow',
    binding: 'KEY_W',
    visible: true,
  },
  {
    id: 'btn_a',
    kind: 'action',
    x: 0.925,
    y: 0.86,
    scale: 1,
    label: 'Operan',
    subLabel: 'Pressing',
    xboxBadge: 'A',
    psBadge: '×',
    actionColor: 'green',
    binding: 'KEY_X',
    visible: true,
  },
  {
    id: 'util_swap',
    kind: 'utility',
    x: 0.7,
    y: 0.085,
    scale: 0.92,
    label: 'Swap',
    binding: 'KEY_TAB',
    visible: true,
  },
  {
    id: 'util_play',
    kind: 'utility',
    x: 0.785,
    y: 0.085,
    scale: 0.92,
    label: 'Play',
    binding: 'KEY_ENTER',
    visible: true,
  },
  {
    id: 'util_pause',
    kind: 'utility',
    x: 0.855,
    y: 0.085,
    scale: 0.92,
    label: 'Pause',
    binding: 'KEY_ESC',
    visible: true,
  },
];

const DEFAULT_STATE: PadLayoutState = {
  controls: DEFAULT_CONTROLS,
  opacity: 75,
  globalScale: 100,
  padStyle: 'xbox',
  vibration: 'game',
  theme: 'ocean',
};

function loadSavedState(): PadLayoutState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PadLayoutState>;
    if (!Array.isArray(parsed.controls) || parsed.controls.length === 0) {
      return DEFAULT_STATE;
    }
    return {
      controls: parsed.controls,
      opacity:
        typeof parsed.opacity === 'number' ? parsed.opacity : DEFAULT_STATE.opacity,
      globalScale:
        typeof parsed.globalScale === 'number'
          ? parsed.globalScale
          : DEFAULT_STATE.globalScale,
      padStyle: parsed.padStyle || DEFAULT_STATE.padStyle,
      vibration: parsed.vibration || DEFAULT_STATE.vibration,
      theme:
        parsed.theme && parsed.theme in THEMES
          ? parsed.theme
          : DEFAULT_STATE.theme,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export const FootballControlsView: React.FC = () => {
  const [savedState, setSavedState] = useState<PadLayoutState>(loadSavedState);
  const [draft, setDraft] = useState<PadLayoutState>(savedState);
  const [panelOpen, setPanelOpen] = useState(true);
  const [editTab, setEditTab] = useState<EditTab>('semua');
  const [selectedId, setSelectedId] = useState<string>('btn_x');
  const [interactMode, setInteractMode] = useState<'drag' | 'test'>('drag');
  const [pressedIds, setPressedIds] = useState<Set<string>>(new Set());
  const [lastEvent, setLastEvent] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);
  const [stickOffset, setStickOffset] = useState<
    Record<string, { dx: number; dy: number }>
  >({});

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: string;
    kind: 'move' | 'stick';
    startX: number;
    startY: number;
    rectLeft: number;
    rectTop: number;
    rectW: number;
    rectH: number;
  } | null>(null);

  const theme = THEMES[draft.theme];

  const triggerToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? null : c)), 2000);
  };

  const triggerHaptic = (source: 'game' | 'sentuh') => {
    if (draft.vibration === 'mati') return;
    if (draft.vibration === 'game' && source !== 'game') return;
    if (draft.vibration === 'sentuh' && source !== 'sentuh') return;
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(14);
      }
    } catch {
      // ignore unsupported browsers
    }
  };

  const selectedControl = useMemo(
    () => draft.controls.find((c) => c.id === selectedId) || null,
    [draft.controls, selectedId],
  );

  const updateControl = (id: string, patch: Partial<PadControlItem>) => {
    setDraft((prev) => ({
      ...prev,
      controls: prev.controls.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  const handleSave = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // ignore
    }
    setSavedState(draft);
    triggerToast('Tata letak kontrol disimpan');
  };

  const handleCancel = () => {
    setDraft(savedState);
    triggerToast('Perubahan dibatalkan');
  };

  const handleReset = () => {
    const fresh: PadLayoutState = {
      ...DEFAULT_STATE,
      theme: draft.theme,
    };
    setDraft(fresh);
    triggerToast('Posisi & ukuran dikembalikan ke awal');
  };

  const exportIcp = () => {
    const elements = draft.controls
      .filter((c) => c.visible)
      .map((c) => ({
        type:
          c.kind === 'stick'
            ? 'STICK'
            : c.kind === 'dpad'
              ? 'D_PAD'
              : 'BUTTON',
        shape: 'CIRCLE',
        bindings:
          c.kind === 'stick'
            ? ['KEY_W', 'KEY_D', 'KEY_S', 'KEY_A']
            : c.kind === 'dpad'
              ? ['KEY_UP', 'KEY_RIGHT', 'KEY_DOWN', 'KEY_LEFT']
              : [c.binding || 'NONE', 'NONE', 'NONE', 'NONE'],
        scale: Number(((c.scale * draft.globalScale) / 100).toFixed(2)),
        x: Number(c.x.toFixed(4)),
        y: Number(c.y.toFixed(4)),
        toggleSwitch: false,
        text: c.label.slice(0, 12),
        iconId: 0,
      }));
    const payload = {
      id: 99,
      name: 'Custom Football Layout',
      cursorSpeed: 1,
      elements,
    };
    const blob = new Blob([JSON.stringify(payload)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Custom Football Layout.icp';
    a.click();
    URL.revokeObjectURL(url);
    triggerToast('File .icp diekspor');
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const st = dragRef.current;
      if (!st) return;
      if (st.kind === 'move') {
        const nx = Math.max(0.04, Math.min(0.96, (e.clientX - st.rectLeft) / st.rectW));
        const ny = Math.max(0.06, Math.min(0.94, (e.clientY - st.rectTop) / st.rectH));
        setDraft((prev) => ({
          ...prev,
          controls: prev.controls.map((c) =>
            c.id === st.id ? { ...c, x: nx, y: ny } : c,
          ),
        }));
      } else {
        const maxR = 20;
        const dx = e.clientX - st.startX;
        const dy = e.clientY - st.startY;
        const d = Math.hypot(dx, dy);
        setStickOffset((prev) => ({
          ...prev,
          [st.id]: {
            dx: d > maxR ? (dx / d) * maxR : dx,
            dy: d > maxR ? (dy / d) * maxR : dy,
          },
        }));
      }
    };

    const onUp = () => {
      const st = dragRef.current;
      if (!st) return;
      if (st.kind === 'stick') {
        setStickOffset((prev) => {
          const next = { ...prev };
          delete next[st.id];
          return next;
        });
      }
      setPressedIds((prev) => {
        const next = new Set(prev);
        next.delete(st.id);
        return next;
      });
      dragRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  const getBadge = (c: PadControlItem) => {
    if (draft.padStyle === 'mobile') return null;
    return draft.padStyle === 'xbox' ? c.xboxBadge : c.psBadge;
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-slate-100">
      {/* Top toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-2.5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => setInteractMode('drag')}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition ${
                interactMode === 'drag'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Move className="h-3 w-3" />
              Geser &amp; Edit
            </button>
            <button
              type="button"
              onClick={() => setInteractMode('test')}
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition ${
                interactMode === 'test'
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Gamepad2 className="h-3 w-3" />
              Uji Tombol
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span>Tema:</span>
            {(Object.keys(THEMES) as ThemeId[]).map((tid) => (
              <button
                key={tid}
                type="button"
                title={THEMES[tid].name}
                onClick={() => setDraft((prev) => ({ ...prev, theme: tid }))}
                className={`h-5 w-5 rounded-full border-2 transition ${
                  draft.theme === tid
                    ? 'scale-110 border-slate-900'
                    : 'border-white shadow-sm hover:scale-105'
                }`}
                style={{ backgroundColor: THEMES[tid].ringColor }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {toast && (
            <span className="text-xs font-medium text-emerald-700">{toast}</span>
          )}
          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            {panelOpen ? 'Ciutkan Panel' : 'Buka Edit Kontrol'}
          </button>
          <button
            type="button"
            onClick={exportIcp}
            className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor .icp
          </button>
        </div>
      </div>

      {/* Landscape interactive stage */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-4 lg:p-6">
        <div
          ref={canvasRef}
          className="relative aspect-video w-full max-w-5xl select-none overflow-hidden rounded-xl border border-slate-300 shadow-xl"
          style={{ background: theme.pitchBg }}
        >
          {/* Subtle pitch field lines */}
          <div className="pointer-events-none absolute inset-6 rounded border border-white/10" />
          <div className="pointer-events-none absolute inset-y-6 left-1/2 w-px -translate-x-1/2 bg-white/10" />
          <div className="pointer-events-none absolute top-1/2 left-1/2 h-32 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/10" />

          {/* Control elements */}
          {draft.controls
            .filter((c) => c.visible)
            .map((c) => {
              const effScale = (c.scale * draft.globalScale) / 100;
              const isSelected = interactMode === 'drag' && selectedId === c.id;
              const isPressed = pressedIds.has(c.id);
              const badge = getBadge(c);
              const opacityStyle = draft.opacity / 100;

              const onPointerDown = (e: React.PointerEvent) => {
                e.stopPropagation();
                setSelectedId(c.id);
                if (interactMode === 'drag' && canvasRef.current) {
                  const rect = canvasRef.current.getBoundingClientRect();
                  dragRef.current = {
                    id: c.id,
                    kind: 'move',
                    startX: e.clientX,
                    startY: e.clientY,
                    rectLeft: rect.left,
                    rectTop: rect.top,
                    rectW: rect.width,
                    rectH: rect.height,
                  };
                  triggerHaptic('sentuh');
                } else {
                  setPressedIds((prev) => new Set(prev).add(c.id));
                  setLastEvent(
                    `${c.label}${c.subLabel ? ` / ${c.subLabel}` : ''} (${c.binding})`,
                  );
                  triggerHaptic('game');
                  if (c.kind === 'stick') {
                    dragRef.current = {
                      id: c.id,
                      kind: 'stick',
                      startX: e.clientX,
                      startY: e.clientY,
                      rectLeft: 0,
                      rectTop: 0,
                      rectW: 1,
                      rectH: 1,
                    };
                  }
                }
              };

              const posStyle: React.CSSProperties = {
                left: `${c.x * 100}%`,
                top: `${c.y * 100}%`,
                transform: `translate(-50%, -50%) scale(${effScale})`,
                opacity: isPressed ? 1 : opacityStyle,
              };

              if (c.kind === 'utility') {
                return (
                  <button
                    key={c.id}
                    type="button"
                    style={{
                      ...posStyle,
                      borderColor: theme.ringColor,
                      boxShadow: theme.ringGlow,
                    }}
                    onPointerDown={onPointerDown}
                    className={`absolute flex h-11 w-11 items-center justify-center rounded-full border-2 bg-slate-950/35 text-white backdrop-blur-xs transition ${
                      isSelected ? 'ring-2 ring-white' : ''
                    } ${isPressed ? 'scale-95' : ''} ${
                      interactMode === 'drag' ? 'cursor-move' : 'cursor-pointer'
                    }`}
                  >
                    {c.id === 'util_swap' && (
                      <span className="flex items-center">
                        <ChevronLeft className="h-4 w-4 text-cyan-300" />
                        <ChevronRight className="-ml-1.5 h-4 w-4 text-rose-400" />
                      </span>
                    )}
                    {c.id === 'util_play' && <Play className="h-4 w-4 fill-white" />}
                    {c.id === 'util_pause' && <Pause className="h-4 w-4 fill-white" />}
                  </button>
                );
              }

              if (c.kind === 'dpad') {
                return (
                  <div
                    key={c.id}
                    style={posStyle}
                    onPointerDown={onPointerDown}
                    className={`absolute grid h-28 w-28 grid-cols-3 grid-rows-3 gap-0.5 ${
                      isSelected ? 'rounded-full ring-2 ring-white/80' : ''
                    } ${interactMode === 'drag' ? 'cursor-move' : 'cursor-pointer'}`}
                  >
                    <div />
                    {['▲', '◀', '▶', '▼'].map((arrow, i) => {
                      const pos =
                        i === 0
                          ? 'col-start-2 row-start-1'
                          : i === 1
                            ? 'col-start-1 row-start-2'
                            : i === 2
                              ? 'col-start-3 row-start-2'
                              : 'col-start-2 row-start-3';
                      return (
                        <div
                          key={arrow}
                          style={{
                            borderColor: theme.ringColor,
                            boxShadow: theme.ringGlow,
                          }}
                          className={`${pos} flex items-center justify-center rounded-full border-2 bg-slate-950/35 text-xs text-white`}
                        >
                          {arrow}
                        </div>
                      );
                    })}
                  </div>
                );
              }

              if (c.kind === 'stick') {
                const off = stickOffset[c.id] || { dx: 0, dy: 0 };
                return (
                  <div
                    key={c.id}
                    style={{
                      ...posStyle,
                      borderColor: theme.ringColor,
                      boxShadow: theme.ringGlow,
                    }}
                    onPointerDown={onPointerDown}
                    className={`absolute flex h-24 w-24 items-center justify-center rounded-full border-2 bg-slate-950/25 ${
                      isSelected ? 'ring-2 ring-white' : ''
                    } ${interactMode === 'drag' ? 'cursor-move' : 'cursor-grab'}`}
                  >
                    <div
                      style={{
                        borderColor: theme.ringColor,
                        transform: `translate(${off.dx}px, ${off.dy}px)`,
                      }}
                      className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 bg-slate-950/45 text-white"
                    >
                      <span className="text-sm font-medium tracking-wide">
                        {badge || c.label}
                      </span>
                      {c.subLabel && (
                        <span className="text-[9px] text-white/80">
                          {c.subLabel}
                        </span>
                      )}
                    </div>
                  </div>
                );
              }

              if (c.kind === 'shoulder') {
                return (
                  <div
                    key={c.id}
                    style={{
                      ...posStyle,
                      borderColor: theme.ringColor,
                      boxShadow: theme.ringGlow,
                    }}
                    onPointerDown={onPointerDown}
                    className={`absolute flex h-16 w-16 items-center justify-center rounded-full border-2 bg-slate-950/35 text-white ${
                      isSelected ? 'ring-2 ring-white' : ''
                    } ${interactMode === 'drag' ? 'cursor-move' : 'cursor-pointer'}`}
                  >
                    {badge && (
                      <span className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border border-white/60 bg-slate-900 text-[10px] font-bold text-white">
                        {badge}
                      </span>
                    )}
                    <span className="text-[11px] font-medium">{c.label}</span>
                  </div>
                );
              }

              // Dual-label action button
              const ac = ACTION_COLORS[c.actionColor || 'blue'];
              return (
                <div
                  key={c.id}
                  style={{
                    ...posStyle,
                    borderColor: ac.ring,
                    backgroundColor: ac.fill,
                    boxShadow: ac.glow,
                  }}
                  onPointerDown={onPointerDown}
                  className={`absolute flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 px-1 text-center text-white ${
                    isSelected ? 'ring-2 ring-white' : ''
                  } ${interactMode === 'drag' ? 'cursor-move' : 'cursor-pointer'}`}
                >
                  {badge && (
                    <span className="absolute -top-1 right-0 flex h-7 w-7 items-center justify-center rounded-full border border-white/60 bg-slate-900 text-xs font-bold text-white">
                      {badge}
                    </span>
                  )}
                  <span className="text-xs font-semibold leading-tight">
                    {c.label}
                  </span>
                  {c.subLabel && (
                    <>
                      <span className="my-1 h-px w-14 bg-white/45" />
                      <span className="text-[10px] leading-tight text-white/90">
                        {c.subLabel}
                      </span>
                    </>
                  )}
                </div>
              );
            })}

          {/* Floating Edit Kontrol panel matching screenshot structure */}
          {panelOpen && (
            <div
              className="absolute top-1/2 left-[42%] z-30 w-[340px] max-w-[90%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-sm shadow-2xl backdrop-blur-md"
              style={{ backgroundColor: theme.panelBg }}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between px-3.5 py-2 text-white"
                style={{ backgroundColor: theme.headerBg }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-4 w-1 -skew-x-12 rounded-xs"
                    style={{ backgroundColor: theme.headerTick }}
                  />
                  <span className="text-sm font-semibold">Edit kontrol</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  className="text-xs font-medium text-white/90 hover:text-white"
                >
                  Ciutkan
                </button>
              </div>

              <div className="space-y-3 p-3.5 text-slate-800">
                {/* Tab: Semua / Satu tombol / Pintasan */}
                <div className="grid grid-cols-3 rounded-full bg-slate-400/35 p-0.5 text-xs font-medium">
                  {(
                    [
                      ['semua', 'Semua'],
                      ['satu', 'Satu tombol'],
                      ['pintasan', 'Pintasan'],
                    ] as Array<[EditTab, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setEditTab(id)}
                      className={`rounded-full py-1.5 transition ${
                        editTab === id
                          ? 'text-white shadow-sm'
                          : 'text-slate-700 hover:text-slate-900'
                      }`}
                      style={
                        editTab === id
                          ? { backgroundColor: theme.accentBg }
                          : undefined
                      }
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {editTab === 'semua' && (
                  <>
                    {/* Pad Style: Mobile / Xbox / PlayStation */}
                    <div className="grid grid-cols-3 rounded-full bg-slate-400/35 p-0.5 text-xs font-medium">
                      {(
                        [
                          ['mobile', 'Mobile'],
                          ['xbox', 'Xbox'],
                          ['playstation', 'PlayStation'],
                        ] as Array<[PadStyle, string]>
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, padStyle: id }))
                          }
                          className={`rounded-full py-1.5 transition ${
                            draft.padStyle === id
                              ? 'text-white shadow-sm'
                              : 'text-slate-700 hover:text-slate-900'
                          }`}
                          style={
                            draft.padStyle === id
                              ? { backgroundColor: theme.accentBg }
                              : undefined
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {/* Transparansi */}
                    <div>
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span>Transparansi</span>
                        <span className="font-mono text-slate-600">
                          {draft.opacity}% terlihat
                        </span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        step={5}
                        value={draft.opacity}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            opacity: Number(e.target.value),
                          }))
                        }
                        className="mt-1.5 w-full"
                        style={{ accentColor: theme.accentBg }}
                      />
                    </div>

                    {/* Ukuran semua */}
                    <div>
                      <div className="flex items-center justify-between text-xs font-medium">
                        <span>Ukuran semua</span>
                        <span className="font-mono text-slate-600">
                          {draft.globalScale}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={60}
                        max={135}
                        step={5}
                        value={draft.globalScale}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            globalScale: Number(e.target.value),
                          }))
                        }
                        className="mt-1.5 w-full"
                        style={{ accentColor: theme.accentBg }}
                      />
                    </div>

                    {/* Getaran */}
                    <div>
                      <div className="mb-1.5 text-xs font-medium">Getaran</div>
                      <div className="grid grid-cols-4 rounded-full bg-slate-400/35 p-0.5 text-[11px] font-medium">
                        {(
                          [
                            ['semua', 'Semua'],
                            ['game', 'Game'],
                            ['sentuh', 'Sentuh'],
                            ['mati', 'Mati'],
                          ] as Array<[VibrationMode, string]>
                        ).map(([id, label]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() =>
                              setDraft((prev) => ({ ...prev, vibration: id }))
                            }
                            className={`rounded-full py-1.5 transition ${
                              draft.vibration === id
                                ? 'text-white shadow-sm'
                                : 'text-slate-700 hover:text-slate-900'
                            }`}
                            style={
                              draft.vibration === id
                                ? { backgroundColor: theme.accentBg }
                                : undefined
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {editTab === 'satu' && selectedControl && (
                  <div className="space-y-2.5 text-xs">
                    <div className="font-semibold text-slate-900">
                      Tombol terpilih: {selectedControl.label}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-slate-600">Label atas</label>
                        <input
                          type="text"
                          value={selectedControl.label}
                          onChange={(e) =>
                            updateControl(selectedControl.id, {
                              label: e.target.value,
                            })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-slate-600">Label bawah</label>
                        <input
                          type="text"
                          value={selectedControl.subLabel || ''}
                          onChange={(e) =>
                            updateControl(selectedControl.id, {
                              subLabel: e.target.value,
                            })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Ukuran tombol</span>
                        <span className="font-mono">
                          {Math.round(selectedControl.scale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.6}
                        max={1.4}
                        step={0.05}
                        value={selectedControl.scale}
                        onChange={(e) =>
                          updateControl(selectedControl.id, {
                            scale: Number(e.target.value),
                          })
                        }
                        className="mt-1 w-full"
                        style={{ accentColor: theme.accentBg }}
                      />
                    </div>
                    <div>
                      <label className="text-slate-600">Key binding</label>
                      <input
                        type="text"
                        value={selectedControl.binding}
                        onChange={(e) =>
                          updateControl(selectedControl.id, {
                            binding: e.target.value.toUpperCase(),
                          })
                        }
                        className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}

                {editTab === 'pintasan' && (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1 text-xs">
                    {draft.controls.map((c) => (
                      <label
                        key={c.id}
                        className="flex items-center justify-between rounded bg-white/60 px-2.5 py-1.5"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={c.visible}
                            onChange={(e) =>
                              updateControl(c.id, { visible: e.target.checked })
                            }
                            style={{ accentColor: theme.accentBg }}
                          />
                          <span className="font-medium text-slate-800">
                            {c.label}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          {c.binding}
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                {/* Footer buttons: Reset / Batal / Simpan */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-full bg-slate-700 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={handleCancel}
                    className="rounded-full bg-slate-700 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="rounded-full py-1.5 text-xs font-semibold text-white hover:brightness-110"
                    style={{ backgroundColor: theme.accentBg }}
                  >
                    Simpan
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Status ticker */}
        <div className="mt-3 flex w-full max-w-5xl items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600">
          <span>
            {interactMode === 'drag'
              ? 'Mode Geser & Edit: seret tombol di area permainan untuk mengatur posisi, lalu tekan Simpan.'
              : lastEvent
                ? `Input aktif: ${lastEvent}`
                : 'Mode Uji Tombol: tekan tombol atau geser analog LS/RS untuk mencoba.'}
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            Tema: {theme.name} · {draft.padStyle.toUpperCase()}
          </span>
        </div>
      </div>
    </div>
  );
};
