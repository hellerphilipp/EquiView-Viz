import type { HorseSnapshot } from '../types';

interface Props {
  horse: HorseSnapshot;
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center py-1.5 border-b border-slate-700/50 last:border-0">
      <span className="text-slate-400 text-sm">{label}</span>
      <span className="text-white text-sm font-medium">{value}</span>
    </div>
  );
}

export default function HorseInfo({ horse }: Props) {
  const age = horse.birthYear ? new Date().getFullYear() - horse.birthYear : null;
  const height = horse.heightAtWithers
    ? `${horse.heightAtWithers} cm`
    : '—';
  const gender = horse.gender
    ? horse.gender.charAt(0).toUpperCase() + horse.gender.slice(1)
    : '—';

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-white font-semibold text-base flex items-center gap-2">
        <span>🐴</span>
        <span>{horse.name}</span>
      </h3>
      <div className="bg-slate-700/30 rounded-lg px-3 py-1">
        <Row label="Name" value={horse.name} />
        <Row label="Age" value={age !== null ? `${age} years` : '—'} />
        <Row label="Height" value={height} />
        <Row label="Gender" value={gender} />
        <Row label="Icelandic" value={horse.isIcelandic ? 'Yes' : 'No'} />
      </div>
    </div>
  );
}
