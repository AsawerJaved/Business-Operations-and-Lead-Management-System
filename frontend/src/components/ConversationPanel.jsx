import { useEffect, useRef, useState } from "react";
import {
  Send,
  MessageCircle,
  FileWarning,
  CheckCircle,
  X,
  Forward,
  ShieldAlert,
  Lock,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "./Toast";
import Spinner from "./Spinner";
import EmptyState from "./EmptyState";
import Modal from "./Modal";
import { formatDateTime } from "../utils/format";

/**
 * Reusable conversation panel.
 *
 * Props:
 *   customerId  — required
 *   leadId      — optional, pre-selects lead for payment modal
 *   leads       — optional, array of customer's leads (for payment lead picker)
 *   fullHeight  — if true, fills parent height instead of fixed 28rem
 */
export default function ConversationPanel({
  customerId,
  leadId = null,
  leads = [],
  fullHeight = false,
}) {
  const { isAdmin, user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [conversation, setConversation] = useState(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  // Payment approval modal
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [approvalImage, setApprovalImage] = useState("");
  const [approvalMessageId, setApprovalMessageId] = useState(null);

  // Forward modal
  const [forwardOpen, setForwardOpen] = useState(false);

  const messagesRef = useRef(null);

  const isNearBottom = () => {
    const el = messagesRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 100;
  };

  const scrollToBottom = (behavior = "auto") => {
    const el = messagesRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  const loadConversation = async (initialLoad = false) => {
    try {
      const res = await api.get(`/customers/${customerId}/conversation`);
      setConversation(res);
      if (initialLoad) setTimeout(() => scrollToBottom("auto"), 50);
    } catch (err) {
      if (err.status !== 404) toast.push(err.message, "error");
      setConversation({ messages: [] });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!customerId) return;
    let cancelled = false;
    loadConversation(true);
    const interval = setInterval(async () => {
      if (cancelled) return;
      try {
        const wasNear = isNearBottom();
        const res = await api.get(`/customers/${customerId}/conversation`);
        if (cancelled) return;
        const newMsgs = res?.messages || [];
        setConversation((prev) => {
          const oldLast = (prev?.messages || []).at(-1)?.id;
          const newLast = newMsgs.at(-1)?.id;
          if (oldLast !== newLast && wasNear) setTimeout(() => scrollToBottom("smooth"), 50);
          return res;
        });
      } catch { /* silent */ }
    }, 2000);
    return () => { cancelled = true; clearInterval(interval); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customerId]);

  useEffect(() => {
    if (!customerId) return;
    api.post(`/customers/${customerId}/conversation/read`).catch(() => { });
  }, [customerId]);

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      const message = await api.post(`/customers/${customerId}/conversation/messages`, { body });
      setConversation((cur) => ({ ...(cur || {}), messages: [...(cur?.messages || []), message] }));
      setDraft("");
      setTimeout(() => scrollToBottom("smooth"), 50);
    } catch (err) { toast.push(err.message, "error"); }
    finally { setSending(false); }
  };

  const openApproval = (imageUrl, messageId) => { setApprovalImage(imageUrl); setApprovalMessageId(messageId); setApprovalOpen(true); };
  const closeApproval = () => { setApprovalOpen(false); setApprovalImage(""); setApprovalMessageId(null); };

  if (loading) return <Spinner />;

  const heightClass = fullHeight ? "h-full" : "h-[28rem]";
  const forwardedTo = conversation?.forwarded_to;
  const forwardedToName = conversation?.forwarded_to_name;
  const isForwardedToMe = forwardedTo === user?.id;
  const isEscalatedToAdmin = forwardedTo && isAdmin && isForwardedToMe;
  const isEscalatedAway = forwardedTo && !isAdmin && !isForwardedToMe;
  // Admin is read-only unless chat is specifically escalated to them
  const adminReadOnly = isAdmin && !isEscalatedToAdmin;
  const canType = !isEscalatedAway && !adminReadOnly;

  return (
    <>
      <div className={`flex ${heightClass} flex-col rounded-card border border-border bg-[#EFEAE2]`}>
        {/* Escalation banner */}
        {forwardedTo && (
          <div className={`flex items-center gap-2 px-4 py-2 text-xs font-medium ${isEscalatedToAdmin
              ? "bg-amber-100 text-amber-800"
              : isEscalatedAway
                ? "bg-blue-50 text-blue-700"
                : "bg-amber-50 text-amber-700"
            }`}>
            <ShieldAlert size={14} />
            {isEscalatedToAdmin
              ? "Chat escalated to you. Your messages are private from staff."
              : isEscalatedAway
                ? `Chat forwarded to ${forwardedToName || "Admin"}. You cannot send messages.`
                : `Chat forwarded to ${forwardedToName || "someone"}.`
            }
          </div>
        )}

        {/* Messages */}
        <div ref={messagesRef} className="flex-1 space-y-2 overflow-y-auto p-4">
          {conversation?.messages?.length === 0 ? (
            <EmptyState icon={MessageCircle} title="No messages yet" description="This customer's WhatsApp history will appear here." />
          ) : (
            conversation.messages.map((message) => (
              <MessageBubble key={message.id} message={message} isAdmin={isAdmin} onSendForApproval={openApproval} />
            ))
          )}
        </div>

        {/* Composer */}
        <form className="flex items-center gap-2 border-t border-border/60 bg-surface p-3"
          onSubmit={(e) => { e.preventDefault(); send(); }}
        >
          {canType && (
            <>
              <input
                className="input flex-1 bg-canvas"
                placeholder={isEscalatedToAdmin ? "Reply privately (hidden from staff)..." : "Reply via WhatsApp..."}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <button type="submit" className="btn-primary !px-3" disabled={sending || !draft.trim()} aria-label="Send">
                {isEscalatedToAdmin && <Lock size={13} className="mr-1" />}
                <Send size={16} />
              </button>
            </>
          )}
          {isEscalatedAway && (
            <p className="flex-1 text-center text-xs text-ink-soft">Chat is with {forwardedToName || "Admin"}. You'll be notified when it's returned.</p>
          )}
          {adminReadOnly && (
            <p className="flex-1 text-center text-xs text-ink-soft">Read-only</p>
          )}
          {/* Forward button — visible unless this staff's chat is currently with someone else */}
          {!isEscalatedAway && (
            <button type="button" onClick={() => setForwardOpen(true)} className="btn-ghost !px-2" title="Forward chat" aria-label="Forward chat">
              <Forward size={18} />
            </button>
          )}
        </form>
      </div>

      <PaymentApprovalModal
        open={approvalOpen} onClose={closeApproval} proofImage={approvalImage}
        messageId={approvalMessageId} leadId={leadId} leads={leads}
        onSubmitted={() => { closeApproval(); loadConversation(); }}
      />

      <ForwardModal
        open={forwardOpen}
        onClose={() => setForwardOpen(false)}
        customerId={customerId}
        isAdmin={isAdmin}
        onForwarded={() => { setForwardOpen(false); loadConversation(); }}
      />
    </>
  );
}


function MessageBubble({ message, isAdmin, onSendForApproval }) {
  const isCustomer = message.sender_type === "CUSTOMER";
  const isSystem = message.sender_type === "SYSTEM_AI";

  const payment = message.payment;
  const paymentStatus = payment?.status;

  // System AI auto-reply — right-aligned like staff
  if (isSystem) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%] rounded-lg bg-primary-light px-3 py-2 text-sm shadow-sm text-ink">
          {message.body}
          <div className="mt-1 flex items-center justify-end gap-1">
            <span className="text-[10px] text-ink-soft">🤖 Auto-reply</span>
            <p className="text-right text-[10px] text-ink-soft">{formatDateTime(message.created_at)}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex ${isCustomer ? "justify-start" : "justify-end"}`}>
      <div className={`max-w-[75%] rounded-lg px-3 py-2 text-sm shadow-sm ${isCustomer ? "bg-white text-ink" : "bg-primary-light text-ink"
        }`}>
        {message.media_url && <MessageAttachment url={message.media_url} />}
        {message.body && <p className="whitespace-pre-wrap">{message.body}</p>}

        {/* Payment approval action/status — shown on customer images */}
        {isCustomer && message.media_url && (
          <>
            {/* Send for approval — Staff can click, Admin can only view */}
            {!payment && (
              <button
                type="button"
                onClick={() => {
                  if (!isAdmin) {
                    onSendForApproval?.(message.media_url, message.id);
                  }
                }}
                disabled={isAdmin}
                className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium ${isAdmin
                    ? "cursor-not-allowed border-border bg-canvas text-ink-soft"
                    : "border-primary bg-white text-primary transition-colors hover:bg-primary hover:text-white"
                  }`}
              >
                <CheckCircle size={14} />
                Send for approval
              </button>
            )}

            {paymentStatus === "PENDING" && (
              <div className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-warning bg-warning-light px-3 py-1.5 text-xs font-medium text-warning">
                <CheckCircle size={14} />
                Sent for approval
              </div>
            )}

            {paymentStatus === "APPROVED" && (
              <div className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-success bg-green-50 px-3 py-1.5 text-xs font-medium text-success">
                <CheckCircle size={14} />
                Approved
              </div>
            )}

            {paymentStatus === "REJECTED" && (
              <div className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-md border border-danger bg-red-50 px-3 py-1.5 text-xs font-medium text-danger">
                <X size={14} />
                Rejected
              </div>
            )}
          </>
        )}

        <div className="mt-1 flex items-center justify-end gap-1">
          {message.is_private && (
            <Lock size={10} className="text-amber-500" title="Private message" />
          )}
          {!message.is_read && isCustomer && (
            <span className="h-1.5 w-1.5 rounded-full bg-accent" title="Unread" />
          )}
          <p className="text-right text-[10px] text-ink-soft">{formatDateTime(message.created_at)}</p>
        </div>
      </div>
    </div>
  );
}


