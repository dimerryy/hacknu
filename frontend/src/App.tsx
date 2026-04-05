import React, { useMemo, useState, useEffect } from 'react';
import { LoginScreen } from './components/LoginScreen';
import { useFleet } from './hooks/useFleet';
import { HealthIndexWidget } from './components/HealthIndexWidget';
import { AlertPanel } from './components/AlertPanel';
import { SpeedPanel } from './components/SpeedPanel';
import { FuelPanel } from './components/FuelPanel';
import { TempPanel } from './components/TempPanel';
import { PressurePanel } from './components/PressurePanel';
import { ElectricalPanel } from './components/ElectricalPanel';
import { RouteMap } from './components/RouteMap';
import { FleetMap } from './components/FleetMap';
import { FleetHealthTable } from './components/FleetHealthTable';
import { LocoTabs } from './components/LocoTabs';
import { StatusBar } from './components/StatusBar';
import { ReplayControls } from './components/ReplayControls';
import type { Position, LocoType, Alert } from './types';

type Theme = 'dark' | 'light';

// True when the app is running in engineer (single-loco) mode.
// Set VITE_ENGINEER_MODE=true in the env to enable.
const ENGINEER_MODE = import.meta.env.VITE_ENGINEER_MODE === 'true';

function Card({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`card rounded-xl p-4 flex flex-col gap-3 ${className}`}>
      <div className="text-xs font-semibold text-slate-400 uppercase tracking-widest">{title}</div>
      {children}
    </div>
  );
}

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(() =>
    sessionStorage.getItem('auth_token')
  );
  const [engineerLocoId, setEngineerLocoId] = useState<string | null>(() =>
    ENGINEER_MODE ? sessionStorage.getItem('engineer_loco_id') : null
  );

  // Validate stored token on mount — clear it if the server rejects it
  useEffect(() => {
    if (!authToken) return;
    fetch('/api/health', { headers: { Authorization: `Basic ${authToken}` } })
      .then(r => {
        if (r.status === 401) {
          sessionStorage.removeItem('auth_token');
          sessionStorage.removeItem('engineer_loco_id');
          setAuthToken(null);
          setEngineerLocoId(null);
        }
      })
      .catch(() => {}); // offline — keep token, will retry when reconnected
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleLoginSuccess(token: string, locoId?: string) {
    setAuthToken(token);
    if (ENGINEER_MODE && locoId) setEngineerLocoId(locoId);
  }

  function handleLogout() {
    sessionStorage.removeItem('auth_token');
    sessionStorage.removeItem('engineer_loco_id');
    setAuthToken(null);
    setEngineerLocoId(null);
  }

  if (!authToken) {
    return <LoginScreen onSuccess={handleLoginSuccess} engineerMode={ENGINEER_MODE} />;
  }

  return (
    <Dashboard
      authToken={authToken}
      onLogout={handleLogout}
      engineerLocoId={ENGINEER_MODE ? engineerLocoId : null}
    />
  );
}

function Dashboard({
  authToken,
  onLogout,
  engineerLocoId,
}: {
  authToken: string;
  onLogout: () => void;
  engineerLocoId: string | null;
}) {
  const fleet = useFleet();
  const {
    locos, history, chartSeries, fleetSummary,
    selected, setSelected,
    connected, reconnecting,
    isReplaying, replayIndex, replayData,
    startReplay, stopReplay, seekReplay,
  } = fleet;

  // In engineer mode: auto-select the engineer's loco when data arrives
  useEffect(() => {
    if (engineerLocoId && locos[engineerLocoId] && selected !== engineerLocoId) {
      setSelected(engineerLocoId);
    }
  }, [engineerLocoId, locos, selected, setSelected]);

  const [theme, setTheme] = useState<Theme>(() =>
    (localStorage.getItem('theme') as Theme) ?? 'dark'
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') { root.classList.add('light'); root.classList.remove('dark'); }
    else                   { root.classList.add('dark');  root.classList.remove('light'); }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(t => t === 'dark' ? 'light' : 'dark');

  // Data for the selected loco (or null in fleet view)
  const activeData = selected
    ? (isReplaying ? replayData : (locos[selected] ?? null))
    : null;

  const locoType: LocoType = activeData?.locomotiveType ?? 'TE33A';
  const isKZ8A             = locoType === 'KZ8A';

  // Trail for the per-loco map
  const trail: Position[] = useMemo(() => {
    if (!selected) return [];
    return (history[selected] ?? []).slice(-50).map(h => h.position).filter(Boolean) as Position[];
  }, [selected, history]);

  // Aggregated alerts across entire fleet for fleet overview
  const allFleetAlerts = useMemo(() =>
    Object.entries(locos).flatMap(([locoId, data]) =>
      (data.alerts ?? []).map((a: Alert) => ({ ...a, locoId }))
    )
  , [locos]);

  const totalAlerts = engineerLocoId
    ? (locos[engineerLocoId]?.alerts?.length ?? 0)
    : allFleetAlerts.length;

  const locoCount = Object.keys(locos).length;

  async function handleExport(format: 'csv' | 'json' | 'pdf') {
    const locoParam = selected ? `&locomotiveId=${encodeURIComponent(selected)}` : '';
    const url = `/api/export?format=${format}${locoParam}`;
    try {
      const res = await fetch(url, {
        headers: { Authorization: `Basic ${authToken}` },
      });
      if (res.status === 401) { onLogout(); return; }
      const blob = await res.blob();
      const a    = document.createElement('a');
      a.href     = URL.createObjectURL(blob);
      a.download = `telemetry_export.${format}`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch { /* network error — ignore */ }
  }

  return (
    <div className={`flex flex-col h-screen overflow-hidden theme-${theme}`}>

      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-4 px-4 py-3 topbar border-b border-brand-700 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-sm ${
            engineerLocoId ? 'bg-emerald-700' : 'bg-blue-600'
          }`}>
            {engineerLocoId ? 'КМ' : 'CC'}
          </div>
          <div>
            <div className="text-sm font-bold text-white">
              {engineerLocoId ? 'Кабина машиниста' : 'Центр управления'}
            </div>
            <div className="text-xs text-slate-400">
              {engineerLocoId
                ? `Локомотив ${engineerLocoId}`
                : 'Панель телеметрии парка'}
            </div>
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={onLogout}
          title="Выйти"
          className="text-xs text-slate-500 hover:text-slate-300 border border-slate-700 hover:border-slate-500 rounded px-2 py-0.5 transition-colors cursor-pointer"
        >
          Выйти
        </button>

        {/* Summary chips */}
        <div className="flex items-center gap-2 ml-4 text-xs">
          {!engineerLocoId && (
            <span className="px-2 py-0.5 rounded bg-slate-700/60 text-slate-300 border border-slate-600/40">
              {locoCount} локомотив{locoCount === 1 ? '' : locoCount < 5 ? 'а' : 'ов'}
            </span>
          )}
          {totalAlerts > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40 font-semibold">
              ⚠ {totalAlerts} тревог{totalAlerts === 1 ? 'а' : 'и'}
            </span>
          )}
          {isReplaying && (
            <span className="px-2 py-0.5 rounded bg-blue-600/20 text-blue-400 border border-blue-600/40 font-semibold animate-pulse">
              ▶ ВОСПРОИЗВЕДЕНИЕ
            </span>
          )}
        </div>

        {/* Selected loco badge (fleet mode only) */}
        {!engineerLocoId && selected && activeData && (
          <div className="flex items-center gap-2 ml-2 text-xs">
            <span className="text-slate-500">·</span>
            <span className="px-2 py-0.5 rounded bg-blue-600/20 text-blue-400 border border-blue-600/40 font-semibold">
              {activeData.locomotiveType}
            </span>
            <span className="text-slate-300">{activeData.locomotiveId}</span>
          </div>
        )}
      </div>

      {/* ── Status bar ──────────────────────────────────────────────────── */}
      <StatusBar
        data={activeData}
        connected={connected}
        reconnecting={reconnecting}
        onExport={handleExport}
        theme={theme}
        onThemeToggle={toggleTheme}
      />

      {/* ── Loco tabs (fleet mode only) ─────────────────────────────────── */}
      {!engineerLocoId && (
        <LocoTabs locos={locos} selected={selected} onSelect={setSelected} />
      )}

      {/* ── Main content ────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-auto">
        <div className="grid grid-cols-12 gap-3 p-3 min-h-full">

          {selected === null && !engineerLocoId ? (
            /* ══ FLEET OVERVIEW ══════════════════════════════════════════ */
            <>
              {/* Left — fleet health table */}
              <div className="col-span-3 flex flex-col gap-3">
                <Card title={`Здоровье парка · ${locoCount} лок.`}>
                  <FleetHealthTable
                    summary={fleetSummary}
                    selected={selected}
                    onSelect={setSelected}
                  />
                </Card>
              </div>

              {/* Center — fleet map */}
              <div className="col-span-6 flex flex-col gap-3">
                <Card title="Карта парка в реальном времени" className="flex-1" >
                  <FleetMap locos={locos} onSelect={setSelected} />
                </Card>
              </div>

              {/* Right — fleet alerts */}
              <div className="col-span-3 flex flex-col gap-3">
                <Card title={`Тревоги парка${totalAlerts ? ` (${totalAlerts})` : ''}`}>
                  {totalAlerts === 0 ? (
                    <div className="text-xs text-emerald-400">Нет активных тревог по парку</div>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {allFleetAlerts.map((a, i) => (
                        <div
                          key={i}
                          className="text-xs border rounded-lg p-2 cursor-pointer hover:border-slate-500 transition-colors"
                          style={{
                            borderColor: a.severity === 'critical' ? '#ef444440' : '#f59e0b40',
                            background:  a.severity === 'critical' ? '#ef444410' : '#f59e0b10',
                          }}
                          onClick={() => setSelected((a as Alert & { locoId: string }).locoId)}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="font-semibold" style={{ color: a.severity === 'critical' ? '#f87171' : '#fbbf24' }}>
                              {(a as Alert & { locoId: string }).locoId}
                            </span>
                            <span className="text-slate-500 uppercase text-xs">{a.severity === 'critical' ? 'критично' : 'предупреждение'}</span>
                          </div>
                          <div className="text-slate-300">{a.label}</div>
                          <div className="text-slate-500 truncate">{a.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

              </div>
            </>
          ) : (selected || engineerLocoId) ? (
            /* ══ PER-LOCO DRILL-DOWN ══════════════════════════════════════ */
            <>
              {/* Left — Health Index + Alerts */}
              <div className="col-span-3 flex flex-col gap-3">
                <Card title="Индекс состояния">
                  <HealthIndexWidget health={activeData?.healthIndex ?? null} />
                </Card>
                <Card title={`Тревоги ${activeData?.alerts?.length ? `(${activeData.alerts.length})` : ''}`}>
                  <AlertPanel alerts={activeData?.alerts ?? []} />
                </Card>
              </div>

              {/* Center — Speed + Map + Replay */}
              <div className="col-span-6 flex flex-col gap-3">
                <Card title="Скорость и движение">
                  <SpeedPanel data={activeData} chartData={chartSeries[selected ?? engineerLocoId ?? ''] ?? {}} />
                </Card>
                <Card title="Карта маршрута" className="flex-1">
                  <RouteMap
                    position={activeData?.position ?? null}
                    trail={trail}
                    speedLimit={activeData?.routeContext?.trackSpeedLimitKph ?? 80}
                    routeSegmentId={activeData?.routeContext?.routeSegmentId ?? '--'}
                  />
                </Card>
                <Card title="Воспроизведение">
                  <ReplayControls
                    history={history[selected ?? engineerLocoId ?? ''] ?? []}
                    isReplaying={isReplaying}
                    replayIndex={replayIndex}
                    onStart={startReplay}
                    onStop={stopReplay}
                    onSeek={seekReplay}
                  />
                </Card>
              </div>

              {/* Right — Sensors */}
              <div className="col-span-3 flex flex-col gap-3">
                <Card title="Температуры">
                  <TempPanel data={activeData} chartData={chartSeries[selected ?? engineerLocoId ?? ''] ?? {}} locoType={locoType} />
                </Card>
                <Card title="Давления">
                  <PressurePanel data={activeData} chartData={chartSeries[selected ?? engineerLocoId ?? ''] ?? {}} locoType={locoType} />
                </Card>
                {!isKZ8A && (
                  <Card title="Топливо и энергия">
                    <FuelPanel data={activeData} chartData={chartSeries[selected ?? engineerLocoId ?? ''] ?? {}} />
                  </Card>
                )}
                {isKZ8A && (
                  <Card title="Электрика">
                    <ElectricalPanel data={activeData} chartData={chartSeries[selected ?? engineerLocoId ?? ''] ?? {}} />
                  </Card>
                )}
              </div>
            </>
          ) : (
            /* Engineer mode — waiting for loco data */
            <div className="col-span-12 flex items-center justify-center h-64 text-slate-500">
              Ожидание данных локомотива {engineerLocoId}…
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
