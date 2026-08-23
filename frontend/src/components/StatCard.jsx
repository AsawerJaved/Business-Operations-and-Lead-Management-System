export default function StatCard({ label, value, sub, tone = "default", icon: Icon, clickable = false }) {
  const toneStyles = {
    default: "text-ink",
    success: "text-success",
    warning: "text-warning",
    danger: "text-danger",
  };
  return (
    <div className={`card p-5 ${clickable ? "transition-shadow hover:shadow-popover cursor-pointer" : ""}`}>
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">{label}</p>
        {Icon && <Icon size={16} className="text-ink-soft" />}
      </div>
      <p className={`mt-2 font-display text-2xl font-semibold ${toneStyles[tone]}`}>{value}</p>
      {sub && <p className="mt-1 text-xs text-ink-soft">{sub}</p>}
    </div>
  );
}
