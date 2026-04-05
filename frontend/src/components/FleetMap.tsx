import React, { useEffect, useRef } from 'react';
import type { ProcessedTelemetry } from '../types';

interface Props {
  locos: Record<string, ProcessedTelemetry>;
  onSelect: (id: string) => void;
}

function healthColor(score: number | null | undefined): string {
  if (score == null) return '#6b7280';
  if (score >= 75) return '#10b981';
  if (score >= 45) return '#f59e0b';
  return '#ef4444';
}

function makeIcon(L: typeof import('leaflet'), color: string, label: string) {
  return L.divIcon({
    className: '',
    html: `<div style="
      position:relative;
      display:flex;
      flex-direction:column;
      align-items:center;
    ">
      <div style="
        width:18px;height:18px;
        background:${color};
        border:3px solid #fff;
        border-radius:50%;
        box-shadow:0 0 10px ${color}99;
      "></div>
      <div style="
        margin-top:3px;
        background:#0f172a;
        color:#e2e8f0;
        font-size:9px;
        font-family:monospace;
        padding:1px 4px;
        border-radius:3px;
        border:1px solid ${color}66;
        white-space:nowrap;
      ">${label}</div>
    </div>`,
    iconSize:   [80, 36],
    iconAnchor: [9, 9],
  });
}

export function FleetMap({ locos, onSelect }: Props) {
  const mapRef         = useRef<HTMLDivElement>(null);
  const mapInstance    = useRef<unknown>(null);
  const markersRef     = useRef<Map<string, unknown>>(new Map());
  const polylinesRef   = useRef<Map<string, unknown>>(new Map());
  const initializedRef = useRef(false);

  // Init map once
  useEffect(() => {
    if (!mapRef.current || initializedRef.current) return;
    initializedRef.current = true;

    import('leaflet').then(L => {
      const map = L.map(mapRef.current!, {
        center: [48.0, 68.0],  // geographic centre of Kazakhstan
        zoom: 5,
        zoomControl: true,
        attributionControl: false,
      });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(map);
      mapInstance.current = map;
    });
  }, []);

  // Update markers when loco data changes
  useEffect(() => {
    if (!mapInstance.current) return;

    import('leaflet').then(L => {
      const map = mapInstance.current as ReturnType<typeof L.map>;

      for (const [id, data] of Object.entries(locos)) {
        if (!data.position) continue;

        const score  = data.healthIndex?.score;
        const speed  = (data.telemetry as unknown as Record<string, number>)?.speedKph;
        const color  = healthColor(score);
        const label  = `${id}  ${speed != null ? Math.round(speed) + ' km/h' : ''}`;
        const latlng = L.latLng(data.position.lat, data.position.lng);

        if (markersRef.current.has(id)) {
          const marker = markersRef.current.get(id) as ReturnType<typeof L.marker>;
          marker.setLatLng(latlng);
          marker.setIcon(makeIcon(L, color, label));
        } else {
          const marker = L.marker(latlng, { icon: makeIcon(L, color, label) })
            .addTo(map)
            .on('click', () => onSelect(id));
          markersRef.current.set(id, marker);
        }
      }
    });
  }, [locos, onSelect]);

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1">
          <span style={{ display:'inline-block', width:8, height:8, borderRadius:'50%', background:'#10b981' }} />
          Норма
        </span>
        <span className="flex items-center gap-1">
          <span style={{ display:'inline-block', width:8, height:8, borderRadius:'50%', background:'#f59e0b' }} />
          Предупреждение
        </span>
        <span className="flex items-center gap-1">
          <span style={{ display:'inline-block', width:8, height:8, borderRadius:'50%', background:'#ef4444' }} />
          Критично
        </span>
        <span className="text-slate-600 ml-auto">Нажмите на метку для деталей</span>
      </div>
      <div ref={mapRef} className="flex-1 rounded-xl overflow-hidden" style={{ minHeight: 240 }} />
    </div>
  );
}
