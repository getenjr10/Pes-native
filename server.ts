import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = __dirname;
const INPUT_CONTROLS_DIR = path.join(ROOT_DIR, 'input_controls');
const COMPONENTS_DIR = path.join(ROOT_DIR, 'installable_components');
const ALSA_DIR = path.join(ROOT_DIR, 'android_alsa');
const GLIBC_DIR = path.join(ROOT_DIR, 'glibc_patches');
const LOGO_PATH = path.join(ROOT_DIR, 'logo.png');
const GITMODULES_PATH = path.join(ROOT_DIR, '.gitmodules');

const COMPONENT_META: Record<
  string,
  { name: string; role: string; description: string }
> = {
  box64: {
    name: 'Box64',
    role: 'x86_64 Emulator',
    description:
      'Runs x86_64 Linux/Wine binaries on ARM64 Android devices with dynamic recompilation presets.',
  },
  dxvk: {
    name: 'DXVK',
    role: 'Direct3D 9/10/11 → Vulkan',
    description:
      'Vulkan-based translation layer for Direct3D 8/9/10/11 applications and Windows games.',
  },
  turnip: {
    name: 'Turnip (Mesa)',
    role: 'Vulkan Driver (Adreno)',
    description:
      'Open-source Mesa Freedreno Vulkan driver builds targeting Qualcomm Adreno GPUs.',
  },
  vkd3d: {
    name: 'VKD3D-Proton',
    role: 'Direct3D 12 → Vulkan',
    description:
      'Translation layer converting Direct3D 12 API calls to Vulkan for newer Windows titles.',
  },
  wined3d: {
    name: 'WineD3D',
    role: 'Direct3D → OpenGL/Vulkan',
    description:
      'Wine built-in Direct3D implementation useful for older titles or non-Adreno GPUs.',
  },
};

function isInsideDir(baseDir: string, targetPath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return (
    resolvedTarget === resolvedBase ||
    resolvedTarget.startsWith(resolvedBase + path.sep)
  );
}

function sanitizeProfileFilename(rawName: string): string | null {
  const cleaned = path.basename(rawName).replace(/\.icp$/i, '').trim();
  if (!cleaned || cleaned.length > 80) return null;
  if (/[<>:"/\\|?*\x00-\x1f]/.test(cleaned)) return null;
  return `${cleaned}.icp`;
}

async function listFilesRecursive(
  dir: string,
  baseDir: string,
): Promise<string[]> {
  const out: string[] = [];
  let entries: fs.Dirent[];
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const nested = await listFilesRecursive(full, baseDir);
      out.push(...nested);
    } else if (entry.isFile()) {
      out.push(path.relative(baseDir, full).split(path.sep).join('/'));
    }
  }
  return out;
}

function parseVersionFromArchive(category: string, filename: string): string {
  const withoutExt = filename.replace(/\.tzst$/i, '');
  const prefix = `${category}-`;
  if (withoutExt.toLowerCase().startsWith(prefix.toLowerCase())) {
    return withoutExt.slice(prefix.length);
  }
  return withoutExt;
}

function parseGitmodules(content: string) {
  const submodules: Array<{
    name: string;
    path: string;
    url: string;
    branch: string;
  }> = [];
  let current: {
    name: string;
    path: string;
    url: string;
    branch: string;
  } | null = null;

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    const headerMatch = /^\[submodule\s+"([^"]+)"\]$/.exec(line);
    if (headerMatch) {
      if (current) submodules.push(current);
      current = { name: headerMatch[1], path: '', url: '', branch: 'main' };
      continue;
    }
    if (!current) continue;
    const kv = /^([a-zA-Z]+)\s*=\s*(.+)$/.exec(line);
    if (!kv) continue;
    const key = kv[1];
    const value = kv[2].trim();
    if (key === 'path') current.path = value;
    if (key === 'url') current.url = value;
    if (key === 'branch') current.branch = value;
  }
  if (current) submodules.push(current);
  return submodules;
}

