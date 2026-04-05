import React, { useMemo, useState } from 'react';
import ReactECharts from 'echarts-for-react';
import type { ChartPoint } from '../types';

interface Series {
  field: string;
  label: string;
  color: string;
  unit: string;
  warningLevel?: number;
  criticalLevel?: number;
  yAxisIndex?: number; // 0 = left (default), 1 = right
}

interface Props {
  series: Series[];
  data: Record<string, ChartPoint[]>;
  height?: number;
  title?: string;
}

const WINDOWS = [
  { label: '1 мин',  pts: 60  },
  { label: '5 мин',  pts: 300 },
  { label: '15 мин', pts: 900 },
];

/** Compute a nice Y-axis range from data values + threshold levels */
function computeRange(
  values: (number | null)[],
  levels: (number | undefined)[],
  pad = 0.12
): { min: number; max: number } | undefined {
  const nums = values.filter((v): v is number => v !== null);
  const all  = [...nums, ...levels.filter((v): v is number => v !== undefined)];
  if (all.length === 0) return undefined;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const range = hi - lo || hi * 0.1 || 1;
  return {
    min: Math.floor((lo - range * pad) * 10) / 10,
    max: Math.ceil ((hi + range * pad) * 10) / 10,
  };
}

export function LiveChart({ series, data, height = 180, title }: Props) {
  const isDark = (localStorage.getItem('theme') ?? 'dark') !== 'light';
  const [windowPts, setWindowPts] = useState(60);

  const tt = {
    bg:     isDark ? '#0f1629' : '#ffffff',
    border: isDark ? '#2e3d6e' : '#e2e8f0',
    text:   isDark ? '#e2e8f0' : '#0f172a',
  };
  const axisColor  = isDark ? '#475569' : '#94a3b8';
  const splitColor = isDark ? '#1e293b' : '#e2e8f0';
  const legendColor = isDark ? '#94a3b8' : '#475569';

  const option = useMemo(() => {
    /* ── collect & sort timestamps ─────────────────────────────────── */
    const allTimes: string[] = [];
    for (const s of series) {
      for (const p of data[s.field] ?? []) {
        if (!allTimes.includes(p.ts)) allTimes.push(p.ts);
      }
    }
    allTimes.sort();
    const lastN = allTimes.slice(-windowPts);

    const hasDualAxis = series.some(s => s.yAxisIndex === 1);
    const rightOffset = hasDualAxis ? 52 : 16;

    /* ── build value maps ──────────────────────────────────────────── */
    const valueMaps = series.map(s => {
      const pts = data[s.field] ?? [];
      return new Map(pts.map(p => [p.ts, p.value]));
    });

    /* ── compute per-axis Y ranges ─────────────────────────────────── */
    const leftSeries  = series.filter(s => (s.yAxisIndex ?? 0) === 0);
    const rightSeries = series.filter(s => s.yAxisIndex === 1);

    const leftValues  = leftSeries.flatMap(s => lastN.map(ts => valueMaps[series.indexOf(s)].get(ts) ?? null));
    const rightValues = rightSeries.flatMap(s => lastN.map(ts => valueMaps[series.indexOf(s)].get(ts) ?? null));

    const leftLevels  = leftSeries.flatMap(s => [s.warningLevel, s.criticalLevel]);
    const rightLevels = rightSeries.flatMap(s => [s.warningLevel, s.criticalLevel]);

    const leftRange  = computeRange(leftValues,  leftLevels);
    const rightRange = computeRange(rightValues, rightLevels);

    /* ── echarts series ────────────────────────────────────────────── */
    const echartseries = series.map((s, i) => {
      const map = valueMaps[i];
      const values = lastN.map(ts => map.get(ts) ?? null);

      return {
        name: s.label,
        type: 'line',
        smooth: 0.4,
        symbol: 'none',
        symbolSize: 4,
        yAxisIndex: s.yAxisIndex ?? 0,
        lineStyle: { color: s.color, width: 2 },
        itemStyle: { color: s.color },
        areaStyle: {
          color: {
            type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
            colorStops: [
              { offset: 0,   color: s.color + '28' },
              { offset: 1,   color: s.color + '04' },
            ]
          }
        },
        data: values,
        connectNulls: false,
      };
    });

    /* ── mark lines (thresholds) ───────────────────────────────────── */
    function buildMarkLines(axisSeries: Series[]) {
      return axisSeries.flatMap(s => {
        const lines = [];
        if (s.warningLevel !== undefined) {
          lines.push({
            yAxis: s.warningLevel,
            lineStyle: { color: '#f59e0b', type: 'dashed', width: 1, opacity: 0.7 },
            label: { show: false }
          });
        }
        if (s.criticalLevel !== undefined) {
          lines.push({
            yAxis: s.criticalLevel,
            lineStyle: { color: '#ef4444', type: 'dashed', width: 1, opacity: 0.7 },
            label: { show: false }
          });
        }
        return lines;
      });
    }

    const leftMarkLines  = buildMarkLines(leftSeries);
    const rightMarkLines = buildMarkLines(rightSeries);

    /* ── Y axis config ─────────────────────────────────────────────── */
    const baseAxisStyle = {
      axisLabel:  { color: axisColor, fontSize: 9 },
      splitLine:  { lineStyle: { color: splitColor } },
      axisLine:   { show: false },
      axisTick:   { show: false },
    };

    const yAxisConfig = hasDualAxis
      ? [
          {
            ...baseAxisStyle,
            type: 'value',
            scale: true,
            min: leftRange?.min,
            max: leftRange?.max,
          },
          {
            ...baseAxisStyle,
            type: 'value',
            position: 'right',
            scale: true,
            min: rightRange?.min,
            max: rightRange?.max,
            splitLine: { show: false },
            axisLabel: {
              color: rightSeries[0]?.color ?? legendColor,
              fontSize: 9,
              formatter: (v: number) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v),
            },
          }
        ]
      : {
          ...baseAxisStyle,
          type: 'value',
          scale: true,
          min: leftRange?.min,
          max: leftRange?.max,
        };

    /* ── tooltip formatter ─────────────────────────────────────────── */
    const tooltipFormatter = (params: { seriesName: string; value: number; axisValue: string }[]) => {
      const ts = params[0]?.axisValue;
      const time = ts ? (() => {
        const d = new Date(ts);
        return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${d.getSeconds().toString().padStart(2,'0')}`;
      })() : '';

      const fmt = (v: number) => v.toFixed(v < 10 ? 2 : v < 100 ? 1 : 0);

      const rows = params
        .filter(p => p.value !== null && p.value !== undefined)
        .map(p => {
          const s = series.find(ss => ss.label === p.seriesName);
          const val = typeof p.value === 'number' ? p.value : null;
          const str = val !== null ? fmt(val) : '--';

          const mainRow =
            `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${s?.color};margin-right:5px;"></span>`
            + `<b style="color:${s?.color}">${p.seriesName}</b>: `
            + `<b style="color:${tt.text}">${str}</b> ${s?.unit ?? ''}`;

          const hints: string[] = [];
          if (s?.warningLevel !== undefined)
            hints.push(`<span style="color:#f59e0b">⚠ ${fmt(s.warningLevel)} ${s.unit}</span>`);
          if (s?.criticalLevel !== undefined)
            hints.push(`<span style="color:#ef4444">✕ ${fmt(s.criticalLevel)} ${s.unit}</span>`);

          const hintRow = hints.length
            ? `<div style="padding-left:13px;font-size:9px;opacity:0.85;margin-top:1px;">${hints.join('&nbsp;&nbsp;')}</div>`
            : '';

          return mainRow + hintRow;
        })
        .join('<br/>');

      return `<div style="font-size:10px;color:${axisColor};margin-bottom:4px;">${time}</div>${rows}`;
    };

    return {
      backgroundColor: 'transparent',
      animation: false,
      grid: {
        top:    title ? 32 : 12,
        bottom: 24,
        left:   48,
        right:  rightOffset,
        containLabel: false,
      },
      title: title
        ? { text: title, textStyle: { color: '#94a3b8', fontSize: 11 }, top: 4, left: 4 }
        : undefined,
      tooltip: {
        trigger: 'axis',
        backgroundColor: tt.bg,
        borderColor: tt.border,
        textStyle: { color: tt.text, fontSize: 11 },
        formatter: tooltipFormatter,
        axisPointer: {
          type: 'line',
          lineStyle: { color: isDark ? '#334155' : '#cbd5e1', width: 1, type: 'solid' },
        },
      },
      xAxis: {
        type: 'category',
        data: lastN,
        axisLabel: {
          color: '#475569',
          fontSize: 9,
          formatter: (v: string) => {
            const d = new Date(v);
            return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${d.getSeconds().toString().padStart(2,'0')}`;
          },
          interval: Math.max(0, Math.floor(lastN.length / 5) - 1),
        },
        axisLine:  { lineStyle: { color: splitColor } },
        axisTick:  { show: false },
        splitLine: { show: false },
        boundaryGap: false,
      },
      yAxis: yAxisConfig,
      legend: { show: false },
      series: echartseries.map((s, i) => ({
        ...s,
        markLine: (() => {
          const ml = s.yAxisIndex === 1 ? rightMarkLines : leftMarkLines;
          const isFirstOfAxis = echartseries.findIndex(x => (x.yAxisIndex ?? 0) === (s.yAxisIndex ?? 0)) === i;
          return ml.length > 0 && isFirstOfAxis
            ? { silent: true, symbol: 'none', data: ml, animation: false }
            : undefined;
        })()
      }))
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, data, title, isDark, windowPts]);

  return (
    <div className="flex flex-col gap-1">
      {/* Time window selector */}
      <div className="flex justify-end gap-1 px-1">
        {WINDOWS.map(w => (
          <button
            key={w.pts}
            onClick={() => setWindowPts(w.pts)}
            className="text-[10px] px-2 py-0.5 rounded transition-all cursor-pointer"
            style={{
              background:   windowPts === w.pts ? (isDark ? '#1e3a5f' : '#dbeafe') : 'transparent',
              color:        windowPts === w.pts ? '#60a5fa' : (isDark ? '#475569' : '#94a3b8'),
              border:       `1px solid ${windowPts === w.pts ? '#3b82f660' : '#33415530'}`,
            }}
          >
            {w.label}
          </button>
        ))}
      </div>
      <ReactECharts
        option={option}
        style={{ height, width: '100%' }}
        opts={{ renderer: 'canvas' }}
        notMerge={false}
        lazyUpdate={true}
      />
    </div>
  );
}
