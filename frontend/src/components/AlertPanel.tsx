import React from 'react';
import type { Alert } from '../types';

interface Props {
  alerts: Alert[];
}

export function AlertPanel({ alerts }: Props) {
  if (alerts.length === 0) {
    return (
      <div className="flex items-center gap-3 text-emerald-400 py-2">
        <span className="text-xl">✓</span>
        <span className="text-sm">Нет активных тревог — все системы в норме</span>
      </div>
    );
  }

  const criticals = alerts.filter(a => a.severity === 'critical');
  const warnings  = alerts.filter(a => a.severity === 'warning');

  return (
    <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1">
      {[...criticals, ...warnings].map((alert) => (
        <div
          key={alert.id}
          className={`rounded-lg border p-3 text-sm ${
            alert.severity === 'critical'
              ? 'bg-red-950/60 border-red-500/50 animate-pulse'
              : 'bg-amber-950/40 border-amber-500/40'
          }`}
        >
          <div className={`font-semibold uppercase text-xs tracking-wider mb-1 ${
            alert.severity === 'critical' ? 'text-red-400' : 'text-amber-400'
          }`}>
            {alert.severity === 'critical' ? 'КРИТИЧНО' : 'ПРЕДУПРЕЖДЕНИЕ'} · {alert.label}
          </div>
          <div className="text-slate-200 text-xs leading-relaxed">{alert.message}</div>
          <div className="text-slate-400 text-xs mt-1 italic">{alert.recommendation}</div>
          <div className="text-slate-500 text-xs mt-1">
            Значение: <span className="text-slate-300 font-mono">{alert.value} {alert.unit}</span>
          </div>
        </div>
      ))}

    </div>
  );
}
