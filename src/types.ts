export type ControlElementType = 'BUTTON' | 'D_PAD' | 'STICK' | 'RANGE_BUTTON';
export type ControlElementShape = 'CIRCLE' | 'RECT' | 'ROUND_RECT' | 'SQUARE';
export type ControlRange = 'FROM_0_TO_9' | 'FROM_F1_TO_F12' | 'FROM_A_TO_Z' | 'FROM_NP0_TO_NP9';

export interface ControlElement {
  type: ControlElementType;
  shape: ControlElementShape;
  bindings: string[];
  scale: number;
  x: number;
  y: number;
  toggleSwitch: boolean;
  text: string;
  iconId: number;
  range?: ControlRange;
}

export interface InputProfile {
  id: number;
  name: string;
  cursorSpeed: number;
  elements: ControlElement[];
}

export interface InputProfileSummary {
  id: number;
  name: string;
  filename: string;
  cursorSpeed: number;
  elementCount: number;
  counts: Record<ControlElementType, number>;
  sizeBytes: number;
}

export interface ComponentArchive {
  filename: string;
  version: string;
  sizeBytes: number;
  downloadUrl: string;
}

export interface ComponentCategory {
  id: string;
  name: string;
  description: string;
  role: string;
  manifest: string;
  archives: ComponentArchive[];
}

export interface NativeSourceEntry {
  path: string;
  name: string;
  group: 'android_alsa' | 'android_alsa_headers' | 'glibc_patches';
  sizeBytes: number;
  ext: string;
}

export interface SubmoduleInfo {
  name: string;
  path: string;
  url: string;
  branch: string;
}

export interface ContainerPreset {
  id: string;
  name: string;
  gameHint: string;
  box64Version: string;
  box64Preset: 'Stability' | 'Intermediate' | 'Performance';
  graphicsDriver: 'turnip' | 'virgl' | 'zink';
  turnipVersion: string;
  dxWrapper: 'dxvk' | 'vkd3d' | 'wined3d';
  dxvkVersion: string;
  vkd3dVersion: string;
  wined3dVersion: string;
  screenWidth: number;
  screenHeight: number;
  audioDriver: 'ALSA' | 'PulseAudio';
  audioLatencyMs: number;
  forceFullscreen: boolean;
  unityForceGfxDirect: boolean;
  legacyMesaMaxYear: boolean;
  wineMonoRecommended: boolean;
  execArgs: string;
  envVars: Array<{ key: string; value: string }>;
  inputProfile: string;
  updatedAt: string;
}
