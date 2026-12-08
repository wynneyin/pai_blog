import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Command,
  GitBranch,
  Layers,
  Moon,
  Network,
  Pause,
  Play,
  Search,
  Sparkles,
  Sun,
  Table2,
  Trophy,
  X,
} from 'lucide-react';
import { BlueprintLayersView } from './components/BlueprintLayersView';
import { CircuitsPlaybookView } from './components/CircuitsPlaybookView';
import { ComparisonMatrixView } from './components/ComparisonMatrixView';
import { ConstellationCanvas } from './components/ConstellationCanvas';
import { NodeInspector } from './components/NodeInspector';
import { SpotlightModal } from './components/SpotlightModal';
import { CLUSTERS, CIRCUITS, EDGES, NODES } from './data/aiInfraData';
import { ClusterId, LicenseType, MemoryCircuit, ViewMode } from './types';

const STORAGE_KEY = 'ai_infra_memory_atlas_mastered_v1';

export const App: React.FC = () => {
  const [view, setView] = useState<ViewMode>('graph');
  const [selectedId, setSelectedId] = useState<string>('triton');
  const [activeCluster, setActiveCluster] = useState<ClusterId | 'all'>('all');
  const [licenseFilter, setLicenseFilter] = useState<'all' | LicenseType>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [lightMode, setLightMode] = useState<boolean>(false);
  const [spotlightOpen, setSpotlightOpen] = useState<boolean>(false);
  const [flyToTrigger, setFlyToTrigger] = useState<number>(0);

  // Guided Memory Circuit & Auto-Tour state
  const [activeCircuit, setActiveCircuit] = useState<MemoryCircuit | null>(null);
  const [circuitStepIndex, setCircuitStepIndex] = useState<number | null>(null);
  const [autoTourPlaying, setAutoTourPlaying] = useState<boolean>(false);

  // Memory Mastery state persisted in localStorage
  const [masteredIds, setMasteredIds] = useState<Set<string>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return new Set(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
    return new Set(['triton', 'vllm', 'nsys']);
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...masteredIds]));
    } catch {
      // ignore storage errors
    }
  }, [masteredIds]);

  // Global keyboard shortcut: Ctrl+K / Cmd+K or '/' opens Spotlight search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen((v) => !v);
      } else if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        setSpotlightOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Auto-Tour timer steps smoothly across the active Memory Circuit
  useEffect(() => {
    if (!autoTourPlaying || !activeCircuit) return;
    const timer = window.setInterval(() => {
      setCircuitStepIndex((prev) => {
        const nextIdx = prev === null ? 0 : (prev + 1) % activeCircuit.nodes.length;
        const nid = activeCircuit.nodes[nextIdx];
        setSelectedId(nid);
        setFlyToTrigger((t) => t + 1);
        return nextIdx;
      });
    }, 3600);
    return () => window.clearInterval(timer);
  }, [autoTourPlaying, activeCircuit]);

  const selectedNode = useMemo(
    () => NODES.find((n) => n.id === selectedId) || NODES[0],
    [selectedId]
  );

  const toggleMastered = (id: string) => {
    setMasteredIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const focusNodeInGraph = (id: string) => {
    setSelectedId(id);
    if (view !== 'graph') setView('graph');
    setFlyToTrigger((t) => t + 1);
  };

  const launchCircuit = (circuit: MemoryCircuit, autoTour: boolean) => {
    setActiveCluster('all');
    setLicenseFilter('all');
    setSearchQuery('');
    setActiveCircuit(circuit);
    setCircuitStepIndex(0);
    setSelectedId(circuit.nodes[0]);
    setView('graph');
    setFlyToTrigger((t) => t + 1);
    setAutoTourPlaying(autoTour);
  };

  const stepCircuit = (delta: number) => {
    if (!activeCircuit) return;
    setAutoTourPlaying(false);
    const len = activeCircuit.nodes.length;
    const nextIdx = (((circuitStepIndex ?? 0) + delta) % len + len) % len;
    setCircuitStepIndex(nextIdx);
    setSelectedId(activeCircuit.nodes[nextIdx]);
    setFlyToTrigger((t) => t + 1);
  };

  const exitCircuit = () => {
    setAutoTourPlaying(false);
    setActiveCircuit(null);
    setCircuitStepIndex(null);
  };

  const masteryPct = Math.round((masteredIds.size / NODES.length) * 100);

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-300 ${
        lightMode ? 'bg-slate-100 text-slate-900' : 'bg-[#050814] text-slate-100'
      }`}
    >
      {/* Top Glass HUD Navigation */}
      <header
        className={`sticky top-0 z-30 border-b px-4 py-2.5 space-y-2.5 ${
          lightMode
            ? 'bg-white/90 border-slate-200 backdrop-blur-xl'
            : 'bg-[#070b19]/85 border-white/10 backdrop-blur-xl'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand & Live Memory Mastery Meter */}
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              title="返回 Wynne · GPU & AI Infra 博客首页"
              className="group flex items-center gap-2.5 pr-2.5 rounded-xl transition shrink-0"
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-[11px] font-extrabold text-[19px] text-white shadow-[0_3px_0_rgba(59,98,158,0.45)] group-hover:-rotate-6 group-hover:scale-105 transition"
                style={{
                  background: 'linear-gradient(145deg, #2b3f8c, #1d2963)',
                  fontFamily: "'Space Grotesk', sans-serif",
                }}
              >
                W<span className="text-[#ff9ec2]">.</span>
              </span>
              <span
                className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition ${
                  lightMode
                    ? 'bg-slate-100 border-slate-200 text-slate-700 group-hover:border-sky-400 group-hover:text-sky-600'
                    : 'bg-white/[0.04] border-white/10 text-slate-300 group-hover:border-cyan-400/50 group-hover:text-cyan-300'
                }`}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                返回首页
              </span>
            </a>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                  AI Infra 记忆星图 · Neural Memory Atlas
                </h1>
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/15 text-cyan-400 border border-cyan-400/25">
                  {NODES.length} 核心节点 · {EDGES.length} 突触连线
                </span>
              </div>

              {/* Memory Mastery Progress Bar */}
              <div className="flex items-center gap-2 mt-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 font-semibold">
                  <Trophy className="w-3 h-3" /> 记忆点亮 {masteredIds.size}/{NODES.length} ({masteryPct}%)
                </span>
                <div className="w-24 sm:w-32 h-1.5 rounded-full bg-slate-500/20 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-400 transition-all duration-300"
                    style={{ width: `${masteryPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 4-Mode Switcher */}
          <div
            className={`inline-flex rounded-xl border p-1 text-xs ${
              lightMode ? 'bg-slate-100 border-slate-200' : 'bg-slate-900/90 border-white/10'
            }`}
          >
            {(
              [
                { id: 'graph', label: '星云图谱', icon: Network },
                { id: 'blueprint', label: '七层蓝图', icon: Layers },
                { id: 'circuits', label: '记忆回路', icon: GitBranch },
                { id: 'matrix', label: '全景矩阵', icon: Table2 },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition ${
                    active
                      ? 'bg-gradient-to-r from-cyan-400 to-sky-500 text-slate-950 shadow-sm'
                      : lightMode
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search + License Filter + Spotlight + Theme Switch */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="筛选标签 / 硬件 / 关键字..."
                className={`w-full rounded-xl border pl-8 pr-7 py-1.5 text-xs focus:outline-none focus:border-cyan-400 transition ${
                  lightMode
                    ? 'bg-slate-50 border-slate-200 text-slate-900'
                    : 'bg-slate-900/80 border-white/10 text-slate-100'
                }`}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={licenseFilter}
              onChange={(e) => setLicenseFilter(e.target.value as 'all' | LicenseType)}
              className={`rounded-xl border px-2.5 py-1.5 text-xs font-medium focus:outline-none ${
                lightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-slate-900/80 border-white/10 text-slate-200'
              }`}
            >
              <option value="all">全部 (开源+闭源)</option>
              <option value="oss">仅开源项目</option>
              <option value="closed">闭源 / 官方利器</option>
            </select>

            <button
              onClick={() => setSpotlightOpen(true)}
              title="全局瞬移搜索 (Ctrl+K)"
              className={`hidden md:inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                lightMode
                  ? 'bg-slate-50 border-slate-200 text-slate-600 hover:border-sky-400'
                  : 'bg-slate-900/80 border-white/10 text-slate-300 hover:border-cyan-400/50'
              }`}
            >
              <Command className="w-3.5 h-3.5 text-cyan-400" />
              <span>K</span>
            </button>

            <button
              onClick={() => setLightMode((v) => !v)}
              title={lightMode ? '切换至深空星云模式' : '切换至日间纸张模式'}
              className={`p-2 rounded-xl border transition ${
                lightMode
                  ? 'bg-slate-50 border-slate-200 text-amber-600 hover:bg-slate-100'
                  : 'bg-slate-900/80 border-white/10 text-amber-300 hover:bg-white/10'
              }`}
            >
              {lightMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Second Row: 7 Constellation Domain Pills + Quick Guided Circuits */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              onClick={() => {
                setActiveCluster('all');
                exitCircuit();
              }}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap transition ${
                activeCluster === 'all' && !activeCircuit
                  ? 'bg-cyan-500 text-slate-950 border-transparent'
                  : lightMode
                  ? 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                  : 'bg-white/[0.04] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              全部星系 ({NODES.length})
            </button>

            {CLUSTERS.map((c) => {
              const col = lightMode ? c.colorLight : c.colorDark;
              const active = activeCluster === c.id;
              const count = NODES.filter((n) => n.cluster === c.id).length;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    exitCircuit();
                    setActiveCluster(active ? 'all' : c.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border whitespace-nowrap transition ${
                    active
                      ? 'text-slate-950 font-bold border-transparent shadow-sm'
                      : lightMode
                      ? 'bg-white border-slate-200 text-slate-700 hover:border-slate-400'
                      : 'bg-white/[0.03] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                  style={active ? { backgroundColor: col } : undefined}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: active ? '#050814' : col }}
                  />
                  {c.short}
                  <span className={active ? 'opacity-80' : 'text-slate-400'}>{count}</span>
                </button>
              );
            })}
          </div>

          {/* Quick One-Click Circuit Pills on Desktop */}
          <div className="hidden xl:flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] text-slate-400 inline-flex items-center gap-1 mr-0.5">
              <Sparkles className="w-3 h-3 text-amber-400" /> 实战巡航:
            </span>
            {CIRCUITS.map((cir) => {
              const isOn = activeCircuit?.id === cir.id;
              return (
                <button
                  key={cir.id}
                  onClick={() => (isOn ? exitCircuit() : launchCircuit(cir, true))}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap ${
                    isOn
                      ? 'text-slate-950 border-transparent shadow-md'
                      : lightMode
                      ? 'bg-slate-50 border-slate-200 text-slate-700 hover:border-sky-400'
                      : 'bg-slate-900 border-white/10 text-slate-300 hover:border-cyan-400/50'
                  }`}
                  style={isOn ? { backgroundColor: cir.accent } : undefined}
                >
                  {cir.badge.split(' · ')[1]}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col lg:flex-row relative min-h-0">
        {view === 'graph' && (
          <div className="relative flex-1 flex flex-col min-h-[580px] lg:h-[calc(100vh-106px)]">
            {/* Guided Circuit Tour HUD Banner */}
            {activeCircuit && (
              <div
                className={`absolute top-4 left-4 right-16 sm:right-auto sm:max-w-xl z-20 rounded-2xl border p-3.5 shadow-2xl ${
                  lightMode
                    ? 'bg-white/95 border-slate-200 text-slate-900'
                    : 'bg-slate-950/90 border-cyan-400/30 text-slate-100 backdrop-blur-xl'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-bold text-slate-950"
                      style={{ backgroundColor: activeCircuit.accent }}
                    >
                      {activeCircuit.badge}
                    </span>
                    <span className="text-xs font-bold truncate">{activeCircuit.title}</span>
                  </div>
                  <button
                    onClick={exitCircuit}
                    className="p-1 rounded-lg hover:bg-slate-500/20 text-slate-400 shrink-0"
                    title="退出记忆回路"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {circuitStepIndex !== null && (
                  <p className={`text-xs leading-relaxed mb-2.5 ${lightMode ? 'text-slate-700' : 'text-cyan-100/90'}`}>
                    {activeCircuit.stepNotes[activeCircuit.nodes[circuitStepIndex]]}
                  </p>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => stepCircuit(-1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-500/30 text-xs font-semibold hover:border-cyan-400 transition"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" /> 上一站
                    </button>
                    <button
                      onClick={() => setAutoTourPlaying((p) => !p)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-400/30 text-xs font-semibold hover:bg-cyan-500/30 transition"
                    >
                      {autoTourPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {autoTourPlaying ? '巡航中' : '自动巡航'}
                    </button>
                    <button
                      onClick={() => stepCircuit(1)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-500/30 text-xs font-semibold hover:border-cyan-400 transition"
                    >
                      下一站 <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    站点 {(circuitStepIndex ?? 0) + 1} / {activeCircuit.nodes.length}
                  </span>
                </div>
              </div>
            )}

            <ConstellationCanvas
              selectedId={selectedId}
              onSelectNode={(id) => {
                setAutoTourPlaying(false);
                setSelectedId(id);
              }}
              activeCluster={activeCluster}
              licenseFilter={licenseFilter}
              searchQuery={searchQuery}
              activeCircuit={activeCircuit}
              circuitStepIndex={circuitStepIndex}
              masteredIds={masteredIds}
              lightMode={lightMode}
              flyToTrigger={flyToTrigger}
            />
          </div>
        )}

        {view === 'blueprint' && (
          <BlueprintLayersView
            activeCluster={activeCluster}
            licenseFilter={licenseFilter}
            searchQuery={searchQuery}
            masteredIds={masteredIds}
            onToggleMastered={toggleMastered}
            onLocateInGraph={focusNodeInGraph}
            lightMode={lightMode}
          />
        )}

        {view === 'circuits' && (
          <CircuitsPlaybookView onLaunchCircuit={launchCircuit} lightMode={lightMode} />
        )}

        {view === 'matrix' && (
          <ComparisonMatrixView
            activeCluster={activeCluster}
            licenseFilter={licenseFilter}
            searchQuery={searchQuery}
            onLocateInGraph={focusNodeInGraph}
            lightMode={lightMode}
          />
        )}

        {/* Right Side Memory Card Inspector (Always visible in Graph mode) */}
        {view === 'graph' && (
          <div className="lg:h-[calc(100vh-106px)] flex">
            <NodeInspector
              node={selectedNode}
              isMastered={masteredIds.has(selectedNode.id)}
              onToggleMastered={toggleMastered}
              onJumpToNode={focusNodeInGraph}
              onTagClick={(tag) => setSearchQuery(tag)}
              lightMode={lightMode}
            />
          </div>
        )}
      </main>

      <SpotlightModal
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        onPickNode={focusNodeInGraph}
        lightMode={lightMode}
      />
    </div>
  );
};

export default App;