async function readProfileIndex(): Promise<string[]> {
  try {
    const raw = await fsp.readFile(path.join(INPUT_CONTROLS_DIR, 'index.txt'), 'utf8');
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.endsWith('.icp'));
    if (lines.length > 0) return lines;
  } catch {
    // fall back to directory scan
  }
  const files = await fsp.readdir(INPUT_CONTROLS_DIR);
  return files.filter((f) => f.endsWith('.icp')).sort((a, b) => a.localeCompare(b));
}

async function updateProfileIndex(newFilename: string): Promise<void> {
  const existing = await readProfileIndex();
  if (!existing.includes(newFilename)) {
    existing.push(newFilename);
    existing.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    await fsp.writeFile(
      path.join(INPUT_CONTROLS_DIR, 'index.txt'),
      `${existing.join('\n')}\n`,
      'utf8',
    );
  }
}

function validateProfileBody(body: unknown): {
  valid: true;
  profile: {
    id: number;
    name: string;
    cursorSpeed: number;
    elements: Array<Record<string, unknown>>;
  };
} | { valid: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Profile payload must be an object.' };
  }
  const obj = body as Record<string, unknown>;
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!name) return { valid: false, error: 'Profile name is required.' };
  const id = typeof obj.id === 'number' && Number.isFinite(obj.id) ? Math.round(obj.id) : 1;
  const cursorSpeed =
    typeof obj.cursorSpeed === 'number' && Number.isFinite(obj.cursorSpeed)
      ? Math.max(0.1, Math.min(5, obj.cursorSpeed))
      : 1;
  if (!Array.isArray(obj.elements)) {
    return { valid: false, error: 'elements must be an array.' };
  }
  const validTypes = new Set(['BUTTON', 'D_PAD', 'STICK', 'RANGE_BUTTON']);
  const validShapes = new Set(['CIRCLE', 'RECT', 'ROUND_RECT', 'SQUARE']);
  const elements = obj.elements.map((item) => {
    const el = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const type = validTypes.has(String(el.type)) ? String(el.type) : 'BUTTON';
    const shape = validShapes.has(String(el.shape)) ? String(el.shape) : 'CIRCLE';
    const bindings = Array.isArray(el.bindings)
      ? el.bindings.slice(0, 4).map((b) => String(b || 'NONE'))
      : ['NONE', 'NONE', 'NONE', 'NONE'];
    while (bindings.length < 4) bindings.push('NONE');
    const out: Record<string, unknown> = {
      type,
      shape,
      bindings,
      scale:
        typeof el.scale === 'number' && Number.isFinite(el.scale)
          ? Math.max(0.3, Math.min(2.5, el.scale))
          : 1,
      x:
        typeof el.x === 'number' && Number.isFinite(el.x)
          ? Math.max(0, Math.min(1, el.x))
          : 0.5,
      y:
        typeof el.y === 'number' && Number.isFinite(el.y)
          ? Math.max(0, Math.min(1, el.y))
          : 0.5,
      toggleSwitch: Boolean(el.toggleSwitch),
      text: typeof el.text === 'string' ? el.text.slice(0, 20) : '',
      iconId:
        typeof el.iconId === 'number' && Number.isFinite(el.iconId)
          ? Math.max(0, Math.round(el.iconId))
          : 0,
    };
    if (type === 'RANGE_BUTTON' && typeof el.range === 'string') {
      out.range = el.range;
    }
    return out;
  });

  return { valid: true, profile: { id, name, cursorSpeed, elements } };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/logo', (_req: Request, res: Response) => {
    if (fs.existsSync(LOGO_PATH)) {
      res.sendFile(LOGO_PATH);
      return;
    }
    res.status(404).end();
  });

  app.get('/api/profiles', async (_req: Request, res: Response) => {
    try {
      const files = await readProfileIndex();
      const profiles = [];
      for (const filename of files) {
        const filePath = path.join(INPUT_CONTROLS_DIR, filename);
        if (!isInsideDir(INPUT_CONTROLS_DIR, filePath)) continue;
        try {
          const [raw, stat] = await Promise.all([
            fsp.readFile(filePath, 'utf8'),
            fsp.stat(filePath),
          ]);
          const data = JSON.parse(raw);
          const counts: Record<string, number> = {
            BUTTON: 0,
            D_PAD: 0,
            STICK: 0,
            RANGE_BUTTON: 0,
          };
          const elements = Array.isArray(data.elements) ? data.elements : [];
          for (const el of elements) {
            if (el && typeof el.type === 'string' && el.type in counts) {
              counts[el.type] += 1;
            }
          }
          profiles.push({
            id: Number(data.id) || 0,
            name: String(data.name || filename.replace(/\.icp$/i, '')),
            filename,
            cursorSpeed: typeof data.cursorSpeed === 'number' ? data.cursorSpeed : 1,
            elementCount: elements.length,
            counts,
            sizeBytes: stat.size,
          });
        } catch {
          // Skip malformed profile files
        }
      }
      res.json({ profiles });
    } catch (err) {
      res.status(500).json({ error: 'Failed to load input control profiles.' });
    }
  });

  app.get('/api/profiles/:filename', async (req: Request, res: Response) => {
    const filename = sanitizeProfileFilename(String(req.params.filename || ''));
    if (!filename) {
      res.status(400).json({ error: 'Invalid profile filename.' });
      return;
    }
    const filePath = path.join(INPUT_CONTROLS_DIR, filename);
    if (!isInsideDir(INPUT_CONTROLS_DIR, filePath)) {
      res.status(403).json({ error: 'Forbidden path.' });
      return;
    }
    try {
      const raw = await fsp.readFile(filePath, 'utf8');
      res.json({ filename, profile: JSON.parse(raw) });
    } catch {
      res.status(404).json({ error: 'Profile not found.' });
    }
  });

  app.post('/api/profiles', async (req: Request, res: Response) => {
    const parsed = validateProfileBody(req.body);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const filename = sanitizeProfileFilename(parsed.profile.name);
    if (!filename) {
      res.status(400).json({ error: 'Invalid profile name.' });
      return;
    }
    const filePath = path.join(INPUT_CONTROLS_DIR, filename);
    if (!isInsideDir(INPUT_CONTROLS_DIR, filePath)) {
      res.status(403).json({ error: 'Forbidden path.' });
      return;
    }
    try {
      await fsp.writeFile(filePath, JSON.stringify(parsed.profile), 'utf8');
      await updateProfileIndex(filename);
      res.status(201).json({ filename, profile: parsed.profile });
    } catch {
      res.status(500).json({ error: 'Failed to create profile.' });
    }
  });

  app.put('/api/profiles/:filename', async (req: Request, res: Response) => {
    const filename = sanitizeProfileFilename(String(req.params.filename || ''));
    if (!filename) {
      res.status(400).json({ error: 'Invalid profile filename.' });
      return;
    }
    const parsed = validateProfileBody(req.body);
    if (!parsed.valid) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    const filePath = path.join(INPUT_CONTROLS_DIR, filename);
    if (!isInsideDir(INPUT_CONTROLS_DIR, filePath)) {
      res.status(403).json({ error: 'Forbidden path.' });
      return;
    }
    try {
      await fsp.writeFile(filePath, JSON.stringify(parsed.profile), 'utf8');
      await updateProfileIndex(filename);
      res.json({ filename, profile: parsed.profile });
    } catch {
      res.status(500).json({ error: 'Failed to save profile.' });
    }
  });

  app.get('/api/components', async (_req: Request, res: Response) => {
    try {
      const entries = await fsp.readdir(COMPONENTS_DIR, { withFileTypes: true });
      const categories = [];
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const catId = entry.name;
        const catDir = path.join(COMPONENTS_DIR, catId);
        let manifest = '';
        let files: string[] = [];
        try {
          manifest = await fsp.readFile(path.join(catDir, 'index.txt'), 'utf8');
          files = manifest
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter((l) => l.endsWith('.tzst'));
        } catch {
          const all = await fsp.readdir(catDir);
          files = all.filter((f) => f.endsWith('.tzst')).sort();
          manifest = `${files.join('\n')}\n`;
        }
        const archives = [];
        for (const filename of files) {
          const safeName = path.basename(filename);
          const archivePath = path.join(catDir, safeName);
          if (!isInsideDir(catDir, archivePath)) continue;
          try {
            const stat = await fsp.stat(archivePath);
            archives.push({
              filename: safeName,
              version: parseVersionFromArchive(catId, safeName),
              sizeBytes: stat.size,
              downloadUrl: `/api/components/${encodeURIComponent(catId)}/${encodeURIComponent(safeName)}/download`,
            });
          } catch {
            // Skip missing archive referenced in index.txt
          }
        }
        const meta = COMPONENT_META[catId] || {
          name: catId.toUpperCase(),
          role: 'Installable Component',
          description: `Component archives in installable_components/${catId}/`,
        };
        categories.push({
          id: catId,
          name: meta.name,
          role: meta.role,
          description: meta.description,
          manifest: manifest.trim(),
          archives,
        });
      }
      categories.sort((a, b) => a.name.localeCompare(b.name));
      res.json({ categories });
    } catch {
      res.status(500).json({ error: 'Failed to read installable components.' });
    }
  });

  app.get(
    '/api/components/:category/:filename/download',
    async (req: Request, res: Response) => {
      const category = path.basename(String(req.params.category || ''));
      const filename = path.basename(String(req.params.filename || ''));
      if (!category || !filename || !filename.endsWith('.tzst')) {
        res.status(400).json({ error: 'Invalid archive reference.' });
        return;
      }
      const archivePath = path.join(COMPONENTS_DIR, category, filename);
      if (!isInsideDir(COMPONENTS_DIR, archivePath)) {
        res.status(403).json({ error: 'Forbidden path.' });
        return;
      }
      if (!fs.existsSync(archivePath)) {
        res.status(404).json({ error: 'Archive not found.' });
        return;
      }
      res.download(archivePath, filename);
    },
  );

  app.get('/api/native-sources', async (_req: Request, res: Response) => {
    try {
      const [alsaRel, glibcRel] = await Promise.all([
        listFilesRecursive(ALSA_DIR, ROOT_DIR),
        listFilesRecursive(GLIBC_DIR, ROOT_DIR),
      ]);
      const allPaths = [...alsaRel, ...glibcRel].sort((a, b) => a.localeCompare(b));
      const files = [];
      for (const relPath of allPaths) {
        const fullPath = path.join(ROOT_DIR, relPath);
        if (!isInsideDir(ALSA_DIR, fullPath) && !isInsideDir(GLIBC_DIR, fullPath)) {
          continue;
        }
        try {
          const stat = await fsp.stat(fullPath);
          const group = relPath.startsWith('glibc_patches/')
            ? 'glibc_patches'
            : relPath.startsWith('android_alsa/include/')
              ? 'android_alsa_headers'
              : 'android_alsa';
          files.push({
            path: relPath,
            name: path.basename(relPath),
            group,
            sizeBytes: stat.size,
            ext: path.extname(relPath).replace(/^\./, '').toLowerCase() || 'txt',
          });
        } catch {
          // ignore
        }
      }
      let submodules: ReturnType<typeof parseGitmodules> = [];
      try {
        const raw = await fsp.readFile(GITMODULES_PATH, 'utf8');
        submodules = parseGitmodules(raw);
      } catch {
        // ignore
      }
      res.json({ files, submodules });
    } catch {
      res.status(500).json({ error: 'Failed to scan native source files.' });
    }
  });

  app.get('/api/native-sources/file', async (req: Request, res: Response) => {
    const relPath = String(req.query.path || '');
    if (!relPath || relPath.includes('\0')) {
      res.status(400).json({ error: 'File path is required.' });
      return;
    }
    const resolved = path.resolve(ROOT_DIR, relPath);
    if (!isInsideDir(ALSA_DIR, resolved) && !isInsideDir(GLIBC_DIR, resolved)) {
      res.status(403).json({ error: 'Access restricted to android_alsa and glibc_patches.' });
      return;
    }
    try {
      const content = await fsp.readFile(resolved, 'utf8');
      res.json({
        path: path.relative(ROOT_DIR, resolved).split(path.sep).join('/'),
        content,
      });
    } catch {
      res.status(404).json({ error: 'Source file not found.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.join(ROOT_DIR, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Winlator Companion running at http://0.0.0.0:${port}`);
  });
}

startServer();
