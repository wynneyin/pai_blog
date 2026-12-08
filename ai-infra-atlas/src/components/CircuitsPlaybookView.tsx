import React from 'react';
import { Compass, Play, Sparkles } from 'lucide-react';
import { CIRCUITS, CLUSTERS, NODES } from '../data/aiInfraData';
import { MemoryCircuit } from '../types';

interface Props {
  onLaunchCircuit: (circuit: MemoryCircuit, autoTour: boolean) => void;
  lightMode: boolean;
}

export const CircuitsPlaybookView: React.FC<Props> = ({ onLaunchCircuit, lightMode }) => {
  const nodeMap = React.useMemo(() => Object.fromEntries(NODES.map((n) => [n.id, n])), []);

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        <div
          className={`rounded-3xl border p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
            lightMode
              ? 'bg-gradient-to-r from-sky-50 to-indigo-50 border-sky-200'
              : 'bg-gradient-to-r from-cyan-950/40 via-slate-900/70 to-indigo-950/40 border-cyan-500/25'
          }`}
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-400">
              <Sparkles className="w-4 h-4" /> 五大高价值记忆回路 (Guided Neural Circuits)
            </div>
            <h2 className="text-lg font-bold">把零散项目串联成一条闭环工程故事线，记忆效率提升 5 倍</h2>
            <p className="text-xs text-slate-400">
              点击任意回路的「开启星图自动巡航」，镜头将在星云记忆图谱中按实战顺序逐站飞行并同步展示每一站的架构要领。
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {CIRCUITS.map((circuit) => (
            <div
              key={circuit.id}
              className={`rounded-3xl border p-5 flex flex-col justify-between gap-4 transition ${
                lightMode
                  ? 'bg-white border-slate-200 shadow-sm'
                  : 'bg-slate-900/65 border-white/10 backdrop-blur-md hover:border-white/20'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                    style={{ backgroundColor: `${circuit.accent}22`, color: circuit.accent }}
                  >
                    {circuit.badge}
                  </span>
                  <span className="text-xs text-slate-400">共 {circuit.nodes.length} 站闭环</span>
                </div>

                <h3 className="text-base font-bold leading-snug">{circuit.title}</h3>
                <p className="text-xs font-medium text-cyan-400/90">{circuit.subtitle}</p>
                <p className={`text-xs leading-relaxed ${lightMode ? 'text-slate-600' : 'text-slate-300'}`}>
                  {circuit.desc}
                </p>

                {/* Step-by-step ordered chain preview */}
                <div className="pt-2 space-y-1.5">
                  {circuit.nodes.map((nid, idx) => {
                    const n = nodeMap[nid];
                    if (!n) return null;
                    const cl = CLUSTERS.find((x) => x.id === n.cluster)!;
                    const col = lightMode ? cl.colorLight : cl.colorDark;
                    return (
                      <div
                        key={nid}
                        className={`flex items-start gap-2.5 rounded-xl px-3 py-2 text-xs ${
                          lightMode ? 'bg-slate-50 text-slate-700' : 'bg-slate-950/55 text-slate-300'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 mt-0.5 text-slate-950"
                          style={{ backgroundColor: col }}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <span className="font-bold mr-1.5">{n.name}</span>
                          <span className="text-slate-400">{circuit.stepNotes[nid]}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  onClick={() => onLaunchCircuit(circuit, true)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:brightness-110 shadow-md"
                  style={{ backgroundColor: circuit.accent }}
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  开启星图自动巡航导览
                </button>
                <button
                  onClick={() => onLaunchCircuit(circuit, false)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold border transition ${
                    lightMode
                      ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                      : 'border-white/15 hover:bg-white/10 text-slate-200'
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" />
                  仅点亮整条回路
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
