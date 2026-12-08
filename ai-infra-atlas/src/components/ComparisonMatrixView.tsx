import React from 'react';
import { ExternalLink, LocateFixed, Lock } from 'lucide-react';
import { CLUSTERS, NODES } from '../data/aiInfraData';
import { ClusterId, LicenseType } from '../types';

interface Props {
  activeCluster: ClusterId | 'all';
  licenseFilter: 'all' | LicenseType;
  searchQuery: string;
  onLocateInGraph: (id: string) => void;
  lightMode: boolean;
}

export const ComparisonMatrixView: React.FC<Props> = ({
  activeCluster,
  licenseFilter,
  searchQuery,
  onLocateInGraph,
  lightMode,
}) => {
  const clusterMap = React.useMemo(() => Object.fromEntries(CLUSTERS.map((c) => [c.id, c])), []);

  const filtered = NODES.filter((n) => {
    if (activeCluster !== 'all' && n.cluster !== activeCluster) return false;
    if (licenseFilter !== 'all' && n.license !== licenseFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const hay = `${n.name} ${n.tagline} ${n.memoryHook} ${n.org} ${n.tags.join(' ')} ${n.hardware.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
      <div
        className={`max-w-7xl mx-auto rounded-3xl border overflow-hidden ${
          lightMode ? 'bg-white border-slate-200 shadow-sm' : 'bg-slate-900/65 border-white/10 backdrop-blur-md'
        }`}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                className={`border-b text-[11px] uppercase tracking-wider ${
                  lightMode ? 'bg-slate-50 border-slate-200 text-slate-500' : 'bg-slate-950/60 border-white/10 text-slate-400'
                }`}
              >
                <th className="py-3.5 px-4 font-bold">项目 / 工具</th>
                <th className="py-3.5 px-3 font-bold">所属星系</th>
                <th className="py-3.5 px-3 font-bold">属性</th>
                <th className="py-3.5 px-4 font-bold">核心定位与记忆锚点</th>
                <th className="py-3.5 px-3 font-bold">硬件生态</th>
                <th className="py-3.5 px-4 font-bold text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/10">
              {filtered.map((n) => {
                const c = clusterMap[n.cluster];
                const col = lightMode ? c.colorLight : c.colorDark;
                return (
                  <tr
                    key={n.id}
                    className={`transition ${lightMode ? 'hover:bg-slate-50' : 'hover:bg-white/[0.03]'}`}
                  >
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <div className="font-bold text-sm">{n.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{n.org}</div>
                    </td>
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      <span
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-semibold"
                        style={{ backgroundColor: `${col}18`, color: col }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: col }} />
                        {c.short}
                      </span>
                    </td>
                    <td className="py-3 px-3 align-top whitespace-nowrap">
                      {n.license === 'oss' ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-medium">
                          开源
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/40 font-medium">
                          <Lock className="w-3 h-3" /> 闭源/官方
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 align-top max-w-md space-y-1">
                      <div className={lightMode ? 'text-slate-800 font-medium' : 'text-slate-200 font-medium'}>
                        {n.tagline}
                      </div>
                      <div className="text-slate-400 leading-relaxed">{n.memoryHook}</div>
                    </td>
                    <td className="py-3 px-3 align-top">
                      <div className="flex flex-wrap gap-1 max-w-[180px]">
                        {n.hardware.map((hw) => (
                          <span
                            key={hw}
                            className={`px-1.5 py-0.5 rounded text-[11px] ${
                              lightMode ? 'bg-slate-100 text-slate-600' : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            {hw}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => onLocateInGraph(n.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-400 hover:bg-cyan-500/25 font-semibold transition"
                        >
                          <LocateFixed className="w-3 h-3" /> 星图
                        </button>
                        <a
                          href={n.repo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`p-1.5 rounded-lg border transition ${
                            lightMode
                              ? 'border-slate-200 hover:bg-slate-100 text-slate-600'
                              : 'border-white/10 hover:bg-white/10 text-slate-300'
                          }`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
