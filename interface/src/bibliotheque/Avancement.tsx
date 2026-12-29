export function Avancement({ part, nom }: { part: number; nom: string }) {
  const cent = Math.round(Math.min(1, Math.max(0, part)) * 100);
  return (
    <div role="progressbar" aria-label={nom} aria-valuenow={cent} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-surface-container">
      <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${cent}%` }} />
    </div>
  );
}
