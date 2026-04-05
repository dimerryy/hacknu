import React from 'react';

interface Props {
  label: string;
  value: number | null;
  unit: string;
  min?: number;
  max?: number;
  warningLevel?: number;
  criticalLevel?: number;
  decimals?: number;
  inverted?: boolean;
}

function getColor(value: number, warningLevel?: number, criticalLevel?: number, inverted = false): string {
  if (criticalLevel !== undefined) {
    const crit = inverted ? value <= criticalLevel : value >= criticalLevel;
    if (crit) return '#ef4444';
  }
  if (warningLevel !== undefined) {
    const warn = inverted ? value <= warningLevel : value >= warningLevel;
    if (warn) return '#f59e0b';
  }
  return '#10b981';
}

export function GaugeWidget({ label, value, unit, min = 0, max = 100, warningLevel, criticalLevel, decimals = 1, inverted = false }: Props) {
  const color = value !== null ? getColor(value, warningLevel, criticalLevel, inverted) : '#475569';
  const pct = value !== null ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-end justify-between">
        <span className="text-xs text-slate-500 truncate">{label}</span>
        <span className="font-mono text-sm font-bold" style={{ color }}>
          {value !== null ? value.toFixed(decimals) : '--'} <span className="text-slate-500 text-xs font-normal">{unit}</span>
        </span>
      </div>
      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{ width: `${pct * 100}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
