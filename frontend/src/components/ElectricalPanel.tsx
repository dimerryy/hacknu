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

export function ElectricalPanel({ data, chartData }: Props) {
  const [showChart, setShowChart] = useState(false);
  const t = data?.telemetry as Record<string, number | number[]> | undefined;

  const catenary  = t?.catenaryVoltageKv as number ?? null;
  const dcLink    = t?.dcLinkVoltageV as number ?? null;
  const insulation = t?.insulationResistanceMohm as number ?? null;
  const tractionA  = t?.tractionCurrentA as number ?? null;
  const effort     = t?.tractiveEffortKN as number ?? null;
  const energyIn   = t?.energyConsumedKwh as number ?? null;
  const energyRegen = t?.energyRegeneratedKwh as number ?? null;
  const motorCurrents = (t?.tractionMotorCurrentsA as number[]) ?? [];

  const catenaryColor = catenary === null ? '#475569'
    : catenary < 17.5 || catenary > 29 ? '#ef4444'
    : catenary < 22   || catenary > 27.5 ? '#f59e0b'
    : '#10b981';

  return (
    <div className="flex flex-col gap-3">
      {/* Catenary voltage — prominent */}
      <div className="flex items-end gap-3">
        <div className="flex flex-col">
          <span className="text-xs text-slate-500 uppercase tracking-wider">Контактная сеть</span>
          <span className="font-black leading-none" style={{ fontSize: 40, color: catenaryColor }}>
            {catenary !== null ? catenary.toFixed(1) : '--'}
          </span>
          <span className="text-slate-400 text-sm">kV</span>
        </div>
        <div className="flex flex-col gap-1 pb-1">
          <span className="text-xs text-slate-500">Норма: <b className="text-slate-300">22–27.5 кВ</b></span>
          {dcLink !== null && <span className="text-xs text-slate-500">Звено DC: <b className="text-slate-300">{Math.round(dcLink)} В</b></span>}
          {tractionA !== null && <span className="text-xs text-slate-500">Тяговый ток: <b className="text-slate-300">{Math.round(tractionA)} А</b></span>}
          {effort !== null && <span className="text-xs text-slate-500">Усилие тяги: <b className="text-slate-300">{effort.toFixed(0)} кН</b></span>}
        </div>
      </div>

      <GaugeWidget label="Напряжение КС" value={catenary} unit="кВ" min={15} max={31} warningLevel={22} criticalLevel={17.5} decimals={2} inverted />
      <GaugeWidget label="Напряжение звена DC" value={dcLink} unit="В" min={2000} max={3700} warningLevel={2800} criticalLevel={2400} decimals={0} inverted />
      <GaugeWidget label="Сопротивление изоляции" value={insulation} unit="МОм" min={0} max={5} warningLevel={1} criticalLevel={0.3} decimals={2} inverted />

      {/* Energy counters */}
      {(energyIn !== null || energyRegen !== null) && (
        <div className="flex gap-4 text-xs">
          <div>
            <div className="text-slate-500">Потреблено</div>
            <div className="text-blue-400 font-mono font-bold">{energyIn?.toFixed(1)} кВт·ч</div>
          </div>
          <div>
            <div className="text-slate-500">Рекуперировано</div>
            <div className="text-emerald-400 font-mono font-bold">{energyRegen?.toFixed(1)} кВт·ч</div>
          </div>
          {energyIn && energyRegen && (
            <div>
              <div className="text-slate-500">Рекуперация %</div>
              <div className="text-slate-300 font-mono font-bold">
                {((energyRegen / energyIn) * 100).toFixed(1)}%
              </div>
            </div>
          )}
        </div>
      )}

      {/* Motor currents */}
      {motorCurrents.length > 0 && (
        <div>
          <div className="text-xs text-slate-500 mb-1">Токи двигателей (А)</div>
          <div className="flex gap-1">
            {motorCurrents.map((v, i) => {
              const pct = Math.min(100, (v / 4000) * 100);
              const avg = motorCurrents.reduce((a, b) => a + b, 0) / motorCurrents.length;
              const diff = Math.abs(v - avg) / (avg || 1);
              const c = diff > 0.15 ? '#ef4444' : '#38bdf8';
              return (
                <div key={i} className="flex flex-col items-center gap-0.5 flex-1">
                  <span className="text-xs font-mono" style={{ color: c }}>{Math.round(v)}</span>
                  <div className="w-full bg-slate-800 rounded overflow-hidden h-8 flex flex-col-reverse">
                    <div style={{ height: `${pct}%`, backgroundColor: c }} />
                  </div>
                  <span className="text-slate-600 text-xs">M{i + 1}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
            { field: 'catenaryVoltageKv', label: 'КС кВ', color: catenaryColor, unit: 'кВ', warningLevel: 22, criticalLevel: 17.5 },
            { field: 'tractionCurrentA', label: 'Тяговый ток А', color: '#38bdf8', unit: 'А', yAxisIndex: 1 }
          ]}
          data={chartData}
          height={120}
        />
      )}
    </div>
  );
}
