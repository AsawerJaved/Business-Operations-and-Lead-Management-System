/**
 * Small colored pill for status/urgency labels. Centralizes the color mapping
 * so lead/task/payment statuses look consistent everywhere.
 */
const STYLES = {
  // Lead statuses
  NEW: "bg-slate-light text-ink-soft",
  CONTACTED: "bg-accent-light text-accent",
  QUALIFIED: "bg-warning-light text-warning",
  CONVERTED: "bg-success-light text-success",
  LOST: "bg-danger-light text-danger",
  // Task statuses
  PENDING: "bg-slate-light text-ink-soft",
  IN_PROGRESS: "bg-accent-light text-accent",
  COMPLETED: "bg-success-light text-success",
  // Task urgency
  LOW: "bg-slate-light text-ink-soft",
  MEDIUM: "bg-warning-light text-warning",
  HIGH: "bg-danger-light text-danger",
  // Payment statuses
  APPROVED: "bg-success-light text-success",
  REJECTED: "bg-danger-light text-danger",
};

export default function StatusPill({ value, className = "" }) {
  const style = STYLES[value] || "bg-slate-light text-ink-soft";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${style} ${className}`}>
      {value?.replace("_", " ")}
    </span>
  );
}
