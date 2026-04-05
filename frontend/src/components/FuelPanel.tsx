import React, { useState } from 'react';
import type { ProcessedTelemetry, ChartPoint } from '../types';
import { GaugeWidget } from './GaugeWidget';
import { LiveChart } from './LiveChart';

function TrendIcon({ active }: { active: boolean }) {
  return (
    <svg width="16" height="10" viewBox="0 0 16 10" fill="none"
      style={{ color: active ? '#60a5fa' : '#475569' }}>
      <polyline points="1,8 4,4 7,6 10,1 15,3"
        stroke="currentColor" strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

interface Props {
  data: ProcessedTelemetry | null;
  chartData: Record<string, ChartPoint[]>;
}

export function FuelPanel({ data, chartData }: Props) {
  const [showChart, setShowChart] = useState(false);
  const t = data?.telemetry as Record<string, number | boolean> | undefined;

  const fuelPct   = t?.fuelLevelPercent as number ?? null;
  const fuelL     = t?.fuelLevelLiters as number ?? null;
  const consumption = t?.fuelConsumptionLph as number ?? null;
  const fuelTemp  = t?.fuelTempC as number ?? null;
  const waterInFuel = t?.waterInFuelDetected as boolean ?? false;

  let fuelColor = '#10b981';
  if (fuelPct !== null) {
    if (fuelPct < 10) fuelColor = '#ef4444';
    else if (fuelPct < 15) fuelColor = '#f59e0b';
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Fuel level */}
      <div className="flex items-end gap-4">
        <div className="flex flex-col">
          <span className="text-xs text-slate-500 uppercase tracking-wider">Уровень топлива</span>
          <span className="font-black leading-none" style={{ fontSize: 44, color: fuelColor }}>
            {fuelPct !== null ? Math.round(fuelPct) : '--'}
          </span>
          <span className="text-slate-400 text-sm">%  {fuelL !== null ? `(${Math.round(fuelL)} L)` : ''}</span>
        </div>

        <div className="flex flex-col gap-1 pb-1">
          {consumption !== null && (
            <span className="text-xs text-slate-500">
              Расход: <b className={consumption > 992 ? 'text-red-400' : consumption > 806 ? 'text-amber-400' : 'text-slate-300'}>
                {Math.round(consumption)} л/ч
              </b>
            </span>
          )}
          {fuelTemp !== null && (
            <span className="text-xs text-slate-500">
              Темп. топлива: <b className="text-slate-300">{fuelTemp.toFixed(1)}°C</b>
            </span>
          )}
          {waterInFuel && (
            <span className="text-xs font-semibold text-red-400">⚠ ВОДА В ТОПЛИВЕ</span>
          )}
        </div>
      </div>

      {/* Fuel bar */}
      <div>
        <div className="flex justify-between text-xs text-slate-500 mb-1">
          <span className="text-red-400">0%</span>
          <span className="text-amber-400">10%</span>
          <span className="text-amber-400">15%</span>
          <span>100%</span>
        </div>
        <div className="h-3 bg-slate-800 rounded-full overflow-hidden relative">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${fuelPct ?? 0}%`, backgroundColor: fuelColor }}
          />
          <div className="absolute top-0 bottom-0 border-l border-red-400/60" style={{ left: '10%' }} />
          <div className="absolute top-0 bottom-0 border-l border-amber-400/60" style={{ left: '15%' }} />
        </div>
      </div>

      <GaugeWidget
        label="Расход" value={consumption} unit="л/ч"
        min={200} max={1500} warningLevel={806} criticalLevel={992}
        decimals={0}
      />

      <div className="flex justify-center">
        <button
          onClick={() => setShowChart(v => !v)}
          title={showChart ? 'Скрыть тренд' : 'Показать тренд'}
          className="flex items-center gap-1.5 px-3 py-1 rounded-full border transition-all cursor-pointer"
          style={{
            borderColor: showChart ? '#3b82f640' : '#33415540',
            background:  showChart ? '#1d4ed808' : 'transparent',
          }}
        >
          <TrendIcon active={showChart} />
          <span className="text-xs" style={{ color: showChart ? '#60a5fa' : '#475569' }}>
            {showChart ? 'Скрыть тренд' : 'Тренд'}
          </span>
        </button>
      </div>

      {showChart && (
        <LiveChart
          series={[
            { field: 'fuelLevelPercent', label: 'Топливо %', color: fuelColor, unit: '%', warningLevel: 15, criticalLevel: 10 },
            { field: 'fuelConsumptionLph', label: 'Расход л/ч', color: '#a78bfa', unit: 'л/ч', warningLevel: 806, criticalLevel: 992, yAxisIndex: 1 }
          ]}
          data={chartData}
          height={130}
        />
      )}
    </div>
  );
}
