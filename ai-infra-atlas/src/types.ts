export type ClusterId =
  | 'dsl'
  | 'kernels'
  | 'inference'
  | 'training'
  | 'comm'
  | 'compiler'
  | 'profiling';

export type LicenseType = 'oss' | 'closed';

export type ViewMode = 'graph' | 'blueprint' | 'circuits' | 'matrix';

export interface ClusterMeta {
  id: ClusterId;
  name: string;
  short: string;
  layerOrder: number;
  layerBadge: string;
  layerTitle: string;
  subtitle: string;
  colorDark: string;
  colorLight: string;
  angle: number;
  orbitRadius: number;
}

export interface InfraNode {
  id: string;
  name: string;
  cluster: ClusterId;
  hub: boolean;
  license: LicenseType;
  org: string;
  repo: string;
  tagline: string;
  memoryHook: string;
  quickTip: string;
  hardware: string[];
  tags: string[];
}

export interface InfraEdge {
  source: string;
  target: string;
  label: string;
}

export interface MemoryCircuit {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  desc: string;
  accent: string;
  nodes: string[];
  stepNotes: Record<string, string>;
}
