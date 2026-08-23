/**
 * Lightweight horizontal bar breakdown — used instead of pulling in a charting
 * library for a handful of simple by-status counts.
 */
const COLORS = {
  NEW: "bg-slate",
  CONTACTED: "bg-accent",
  QUALIFIED: "bg-warning",
  CONVERTED: "bg-success",
  LOST: "bg-danger",
};

export default function BarBreakdown({ data }) {
  const entries = Object.entries(data || {});
  const max = Math.max(1, ...entries.map(([, v]) => v));

  return (
    <div className="space-y-3">
      {entries.map(([label, value]) => (
        <div key={label}>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="font-medium text-ink-soft">{label.replace("_", " ")}</span>
            <span className="font-mono text-ink">{value}</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-canvas">
            <div
              className={`h-full rounded-full ${COLORS[label] || "bg-primary"} transition-all`}
              style={{ width: `${(value / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
