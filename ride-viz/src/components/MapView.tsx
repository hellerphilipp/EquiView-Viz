import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { ProcessedSecond, Gait } from '../types';

const GAIT_COLOR: Record<Gait, string> = {
  stand: '#64748b',
  walk: '#22c55e',
  trot: '#eab308',
  gallop: '#ef4444',
};

interface Props {
  seconds: ProcessedSecond[];
}

export default function MapView({ seconds }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    mapRef.current = L.map(containerRef.current, { zoomControl: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(mapRef.current);
    layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const gpsPoints = seconds.filter(s => s.lat !== null && s.lon !== null);
    if (gpsPoints.length === 0) return;

    // Group consecutive points by gait and draw colored polylines
    let segStart = 0;
    for (let i = 1; i <= gpsPoints.length; i++) {
      if (i === gpsPoints.length || gpsPoints[i].gait !== gpsPoints[segStart].gait) {
        const coords = gpsPoints.slice(segStart, i).map(
          s => [s.lat!, s.lon!] as [number, number]
        );
        if (coords.length > 1) {
          L.polyline(coords, {
            color: GAIT_COLOR[gpsPoints[segStart].gait],
            weight: 4,
            opacity: 0.9,
          }).addTo(group);
        }
        segStart = i;
      }
    }

    // Start / end markers
    const first = gpsPoints[0];
    const last = gpsPoints[gpsPoints.length - 1];

    const startIcon = L.divIcon({
      html: `<div style="background:#22c55e;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 0 4px rgba(0,0,0,0.5)"></div>`,
      className: '',
      iconAnchor: [7, 7],
    });
    const endIcon = L.divIcon({
      html: `<div style="background:#ef4444;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 0 4px rgba(0,0,0,0.5)"></div>`,
      className: '',
      iconAnchor: [7, 7],
    });

    L.marker([first.lat!, first.lon!], { icon: startIcon }).bindTooltip('Start').addTo(group);
    L.marker([last.lat!, last.lon!], { icon: endIcon }).bindTooltip('End').addTo(group);

    // Fit bounds
    const allCoords = gpsPoints.map(s => [s.lat!, s.lon!] as [number, number]);
    map.fitBounds(L.latLngBounds(allCoords), { padding: [24, 24] });
  }, [seconds]);

  return (
    <div className="relative w-full h-full">
      <div ref={containerRef} className="w-full h-full rounded-xl" />
      {/* Legend */}
      <div className="absolute bottom-3 left-3 bg-slate-900/90 backdrop-blur-sm rounded-lg px-3 py-2 flex gap-3 text-xs z-[1000]">
        {(Object.entries(GAIT_COLOR) as [Gait, string][]).map(([gait, color]) => (
          <div key={gait} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full" style={{ background: color }} />
            <span className="text-slate-300 capitalize">{gait}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