function MessageAttachment({ url }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="mb-1.5 flex items-center gap-1.5 rounded-md bg-canvas px-2 py-1.5 text-xs text-ink-soft underline hover:text-ink">
        <FileWarning size={13} /> Attachment (preview unavailable)
      </a>
    );
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="mb-1.5 block">
      <img src={url} alt="Attachment" className="max-h-56 w-full rounded-md object-cover" onError={() => setFailed(true)} />
    </a>
  );
}


function ForwardModal({ open, onClose, customerId, isAdmin, onForwarded }) {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [targetId, setTargetId] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTargetId("");
    setNote("");
    // Staff sees admins (via staff-accessible endpoint), Admin sees staff
    if (isAdmin) {
      api.get("/users").then((all) => setUsers(all.filter((u) => u.role === "STAFF"))).catch(() => { });
    } else {
      api.get("/users/admins").then((admins) => setUsers(admins)).catch(() => { });
    }
  }, [open, isAdmin]);

  if (!open) return null;

  const submit = async () => {
    if (!targetId) return;
    setSubmitting(true);
    try {
      await api.post(`/customers/${customerId}/conversation/forward`, {
        forward_to: Number(targetId),
        message: note,
      });
      toast.push("Chat forwarded successfully.");
      onForwarded();
    } catch (err) { toast.push(err.message, "error"); }
    finally { setSubmitting(false); }
  };

  return (
    <Modal open={open} onClose={onClose}
      title={isAdmin ? "Forward chat to staff" : "Escalate to Admin"}
      footer={<>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={submit} disabled={submitting || !targetId}>
          <Forward size={15} /> {submitting ? "Forwarding..." : "Forward"}
        </button>
      </>}
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-soft">
          {isAdmin
            ? "Forward this conversation back to a staff member. Your private messages during this escalation will remain hidden from them."
            : "Escalate this conversation to Admin. While the chat is with Admin, their messages with the customer will be private and you won't see them. You'll be notified when the chat is returned to you."
          }
        </p>
        <div>
          <label className="label">{isAdmin ? "Forward to" : "Escalate to"}</label>
          <select className="input" value={targetId} onChange={(e) => setTargetId(e.target.value)}>
            <option value="">Select {isAdmin ? "staff member" : "admin"}...</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Forwarding note <span className="font-normal text-ink-soft/60">(optional)</span></label>
          <textarea className="input min-h-16" value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={isAdmin ? "e.g. Issue resolved, please follow up on payment." : "e.g. Customer wants to speak with management about pricing."}
          />
        </div>
      </div>
    </Modal>
  );
}


