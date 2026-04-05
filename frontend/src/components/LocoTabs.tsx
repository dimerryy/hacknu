import React from 'react';
import type { ProcessedTelemetry } from '../types';

interface Props {
  locos: Record<string, ProcessedTelemetry>;
  selected: string | null;
  onSelect: (id: string | null) => void;
}

function scoreColor(score: number | null | undefined): string {
  if (score == null) return '#6b7280';
  if (score >= 75) return '#10b981';
  if (score >= 45) return '#f59e0b';
  return '#ef4444';
}

export function LocoTabs({ locos, selected, onSelect }: Props) {
  return (
    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-800 border-b border-brand-700 overflow-x-auto flex-shrink-0">
      {/* Fleet Overview tab */}
      <button
        onClick={() => onSelect(null)}
        className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
          selected === null
            ? 'bg-blue-600/30 text-blue-300 border border-blue-500/50'
            : 'text-slate-400 border border-transparent hover:border-slate-600 hover:text-slate-200'
        }`}
      >
        Обзор парка
      </button>

      <div className="w-px h-4 bg-slate-700 mx-1" />

      {/* Per-loco tabs */}
      {Object.entries(locos).map(([id, data]) => {
        const score      = data.healthIndex?.score;
        const grade      = data.healthIndex?.grade;
        const alertCount = data.alerts?.length ?? 0;
        const color      = scoreColor(score);
        const isActive   = selected === id;

        return (
          <button
            key={id}
            onClick={() => onSelect(id)}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              isActive
                ? 'bg-slate-700 text-slate-100 border border-slate-500'
                : 'text-slate-400 border border-transparent hover:border-slate-600 hover:text-slate-200'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: color }} />
            <span>{id}</span>
            {grade && <span className="font-mono" style={{ color }}>{grade}</span>}
            {alertCount > 0 && (
              <span className="text-amber-400">⚠{alertCount}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
