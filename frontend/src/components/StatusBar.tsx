import React from 'react';
import type { ProcessedTelemetry } from '../types';

interface Props {
  data: ProcessedTelemetry | null;
  connected: boolean;
  reconnecting: boolean;
  onExport: (format: 'csv' | 'json' | 'pdf') => void;
  theme: 'dark' | 'light';
  onThemeToggle: () => void;
}

export function StatusBar({ data, connected, reconnecting, onExport, theme, onThemeToggle }: Props) {
  const ts = data?.timestamp ? new Date(data.timestamp).toLocaleTimeString() : '--';

  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-brand-800 border-b border-brand-700 text-xs flex-wrap">
      {/* Connection */}
      <div className="flex items-center gap-1.5">
        <div className={`w-2 h-2 rounded-full ${
          connected ? 'bg-emerald-500' : reconnecting ? 'bg-amber-500 animate-pulse' : 'bg-red-500'
        }`} />
        <span className="text-slate-400">
          {connected ? 'Подключено' : reconnecting ? 'Переподключение…' : 'Не в сети'}
        </span>
      </div>

      <div className="w-px h-4 bg-slate-700" />

      {/* Locomotive info */}
      {data && (
        <>
          <span className="text-slate-400">
            <b className="text-slate-200">{data.locomotiveId}</b>
          </span>
          <span className="text-slate-400">
            Тип: <b className="text-slate-200">{data.locomotiveType}</b>
          </span>
          <span className="text-slate-400">
            Пакет: <b className="text-slate-200 font-mono">{data.packetSequence}</b>
          </span>
          <span className="text-slate-400">Последний: <b className="text-slate-200">{ts}</b></span>
        </>
      )}

      <div className="flex-1" />

      {/* Theme toggle */}
      <button
        onClick={onThemeToggle}
        title={theme === 'dark' ? 'Переключить на светлую тему' : 'Переключить на тёмную тему'}
        className="px-2 py-0.5 rounded border border-slate-700 text-slate-400 hover:border-blue-500 hover:text-blue-400 transition-all cursor-pointer"
      >
        {theme === 'dark' ? '☀ Светлая' : '☾ Тёмная'}
      </button>

      <div className="w-px h-4 bg-slate-700" />

      {/* Export */}
      <div className="flex items-center gap-1">
        <span className="text-slate-500">Экспорт:</span>
        <button
          onClick={() => onExport('csv')}
          className="px-2 py-0.5 rounded border border-slate-700 text-slate-400 hover:border-blue-500 hover:text-blue-400 transition-all cursor-pointer"
        >
          CSV
        </button>
        <button
          onClick={() => onExport('json')}
          className="px-2 py-0.5 rounded border border-slate-700 text-slate-400 hover:border-blue-500 hover:text-blue-400 transition-all cursor-pointer"
        >
          JSON
        </button>
        <button
          onClick={() => onExport('pdf')}
          className="px-2 py-0.5 rounded border border-slate-700 text-slate-400 hover:border-red-500 hover:text-red-400 transition-all cursor-pointer"
        >
          PDF
        </button>
      </div>
    </div>
  );
}
