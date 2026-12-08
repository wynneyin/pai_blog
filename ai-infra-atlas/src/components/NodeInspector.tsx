import React from 'react';
import {
  ArrowDownRight,
  ArrowUpLeft,
  Brain,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Lock,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { CLUSTERS, EDGES, NODES } from '../data/aiInfraData';
import { InfraNode } from '../types';

interface Props {
  node: InfraNode;
  isMastered: boolean;
  onToggleMastered: (id: string) => void;
  onJumpToNode: (id: string) => void;
  onTagClick: (tag: string) => void;
  lightMode: boolean;
}

export const NodeInspector: React.FC<Props> = ({
  node,
  isMastered,
  onToggleMastered,
  onJumpToNode,
  onTagClick,
  lightMode,
}) => {
  const cluster = CLUSTERS.find((c) => c.id === node.cluster)!;
  const accent = lightMode ? cluster.colorLight : cluster.colorDark;

  const nodeMap = React.useMemo(() => Object.fromEntries(NODES.map((n) => [n.id, n])), []);

  const outgoing = EDGES.filter((e) => e.source === node.id && nodeMap[e.target]);
  const incoming = EDGES.filter((e) => e.target === node.id && nodeMap[e.source]);

  return (
    <aside
      className={`w-full lg:w-[400px] xl:w-[425px] shrink-0 border-t lg:border-t-0 lg:border-l flex flex-col h-full overflow-y-auto ${
        lightMode
          ? 'nebula-card-light border-slate-200 text-slate-900'
          : 'nebula-card border-white/10 text-slate-100'
      }`}
    >
      {/* Top Color Accent Strip */}
      <div className="h-1 w-full shrink-0" style={{ background: `linear-gradient(90deg, ${accent}, transparent)` }} />

      <div className="p-5 space-y-4">
        {/* Badges + Mastery Button */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border"
              style={{ borderColor: `${accent}55`, color: accent, backgroundColor: `${accent}14` }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
              {cluster.short}
            </span>

            {node.license === 'oss' ? (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium border border-emerald-500/35 bg-emerald-500/10 text-emerald-400">
                开源项目
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border border-amber-500/45 bg-amber-500/15 text-amber-400">
                <Lock className="w-3 h-3" /> 闭源/官方利器
              </span>
            )}

            {node.hub && (
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                核心枢纽
              </span>
            )}
          </div>

          <button
            onClick={() => onToggleMastered(node.id)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition ${
              isMastered
                ? 'border-amber-400/60 bg-amber-400/20 text-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.25)]'
                : lightMode
                ? 'border-slate-300 bg-slate-100 text-slate-600 hover:border-amber-500'
                : 'border-white/15 bg-white/5 text-slate-300 hover:border-amber-400/50 hover:text-amber-200'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {isMastered ? '已点亮掌握' : '点亮记忆'}
          </button>
        </div>

        {/* Title & Org */}
        <div>
          <h2 className="text-xl font-bold tracking-tight leading-snug">{node.name}</h2>
          <p className={`text-xs mt-1 ${lightMode ? 'text-slate-500' : 'text-slate-400'}`}>
            主导方 / 维护团队：<span className="font-medium">{node.org}</span>
          </p>
        </div>

        {/* Tagline */}
        <p className={`text-sm leading-relaxed ${lightMode ? 'text-slate-700' : 'text-slate-200'}`}>
          {node.tagline}
        </p>

        {/* Memory Anchor Hook Box */}
        <div
          className={`rounded-2xl border p-3.5 space-y-1.5 ${
            lightMode ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/75 border-white/10'
          }`}
          style={{ boxShadow: lightMode ? 'none' : `inset 3px 0 0 ${accent}` }}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: accent }}>
            <Brain className="w-4 h-4" />
            记忆锚点 (Memory Engram)
          </div>
          <p className={`text-xs leading-relaxed ${lightMode ? 'text-slate-700' : 'text-slate-300'}`}>
            {node.memoryHook}
          </p>
        </div>

        {/* Practical Engineering Tip */}
        <div
          className={`rounded-2xl border p-3.5 space-y-1.5 ${
            lightMode ? 'bg-amber-50/70 border-amber-200/80' : 'bg-cyan-950/25 border-cyan-500/20'
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-400">
            <Terminal className="w-3.5 h-3.5" />
            实战锦囊与工程切入点
          </div>
          <p className={`text-xs leading-relaxed ${lightMode ? 'text-slate-700' : 'text-slate-300'}`}>
            {node.quickTip}
          </p>
        </div>

        {/* Hardware & Clickable Tags */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Cpu className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            {node.hardware.map((hw) => (
              <span
                key={hw}
                className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                  lightMode ? 'bg-slate-200/70 text-slate-700' : 'bg-white/5 text-slate-300 border border-white/10'
                }`}
              >
                {hw}
              </span>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {node.tags.map((t) => (
              <button
                key={t}
                onClick={() => onTagClick(t)}
                className={`px-2 py-0.5 rounded-lg text-xs transition border ${
                  lightMode
                    ? 'bg-white border-slate-200 text-slate-600 hover:border-sky-500 hover:text-sky-600'
                    : 'bg-slate-900/60 border-white/10 text-slate-400 hover:border-cyan-400/50 hover:text-cyan-300'
                }`}
              >
                #{t}
              </button>
            ))}
          </div>
        </div>

        {/* Primary External Link */}
        <a
          href={node.repo}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full rounded-xl py-2.5 px-4 text-xs font-bold text-slate-950 transition hover:brightness-110 shadow-lg"
          style={{ background: `linear-gradient(135deg, ${accent}, #38bdf8)` }}
        >
          访问官方主页 / GitHub 仓库
          <ExternalLink className="w-3.5 h-3.5" />
        </a>

        {/* Upstream & Downstream Synapse Connections */}
        <div className={`pt-3 border-t space-y-3 ${lightMode ? 'border-slate-200' : 'border-white/10'}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              突触关联网络 ({outgoing.length + incoming.length} 条记忆连线)
            </span>
            <span className="text-[11px] text-slate-400">点击节点飞行聚焦</span>
          </div>

          {outgoing.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                向下依赖 / 驱动底座 ({outgoing.length})
              </div>
              {outgoing.map((e) => {
                const target = nodeMap[e.target];
                const tCluster = CLUSTERS.find((c) => c.id === target.cluster)!;
                const tColor = lightMode ? tCluster.colorLight : tCluster.colorDark;
                return (
                  <button
                    key={`${e.source}-${e.target}`}
                    onClick={() => onJumpToNode(target.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition ${
                      lightMode
                        ? 'bg-white border-slate-200 hover:border-sky-500'
                        : 'bg-slate-900/60 border-white/10 hover:border-cyan-400/60 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: tColor }} />
                      <span className="text-xs font-semibold truncate">{target.name}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
                      {e.label}
                      <ArrowDownRight className="w-3 h-3 text-cyan-400" />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {incoming.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                向上赋能 / 被谁调用或剖析 ({incoming.length})
              </div>
              {incoming.map((e) => {
                const src = nodeMap[e.source];
                const sCluster = CLUSTERS.find((c) => c.id === src.cluster)!;
                const sColor = lightMode ? sCluster.colorLight : sCluster.colorDark;
                return (
                  <button
                    key={`${e.source}-${e.target}`}
                    onClick={() => onJumpToNode(src.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left transition ${
                      lightMode
                        ? 'bg-white border-slate-200 hover:border-sky-500'
                        : 'bg-slate-900/60 border-white/10 hover:border-cyan-400/60 hover:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: sColor }} />
                      <span className="text-xs font-semibold truncate">{src.name}</span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0">
                      <ArrowUpLeft className="w-3 h-3 text-emerald-400" />
                      {e.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
