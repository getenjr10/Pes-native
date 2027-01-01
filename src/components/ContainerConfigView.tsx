import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type {
  ComponentCategory,
  ContainerPreset,
  InputProfileSummary,
} from '../types';

interface ContainerConfigViewProps {
  categories: ComponentCategory[];
  profiles: InputProfileSummary[];
}

const STORAGE_KEY = 'winlator_container_presets_v1';

function buildDefaultPreset(
  categories: ComponentCategory[],
  profiles: InputProfileSummary[],
): ContainerPreset {
  const latest = (id: string, fallback: string) => {
    const found = categories.find((c) => c.id === id);
    if (!found || found.archives.length === 0) return fallback;
    return found.archives[found.archives.length - 1].version;
  };
  return {
    id: crypto.randomUUID(),
    name: 'Default Container',
    gameHint: '',
    box64Version: latest('box64', '0.4.5'),
    box64Preset: 'Intermediate',
    graphicsDriver: 'turnip',
    turnipVersion: latest('turnip', '26.0.3'),
    dxWrapper: 'dxvk',
    dxvkVersion: latest('dxvk', '2.6.1'),
    vkd3dVersion: latest('vkd3d', '3.0b'),
    wined3dVersion: latest('wined3d', '10.0'),
    screenWidth: 1280,
    screenHeight: 720,
    audioDriver: 'ALSA',
    audioLatencyMs: 40,
    forceFullscreen: false,
    unityForceGfxDirect: false,
    legacyMesaMaxYear: false,
    wineMonoRecommended: false,
    execArgs: '',
    envVars: [],
    inputProfile: profiles[0]?.name || '',
    updatedAt: new Date().toISOString(),
  };
}

