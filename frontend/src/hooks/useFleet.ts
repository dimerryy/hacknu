import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { ProcessedTelemetry, ChartPoint, FleetLocoSummary } from '../types';

const WS_URL    = import.meta.env.VITE_WS_URL || `ws://${window.location.host}/ws`;
const MAX_HIST  = 900; // 15 min @ 1 Hz

const SCALAR_FIELDS = [
  'speedKph', 'fuelLevelPercent', 'fuelConsumptionLph',
  'oilPressureKgfCm2', 'oilTempC', 'coolantTempInC', 'coolantTempOutC',
  'brakePipePressureAtm', 'mainReservoirPressureAtm',
  'turbochargerTempC', 'boostPressureAtm',
  'catenaryVoltageKv', 'dcLinkVoltageV', 'tractionCurrentA',
  'insulationResistanceMohm', 'tractiveEffortKN', 'crankshaftRpm',
];

export interface FleetState {
  /** Latest telemetry per loco id */
  locos: Record<string, ProcessedTelemetry>;
  /** History per loco id (up to MAX_HIST items each) */
  history: Record<string, ProcessedTelemetry[]>;
  /** Chart series per loco id */
  chartSeries: Record<string, Record<string, ChartPoint[]>>;
  /** Derived fleet summary rows */
  fleetSummary: FleetLocoSummary[];
  /** Currently focused loco id (null = fleet overview) */
  selected: string | null;
  setSelected: (id: string | null) => void;
  /** Backend WebSocket connection state */
  connected: boolean;
  reconnecting: boolean;
  /** Replay controls (scoped to selected loco's history) */
  isReplaying: boolean;
  replayIndex: number;
  replayData: ProcessedTelemetry | null;
  startReplay: () => void;
  stopReplay:  () => void;
  seekReplay:  (i: number) => void;
}

function appendPoints(
  prev: Record<string, ChartPoint[]>,
  ts: string,
  telem: Record<string, unknown>,
): Record<string, ChartPoint[]> {
  const next = { ...prev };
  for (const field of SCALAR_FIELDS) {
    if (typeof telem[field] !== 'number') continue;
    const arr     = prev[field] ?? [];
    const updated = [...arr, { ts, value: telem[field] as number }];
    next[field]   = updated.length > MAX_HIST ? updated.slice(-MAX_HIST) : updated;
  }
  return next;
}

export function useFleet(): FleetState {
  const [locos,       setLocos]       = useState<Record<string, ProcessedTelemetry>>({});
  const [history,     setHistory]     = useState<Record<string, ProcessedTelemetry[]>>({});
  const [chartSeries, setChartSeries] = useState<Record<string, Record<string, ChartPoint[]>>>({});
  const [selected,    setSelected]    = useState<string | null>(null);
  const [connected,   setConnected]   = useState(false);
  const [reconnecting,setReconnecting]= useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const [replayData,  setReplayData]  = useState<ProcessedTelemetry | null>(null);

  const wsRef           = useRef<WebSocket | null>(null);
  const reconnectTimer  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectDelay  = useRef(1000);

  // Stop replay whenever selected loco changes
  useEffect(() => {
    setIsReplaying(false);
    setReplayData(null);
    setReplayIndex(0);
  }, [selected]);

  // Keep replayData in sync with index
  useEffect(() => {
    if (!isReplaying || !selected) return;
    setReplayData(history[selected]?.[replayIndex] ?? null);
  }, [isReplaying, replayIndex, selected, history]);

  const connect = useCallback(() => {
    if (wsRef.current) { wsRef.current.onclose = null; wsRef.current.close(); }

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setReconnecting(false);
      reconnectDelay.current = 1000;
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data as string);
        if (msg.type === 'telemetry.processed' && msg.locoId) {
          const id = msg.locoId as string;
          const p  = msg.payload as ProcessedTelemetry;

          setLocos(prev => ({ ...prev, [id]: p }));

          setHistory(prev => {
            const arr     = prev[id] ?? [];
            const updated = [...arr, p];
            return { ...prev, [id]: updated.length > MAX_HIST ? updated.slice(-MAX_HIST) : updated };
          });

          setChartSeries(prev => {
            const locoSeries = prev[id] ?? {};
            return { ...prev, [id]: appendPoints(locoSeries, p.timestamp, p.telemetry as unknown as Record<string, unknown>) };
          });
        }
      } catch {
        // malformed message — ignore
      }
    };

    ws.onclose = () => {
      setConnected(false);
      setReconnecting(true);
      const delay = reconnectDelay.current;
      reconnectTimer.current = setTimeout(() => {
        reconnectDelay.current = Math.min(delay * 2, 16000);
        connect();
      }, delay);
    };

    ws.onerror = () => ws.close();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) { wsRef.current.onclose = null; wsRef.current.close(); }
    };
  }, [connect]);

  // Derived fleet summary
  const fleetSummary: FleetLocoSummary[] = useMemo(() =>
    Object.entries(locos).map(([id, data]) => ({
      id,
      type:         data.locomotiveType,
      label:        id,
      connected:    true,
      healthScore:  data.healthIndex?.score  ?? null,
      healthGrade:  data.healthIndex?.grade  ?? null,
      healthStatus: data.healthIndex?.status ?? null,
      alertCount:   data.alerts?.length      ?? 0,
      position:     data.position            ?? null,
      speedKph:     (data.telemetry as unknown as Record<string, number>)?.speedKph ?? null,
      lastSeen:     data.timestamp           ?? null,
    }))
  , [locos]);

  const startReplay = useCallback(() => {
    setIsReplaying(true);
    setReplayIndex(0);
  }, []);

  const stopReplay = useCallback(() => {
    setIsReplaying(false);
    setReplayData(null);
  }, []);

  const seekReplay = useCallback((i: number) => {
    setReplayIndex(i);
  }, []);

  return {
    locos, history, chartSeries, fleetSummary,
    selected, setSelected,
    connected, reconnecting,
    isReplaying, replayIndex, replayData,
    startReplay, stopReplay, seekReplay,
  };
}
