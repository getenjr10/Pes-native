import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileCode2, FolderGit2, Check, Copy } from 'lucide-react';
import type { NativeSourceEntry, SubmoduleInfo } from '../types';
import { formatBytes } from '../utils/format';

interface NativeSourcesViewProps {
  files: NativeSourceEntry[];
  submodules: SubmoduleInfo[];
  loading: boolean;
}

export const NativeSourcesView: React.FC<NativeSourcesViewProps> = ({
  files,
  submodules,
  loading,
}) => {
  const [groupFilter, setGroupFilter] = useState<
    'core' | 'headers' | 'glibc' | 'submodules'
  >('core');
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [fileLoading, setFileLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const visibleFiles = useMemo(() => {
    if (groupFilter === 'core') {
      return files.filter((f) => f.group === 'android_alsa');
    }
    if (groupFilter === 'glibc') {
      return files.filter((f) => f.group === 'glibc_patches');
    }
    if (groupFilter === 'headers') {
      return files.filter((f) => f.group === 'android_alsa_headers');
    }
    return [];
  }, [files, groupFilter]);

  useEffect(() => {
    if (groupFilter === 'submodules') return;
    if (visibleFiles.length > 0 && !visibleFiles.some((f) => f.path === selectedPath)) {
      setSelectedPath(visibleFiles[0].path);
    }
  }, [groupFilter, visibleFiles, selectedPath]);

  useEffect(() => {
    if (!selectedPath || groupFilter === 'submodules') return;
    let cancelled = false;
    setFileLoading(true);
    fetch(`/api/native-sources/file?path=${encodeURIComponent(selectedPath)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setContent(d.content || '');
      })
      .catch(() => {
        if (!cancelled) setContent('// Unable to read file.');
      })
      .finally(() => {
        if (!cancelled) setFileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPath, groupFilter]);

  const copyContent = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        Loading native sources…
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-6 py-3">
        <button
          type="button"
          onClick={() => setGroupFilter('core')}
          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
            groupFilter === 'core'
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          android_alsa ({files.filter((f) => f.group === 'android_alsa').length})
        </button>
        <button
          type="button"
          onClick={() => setGroupFilter('glibc')}
          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
            groupFilter === 'glibc'
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          glibc_patches ({files.filter((f) => f.group === 'glibc_patches').length})
        </button>
        <button
          type="button"
          onClick={() => setGroupFilter('headers')}
          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
            groupFilter === 'headers'
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          ALSA Headers ({files.filter((f) => f.group === 'android_alsa_headers').length})
        </button>
        <button
          type="button"
          onClick={() => setGroupFilter('submodules')}
          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
            groupFilter === 'submodules'
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          Unbundled Submodules ({submodules.length})
        </button>
      </div>

      {groupFilter === 'submodules' ? (
        <div className="mx-auto w-full max-w-4xl flex-1 overflow-y-auto px-6 py-8">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            The imported GitHub repository references three external git
            submodules in <code className="font-mono text-xs">.gitmodules</code>{' '}
            whose source files are not checked into this workspace. The Android
            APK build requires those submodules and Android NDK tooling.
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {submodules.map((sub) => (
              <div
                key={sub.name}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-center gap-2 text-slate-900">
                    <FolderGit2 className="h-4 w-4 text-sky-600" />
                    <span className="font-mono text-sm font-semibold">
                      {sub.name}
                    </span>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-slate-600">
                    <div>
                      Path:{' '}
                      <code className="font-mono text-slate-800">{sub.path}</code>
                    </div>
                    <div>
                      Branch:{' '}
                      <code className="font-mono text-slate-800">
                        {sub.branch}
                      </code>
                    </div>
                  </div>
                </div>
                <a
                  href={sub.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:underline"
                >
                  Open upstream repository
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <aside className="max-h-56 w-full shrink-0 overflow-y-auto border-b border-slate-200 bg-white md:max-h-none md:w-72 md:border-r md:border-b-0">
            <div className="divide-y divide-slate-100">
              {visibleFiles.map((f) => (
                <button
                  key={f.path}
                  type="button"
                  onClick={() => setSelectedPath(f.path)}
                  className={`flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left text-xs transition ${
                    selectedPath === f.path
                      ? 'border-l-2 border-l-sky-600 bg-sky-50/70 text-sky-900'
                      : 'border-l-2 border-l-transparent text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate font-mono">{f.name}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-slate-400">
                    {formatBytes(f.sizeBytes)}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          <div className="flex min-h-0 flex-1 flex-col bg-slate-950">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <span className="truncate font-mono text-xs text-slate-300">
                {selectedPath}
              </span>
              <button
                type="button"
                onClick={copyContent}
                className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {fileLoading ? (
                <div className="text-xs text-slate-400">Reading file…</div>
              ) : (
                <pre className="font-mono text-xs leading-relaxed text-slate-200">
                  {content}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
