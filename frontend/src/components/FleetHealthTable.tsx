import React from 'react';
import type { FleetLocoSummary } from '../types';

interface Props {
  summary: FleetLocoSummary[];
  selected: string | null;
  onSelect: (id: string) => void;
}

function gradeColor(grade: string | null, score: number | null): string {
  if (score == null) return '#6b7280';
  if (score >= 75) return '#10b981';
  if (score >= 45) return '#f59e0b';
  return '#ef4444';
}

export function FleetHealthTable({ summary, selected, onSelect }: Props) {
  if (summary.length === 0) {
    return (
      <div className="text-xs text-slate-500 text-center py-6">
        Ожидание данных локомотива…
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {summary.map(loco => {
        const color    = gradeColor(loco.healthGrade, loco.healthScore);
        const isActive = selected === loco.id;

        return (
          <button
            key={loco.id}
            onClick={() => onSelect(loco.id)}
            className={`w-full text-left rounded-lg p-3 transition-all cursor-pointer border ${
              isActive
                ? 'border-blue-500/60 bg-blue-500/10'
                : 'border-slate-700/50 bg-slate-800/40 hover:border-slate-600 hover:bg-slate-800/70'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <div
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: loco.connected ? color : '#6b7280' }}
                />
                <span className="text-xs font-semibold text-slate-200">{loco.id}</span>
                <span className="text-xs text-slate-500">{loco.type}</span>
              </div>
              <span
                className="text-sm font-black"
                style={{ color }}
              >
                {loco.healthGrade ?? '--'}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span>
                Оценка: <b className="font-mono" style={{ color }}>{loco.healthScore ?? '--'}</b>
              </span>
              {loco.speedKph != null && (
                <span>Скорость: <b className="text-slate-200">{Math.round(loco.speedKph)} км/ч</b></span>
              )}
              {loco.alertCount > 0 && (
                <span className="text-amber-400 font-semibold ml-auto">
                  ⚠ {loco.alertCount}
                </span>
              )}
            </div>

            {/* Health bar */}
            <div className="mt-2 h-1 bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${loco.healthScore ?? 0}%`, backgroundColor: color }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}
