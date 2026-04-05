import React from 'react';
import type { ProcessedTelemetry } from '../types';

interface Props {
  history: ProcessedTelemetry[];
  isReplaying: boolean;
  replayIndex: number;
  onStart: () => void;
  onStop: () => void;
  onSeek: (index: number) => void;
}

export function ReplayControls({ history, isReplaying, replayIndex, onStart, onStop, onSeek }: Props) {
  if (history.length === 0) {
    return <div className="text-xs text-slate-500">История пока недоступна.</div>;
  }

  const first = new Date(history[0]?.timestamp ?? '').toLocaleTimeString();
  const last  = new Date(history[history.length - 1]?.timestamp ?? '').toLocaleTimeString();
  const currentTs = history[replayIndex]?.timestamp
    ? new Date(history[replayIndex].timestamp).toLocaleTimeString()
    : '--';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3 text-xs text-slate-500">
        <span>{first}</span>
        <span className="flex-1 text-center font-mono text-slate-300">
          {isReplaying ? `▶ ${currentTs} (${replayIndex + 1}/${history.length})` : `${history.length} точек в буфере`}
        </span>
        <span>{last}</span>
      </div>

      <input
        type="range"
        min={0}
        max={Math.max(0, history.length - 1)}
        value={replayIndex}
        onChange={e => onSeek(Number(e.target.value))}
        className="w-full accent-blue-500"
        disabled={!isReplaying}
      />

      <div className="flex gap-2">
        {!isReplaying ? (
          <button
            onClick={onStart}
            className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            ▶ Начать воспроизведение
          </button>
        ) : (
          <button
            onClick={onStop}
            className="px-3 py-1 rounded bg-slate-600 hover:bg-slate-500 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            ⬛ Остановить
          </button>
        )}
        <span className="text-xs text-slate-500 self-center">
          {isReplaying ? 'Перетащите ползунок для перемотки' : 'Последние ~15 мин буфера'}
        </span>
      </div>
    </div>
  );
}
