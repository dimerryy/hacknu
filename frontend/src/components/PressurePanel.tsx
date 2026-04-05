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

export function PressurePanel({ data, chartData, locoType }: Props) {
  const [showChart, setShowChart] = useState(false);
  const t = data?.telemetry as Record<string, number | number[]> | undefined;

  if (locoType === 'KZ8A') {
    const brakePipe   = t?.brakePipePressureAtm as number ?? null;
    const brakePts    = (t?.brakePipePressurePointsAtm as number[]) ?? [];
    const rodTravel   = t?.brakeCylinderRodTravelMm as number ?? null;
    const pantograph  = t?.pantographHydraulicPressureAtm as number ?? null;
    const auxPneu     = t?.auxPneumaticPressureBar as number ?? null;
    const emergency   = t?.emergencyBrakeHandleActive as unknown as boolean ?? false;

    return (
      <div className="flex flex-col gap-3">
        {emergency && (
          <div className="bg-red-600 text-white text-center text-sm font-bold rounded py-2 animate-pulse">
            ⛔ КРАН ЭКСТРЕННОГО ТОРМОЖЕНИЯ АКТИВЕН
          </div>
        )}
        <GaugeWidget label="Давление тормозной маг." value={brakePipe} unit="атм" min={2} max={5.5} warningLevel={4.5} criticalLevel={3.5} decimals={2} inverted />
        <GaugeWidget label="Гидравлика пантографа" value={pantograph} unit="атм" min={9} max={17} warningLevel={12} criticalLevel={9} decimals={1} inverted />
        <GaugeWidget label="Вспом. пневматика" value={auxPneu} unit="бар" min={6} max={10} warningLevel={7} decimals={2} inverted />
        {rodTravel !== null && (
          <div className="text-xs text-slate-500">
            Ход штока тормоза: <b className="text-slate-300">{rodTravel} мм</b>
          </div>
        )}

        {brakePts.length > 0 && (
          <div>
            <div className="text-xs text-slate-500 mb-1">Точки тормозной магистрали</div>
            <div className="flex gap-1">
              {brakePts.map((v, i) => {
                const c = v < 3.5 ? '#ef4444' : v < 4.5 ? '#f59e0b' : '#10b981';
                return (
                  <div key={i} className="flex flex-col items-center gap-0.5 flex-1">
                    <span className="text-xs font-mono" style={{ color: c }}>{v.toFixed(2)}</span>
                    <div className="w-full bg-slate-800 rounded h-6 overflow-hidden flex flex-col-reverse">
                      <div style={{ height: `${((v - 2) / 3.5) * 100}%`, backgroundColor: c }} />
                    </div>
                    <span className="text-slate-600 text-xs">P{i + 1}</span>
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
              { field: 'brakePipePressureAtm', label: 'Тормозная маг.', color: '#f87171', unit: 'атм', warningLevel: 4.5, criticalLevel: 3.5 }
            ]}
            data={chartData}
            height={100}
          />
        )}
      </div>
    );
  }

  // TE33A
  const brakePipe  = t?.brakePipePressureAtm as number ?? null;
  const eqRes      = t?.equalizingReservoirPressureAtm as number ?? null;
  const mainRes    = t?.mainReservoirPressureAtm as number ?? null;
  const oilPres    = t?.oilPressureKgfCm2 as number ?? null;
  const boost      = t?.boostPressureAtm as number ?? null;
  const compressor = t?.compressorDischargePressureAtm as number ?? null;

  return (
    <div className="flex flex-col gap-3">
      <GaugeWidget label="Тормозная магистраль" value={brakePipe} unit="атм" min={2} max={5.5} warningLevel={4.5} criticalLevel={3.5} decimals={2} inverted />
      <GaugeWidget label="Главный резервуар" value={mainRes} unit="атм" min={6} max={10} warningLevel={7.5} decimals={2} inverted />
      <GaugeWidget label="Уравнительный резервуар" value={eqRes} unit="атм" min={4} max={5.5} decimals={2} />
      <GaugeWidget label="Давление масла" value={oilPres} unit="кгс/см²" min={1.5} max={7} warningLevel={3.5} criticalLevel={2.5} decimals={2} inverted />
      <GaugeWidget label="Давление наддува" value={boost} unit="атм" min={0.8} max={2.8} warningLevel={1.2} decimals={2} inverted />
      {compressor !== null && (
        <GaugeWidget label="Нагнетание компрессора" value={compressor} unit="атм" min={6} max={10} criticalLevel={9.5} decimals={2} />
      )}

      <TrendToggle show={showChart} onToggle={() => setShowChart(v => !v)} />
      {showChart && (
        <LiveChart
          series={[
            { field: 'oilPressureKgfCm2', label: 'Давл. масла', color: '#fb923c', unit: 'кгс/см²', warningLevel: 3.5, criticalLevel: 2.5 },
            { field: 'brakePipePressureAtm', label: 'Тормозная маг.', color: '#f87171', unit: 'атм', warningLevel: 4.5, criticalLevel: 3.5 }
          ]}
          data={chartData}
          height={120}
        />
      )}
    </div>
  );
}
