import React, { useCallback, useEffect, useState } from 'react';
import { Code2, Gamepad2, Layers, Sliders, SlidersHorizontal, Tv } from 'lucide-react';
import { LauncherView } from './components/LauncherView';
import { InputControlsView } from './components/InputControlsView';
import { FootballControlsView } from './components/FootballControlsView';
import { ComponentsView } from './components/ComponentsView';
import { ContainerConfigView } from './components/ContainerConfigView';
import { NativeSourcesView } from './components/NativeSourcesView';
import type {
  ComponentCategory,
  InputProfileSummary,
  NativeSourceEntry,
  SubmoduleInfo,
} from './types';

type TabId = 'launcher' | 'controls' | 'editpad' | 'components' | 'config' | 'sources';

export function App() {
  const [tab, setTab] = useState<TabId>('launcher');
  const [profiles, setProfiles] = useState<InputProfileSummary[]>([]);
  const [categories, setCategories] = useState<ComponentCategory[]>([]);
  const [nativeFiles, setNativeFiles] = useState<NativeSourceEntry[]>([]);
  const [submodules, setSubmodules] = useState<SubmoduleInfo[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [loadingComponents, setLoadingComponents] = useState(true);
  const [loadingSources, setLoadingSources] = useState(true);

  const fetchProfiles = useCallback(async () => {
    try {
      const res = await fetch('/api/profiles');
      const data = await res.json();
      setProfiles(Array.isArray(data.profiles) ? data.profiles : []);
    } catch {
      setProfiles([]);
    } finally {
      setLoadingProfiles(false);
    }
  }, []);

  useEffect(() => {
    fetchProfiles();
    fetch('/api/components')
      .then((r) => r.json())
      .then((d) => setCategories(Array.isArray(d.categories) ? d.categories : []))
      .catch(() => setCategories([]))
      .finally(() => setLoadingComponents(false));

    fetch('/api/native-sources')
      .then((r) => r.json())
      .then((d) => {
        setNativeFiles(Array.isArray(d.files) ? d.files : []);
        setSubmodules(Array.isArray(d.submodules) ? d.submodules : []);
      })
      .catch(() => {
        setNativeFiles([]);
        setSubmodules([]);
      })
      .finally(() => setLoadingSources(false));
  }, [fetchProfiles]);

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'launcher', label: 'Launcher', icon: <Tv className="h-4 w-4" /> },
    { id: 'editpad', label: 'Edit Kontrol', icon: <SlidersHorizontal className="h-4 w-4" /> },
    { id: 'controls', label: 'Input Controls', icon: <Gamepad2 className="h-4 w-4" /> },
    { id: 'components', label: 'Components', icon: <Layers className="h-4 w-4" /> },
    { id: 'config', label: 'Container Config', icon: <Sliders className="h-4 w-4" /> },
    { id: 'sources', label: 'Native Sources', icon: <Code2 className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900">
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-2.5">
        <div className="flex items-center gap-3">
          <img
            src="/api/logo"
            alt="Winlator"
            className="h-8 w-auto object-contain"
          />
          <span className="hidden h-5 w-px bg-slate-200 sm:inline-block" />
          <span className="hidden text-xs font-medium text-slate-500 sm:inline-block">
            Pes-native Workbench
          </span>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-sky-50 text-sky-700 ring-1 ring-sky-200'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="min-h-0 flex-1 overflow-hidden">
        {tab === 'launcher' && (
          <LauncherView
            categories={categories}
            onOpenEditControls={() => setTab('editpad')}
            onOpenComponents={() => setTab('components')}
          />
        )}
        {tab === 'editpad' && <FootballControlsView />}
        {tab === 'controls' && (
          <InputControlsView
            profiles={profiles}
            loading={loadingProfiles}
            onRefreshProfiles={fetchProfiles}
          />
        )}
        {tab === 'components' && (
          <ComponentsView categories={categories} loading={loadingComponents} />
        )}
        {tab === 'config' && (
          <ContainerConfigView categories={categories} profiles={profiles} />
        )}
        {tab === 'sources' && (
          <NativeSourcesView
            files={nativeFiles}
            submodules={submodules}
            loading={loadingSources}
          />
        )}
      </main>
    </div>
  );
}

export default App;
