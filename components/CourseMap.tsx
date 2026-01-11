
import React, { useEffect, useRef } from 'react';
import { GolfRound } from '../types';

interface Props {
  rounds: GolfRound[];
  className?: string;
}

const CourseMap: React.FC<Props> = ({ rounds, className }) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);

  useEffect(() => {
    if (!mapRef.current || !window.L) return;

    if (!mapInstance.current) {
      mapInstance.current = window.L.map(mapRef.current).setView([35.6895, 139.6917], 6);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(mapInstance.current);
    }

    const validRounds = rounds.filter(r => r.lat && r.lng);
    const markers: any[] = [];

    validRounds.forEach(r => {
      const marker = window.L.marker([r.lat, r.lng])
        .addTo(mapInstance.current)
        .bindPopup(`<b>${r.courseName}</b><br>スコア: ${r.totalScore}<br>${r.date}`);
      markers.push(marker);
    });

    if (markers.length > 0) {
      const group = window.L.featureGroup(markers);
      mapInstance.current.fitBounds(group.getBounds(), { padding: [20, 20] });
    }

    return () => {
      // Cleanup happens if needed, but fitting bounds is fine for now
    };
  }, [rounds]);

  return <div ref={mapRef} className={className} style={{ height: '300px', width: '100%' }} />;
};

declare global {
  interface Window {
    L: any;
  }
}

export default CourseMap;