import { useState, useEffect, useRef, useCallback } from 'react';
import type { ProcessedTelemetry, ChartPoint } from '../types';

const WS_URL = (import.meta as unknown as { env: Record<string, string> }).env?.VITE_WS_URL || `ws://${window.location.host}/ws`;
const MAX_HISTORY = 900; // 15 min @ 1 Hz

export interface TelemetryState {
  latest: ProcessedTelemetry | null;
  history: ProcessedTelemetry[];
  chartSeries: Record<string, ChartPoint[]>;
  connected: boolean;
  reconnecting: boolean;
  // Replay
  isReplaying: boolean;
  replayIndex: number;
  replayData: ProcessedTelemetry | null;
  startReplay: () => void;
  stopReplay: () => void;
  seekReplay: (index: number) => void;
}

export function useTelemetry(): TelemetryState {
  const [latest, setLatest] = useState<ProcessedTelemetry | null>(null);
  const [history, setHistory] = useState<ProcessedTelemetry[]>([]);
  const [chartSeries, setChartSeries] = useState<Record<string, ChartPoint[]>>({});
  const [connected, setConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [isReplaying, setIsReplaying] = useState(false);
  const [replayIndex, setReplayIndex] = useState(0);
  const [replayData, setReplayData] = useState<ProcessedTelemetry | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectDelay = useRef(1000);

  const appendChartPoint = useCallback((ts: string, telem: Record<string, unknown>) => {
    const scalarFields = [
      'speedKph', 'fuelLevelPercent', 'fuelConsumptionLph',
      'oilPressureKgfCm2', 'oilTempC', 'coolantTempInC', 'coolantTempOutC',
      'brakePipePressureAtm', 'mainReservoirPressureAtm',
      'turbochargerTempC', 'boostPressureAtm',
      'catenaryVoltageKv', 'dcLinkVoltageV', 'tractionCurrentA',
      'insulationResistanceMohm', 'tractiveEffortKN', 'crankshaftRpm'
    ];

    setChartSeries(prev => {
      const next = { ...prev };
      for (const field of scalarFields) {
        if (typeof telem[field] !== 'number') continue;
        const arr = prev[field] ?? [];
        const updated = [...arr, { ts, value: telem[field] as number }];
        next[field] = updated.length > MAX_HISTORY ? updated.slice(-MAX_HISTORY) : updated;
      }
      return next;
    });
  }, []);

  const connect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.onclose = null;
      wsRef.current.close();
    }

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setReconnecting(false);
      reconnectDelay.current = 1000;
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'telemetry.processed') {
          const p: ProcessedTelemetry = msg.payload;
          setLatest(p);
          setHistory(prev => {
            const updated = [...prev, p];
            return updated.length > MAX_HISTORY ? updated.slice(-MAX_HISTORY) : updated;
          });
          appendChartPoint(p.timestamp, p.telemetry as unknown as Record<string, unknown>);
        }
      } catch {
        // malformed message, ignore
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

    ws.onerror = () => {
      ws.close();
    };
  }, [appendChartPoint]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect]);

  const startReplay = useCallback(() => {
    setIsReplaying(true);
    setReplayIndex(0);
  }, []);

  const stopReplay = useCallback(() => {
    setIsReplaying(false);
    setReplayData(null);
  }, []);

  const seekReplay = useCallback((index: number) => {
    setReplayIndex(index);
    setReplayData(history[index] ?? null);
  }, [history]);

  // Auto-advance replay
  useEffect(() => {
    if (!isReplaying) return;
    const item = history[replayIndex] ?? null;
    setReplayData(item);
  }, [isReplaying, replayIndex, history]);

  return {
    latest,
    history,
    chartSeries,
    connected,
    reconnecting,
    isReplaying,
    replayIndex,
    replayData,
    startReplay,
    stopReplay,
    seekReplay
  };
}
