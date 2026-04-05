import React from 'react';
import type { HealthIndex, HealthStatus } from '../types';

interface Props {
  health: HealthIndex | null;
}

const STATUS_COLOR: Record<HealthStatus, string> = {
  normal:   'text-emerald-400',
  warning:  'text-amber-400',
  critical: 'text-red-500'
};

const STATUS_BG: Record<HealthStatus, string> = {
  normal:   'bg-emerald-500/10 border-emerald-500/40',
  warning:  'bg-amber-500/10 border-amber-500/40',
  critical: 'bg-red-500/10 border-red-500/40 animate-pulse'
};

const STATUS_RING: Record<HealthStatus, string> = {
  normal:   '#10b981',
  warning:  '#f59e0b',
  critical: '#ef4444'
};

const GRADE_LABEL: Record<string, string> = {
  A: 'Отлично', B: 'Хорошо', C: 'Удовлетворительно', D: 'Плохо', E: 'Критично'
};

export function HealthIndexWidget({ health }: Props) {
  if (!health) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-2 text-slate-500">
        <div className="text-5xl font-bold">--</div>
        <div className="text-sm">Ожидание данных…</div>
      </div>
    );
  }

  const { score, grade, status, factors } = health;
  const color = STATUS_COLOR[status];
  const bg = STATUS_BG[status];
  const ring = STATUS_RING[status];
  const circumference = 2 * Math.PI * 54;
  const dashOffset = circumference * (1 - score / 100);

  const top5 = factors.slice(0, 5);

  return (
    <div className="flex flex-col gap-4 h-full">
      {/* Score ring */}
      <div className={`flex items-center gap-6 p-4 rounded-xl border ${bg}`}>
        {/* SVG ring */}
        <div className="relative flex-shrink-0">
          <svg width="128" height="128" viewBox="0 0 128 128">
            {/* Background ring */}
            <circle cx="64" cy="64" r="54" fill="none" stroke="#1e293b" strokeWidth="10" />
            {/* Progress ring */}
            <circle
              cx="64" cy="64" r="54"
              fill="none"
              stroke={ring}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform="rotate(-90 64 64)"
              style={{ transition: 'stroke-dashoffset 0.5s ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-black ${color}`}>{score}</span>
            <span className={`text-lg font-bold ${color}`}>{grade}</span>
          </div>
        </div>

        {/* Status text */}
        <div className="min-w-0">
          <div className={`text-lg font-bold uppercase tracking-wide break-words ${color}`}>
            {status === 'normal' ? 'НОРМА' : status === 'warning' ? 'ПРЕДУПРЕЖДЕНИЕ' : 'КРИТИЧНО'}
          </div>
          <div className="text-slate-400 text-sm mt-1">{GRADE_LABEL[grade] ?? ''}</div>
          <div className="text-slate-500 text-xs mt-2">Индекс тех. состояния</div>
        </div>
      </div>

      {/* Top factors */}
      <div className="flex flex-col gap-1">
        <div className="text-xs text-slate-500 uppercase tracking-wider mb-1">Ключевые факторы</div>
        {top5.map(f => (
          <div key={f.parameter} className="flex items-center gap-2 text-sm">
            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
              f.status === 'critical' ? 'bg-red-500' :
              f.status === 'warning'  ? 'bg-amber-400' : 'bg-emerald-500'
            }`} />
            <span className="text-slate-300 flex-1 truncate">{f.label}</span>
            <span className={`font-mono text-xs ${
              f.status === 'critical' ? 'text-red-400' :
              f.status === 'warning'  ? 'text-amber-400' : 'text-emerald-400'
            }`}>
              {f.value} {f.unit}
            </span>
            {f.loss > 0 && (
              <span className="text-red-400 text-xs font-mono">-{f.loss.toFixed(0)}</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