function PaymentApprovalModal({ open, onClose, proofImage, messageId, leadId, leads = [], onSubmitted }) {
  const toast = useToast();
  const [amount, setAmount] = useState("");
  const [selectedLeadId, setSelectedLeadId] = useState(leadId ? String(leadId) : "");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (leadId) setSelectedLeadId(String(leadId));
    else if (leads.length === 1) setSelectedLeadId(String(leads[0].id));
    else setSelectedLeadId("");
    setAmount("");
  }, [open, leadId, leads]);

  if (!open) return null;

  const submit = async () => {
    if (!proofImage) { toast.push("No payment proof selected.", "error"); return; }
    if (!selectedLeadId) { toast.push("Please select the lead.", "error"); return; }
    if (!amount || Number(amount) <= 0) { toast.push("Enter a valid amount.", "error"); return; }
    setSubmitting(true);
    try {
      await api.post("/payments", { lead_id: Number(selectedLeadId), amount: Number(amount), proof_reference: proofImage, message_id: messageId || undefined });
      toast.push("Payment submitted for Admin approval.");
      setAmount(""); setSelectedLeadId(""); onSubmitted?.();
    } catch (err) { toast.push(err.message, "error"); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-card bg-surface shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="font-display text-base font-semibold">Submit payment for approval</h2>
            <p className="mt-0.5 text-xs text-ink-soft">Verify the payment proof and enter the amount.</p>
          </div>
          <button type="button" onClick={onClose} disabled={submitting} className="rounded-md p-1.5 text-ink-soft hover:bg-canvas hover:text-ink" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="space-y-5 p-5">
          <div>
            <label className="label">Payment proof</label>
            <div className="overflow-hidden rounded-lg border border-border bg-canvas">
              <a href={proofImage} target="_blank" rel="noopener noreferrer" className="block">
                <img src={proofImage} alt="Payment proof" className="max-h-[28rem] w-full object-contain" />
              </a>
            </div>
          </div>
          {!leadId && (
            <div>
              <label className="label">Lead</label>
              {leads.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border bg-canvas px-4 py-3"><p className="text-sm text-ink-soft">No leads for this customer.</p></div>
              ) : (
                <select className="input" value={selectedLeadId} onChange={(e) => setSelectedLeadId(e.target.value)} disabled={submitting}>
                  <option value="">Select lead</option>
                  {leads.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                </select>
              )}
            </div>
          )}
          <div>
            <label className="label">Amount (Rs.)</label>
            <input type="number" min="0" step="1" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="100000" disabled={submitting} />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-5 py-4">
          <button className="btn-secondary" onClick={onClose} disabled={submitting}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={submitting || !amount || !proofImage || !selectedLeadId}>{submitting ? "Submitting..." : "Submit for approval"}</button>
        </div>
      </div>
    </div>
  );
}