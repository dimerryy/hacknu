import React, { useEffect, useRef } from 'react';
import type { Position } from '../types';

interface Props {
  position: Position | null;
  trail: Position[];
  speedLimit: number;
  routeSegmentId: string;
}

export function RouteMap({ position, trail, speedLimit, routeSegmentId }: Props) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<unknown>(null);
  const markerRef = useRef<unknown>(null);
  const polylineRef = useRef<unknown>(null);

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    // Dynamically import leaflet to avoid SSR issues
    import('leaflet').then((L) => {
      const map = L.map(mapRef.current!, {
        center: [51.1694, 71.4491],
        zoom: 13,
        zoomControl: true,
        attributionControl: false
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18
      }).addTo(map);

      const icon = L.divIcon({
        className: '',
        html: `<div style="
          width:18px;height:18px;
          background:#3b82f6;
          border:3px solid #fff;
          border-radius:50%;
          box-shadow:0 0 8px #3b82f6;
        "></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
      });

      const marker = L.marker([51.1694, 71.4491], { icon }).addTo(map);
      const polyline = L.polyline([], { color: '#3b82f6', weight: 3, opacity: 0.7 }).addTo(map);

      mapInstanceRef.current = map;
      markerRef.current = marker;
      polylineRef.current = polyline;
    });
  }, []);

  useEffect(() => {
    if (!position || !mapInstanceRef.current) return;

    import('leaflet').then((L) => {
      const latlng = L.latLng(position.lat, position.lng);
      const marker = markerRef.current as ReturnType<typeof L.marker>;
      const polyline = polylineRef.current as ReturnType<typeof L.polyline>;
      const map = mapInstanceRef.current as ReturnType<typeof L.map>;

      marker.setLatLng(latlng);

      const trailLatLngs = trail.map(p => L.latLng(p.lat, p.lng));
      polyline.setLatLngs(trailLatLngs);

      map.panTo(latlng, { animate: true, duration: 0.5 });
    });
  }, [position, trail]);

  return (
    <div className="flex flex-col gap-2 h-full">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Участок: <b className="text-slate-300">{routeSegmentId || '--'}</b></span>
        <span>Ограничение: <b className="text-amber-400">{speedLimit} км/ч</b></span>
        {position && (
          <span className="font-mono text-slate-400">
            {position.lat.toFixed(4)}, {position.lng.toFixed(4)}
          </span>
        )}
      </div>
      <div ref={mapRef} className="flex-1 rounded-xl overflow-hidden" style={{ minHeight: 200 }} />
    </div>
  );
}
