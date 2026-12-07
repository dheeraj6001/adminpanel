/** Percentage bar: green ≥70, amber ≥40, red below. */
export default function ScoreBar({ pct }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 w-24 overflow-hidden rounded-full bg-page"><div className={`h-full rounded-full ${pct >= 70 ? 'bg-green-500' : pct >= 40 ? 'bg-amber-400' : 'bg-red-500'}`} style={{ width: `${pct}%` }} /></div>
      <span className="text-xs font-semibold tabular-nums">{pct}%</span>
    </div>
  )
}