export const ContainerConfigView: React.FC<ContainerConfigViewProps> = ({
  categories,
  profiles,
}) => {
  const [presets, setPresets] = useState<ContainerPreset[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [buildDefaultPreset(categories, profiles)];
  });
  const [activeId, setActiveId] = useState<string>(presets[0]?.id || '');
  const [newEnvKey, setNewEnvKey] = useState('');
  const [newEnvValue, setNewEnvValue] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
    } catch {
      // ignore
    }
  }, [presets]);

  const active = presets.find((p) => p.id === activeId) || presets[0];

  const getVersions = (id: string) =>
    categories.find((c) => c.id === id)?.archives.map((a) => a.version) || [];

  const updateActive = (patch: Partial<ContainerPreset>) => {
    if (!active) return;
    setPresets((prev) =>
      prev.map((p) =>
        p.id === active.id
          ? { ...p, ...patch, updatedAt: new Date().toISOString() }
          : p,
      ),
    );
  };

  const effectiveEnvVars = useMemo(() => {
    if (!active) return [];
    const list = [...active.envVars];
    if (
      active.legacyMesaMaxYear &&
      !list.some((e) => e.key === 'MESA_EXTENSION_MAX_YEAR')
    ) {
      list.unshift({ key: 'MESA_EXTENSION_MAX_YEAR', value: '2003' });
    }
    return list;
  }, [active]);

  const effectiveExecArgs = useMemo(() => {
    if (!active) return '';
    const parts = active.execArgs.trim() ? [active.execArgs.trim()] : [];
    if (
      active.unityForceGfxDirect &&
      !parts.join(' ').includes('-force-gfx-direct')
    ) {
      parts.push('-force-gfx-direct');
    }
    return parts.join(' ');
  }, [active]);

  const configOutput = useMemo(() => {
    if (!active) return {};
    return {
      name: active.name,
      screenSize: `${active.screenWidth}x${active.screenHeight}`,
      graphicsDriver:
        active.graphicsDriver === 'turnip'
          ? `turnip-${active.turnipVersion}`
          : active.graphicsDriver,
      dxWrapper:
        active.dxWrapper === 'dxvk'
          ? `dxvk-${active.dxvkVersion}`
          : active.dxWrapper === 'vkd3d'
            ? `vkd3d-${active.vkd3dVersion}`
            : `wined3d-${active.wined3dVersion}`,
      box64Version: active.box64Version,
      box64Preset: active.box64Preset,
      audioDriver: active.audioDriver,
      audioLatencyMs: active.audioLatencyMs,
      forceFullscreen: active.forceFullscreen,
      inputControlProfile: active.inputProfile || null,
      execArguments: effectiveExecArgs,
      envVars: effectiveEnvVars.map((e) => `${e.key}=${e.value}`).join(' '),
      notes: active.wineMonoRecommended
        ? 'Install Wine Mono via Start Menu -> System Tools -> Installers.'
        : undefined,
    };
  }, [active, effectiveEnvVars, effectiveExecArgs]);

  const addEnvVar = () => {
    const key = newEnvKey.trim().toUpperCase();
    const value = newEnvValue.trim();
    if (!key) return;
    updateActive({
      envVars: [...active.envVars.filter((e) => e.key !== key), { key, value }],
    });
    setNewEnvKey('');
    setNewEnvValue('');
  };

  const applyUnityFix = () => {
    updateActive({
      box64Preset: 'Stability',
      unityForceGfxDirect: true,
    });
  };

  const applyAudioCrackleFix = () => {
    updateActive({
      audioLatencyMs: 90,
    });
  };

  const createPreset = () => {
    const next = buildDefaultPreset(categories, profiles);
    next.name = `Preset ${presets.length + 1}`;
    setPresets((prev) => [...prev, next]);
    setActiveId(next.id);
  };

  const deletePreset = (id: string) => {
    if (presets.length <= 1) return;
    const nextList = presets.filter((p) => p.id !== id);
    setPresets(nextList);
    if (activeId === id) setActiveId(nextList[0].id);
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(configOutput, null, 2));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify(configOutput, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'container'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!active) return null;

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      {/* Left sidebar: saved presets */}
      <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white md:w-64 md:border-r md:border-b-0">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
            Container Presets
          </h2>
          <button
            type="button"
            onClick={createPreset}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <Plus className="h-3 w-3" />
            New
          </button>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {presets.map((p) => (
            <div
              key={p.id}
              className={`group flex cursor-pointer items-center justify-between px-4 py-3 text-sm transition ${
                p.id === active.id
                  ? 'border-l-2 border-l-sky-600 bg-sky-50/70 text-sky-900'
                  : 'border-l-2 border-l-transparent text-slate-700 hover:bg-slate-50'
              }`}
              onClick={() => setActiveId(p.id)}
            >
              <div className="min-w-0">
                <div className="truncate font-medium">{p.name}</div>
                <div className="truncate font-mono text-[11px] text-slate-500">
                  {p.screenWidth}x{p.screenHeight} · {p.dxWrapper.toUpperCase()} · {p.box64Preset}
                </div>
              </div>
              {presets.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    deletePreset(p.id);
                  }}
                  className="ml-2 rounded p-1 text-slate-400 opacity-0 hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                  title="Delete preset"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </aside>

      {/* Main form + output */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="min-w-[220px] flex-1">
                <label className="block text-xs font-medium text-slate-500">
                  Preset Name
                </label>
                <input
                  type="text"
                  value={active.name}
                  onChange={(e) => updateActive({ name: e.target.value })}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-base font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyJson}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy JSON
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={downloadJson}
                  className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export
                </button>
              </div>
            </div>

            {/* Runtime & Graphics */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Graphics &amp; Box64 Runtime
              </h3>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Box64 Version
                  </label>
                  <select
                    value={active.box64Version}
                    onChange={(e) => updateActive({ box64Version: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    {getVersions('box64').map((v) => (
                      <option key={v} value={v}>
                        box64-{v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Box64 Preset
                  </label>
                  <select
                    value={active.box64Preset}
                    onChange={(e) =>
                      updateActive({
                        box64Preset: e.target.value as ContainerPreset['box64Preset'],
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="Stability">Stability</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Performance">Performance</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Graphics Driver
                  </label>
                  <select
                    value={active.graphicsDriver}
                    onChange={(e) =>
                      updateActive({
                        graphicsDriver: e.target
                          .value as ContainerPreset['graphicsDriver'],
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="turnip">Turnip (Adreno)</option>
                    <option value="virgl">VirGL</option>
                    <option value="zink">Zink</option>
                  </select>
                </div>

                {active.graphicsDriver === 'turnip' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600">
                      Turnip Version
                    </label>
                    <select
                      value={active.turnipVersion}
                      onChange={(e) => updateActive({ turnipVersion: e.target.value })}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                    >
                      {getVersions('turnip').map((v) => (
                        <option key={v} value={v}>
                          turnip-{v}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    DX Wrapper
                  </label>
                  <select
                    value={active.dxWrapper}
                    onChange={(e) =>
                      updateActive({
                        dxWrapper: e.target.value as ContainerPreset['dxWrapper'],
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="dxvk">DXVK (D3D 9/10/11)</option>
                    <option value="vkd3d">VKD3D (D3D 12)</option>
                    <option value="wined3d">WineD3D (Legacy)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Wrapper Version
                  </label>
                  {active.dxWrapper === 'dxvk' && (
                    <select
                      value={active.dxvkVersion}
                      onChange={(e) => updateActive({ dxvkVersion: e.target.value })}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                    >
                      {getVersions('dxvk').map((v) => (
                        <option key={v} value={v}>
                          dxvk-{v}
                        </option>
                      ))}
                    </select>
                  )}
                  {active.dxWrapper === 'vkd3d' && (
                    <select
                      value={active.vkd3dVersion}
                      onChange={(e) => updateActive({ vkd3dVersion: e.target.value })}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                    >
                      {getVersions('vkd3d').map((v) => (
                        <option key={v} value={v}>
                          vkd3d-{v}
                        </option>
                      ))}
                    </select>
                  )}
                  {active.dxWrapper === 'wined3d' && (
                    <select
                      value={active.wined3dVersion}
                      onChange={(e) => updateActive({ wined3dVersion: e.target.value })}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                    >
                      {getVersions('wined3d').map((v) => (
                        <option key={v} value={v}>
                          wined3d-{v}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Screen Resolution
                  </label>
                  <select
                    value={`${active.screenWidth}x${active.screenHeight}`}
                    onChange={(e) => {
                      const [w, h] = e.target.value.split('x').map(Number);
                      updateActive({ screenWidth: w, screenHeight: h });
                    }}
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="800x600">800×600 (4:3)</option>
                    <option value="960x544">960×544 (16:9)</option>
                    <option value="1024x768">1024×768 (4:3)</option>
                    <option value="1280x720">1280×720 (720p)</option>
                    <option value="1600x900">1600×900 (900p)</option>
                    <option value="1920x1080">1920×1080 (1080p)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Input Control Profile
                  </label>
                  <select
                    value={active.inputProfile}
                    onChange={(e) => updateActive({ inputProfile: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="">None</option>
                    {profiles.map((p) => (
                      <option key={p.filename} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Audio & Shortcut Compatibility */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Audio &amp; Compatibility Options
              </h3>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Audio Driver
                  </label>
                  <select
                    value={active.audioDriver}
                    onChange={(e) =>
                      updateActive({
                        audioDriver: e.target.value as 'ALSA' | 'PulseAudio',
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    <option value="ALSA">ALSA (android_aserver)</option>
                    <option value="PulseAudio">PulseAudio</option>
                  </select>
                </div>
                <div>
                  <label className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Average Audio Latency</span>
                    <span className="font-mono text-slate-900">
                      {active.audioLatencyMs} ms
                    </span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={150}
                    step={5}
                    value={active.audioLatencyMs}
                    onChange={(e) =>
                      updateActive({ audioLatencyMs: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-sky-600"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 text-sm text-slate-700">
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={active.forceFullscreen}
                    onChange={(e) =>
                      updateActive({ forceFullscreen: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-sky-600"
                  />
                  <span>Force Fullscreen (for low-resolution games)</span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={active.unityForceGfxDirect}
                    onChange={(e) =>
                      updateActive({ unityForceGfxDirect: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-sky-600"
                  />
                  <span>
                    Append <code className="font-mono text-xs">-force-gfx-direct</code>{' '}
                    (Unity Engine stability)
                  </span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={active.legacyMesaMaxYear}
                    onChange={(e) =>
                      updateActive({ legacyMesaMaxYear: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-sky-600"
                  />
                  <span>
                    Set <code className="font-mono text-xs">MESA_EXTENSION_MAX_YEAR=2003</code>{' '}
                    (older OpenGL games)
                  </span>
                </label>
                <label className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={active.wineMonoRecommended}
                    onChange={(e) =>
                      updateActive({ wineMonoRecommended: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-sky-600"
                  />
                  <span>Requires .NET Framework (install Wine Mono)</span>
                </label>
              </div>

              <div className="mt-4">
                <label className="block text-xs font-medium text-slate-600">
                  Extra Exec Arguments
                </label>
                <input
                  type="text"
                  value={active.execArgs}
                  onChange={(e) => updateActive({ execArgs: e.target.value })}
                  placeholder="e.g. -windowed -noborder"
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>
            </section>

            {/* Env Vars */}
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Environment Variables
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newEnvKey}
                  onChange={(e) => setNewEnvKey(e.target.value)}
                  placeholder="VAR_NAME"
                  className="min-w-[140px] flex-1 rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-xs focus:border-sky-500 focus:outline-none"
                />
                <input
                  type="text"
                  value={newEnvValue}
                  onChange={(e) => setNewEnvValue(e.target.value)}
                  placeholder="value"
                  className="min-w-[120px] flex-1 rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-xs focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addEnvVar}
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                >
                  Add
                </button>
              </div>
              {active.envVars.length > 0 && (
                <div className="mt-3 divide-y divide-slate-100 rounded-md border border-slate-200">
                  {active.envVars.map((env) => (
                    <div
                      key={env.key}
                      className="flex items-center justify-between px-3 py-2 font-mono text-xs"
                    >
                      <span>
                        <span className="font-semibold text-slate-900">
                          {env.key}
                        </span>
                        <span className="text-slate-400">=</span>
                        <span className="text-slate-700">{env.value}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateActive({
                            envVars: active.envVars.filter((e) => e.key !== env.key),
                          })
                        }
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right column: README Quick Presets & Generated JSON */}
          <div className="space-y-5">
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Quick Fixes (from README)
              </h3>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={applyUnityFix}
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-sky-300 hover:bg-sky-50"
                >
                  <div className="font-semibold text-slate-900">Unity Engine Stability</div>
                  <div className="text-slate-600">
                    Sets Box64 to Stability and adds -force-gfx-direct
                  </div>
                </button>
                <button
                  type="button"
                  onClick={applyAudioCrackleFix}
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-sky-300 hover:bg-sky-50"
                >
                  <div className="font-semibold text-slate-900">Audio Crackling Fix</div>
                  <div className="text-slate-600">
                    Raises ALSA/PulseAudio average latency to 90ms
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => updateActive({ legacyMesaMaxYear: true })}
                  className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-sky-300 hover:bg-sky-50"
                >
                  <div className="font-semibold text-slate-900">Older Games Support</div>
                  <div className="text-slate-600">
                    Adds MESA_EXTENSION_MAX_YEAR=2003
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const fresh = buildDefaultPreset(categories, profiles);
                    updateActive({ ...fresh, id: active.id, name: active.name });
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset Fields
                </button>
              </div>
            </section>

            <section className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
              <div className="border-b border-slate-800 px-4 py-2.5 text-xs font-medium text-slate-300">
                Generated Config JSON
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-sky-200">
                {JSON.stringify(configOutput, null, 2)}
              </pre>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
