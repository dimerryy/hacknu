import React, { useState } from 'react';
import type { ProcessedTelemetry, ChartPoint, LocoType } from '../types';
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

function TrendToggle({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  return (
    <div className="flex justify-center mt-1">
      <button
        onClick={onToggle}
        title={show ? 'Скрыть тренд' : 'Показать тренд'}
        className="flex items-center gap-1.5 px-3 py-1 rounded-full border transition-all cursor-pointer"
        style={{
          borderColor: show ? '#3b82f640' : '#33415540',
          background:  show ? '#1d4ed808' : 'transparent',
        }}
      >
        <TrendIcon active={show} />
        <span className="text-xs" style={{ color: show ? '#60a5fa' : '#475569' }}>
          {show ? 'Скрыть тренд' : 'Тренд'}
        </span>
      </button>
    </div>
  );
}

interface Props {
  data: ProcessedTelemetry | null;
  chartData: Record<string, ChartPoint[]>;
  locoType: LocoType;
}

export function TempPanel({ data, chartData, locoType }: Props) {
  const [showChart, setShowChart] = useState(false);
  const t = data?.telemetry as Record<string, number | number[]> | undefined;

  if (locoType === 'KZ8A') {
    const motorTemps = (t?.tractionMotorWindingTempsC as number[]) ?? [];
    const igbtTemps  = (t?.igbtTempsC as number[]) ?? [];
    const axleTemps  = (t?.axleBoxTempsC as number[]) ?? [];

    const maxMotor = motorTemps.length ? Math.max(...motorTemps) : null;
    const maxIgbt  = igbtTemps.length  ? Math.max(...igbtTemps)  : null;
    const maxAxle  = axleTemps.length  ? Math.max(...axleTemps)  : null;

    return (
      <div className="flex flex-col gap-3">
        <GaugeWidget label="Макс. обм. двигателя" value={maxMotor} unit="°C" min={40} max={145} warningLevel={135} criticalLevel={145} />
        <GaugeWidget label="Макс. IGBT" value={maxIgbt} unit="°C" min={40} max={130} warningLevel={120} criticalLevel={125} />
        <GaugeWidget label="Макс. буксовый узел" value={maxAxle} unit="°C" min={20} max={100} warningLevel={70} criticalLevel={85} />

        {/* Motor temps bars */}
        {motorTemps.length > 0 && (
          <div>
            <div className="text-xs text-slate-500 mb-1">Обмотки двигат. ({motorTemps.length})</div>
            <div className="flex gap-1">
              {motorTemps.map((v, i) => {
                const pct = Math.min(100, ((v - 40) / (145 - 40)) * 100);
                const c = v >= 145 ? '#ef4444' : v >= 135 ? '#f59e0b' : '#10b981';
                return (
                  <div key={i} className="flex flex-col items-center gap-0.5 flex-1">
                    <span className="text-xs font-mono" style={{ color: c }}>{Math.round(v)}</span>
                    <div className="w-full bg-slate-800 rounded overflow-hidden h-16 flex flex-col-reverse">
                      <div className="w-full rounded transition-all duration-500" style={{ height: `${pct}%`, backgroundColor: c }} />
                    </div>
                    <span className="text-slate-600 text-xs">{i + 1}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* IGBT temps */}
        {igbtTemps.length > 0 && (
          <div>
            <div className="text-xs text-slate-500 mb-1">Модули IGBT ({igbtTemps.length})</div>
            <div className="flex gap-1">
              {igbtTemps.map((v, i) => {
                const pct = Math.min(100, ((v - 40) / (130 - 40)) * 100);
                const c = v >= 125 ? '#ef4444' : v >= 120 ? '#f59e0b' : '#10b981';
                return (
                  <div key={i} className="flex flex-col items-center gap-0.5 flex-1">
                    <span className="text-xs font-mono" style={{ color: c }}>{Math.round(v)}</span>
                    <div className="w-full bg-slate-800 rounded overflow-hidden h-10 flex flex-col-reverse">
                      <div className="w-full rounded transition-all" style={{ height: `${pct}%`, backgroundColor: c }} />
                    </div>
                    <span className="text-slate-600 text-xs">{i + 1}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  // TE33A
  const oilTemp     = t?.oilTempC as number ?? null;
  const coolantIn   = t?.coolantTempInC as number ?? null;
  const coolantOut  = t?.coolantTempOutC as number ?? null;
  const turboTemp   = t?.turbochargerTempC as number ?? null;
  const cylTemps    = (t?.cylinderExhaustTempsC as number[]) ?? [];
  const spread      = cylTemps.length > 1 ? +(Math.max(...cylTemps) - Math.min(...cylTemps)).toFixed(1) : 0;

  return (
    <div className="flex flex-col gap-3">
      <GaugeWidget label="Темп. масла" value={oilTemp} unit="°C" min={65} max={115} warningLevel={90} criticalLevel={105} />
      <GaugeWidget label="Хладагент (вход)" value={coolantIn} unit="°C" min={65} max={100} warningLevel={85} criticalLevel={95} />
      <GaugeWidget label="Хладагент (выход)" value={coolantOut} unit="°C" min={65} max={110} warningLevel={90} criticalLevel={100} />
      <GaugeWidget label="Турбокомпрессор" value={turboTemp} unit="°C" min={60} max={135} warningLevel={110} criticalLevel={125} />

      {/* Cylinder exhaust temps */}
      {cylTemps.length > 0 && (
        <div>
          <div className="flex justify-between text-xs text-slate-500 mb-1">
            <span>Выхлоп цилиндров ({cylTemps.length} цил.)</span>
            <span className={spread >= 60 ? 'text-red-400' : spread >= 40 ? 'text-amber-400' : 'text-emerald-400'}>
              Разброс: {spread}°C
            </span>
          </div>
          <div className="flex gap-0.5">
            {cylTemps.map((v, i) => {
              const pct = Math.min(100, ((v - 300) / (650 - 300)) * 100);
              const avg = cylTemps.reduce((a, b) => a + b, 0) / cylTemps.length;
              const c = Math.abs(v - avg) > 30 ? '#ef4444' : Math.abs(v - avg) > 20 ? '#f59e0b' : '#10b981';
              return (
                <div key={i} className="flex flex-col items-center gap-0.5 flex-1">
                  <div className="w-full bg-slate-800 rounded overflow-hidden h-16 flex flex-col-reverse">
                    <div className="w-full transition-all duration-500" style={{ height: `${pct}%`, backgroundColor: c }} />
                  </div>
                  <span className="text-slate-600 text-xs">{i + 1}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <TrendToggle show={showChart} onToggle={() => setShowChart(v => !v)} />
      {showChart && (
        <LiveChart
          series={[
            { field: 'oilTempC', label: 'Масло', color: '#f97316', unit: '°C', warningLevel: 90, criticalLevel: 105 },
            { field: 'coolantTempInC', label: 'Хладагент', color: '#38bdf8', unit: '°C', warningLevel: 85 },
            { field: 'turbochargerTempC', label: 'Турбо', color: '#a78bfa', unit: '°C', warningLevel: 110 }
          ]}
          data={chartData}
          height={120}
        />
      )}
    </div>
  );
}
