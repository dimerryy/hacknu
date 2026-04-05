import React, { useState } from 'react';
import type { ProcessedTelemetry } from '../types';
import { LiveChart } from './LiveChart';
import type { ChartPoint } from '../types';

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

export function SpeedPanel({ data, chartData }: Props) {
  const [showChart, setShowChart] = useState(false);
  const t = data?.telemetry as Record<string, number> | undefined;
  const speed = t?.speedKph ?? null;
  const speedLimit = data?.routeContext?.trackSpeedLimitKph ?? 80;
  const speedPct = speed !== null ? Math.min(100, (speed / (speedLimit * 1.2)) * 100) : 0;

  let speedColor = '#10b981';
  if (speed !== null) {
    if (speed > speedLimit * 1.1) speedColor = '#ef4444';
    else if (speed > speedLimit * 0.9) speedColor = '#f59e0b';
  }

  const rpm = t?.crankshaftRpm ?? null;
  const controller = data?.controlContext?.controllerPosition ?? '--';
  const brakeActive = data?.controlContext?.brakeCommandActive ?? false;
  const mode = data?.controlContext?.movementMode ?? '--';

  return (
    <div className="flex flex-col gap-3">
      {/* Big speed display */}
      <div className="flex items-end gap-4">
        <div className="flex flex-col">
          <span className="text-xs text-slate-500 uppercase tracking-wider">Скорость</span>
          <span className="font-black leading-none" style={{ fontSize: 52, color: speedColor }}>
            {speed !== null ? Math.round(speed) : '--'}
          </span>
          <span className="text-slate-400 text-sm">km/h</span>
        </div>
        <div className="flex flex-col gap-1 pb-1">
          <span className="text-xs text-slate-500">Ограничение: <b className="text-slate-300">{speedLimit} км/ч</b></span>
          {rpm !== null && <span className="text-xs text-slate-500">Об/мин: <b className="text-slate-300">{Math.round(rpm)}</b></span>}
          <span className="text-xs text-slate-500">
            Контроллер: <b className="text-slate-300">П{controller}</b>
          </span>
          <span className={`text-xs font-semibold ${brakeActive ? 'text-red-400' : 'text-emerald-400'}`}>
            {brakeActive ? '⬛ ТОРМОЗ АКТИВЕН' : '▶ ДВИЖЕНИЕ'}
          </span>
          <span className="text-xs text-slate-500 capitalize">Режим: <b className="text-slate-300">{mode}</b></span>
        </div>
      </div>

      {/* Speed bar */}
      <div>
        <div className="h-3 bg-slate-800 rounded-full overflow-hidden relative">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${speedPct}%`, backgroundColor: speedColor }}
          />
          {/* Warning line at 90% of limit → 75% of bar (0.9/1.2) */}
          <div className="absolute top-0 bottom-0 border-l border-amber-400/60" style={{ left: '75%' }} />
          {/* Critical line at 110% of limit → 91.67% of bar (1.1/1.2) */}
          <div className="absolute top-0 bottom-0 border-l border-red-400/60" style={{ left: '91.67%' }} />
        </div>
      </div>

      {/* Chart toggle */}
      <div className="flex justify-center mt-1">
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
            { field: 'speedKph', label: 'Скорость', color: speedColor, unit: 'км/ч', warningLevel: speedLimit * 0.9, criticalLevel: speedLimit },
            ...(chartData['crankshaftRpm'] ? [{ field: 'crankshaftRpm', label: 'Об/мин', color: '#818cf8', unit: 'об/мин', yAxisIndex: 1 }] : [])
          ]}
          data={chartData}
          height={130}
        />
      )}
    </div>
  );
}
