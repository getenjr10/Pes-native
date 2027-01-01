import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Download,
  Gamepad2,
  Move,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  ControlElement,
  ControlElementShape,
  ControlElementType,
  ControlRange,
  InputProfile,
  InputProfileSummary,
} from '../types';
import {
  ALL_BINDINGS,
  ICON_OPTIONS,
  formatBindingShort,
} from '../utils/format';

interface InputControlsViewProps {
  profiles: InputProfileSummary[];
  loading: boolean;
  onRefreshProfiles: () => Promise<void>;
}

function renderIconGlyph(iconId: number) {
  const cls = 'h-4 w-4';
  switch (iconId) {
    case 2:
      return <RotateCcw className={cls} />;
    case 3:
      return <ArrowUp className={cls} />;
    case 4:
      return <RotateCw className={cls} />;
    case 5:
      return <ArrowDown className={cls} />;
    case 8:
      return <ArrowLeft className={cls} />;
    case 9:
      return <ArrowUp className={cls} />;
    case 10:
      return <ArrowRight className={cls} />;
    case 11:
      return <ArrowDown className={cls} />;
    default:
      return null;
  }
}

function rangeItems(range?: ControlRange): string[] {
  if (range === 'FROM_F1_TO_F12') {
    return Array.from({ length: 12 }, (_, i) => `F${i + 1}`);
  }
  if (range === 'FROM_A_TO_Z') {
    return ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  }
  if (range === 'FROM_NP0_TO_NP9') {
    return ['N0', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8', 'N9'];
  }
  return ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
}

export const InputControlsView: React.FC<InputControlsViewProps> = ({
  profiles,
  loading,
  onRefreshProfiles,
}) => {
  const [search, setSearch] = useState('');
  const [selectedFilename, setSelectedFilename] = useState<string>('');
  const [draft, setDraft] = useState<InputProfile | null>(null);
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<'edit' | 'test'>('edit');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [snapGrid, setSnapGrid] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Test mode active inputs
  const [activeBindings, setActiveBindings] = useState<Set<string>>(new Set());
  const [toggledIndices, setToggledIndices] = useState<Set<number>>(new Set());
  const [stickOffset, setStickOffset] = useState<
    Record<number, { dx: number; dy: number }>
  >({});

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{
    idx: number;
    kind: 'move' | 'stick';
    startX: number;
    startY: number;
    rectLeft: number;
    rectTop: number;
    rectWidth: number;
    rectHeight: number;
  } | null>(null);

  const showNotice = useCallback((kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 2600);
  }, []);

  const filteredProfiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter((p) => p.name.toLowerCase().includes(q));
  }, [profiles, search]);

  const loadProfile = useCallback(
    async (filename: string) => {
      try {
        const res = await fetch(`/api/profiles/${encodeURIComponent(filename)}`);
        if (!res.ok) throw new Error('Load failed');
        const data = await res.json();
        setSelectedFilename(data.filename);
        setDraft(data.profile);
        setDirty(false);
        setSelectedIdx(null);
        setToggledIndices(new Set());
        setActiveBindings(new Set());
        setStickOffset({});
      } catch {
        showNotice('err', `Could not load ${filename}`);
      }
    },
    [showNotice],
  );

  useEffect(() => {
    if (!selectedFilename && profiles.length > 0) {
      const preferred =
        profiles.find((p) => p.name === 'GTA 5') ||
        profiles.find((p) => p.name === 'Dark Souls 2') ||
        profiles[0];
      loadProfile(preferred.filename);
    }
  }, [profiles, selectedFilename, loadProfile]);

  const updateDraft = (updater: (prev: InputProfile) => InputProfile) => {
    setDraft((prev) => {
      if (!prev) return prev;
      return updater(prev);
    });
    setDirty(true);
  };

  const updateElement = (idx: number, patch: Partial<ControlElement>) => {
    updateDraft((prev) => ({
      ...prev,
      elements: prev.elements.map((el, i) => (i === idx ? { ...el, ...patch } : el)),
    }));
  };

  const addElement = (type: ControlElementType) => {
    if (!draft) return;
    const base: ControlElement = {
      type,
      shape: type === 'RANGE_BUTTON' ? 'ROUND_RECT' : 'CIRCLE',
      bindings:
        type === 'D_PAD' || type === 'STICK'
          ? ['KEY_W', 'KEY_D', 'KEY_S', 'KEY_A']
          : type === 'RANGE_BUTTON'
            ? ['NONE', 'NONE', 'NONE', 'NONE']
            : ['KEY_SPACE', 'NONE', 'NONE', 'NONE'],
      scale: 1,
      x: 0.5,
      y: type === 'RANGE_BUTTON' ? 0.1 : 0.5,
      toggleSwitch: false,
      text: '',
      iconId: 0,
      ...(type === 'RANGE_BUTTON' ? { range: 'FROM_0_TO_9' as ControlRange } : {}),
    };
    const nextIdx = draft.elements.length;
    updateDraft((prev) => ({
      ...prev,
      elements: [...prev.elements, base],
    }));
    setSelectedIdx(nextIdx);
    setMode('edit');
  };

  const duplicateSelected = () => {
    if (!draft || selectedIdx === null) return;
    const src = draft.elements[selectedIdx];
    const clone: ControlElement = {
      ...src,
      bindings: [...src.bindings],
      x: Math.min(0.95, src.x + 0.04),
      y: Math.min(0.95, src.y + 0.04),
    };
    const nextIdx = draft.elements.length;
    updateDraft((prev) => ({ ...prev, elements: [...prev.elements, clone] }));
    setSelectedIdx(nextIdx);
  };

  const deleteSelected = () => {
    if (!draft || selectedIdx === null) return;
    updateDraft((prev) => ({
      ...prev,
      elements: prev.elements.filter((_, i) => i !== selectedIdx),
    }));
    setSelectedIdx(null);
  };

  const saveProfile = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const targetFilename = selectedFilename || `${draft.name}.icp`;
      const res = await fetch(
        `/api/profiles/${encodeURIComponent(targetFilename)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(draft),
        },
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Save failed');
      }
      const data = await res.json();
      setSelectedFilename(data.filename);
      setDraft(data.profile);
      setDirty(false);
      await onRefreshProfiles();
      showNotice('ok', `Saved ${data.filename}`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const createNewProfile = async () => {
    const nextId =
      profiles.reduce((max, p) => Math.max(max, p.id), 0) + 1;
    const name = `Custom Profile ${nextId}`;
    const newProfile: InputProfile = {
      id: nextId,
      name,
      cursorSpeed: 1,
      elements: [
        {
          type: 'STICK',
          shape: 'CIRCLE',
          bindings: ['KEY_W', 'KEY_D', 'KEY_S', 'KEY_A'],
          scale: 1,
          x: 0.14,
          y: 0.72,
          toggleSwitch: false,
          text: '',
          iconId: 0,
        },
        {
          type: 'BUTTON',
          shape: 'CIRCLE',
          bindings: ['KEY_SPACE', 'NONE', 'NONE', 'NONE'],
          scale: 1,
          x: 0.86,
          y: 0.72,
          toggleSwitch: false,
          text: '',
          iconId: 0,
        },
      ],
    };
    try {
      const res = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newProfile),
      });
      if (!res.ok) throw new Error('Could not create profile');
      const data = await res.json();
      await onRefreshProfiles();
      setSelectedFilename(data.filename);
      setDraft(data.profile);
      setSelectedIdx(0);
      setDirty(false);
      setMode('edit');
      showNotice('ok', `Created ${data.filename}`);
    } catch {
      showNotice('err', 'Failed to create profile');
    }
  };

  const exportIcp = () => {
    if (!draft) return;
    const blob = new Blob([JSON.stringify(draft)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFilename || `${draft.name}.icp`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as InputProfile;
      if (!parsed || !Array.isArray(parsed.elements)) {
        throw new Error('Invalid .icp format');
      }
      const imported: InputProfile = {
        id: Number(parsed.id) || profiles.length + 1,
        name: String(parsed.name || file.name.replace(/\.icp$/i, '')),
        cursorSpeed: typeof parsed.cursorSpeed === 'number' ? parsed.cursorSpeed : 1,
        elements: parsed.elements,
      };
      setDraft(imported);
      setSelectedFilename(file.name.endsWith('.icp') ? file.name : `${imported.name}.icp`);
      setDirty(true);
      setSelectedIdx(null);
      showNotice('ok', `Imported ${file.name} — click Save to persist`);
    } catch {
      showNotice('err', 'Invalid .icp JSON file');
    }
  };

  // Global pointer listeners for drag-move & stick test
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const st = dragStateRef.current;
      if (!st) return;

      if (st.kind === 'move') {
        let nx = (e.clientX - st.rectLeft) / st.rectWidth;
        let ny = (e.clientY - st.rectTop) / st.rectHeight;
        nx = Math.max(0.02, Math.min(0.98, nx));
        ny = Math.max(0.03, Math.min(0.97, ny));
        if (snapGrid) {
          nx = Math.round(nx * 100) / 100;
          ny = Math.round(ny * 100) / 100;
        }
        setDraft((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            elements: prev.elements.map((el, i) =>
              i === st.idx ? { ...el, x: nx, y: ny } : el,
            ),
          };
        });
        setDirty(true);
      } else if (st.kind === 'stick' && draft) {
        const el = draft.elements[st.idx];
        if (!el) return;
        const maxR = 26;
        const dx = e.clientX - st.startX;
        const dy = e.clientY - st.startY;
        const dist = Math.hypot(dx, dy);
        const clampedX = dist > maxR ? (dx / dist) * maxR : dx;
        const clampedY = dist > maxR ? (dy / dist) * maxR : dy;
        setStickOffset((prev) => ({
          ...prev,
          [st.idx]: { dx: clampedX, dy: clampedY },
        }));

        const dirs = new Set<string>();
        if (clampedY < -8 && el.bindings[0] && el.bindings[0] !== 'NONE') dirs.add(el.bindings[0]);
        if (clampedX > 8 && el.bindings[1] && el.bindings[1] !== 'NONE') dirs.add(el.bindings[1]);
        if (clampedY > 8 && el.bindings[2] && el.bindings[2] !== 'NONE') dirs.add(el.bindings[2]);
        if (clampedX < -8 && el.bindings[3] && el.bindings[3] !== 'NONE') dirs.add(el.bindings[3]);
        setActiveBindings(dirs);
      }
    };

    const onPointerUp = () => {
      const st = dragStateRef.current;
      if (!st) return;
      if (st.kind === 'stick') {
        setStickOffset((prev) => {
          const next = { ...prev };
          delete next[st.idx];
          return next;
        });
        setActiveBindings(new Set());
      }
      dragStateRef.current = null;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [snapGrid, draft]);

  const pulseBinding = (bindings: string[]) => {
    const filtered = bindings.filter((b) => b && b !== 'NONE');
    if (filtered.length === 0) return;
    setActiveBindings((prev) => {
      const next = new Set(prev);
      for (const b of filtered) next.add(b);
      return next;
    });
  };

  const releaseBinding = (bindings: string[]) => {
    const filtered = bindings.filter((b) => b && b !== 'NONE');
    setActiveBindings((prev) => {
      const next = new Set(prev);
      for (const b of filtered) next.delete(b);
      return next;
    });
  };

  const selectedEl =
    draft && selectedIdx !== null ? draft.elements[selectedIdx] || null : null;

  return (
    <div className="flex h-full min-h-0 flex-col lg:flex-row">
      {/* Left sidebar: 53 real profiles */}
      <aside className="flex max-h-60 w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:max-h-none lg:w-64 lg:border-r lg:border-b-0">
        <div className="border-b border-slate-200 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Profiles ({profiles.length})
            </span>
            <button
              type="button"
              onClick={createNewProfile}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3 w-3" />
              New
            </button>
          </div>
          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search games…"
              className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pr-2.5 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {loading ? (
            <div className="px-4 py-6 text-xs text-slate-500">
              Loading input_controls…
            </div>
          ) : filteredProfiles.length === 0 ? (
            <div className="px-4 py-6 text-xs text-slate-500">
              No profiles match &ldquo;{search}&rdquo;
            </div>
          ) : (
            filteredProfiles.map((p) => {
              const active = p.filename === selectedFilename;
              return (
                <button
                  key={p.filename}
                  type="button"
                  onClick={() => loadProfile(p.filename)}
                  className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition ${
                    active
                      ? 'border-l-2 border-l-sky-600 bg-sky-50/70 text-sky-900'
                      : 'border-l-2 border-l-transparent text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{p.name}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {p.elementCount} controls
                      {p.counts.STICK > 0 ? ' · stick' : ''}
                      {p.counts.D_PAD > 0 ? ' · d-pad' : ''}
                      {p.counts.RANGE_BUTTON > 0 ? ' · range' : ''}
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">
                    #{p.id}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Center workspace: toolbar + 16:9 canvas + active bindings bar */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-slate-100/70">
        {draft ? (
          <>
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) =>
                    updateDraft((prev) => ({ ...prev, name: e.target.value }))
                  }
                  className="w-44 rounded-md border border-slate-200 px-2.5 py-1 text-sm font-semibold text-slate-900 focus:border-sky-500 focus:outline-none sm:w-52"
                />
                <label className="flex items-center gap-1.5 text-xs text-slate-600">
                  <span>Cursor</span>
                  <input
                    type="number"
                    min={0.1}
                    max={5}
                    step={0.1}
                    value={draft.cursorSpeed}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        cursorSpeed: Number(e.target.value) || 1,
                      }))
                    }
                    className="w-14 rounded-md border border-slate-200 px-1.5 py-1 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                  />
                </label>

                <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition ${
                      mode === 'edit'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Move className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('test');
                      setSelectedIdx(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition ${
                      mode === 'test'
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Play className="h-3 w-3" />
                    Test
                  </button>
                </div>

                {mode === 'edit' && (
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={snapGrid}
                      onChange={(e) => setSnapGrid(e.target.checked)}
                      className="rounded accent-sky-600"
                    />
                    Snap 1%
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {notice && (
                  <span
                    className={`text-xs font-medium ${
                      notice.kind === 'ok' ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {notice.text}
                  </span>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".icp,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import
                </button>
                <button
                  type="button"
                  onClick={exportIcp}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export
                </button>
                <button
                  type="button"
                  onClick={saveProfile}
                  disabled={saving || !dirty}
                  className={`inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium text-white transition ${
                    dirty
                      ? 'bg-sky-600 hover:bg-sky-700'
                      : 'cursor-not-allowed bg-slate-400'
                  }`}
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : dirty ? 'Save' : 'Saved'}
                </button>
              </div>
            </div>

            {/* Add element bar (edit mode) */}
            {mode === 'edit' && (
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs">
                <span className="font-medium text-slate-500">Add control:</span>
                {(['BUTTON', 'D_PAD', 'STICK', 'RANGE_BUTTON'] as ControlElementType[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => addElement(t)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700"
                    >
                      <Plus className="h-3 w-3" />
                      {t === 'RANGE_BUTTON'
                        ? 'Range Bar'
                        : t === 'D_PAD'
                          ? 'D-Pad'
                          : t === 'STICK'
                            ? 'Stick'
                            : 'Button'}
                    </button>
                  ),
                )}
              </div>
            )}

            {/* Interactive 16:9 Canvas */}
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-4 lg:p-6">
              <div
                ref={canvasRef}
                onPointerDown={(e) => {
                  if (mode === 'edit' && e.target === canvasRef.current) {
                    setSelectedIdx(null);
                  }
                }}
                className="touch-canvas-grid relative aspect-video w-full max-w-4xl select-none overflow-hidden rounded-xl border border-slate-300 shadow-lg"
              >
                {/* Subtle safe-area guides */}
                <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-slate-500/15" />
                <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-slate-500/15" />

                <div className="pointer-events-none absolute bottom-2 left-3 font-mono text-[10px] text-slate-400/70">
                  {draft.name} · 16:9 overlay · {draft.elements.length} elements
                </div>

                {draft.elements.map((el, idx) => {
                  const isSelected = mode === 'edit' && selectedIdx === idx;
                  const isToggled = toggledIndices.has(idx);
                  const scale = el.scale || 1;
                  const stylePos: React.CSSProperties = {
                    left: `${el.x * 100}%`,
                    top: `${el.y * 100}%`,
                    transform: 'translate(-50%, -50%)',
                  };

                  const beginMove = (e: React.PointerEvent) => {
                    if (mode !== 'edit' || !canvasRef.current) return;
                    e.stopPropagation();
                    setSelectedIdx(idx);
                    const rect = canvasRef.current.getBoundingClientRect();
                    dragStateRef.current = {
                      idx,
                      kind: 'move',
                      startX: e.clientX,
                      startY: e.clientY,
                      rectLeft: rect.left,
                      rectTop: rect.top,
                      rectWidth: rect.width,
                      rectHeight: rect.height,
                    };
                  };

                  if (el.type === 'RANGE_BUTTON') {
                    const items = rangeItems(el.range);
                    return (
                      <div
                        key={idx}
                        style={stylePos}
                        onPointerDown={beginMove}
                        className={`absolute flex items-center gap-0.5 rounded-full border px-1.5 py-1 backdrop-blur-sm transition ${
                          isSelected
                            ? 'z-20 border-sky-400 bg-sky-500/30 ring-2 ring-sky-400/50'
                            : 'z-10 border-white/40 bg-slate-900/55 hover:border-white/70'
                        } ${mode === 'edit' ? 'cursor-move' : 'cursor-pointer'}`}
                      >
                        {items.map((label) => {
                          const bindKey = label.startsWith('F')
                            ? `KEY_${label}`
                            : label.startsWith('N')
                              ? `KEY_KP_${label.slice(1)}`
                              : `KEY_${label}`;
                          const pressed = activeBindings.has(bindKey);
                          return (
                            <button
                              key={label}
                              type="button"
                              onPointerDown={(e) => {
                                if (mode === 'test') {
                                  e.stopPropagation();
                                  pulseBinding([bindKey]);
                                }
                              }}
                              onPointerUp={() => mode === 'test' && releaseBinding([bindKey])}
                              onPointerLeave={() => mode === 'test' && releaseBinding([bindKey])}
                              className={`flex h-6 min-w-[22px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-semibold transition ${
                                pressed
                                  ? 'bg-sky-500 text-white'
                                  : 'text-white/90 hover:bg-white/15'
                              }`}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    );
                  }

                  if (el.type === 'STICK') {
                    const size = Math.round(92 * scale);
                    const off = stickOffset[idx] || { dx: 0, dy: 0 };
                    return (
                      <div
                        key={idx}
                        style={{
                          ...stylePos,
                          width: size,
                          height: size,
                        }}
                        onPointerDown={(e) => {
                          if (mode === 'edit') {
                            beginMove(e);
                          } else {
                            e.stopPropagation();
                            dragStateRef.current = {
                              idx,
                              kind: 'stick',
                              startX: e.clientX,
                              startY: e.clientY,
                              rectLeft: 0,
                              rectTop: 0,
                              rectWidth: 1,
                              rectHeight: 1,
                            };
                          }
                        }}
                        className={`absolute flex items-center justify-center rounded-full border-2 backdrop-blur-sm ${
                          isSelected
                            ? 'z-20 border-sky-400 bg-sky-500/20 ring-2 ring-sky-400/50'
                            : 'z-10 border-white/45 bg-slate-900/45'
                        } ${mode === 'edit' ? 'cursor-move' : 'cursor-grab active:cursor-grabbing'}`}
                      >
                        <span className="pointer-events-none absolute top-1 font-mono text-[9px] text-white/70">
                          {formatBindingShort(el.bindings[0])}
                        </span>
                        <span className="pointer-events-none absolute right-1.5 font-mono text-[9px] text-white/70">
                          {formatBindingShort(el.bindings[1])}
                        </span>
                        <span className="pointer-events-none absolute bottom-1 font-mono text-[9px] text-white/70">
                          {formatBindingShort(el.bindings[2])}
                        </span>
                        <span className="pointer-events-none absolute left-1.5 font-mono text-[9px] text-white/70">
                          {formatBindingShort(el.bindings[3])}
                        </span>
                        <div
                          style={{
                            transform: `translate(${off.dx}px, ${off.dy}px)`,
                          }}
                          className="h-9 w-9 rounded-full border border-white/70 bg-white/25 shadow-inner"
                        />
                      </div>
                    );
                  }

                  if (el.type === 'D_PAD') {
                    const size = Math.round(92 * scale);
                    return (
                      <div
                        key={idx}
                        style={{ ...stylePos, width: size, height: size }}
                        onPointerDown={beginMove}
                        className={`absolute grid grid-cols-3 grid-rows-3 rounded-full border p-1 backdrop-blur-sm ${
                          isSelected
                            ? 'z-20 border-sky-400 bg-sky-500/20 ring-2 ring-sky-400/50'
                            : 'z-10 border-white/35 bg-slate-900/45'
                        } ${mode === 'edit' ? 'cursor-move' : ''}`}
                      >
                        <div />
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            if (mode === 'test') {
                              e.stopPropagation();
                              pulseBinding([el.bindings[0]]);
                            }
                          }}
                          onPointerUp={() => mode === 'test' && releaseBinding([el.bindings[0]])}
                          onPointerLeave={() => mode === 'test' && releaseBinding([el.bindings[0]])}
                          className={`flex items-center justify-center rounded-sm font-mono text-[9px] font-bold text-white ${
                            activeBindings.has(el.bindings[0])
                              ? 'bg-sky-500'
                              : 'bg-white/20 hover:bg-white/35'
                          }`}
                        >
                          {formatBindingShort(el.bindings[0]) || '↑'}
                        </button>
                        <div />
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            if (mode === 'test') {
                              e.stopPropagation();
                              pulseBinding([el.bindings[3]]);
                            }
                          }}
                          onPointerUp={() => mode === 'test' && releaseBinding([el.bindings[3]])}
                          onPointerLeave={() => mode === 'test' && releaseBinding([el.bindings[3]])}
                          className={`flex items-center justify-center rounded-sm font-mono text-[9px] font-bold text-white ${
                            activeBindings.has(el.bindings[3])
                              ? 'bg-sky-500'
                              : 'bg-white/20 hover:bg-white/35'
                          }`}
                        >
                          {formatBindingShort(el.bindings[3]) || '←'}
                        </button>
                        <div className="rounded-sm bg-white/10" />
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            if (mode === 'test') {
                              e.stopPropagation();
                              pulseBinding([el.bindings[1]]);
                            }
                          }}
                          onPointerUp={() => mode === 'test' && releaseBinding([el.bindings[1]])}
                          onPointerLeave={() => mode === 'test' && releaseBinding([el.bindings[1]])}
                          className={`flex items-center justify-center rounded-sm font-mono text-[9px] font-bold text-white ${
                            activeBindings.has(el.bindings[1])
                              ? 'bg-sky-500'
                              : 'bg-white/20 hover:bg-white/35'
                          }`}
                        >
                          {formatBindingShort(el.bindings[1]) || '→'}
                        </button>
                        <div />
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            if (mode === 'test') {
                              e.stopPropagation();
                              pulseBinding([el.bindings[2]]);
                            }
                          }}
                          onPointerUp={() => mode === 'test' && releaseBinding([el.bindings[2]])}
                          onPointerLeave={() => mode === 'test' && releaseBinding([el.bindings[2]])}
                          className={`flex items-center justify-center rounded-sm font-mono text-[9px] font-bold text-white ${
                            activeBindings.has(el.bindings[2])
                              ? 'bg-sky-500'
                              : 'bg-white/20 hover:bg-white/35'
                          }`}
                        >
                          {formatBindingShort(el.bindings[2]) || '↓'}
                        </button>
                        <div />
                      </div>
                    );
                  }

                  // BUTTON
                  const shapeClass =
                    el.shape === 'CIRCLE'
                      ? 'rounded-full'
                      : el.shape === 'ROUND_RECT'
                        ? 'rounded-lg'
                        : el.shape === 'RECT'
                          ? 'rounded'
                          : 'rounded-md';
                  const baseW =
                    el.shape === 'RECT' || el.shape === 'ROUND_RECT' ? 62 : 44;
                  const baseH =
                    el.shape === 'RECT' || el.shape === 'ROUND_RECT' ? 32 : 44;
                  const w = Math.round(baseW * scale);
                  const h = Math.round(baseH * scale);
                  const primaryBindings = el.bindings.filter(
                    (b) => b && b !== 'NONE',
                  );
                  const isPressed =
                    isToggled ||
                    (primaryBindings.length > 0 &&
                      primaryBindings.every((b) => activeBindings.has(b)));
                  const glyph = renderIconGlyph(el.iconId);
                  const label =
                    el.text ||
                    primaryBindings.map(formatBindingShort).join('+') ||
                    '•';

                  return (
                    <button
                      key={idx}
                      type="button"
                      style={{ ...stylePos, width: w, height: h }}
                      onPointerDown={(e) => {
                        if (mode === 'edit') {
                          beginMove(e);
                        } else {
                          e.stopPropagation();
                          if (el.toggleSwitch) {
                            setToggledIndices((prev) => {
                              const next = new Set(prev);
                              if (next.has(idx)) {
                                next.delete(idx);
                                releaseBinding(primaryBindings);
                              } else {
                                next.add(idx);
                                pulseBinding(primaryBindings);
                              }
                              return next;
                            });
                          } else {
                            pulseBinding(primaryBindings);
                          }
                        }
                      }}
                      onPointerUp={() => {
                        if (mode === 'test' && !el.toggleSwitch) {
                          releaseBinding(primaryBindings);
                        }
                      }}
                      onPointerLeave={() => {
                        if (mode === 'test' && !el.toggleSwitch) {
                          releaseBinding(primaryBindings);
                        }
                      }}
                      className={`absolute flex flex-col items-center justify-center border font-mono text-[10px] font-semibold text-white backdrop-blur-sm transition ${shapeClass} ${
                        isSelected
                          ? 'z-20 border-sky-400 bg-sky-500/45 ring-2 ring-sky-400/50'
                          : isPressed
                            ? 'z-20 scale-95 border-sky-300 bg-sky-500/80 shadow-md shadow-sky-500/30'
                            : 'z-10 border-white/50 bg-slate-900/55 hover:border-white/80 hover:bg-slate-800/70'
                      } ${mode === 'edit' ? 'cursor-move' : 'cursor-pointer'}`}
                      title={`${el.type}: ${primaryBindings.join(', ') || 'NONE'}`}
                    >
                      {el.toggleSwitch && (
                        <span
                          className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${
                            isToggled ? 'bg-emerald-400' : 'bg-white/40'
                          }`}
                        />
                      )}
                      {glyph || (
                        <span className="max-w-full truncate px-1">{label}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Active bindings bar */}
              <div className="mt-3 flex min-h-[34px] w-full max-w-4xl items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs">
                {mode === 'test' ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                      <Gamepad2 className="h-3.5 w-3.5 text-sky-600" />
                      Active inputs:
                    </span>
                    {activeBindings.size === 0 ? (
                      <span className="text-slate-400">
                        Press buttons, D-pad, or drag the stick to test bindings
                      </span>
                    ) : (
                      [...activeBindings].map((b) => (
                        <span
                          key={b}
                          className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sky-800"
                        >
                          {b}
                        </span>
                      ))
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 text-slate-500 w-full">
                    <span>
                      Drag controls on the 16:9 canvas to reposition them, or click
                      to inspect bindings.
                    </span>
                    {selectedEl && (
                      <span className="font-mono text-[11px] text-slate-700">
                        x: {selectedEl.x.toFixed(3)} · y: {selectedEl.y.toFixed(3)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
            Select a profile to inspect
          </div>
        )}
      </div>

      {/* Right inspector panel (Edit Mode) */}
      {draft && mode === 'edit' && (
        <aside className="flex max-h-80 w-full shrink-0 flex-col overflow-y-auto border-t border-slate-200 bg-white lg:max-h-none lg:w-72 lg:border-t-0 lg:border-l">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Element Inspector
            </h2>
          </div>

          {selectedEl && selectedIdx !== null ? (
            <div className="space-y-4 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-slate-900">
                  #{selectedIdx + 1} · {selectedEl.type}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-50"
                    title="Duplicate element"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="rounded border border-slate-200 p-1 text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    title="Delete element"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600">Type</label>
                  <select
                    value={selectedEl.type}
                    onChange={(e) => {
                      const nextType = e.target.value as ControlElementType;
                      updateElement(selectedIdx, {
                        type: nextType,
                        ...(nextType === 'RANGE_BUTTON' && !selectedEl.range
                          ? { range: 'FROM_0_TO_9' }
                          : {}),
                      });
                    }}
                    className="mt-1 w-full rounded border border-slate-200 px-2 py-1 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="BUTTON">BUTTON</option>
                    <option value="D_PAD">D_PAD</option>
                    <option value="STICK">STICK</option>
                    <option value="RANGE_BUTTON">RANGE_BUTTON</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600">Shape</label>
                  <select
                    value={selectedEl.shape}
                    onChange={(e) =>
                      updateElement(selectedIdx, {
                        shape: e.target.value as ControlElementShape,
                      })
                    }
                    className="mt-1 w-full rounded border border-slate-200 px-2 py-1 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="CIRCLE">CIRCLE</option>
                    <option value="SQUARE">SQUARE</option>
                    <option value="RECT">RECT</option>
                    <option value="ROUND_RECT">ROUND_RECT</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between font-medium text-slate-600">
                  <span>Scale</span>
                  <span className="font-mono text-slate-900">
                    {selectedEl.scale.toFixed(2)}×
                  </span>
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={1.8}
                  step={0.05}
                  value={selectedEl.scale}
                  onChange={(e) =>
                    updateElement(selectedIdx, { scale: Number(e.target.value) })
                  }
                  className="mt-1 w-full accent-sky-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600">X (0–1)</label>
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.01}
                    value={Number(selectedEl.x.toFixed(3))}
                    onChange={(e) =>
                      updateElement(selectedIdx, {
                        x: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                      })
                    }
                    className="mt-1 w-full rounded border border-slate-200 px-2 py-1 font-mono focus:border-sky-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600">Y (0–1)</label>
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.01}
                    value={Number(selectedEl.y.toFixed(3))}
                    onChange={(e) =>
                      updateElement(selectedIdx, {
                        y: Math.max(0, Math.min(1, Number(e.target.value) || 0)),
                      })
                    }
                    className="mt-1 w-full rounded border border-slate-200 px-2 py-1 font-mono focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              {selectedEl.type === 'RANGE_BUTTON' ? (
                <div>
                  <label className="block font-medium text-slate-600">Range</label>
                  <select
                    value={selectedEl.range || 'FROM_0_TO_9'}
                    onChange={(e) =>
                      updateElement(selectedIdx, {
                        range: e.target.value as ControlRange,
                      })
                    }
                    className="mt-1 w-full rounded border border-slate-200 px-2 py-1 font-mono focus:border-sky-500 focus:outline-none"
                  >
                    <option value="FROM_0_TO_9">FROM_0_TO_9</option>
                    <option value="FROM_F1_TO_F12">FROM_F1_TO_F12</option>
                    <option value="FROM_A_TO_Z">FROM_A_TO_Z</option>
                    <option value="FROM_NP0_TO_NP9">FROM_NP0_TO_NP9</option>
                  </select>
                </div>
              ) : (
                <>
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="font-medium text-slate-600">Bindings</div>
                    {[0, 1, 2, 3].map((slot) => {
                      const slotLabel =
                        selectedEl.type === 'STICK' || selectedEl.type === 'D_PAD'
                          ? ['Up', 'Right', 'Down', 'Left'][slot]
                          : `Slot ${slot + 1}`;
                      const currentVal = selectedEl.bindings[slot] || 'NONE';
                      const options = ALL_BINDINGS.includes(currentVal)
                        ? ALL_BINDINGS
                        : [currentVal, ...ALL_BINDINGS];
                      return (
                        <div key={slot} className="flex items-center gap-2">
                          <span className="w-11 shrink-0 text-[11px] text-slate-500">
                            {slotLabel}
                          </span>
                          <select
                            value={currentVal}
                            onChange={(e) => {
                              const nextBindings = [...selectedEl.bindings];
                              while (nextBindings.length < 4) nextBindings.push('NONE');
                              nextBindings[slot] = e.target.value;
                              updateElement(selectedIdx, { bindings: nextBindings });
                            }}
                            className="min-w-0 flex-1 rounded border border-slate-200 px-2 py-1 font-mono text-[11px] focus:border-sky-500 focus:outline-none"
                          >
                            {options.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>

                  {selectedEl.type === 'BUTTON' && (
                    <div className="space-y-3 border-t border-slate-100 pt-3">
                      <div>
                        <label className="block font-medium text-slate-600">
                          Custom Label
                        </label>
                        <input
                          type="text"
                          maxLength={12}
                          value={selectedEl.text}
                          onChange={(e) =>
                            updateElement(selectedIdx, { text: e.target.value })
                          }
                          placeholder="Auto from binding"
                          className="mt-1 w-full rounded border border-slate-200 px-2 py-1 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600">
                          Icon Glyph
                        </label>
                        <select
                          value={selectedEl.iconId}
                          onChange={(e) =>
                            updateElement(selectedIdx, {
                              iconId: Number(e.target.value),
                            })
                          }
                          className="mt-1 w-full rounded border border-slate-200 px-2 py-1 focus:border-sky-500 focus:outline-none"
                        >
                          {ICON_OPTIONS.map((ic) => (
                            <option key={ic.id} value={ic.id}>
                              {ic.id}: {ic.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <label className="flex items-center gap-2 text-slate-700">
                        <input
                          type="checkbox"
                          checked={selectedEl.toggleSwitch}
                          onChange={(e) =>
                            updateElement(selectedIdx, {
                              toggleSwitch: e.target.checked,
                            })
                          }
                          className="rounded accent-sky-600"
                        />
                        <span>Toggle switch (latch on tap)</span>
                      </label>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <div className="p-4 text-xs leading-relaxed text-slate-500">
              Click any control on the canvas to edit its shape, scale, position,
              and X11/mouse key bindings.
            </div>
          )}
        </aside>
      )}
    </div>
  );
};
