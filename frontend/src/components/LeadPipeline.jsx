/**
 * Signature element: a connected-dot tracker for the Lead lifecycle
 * (NEW -> CONTACTED -> QUALIFIED -> CONVERTED, with LOST as a branch).
 * Reused on lead cards, the lead detail page, and dashboards so the business
 * process from the spec is always visually present, not just a text label.
 */
const STEPS = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED"];

export default function LeadPipeline({ status, size = "md" }) {
  const isLost = status === "LOST";
  const currentIndex = isLost ? STEPS.length : STEPS.indexOf(status);
  const dotSize = size === "sm" ? "h-2 w-2" : "h-2.5 w-2.5";

  return (
    <div className="flex items-center gap-1" aria-label={`Lead status: ${status}`}>
      {STEPS.map((step, i) => {
        const reached = !isLost && i <= currentIndex;
        const isCurrent = !isLost && i === currentIndex;
        return (
          <div key={step} className="flex items-center gap-1">
            <span
              title={step}
              className={`rounded-full ${dotSize} transition-colors ${
                reached ? (isCurrent ? "bg-primary ring-2 ring-primary/25" : "bg-primary/70") : "bg-border"
              }`}
            />
            {i < STEPS.length - 1 && <span className={`h-px w-3 ${reached ? "bg-primary/50" : "bg-border"}`} />}
          </div>
        );
      })}
      {isLost && (
        <span className="ml-1.5 h-2.5 w-2.5 rounded-full bg-danger ring-2 ring-danger/25" title="LOST" />
      )}
    </div>
  );
}
