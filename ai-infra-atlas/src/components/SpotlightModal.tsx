import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Search, X } from 'lucide-react';
import { CLUSTERS, NODES } from '../data/aiInfraData';

interface Props {
  open: boolean;
  onClose: () => void;
  onPickNode: (id: string) => void;
  lightMode: boolean;
}

export const SpotlightModal: React.FC<Props> = ({ open, onClose, onPickNode, lightMode }) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return NODES.filter((n) => n.hub);
    return NODES.filter((n) =>
      `${n.name} ${n.tagline} ${n.memoryHook} ${n.org} ${n.tags.join(' ')} ${n.hardware.join(' ')}`
        .toLowerCase()
        .includes(q)
    ).slice(0, 18);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden ${
          lightMode ? 'bg-white border-slate-200 text-slate-900' : 'bg-slate-900 border-white/15 text-slate-100'
        }`}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-500/20">
          <Search className="w-4 h-4 text-cyan-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && results[0]) {
                onPickNode(results[0].id);
                onClose();
              }
            }}
            placeholder="输入项目名、场景或关键词（如 FP8、PD分离、RLVR、Roofline、昇腾、OOM）..."
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-slate-400"
          />
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-slate-500/15 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          <div className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
            {query ? `匹配到 ${results.length} 个节点（回车直达第一个）` : '推荐核心记忆枢纽 (Hub Anchors)'}
          </div>
          {results.map((n) => {
            const c = CLUSTERS.find((x) => x.id === n.cluster)!;
            const col = lightMode ? c.colorLight : c.colorDark;
            return (
              <button
                key={n.id}
                onClick={() => {
                  onPickNode(n.id);
                  onClose();
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition ${
                  lightMode ? 'hover:bg-slate-100' : 'hover:bg-white/5'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: col }} />
                    <span className="text-xs font-bold truncate">{n.name}</span>
                    {n.license === 'closed' && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400">
                        <Lock className="w-2.5 h-2.5" /> 闭源利器
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-0.5">{n.tagline}</p>
                </div>
                <span className="text-[11px] px-2 py-0.5 rounded-full border border-slate-500/25 text-slate-400 shrink-0">
                  {c.short}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
