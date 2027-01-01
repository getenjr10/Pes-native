import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Package, Layers } from 'lucide-react';
import type { ComponentCategory } from '../types';
import { formatBytes } from '../utils/format';

interface ComponentsViewProps {
  categories: ComponentCategory[];
  loading: boolean;
}

export const ComponentsView: React.FC<ComponentsViewProps> = ({
  categories,
  loading,
}) => {
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const totalArchives = useMemo(
    () => categories.reduce((sum, c) => sum + c.archives.length, 0),
    [categories],
  );
  const totalBytes = useMemo(
    () =>
      categories.reduce(
        (sum, c) => sum + c.archives.reduce((s, a) => s + a.sizeBytes, 0),
        0,
      ),
    [categories],
  );

  const visible = useMemo(() => {
    if (selectedCat === 'all') return categories;
    return categories.filter((c) => c.id === selectedCat);
  }, [categories, selectedCat]);

  const copyManifest = async (cat: ComponentCategory) => {
    try {
      await navigator.clipboard.writeText(cat.manifest);
      setCopiedId(cat.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // clipboard unavailable
    }
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-slate-500">
        Scanning installable_components…
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-full max-w-6xl flex-col gap-6 overflow-y-auto px-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Installable Components
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Bundled `.tzst` archives read directly from{' '}
            <span className="font-mono text-xs text-slate-800">
              installable_components/
            </span>
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm">
          <div>
            <div className="text-xs text-slate-500">Categories</div>
            <div className="font-mono font-semibold text-slate-900">
              {categories.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Archives</div>
            <div className="font-mono font-semibold text-slate-900">
              {totalArchives}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Size</div>
            <div className="font-mono font-semibold text-slate-900">
              {formatBytes(totalBytes)}
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCat('all')}
          className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
            selectedCat === 'all'
              ? 'border-sky-600 bg-sky-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          All ({totalArchives})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCat(cat.id)}
            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
              selectedCat === cat.id
                ? 'border-sky-600 bg-sky-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cat.name} ({cat.archives.length})
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5">
        {visible.map((cat) => {
          const catSize = cat.archives.reduce((s, a) => s + a.sizeBytes, 0);
          return (
            <section
              key={cat.id}
              className="overflow-hidden rounded-lg border border-slate-200 bg-white"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 rounded-md border border-sky-200 bg-sky-50 p-2 text-sky-700">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="text-base font-semibold text-slate-900">
                        {cat.name}
                      </h2>
                      <span className="text-xs font-medium text-sky-700">
                        {cat.role}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {cat.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-slate-500">
                    {formatBytes(catSize)}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyManifest(cat)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === cat.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy index.txt
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                      <th className="px-5 py-2.5">Version</th>
                      <th className="px-5 py-2.5">Archive File</th>
                      <th className="px-5 py-2.5 text-right">Size</th>
                      <th className="px-5 py-2.5 text-right">Download</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cat.archives.map((arch, idx) => (
                      <tr key={arch.filename} className="hover:bg-slate-50/70">
                        <td className="px-5 py-2.5 font-mono text-xs font-semibold text-slate-900">
                          {arch.version}
                          {idx === cat.archives.length - 1 && (
                            <span className="ml-2 font-sans text-[11px] font-medium text-sky-600">
                              Latest
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-2.5 font-mono text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1.5">
                            <Package className="h-3.5 w-3.5 text-slate-400" />
                            {arch.filename}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 text-right font-mono text-xs text-slate-600">
                          {formatBytes(arch.sizeBytes)}
                        </td>
                        <td className="px-5 py-2.5 text-right">
                          <a
                            href={arch.downloadUrl}
                            download={arch.filename}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-700"
                          >
                            <Download className="h-3 w-3" />
                            .tzst
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
