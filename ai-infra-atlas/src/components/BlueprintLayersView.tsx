import React from 'react';
import { ArrowUpRight, CheckCircle2, Lock } from 'lucide-react';
import { CLUSTERS, NODES } from '../data/aiInfraData';
import { ClusterId, InfraNode, LicenseType } from '../types';

interface Props {
  activeCluster: ClusterId | 'all';
  licenseFilter: 'all' | LicenseType;
  searchQuery: string;
  masteredIds: Set<string>;
  onToggleMastered: (id: string) => void;
  onLocateInGraph: (id: string) => void;
  lightMode: boolean;
}

export const BlueprintLayersView: React.FC<Props> = ({
  activeCluster,
  licenseFilter,
  searchQuery,
  masteredIds,
  onToggleMastered,
  onLocateInGraph,
  lightMode,
}) => {
  const orderedClusters = [...CLUSTERS].sort((a, b) => a.layerOrder - b.layerOrder);

  const matches = (n: InfraNode) => {
    if (activeCluster !== 'all' && n.cluster !== activeCluster) return false;
    if (licenseFilter !== 'all' && n.license !== licenseFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const hay = `${n.name} ${n.tagline} ${n.memoryHook} ${n.org} ${n.tags.join(' ')} ${n.hardware.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {orderedClusters.map((c) => {
          const items = NODES.filter((n) => n.cluster === c.id && matches(n));
          if (!items.length) return null;
          const accent = lightMode ? c.colorLight : c.colorDark;

          return (
            <section
              key={c.id}
              className={`rounded-3xl border p-5 space-y-4 transition ${
                lightMode
                  ? 'bg-white border-slate-200 shadow-sm'
                  : 'bg-slate-900/55 border-white/10 backdrop-blur-md'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-500/15">
                <div className="space-y-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span
                      className="px-2.5 py-0.5 rounded-md text-[11px] font-extrabold tracking-wider"
                      style={{ backgroundColor: `${accent}20`, color: accent }}
                    >
                      {c.layerBadge}
                    </span>
                    <h3 className="text-base font-bold">{c.layerTitle}</h3>
                  </div>
                  <p className="text-xs text-slate-400">{c.subtitle}</p>
                </div>
                <span className="text-xs font-medium text-slate-400">{items.length} 个核心项目</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {items.map((n) => {
                  const mastered = masteredIds.has(n.id);
                  return (
                    <div
                      key={n.id}
                      onClick={() => onLocateInGraph(n.id)}
                      className={`group cursor-pointer rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 transition ${
                        lightMode
                          ? 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-sky-400 hover:shadow-md'
                          : 'bg-slate-950/60 border-white/10 hover:border-cyan-400/50 hover:bg-slate-900/90'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: accent }} />
                            <h4 className="text-sm font-bold truncate">{n.name}</h4>
                            {n.hub && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-400 font-semibold">
                                枢纽
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {n.license === 'closed' ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-400 font-medium">
                                <Lock className="w-2.5 h-2.5" /> 闭源/官方
                              </span>
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.5 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 font-medium">
                                开源
                              </span>
                            )}
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleMastered(n.id);
                              }}
                              title={mastered ? '取消点亮' : '标记为已掌握'}
                              className={`p-1 rounded-lg transition ${
                                mastered ? 'text-amber-400' : 'text-slate-500 hover:text-amber-300'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className={`text-xs leading-relaxed ${lightMode ? 'text-slate-600' : 'text-slate-300'}`}>
                          {n.tagline}
                        </p>

                        <p
                          className={`text-[11px] leading-relaxed rounded-xl px-2.5 py-1.5 ${
                            lightMode ? 'bg-slate-100 text-slate-600' : 'bg-white/[0.03] text-slate-400'
                          }`}
                        >
                          {n.memoryHook}
                        </p>
                      </div>

                      <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
                        <span className="truncate">{n.org}</span>
                        <span className="inline-flex items-center gap-0.5 font-semibold text-cyan-400 group-hover:translate-x-0.5 transition shrink-0">
                          星图聚焦 <ArrowUpRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
