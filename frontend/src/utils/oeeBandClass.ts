export function oeeBandClass(value: number | undefined) {
  if (value === undefined) return 'bg-slate-100 text-slate-600 border-slate-300';
  if (value >= 85) return 'bg-emerald-100 border-emerald-300 text-emerald-900';
  if (value >= 60) return 'bg-amber-100 border-amber-300 text-amber-900';
  return 'bg-red-100 border-red-300 text-red-800';
}
