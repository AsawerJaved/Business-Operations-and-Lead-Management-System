import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Wallet, Check, X, Eye } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";
import StatusPill from "../components/StatusPill";
import Modal from "../components/Modal";
import { formatDateTime, formatMoney } from "../utils/format";

export default function Payments() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState([]);
  const [statusFilter, setStatusFilter] = useState(isAdmin ? "PENDING" : "");
  const [reviewTarget, setReviewTarget] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/payments", { status_filter: statusFilter || undefined, page: 1, page_size: 50 });
      setPayments(res.items);
    } catch (err) {
      toast.push(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-xl font-semibold">Payments</h1>
        <p className="mt-0.5 text-sm text-ink-soft">
          {isAdmin
            ? "Review and approve payments Staff submitted from customer conversations."
            : "Payments you submitted for approval."}
        </p>
      </div>

      <div className="flex gap-1.5">
        {(isAdmin ? ["PENDING", "APPROVED", "REJECTED", ""] : ["", "PENDING", "APPROVED", "REJECTED"]).map((s) => (
          <button
            key={s || "all"}
            onClick={() => setStatusFilter(s)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${statusFilter === s ? "bg-primary text-white" : "bg-white text-ink-soft border border-border hover:bg-canvas"}`}
          >
            {s || "All"}
          </button>
        ))}
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <Spinner />
        ) : payments.length === 0 ? (
          <EmptyState icon={Wallet} title="No payments here" description="Nothing matches this filter yet." />
        ) : (
          <ul>
            {payments.map((p) => (
              <li key={p.id}
                className="flex cursor-pointer flex-col gap-2 border-b border-border px-5 py-4 last:border-0 transition-colors hover:bg-canvas sm:flex-row sm:items-center sm:justify-between"
                onClick={() => setDetailTarget(p)}
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-ink">{formatMoney(p.amount)}</p>
                  <p className="text-xs text-ink-soft">
                    {p.customer_name && <span className="font-medium text-ink">{p.customer_name}</span>}
                    {p.customer_name && " · "}
                    Lead #{p.lead_id}{p.lead_title ? ` — ${p.lead_title}` : ""}
                    {" · "}{formatDateTime(p.created_at)}
                  </p>
                  {p.rejection_reason && <p className="mt-1 text-xs text-danger">Rejected: {p.rejection_reason}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill value={p.status} />
                  {isAdmin && p.status === "PENDING" && (
                    <button
                      className="btn-secondary !py-1.5"
                      onClick={(e) => { e.stopPropagation(); setReviewTarget(p); }}
                    >
                      Review
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Payment detail modal */}
      <PaymentDetailModal payment={detailTarget} onClose={() => setDetailTarget(null)} isAdmin={isAdmin} onReview={(p) => { setDetailTarget(null); setReviewTarget(p); }} />

      {/* Admin review modal */}
      <ReviewModal payment={reviewTarget} onClose={() => setReviewTarget(null)} onDone={() => { setReviewTarget(null); load(); }} />
    </div>
  );
}


function PaymentDetailModal({ payment, onClose, isAdmin, onReview }) {
  if (!payment) return null;

  return (
    <Modal open={!!payment} onClose={onClose} title="Payment Details" size="lg"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Close</button>
          {isAdmin && payment.status === "PENDING" && (
            <button className="btn-primary" onClick={() => onReview(payment)}>
              <Eye size={15} /> Review & Approve/Reject
            </button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        {/* Amount and status */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Amount</p>
            <p className="mt-1 font-mono text-xl font-semibold text-ink">{formatMoney(payment.amount)}</p>
          </div>
          <StatusPill value={payment.status} />
        </div>

        {/* Customer & Lead info */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Customer</p>
            {payment.customer_id ? (
              <Link to={`/customers/${payment.customer_id}`} onClick={onClose} className="mt-1 text-sm font-medium text-primary hover:underline">
                {payment.customer_name}
              </Link>
            ) : (
              <p className="mt-1 text-sm text-ink">—</p>
            )}
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Lead</p>
            <Link to={`/leads/${payment.lead_id}`} onClick={onClose} className="mt-1 text-sm font-medium text-primary hover:underline">
              #{payment.lead_id}{payment.lead_title ? ` — ${payment.lead_title}` : ""}
            </Link>
          </div>
        </div>

        {/* Inquiry */}
        {payment.inquiry_text && (
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Inquiry</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-ink-soft">{payment.inquiry_text}</p>
          </div>
        )}

        {/* Submitted info */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Submitted</p>
            <p className="mt-1 text-sm text-ink">{formatDateTime(payment.created_at)}</p>
          </div>
          {payment.reviewed_at && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Reviewed</p>
              <p className="mt-1 text-sm text-ink">{formatDateTime(payment.reviewed_at)}</p>
            </div>
          )}
        </div>

        {/* Rejection reason */}
        {payment.rejection_reason && (
          <div className="rounded-lg border border-danger/30 bg-danger-light px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-danger">Rejection Reason</p>
            <p className="mt-1 text-sm text-ink">{payment.rejection_reason}</p>
          </div>
        )}

        {/* Payment proof image */}
        {payment.proof_reference && (
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">Payment Proof</p>
            <div className="mt-2 overflow-hidden rounded-lg border border-border bg-canvas">
              <a href={payment.proof_reference} target="_blank" rel="noopener noreferrer" className="block">
                <img src={payment.proof_reference} alt="Payment proof" className="max-h-80 w-full object-contain" />
              </a>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}


function ReviewModal({ payment, onClose, onDone }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (payment) { setAmount(payment.amount); setReason(""); }
  }, [payment]);

  if (!payment) return null;

  const approve = async () => {
    setSubmitting(true);
    try {
      await api.patch(`/payments/${payment.id}/approve`, { corrected_amount: Number(amount) });
      toast.push("Payment approved and added to actual revenue.");
      onDone();
    } catch (err) { toast.push(err.message, "error"); }
    finally { setSubmitting(false); }
  };

  const reject = async () => {
    setSubmitting(true);
    try {
      await api.patch(`/payments/${payment.id}/reject`, { reason: reason || undefined });
      toast.push("Payment rejected.");
      onDone();
    } catch (err) { toast.push(err.message, "error"); }
    finally { setSubmitting(false); }
  };

  return (
    <Modal
      open={!!payment} onClose={onClose} title={`Review — ${payment.customer_name || `Lead #${payment.lead_id}`}`}
      footer={<>
        <button className="btn-danger" onClick={reject} disabled={submitting}><X size={15} /> Reject</button>
        <button className="btn-primary" onClick={approve} disabled={submitting}><Check size={15} /> Approve</button>
      </>}
    >
      <div className="space-y-4">
        <div>
          <label className="label">Amount submitted by staff</label>
          <p className="font-mono text-sm text-ink-soft">{formatMoney(payment.amount)}</p>
        </div>
        {payment.proof_reference && (
          <div>
            <label className="label">Payment proof</label>
            <div className="mt-1 overflow-hidden rounded-lg border border-border bg-canvas">
              <a href={payment.proof_reference} target="_blank" rel="noopener noreferrer">
                <img src={payment.proof_reference} alt="Payment proof" className="max-h-72 w-full object-contain" />
              </a>
            </div>
          </div>
        )}
        <div>
          <label className="label">Correct amount before approving (if needed)</label>
          <input type="number" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label className="label">Rejection reason (only used if rejecting)</label>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Proof doesn't match amount" />
        </div>
      </div>
    </Modal>
  );
}
