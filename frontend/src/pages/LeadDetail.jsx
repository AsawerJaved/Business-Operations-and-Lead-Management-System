import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Phone, Mail, Plus, Trash2, UserCog, MessageCircle } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Spinner from "../components/Spinner";
import LeadPipeline from "../components/LeadPipeline";
import StatusPill from "../components/StatusPill";
import Modal from "../components/Modal";
import { formatDate, formatMoney } from "../utils/format";

const STATUS_OPTIONS = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"];
const TABS = ["Overview", "Tasks"];

export default function LeadDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [lead, setLead] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [staffList, setStaffList] = useState([]);
  const [tab, setTab] = useState("Overview");
  const [reassignOpen, setReassignOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);

  const load = async () => {
    try {
      const leadRes = await api.get(`/leads/${id}`);
      setLead(leadRes);
      const customerRes = await api.get(`/customers/${leadRes.customer_id}`);
      setCustomer(customerRes);
    } catch (err) {
      toast.push(err.message, "error");
    }
  };

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (isAdmin) api.get("/users").then((users) => setStaffList(users.filter((u) => u.role === "STAFF")));
  }, [isAdmin]);

  const updateStatus = async (status) => {
    // If converting, prompt for expected revenue first
    if (status === "CONVERTED") {
      setConvertOpen(true);
      return;
    }
    try {
      const updated = await api.patch(`/leads/${id}`, { status });
      setLead(updated);
      toast.push(`Lead marked as ${status}.`);
    } catch (err) {
      toast.push(err.message, "error");
    }
  };

  const handleConvert = async (expectedRevenue) => {
    try {
      const updated = await api.patch(`/leads/${id}`, {
        status: "CONVERTED",
        expected_revenue: expectedRevenue,
      });
      setLead(updated);
      setConvertOpen(false);
      toast.push("Lead converted successfully.");
    } catch (err) {
      toast.push(err.message, "error");
    }
  };

  const updateExpectedRevenue = async (value) => {
    try {
      const updated = await api.patch(`/leads/${id}`, { expected_revenue: Number(value) });
      setLead(updated);
    } catch (err) {
      toast.push(err.message, "error");
    }
  };

  const deleteLead = async () => {
    if (!confirm("Delete this lead? This can't be undone from the UI.")) return;
    try {
      await api.del(`/leads/${id}`);
      toast.push("Lead deleted.");
      navigate("/leads");
    } catch (err) {
      toast.push(err.message, "error");
    }
  };

  const openChat = () => {
    if (customer) navigate(`/chats?customer=${customer.id}`);
  };

  if (!lead || !customer) return <Spinner />;

  return (
    <div className="space-y-5">
      <button onClick={() => navigate("/leads")} className="flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink">
        <ArrowLeft size={16} /> Back to leads
      </button>

      <div className="card p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl font-semibold">{lead.title}</h1>
              <StatusPill value={lead.status} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              {customer.first_name} {customer.last_name} {customer.company ? `· ${customer.company}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-ink-soft">
              <span className="flex items-center gap-1.5"><Phone size={14} /> {customer.phone}</span>
              {customer.email && <span className="flex items-center gap-1.5"><Mail size={14} /> {customer.email}</span>}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="btn-primary" onClick={openChat}>
              <MessageCircle size={16} /> Chat
            </button>
            {isAdmin && (
              <button className="btn-secondary" onClick={() => setReassignOpen(true)}>
                <UserCog size={16} /> Reassign
              </button>
            )}
            {isAdmin && (
              <button className="btn-danger" onClick={deleteLead}>
                <Trash2 size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 border-t border-border pt-4">
          <LeadPipeline status={lead.status} />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => updateStatus(s)}
                disabled={s === lead.status}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${s === lead.status
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-white text-ink-soft hover:bg-canvas"
                  }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4 sm:grid-cols-5">
          <Field label="Expected revenue">
            <EditableMoney
              value={lead.expected_revenue}
              onSave={updateExpectedRevenue}
              disabled={lead.status !== "CONVERTED" && lead.status !== "QUALIFIED"}
            />
          </Field>

          <Field label="Actual revenue">
            <p className="font-mono text-sm font-semibold text-success">
              {formatMoney(lead.actual_revenue)}
            </p>
          </Field>

          <Field label="Source">
            <p className="text-sm text-ink">{lead.source}</p>
          </Field>

          <Field label="Created">
            <p className="text-sm text-ink">{formatDate(lead.created_at)}</p>
          </Field>

          {isAdmin && (
            <Field label="Assigned to">
              <p className="text-sm text-ink">
                {lead.assigned_to_name || "Unassigned"}
              </p>
            </Field>
          )}
        </div>
      </div>

      {/* Tabs — Overview and Tasks only */}
      <div className="border-b border-border">
        <div className="flex gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${tab === t ? "border-primary text-primary" : "border-transparent text-ink-soft hover:text-ink"}`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {tab === "Overview" && (
        <div className="card p-5">
          <h2 className="mb-2 font-display text-sm font-semibold">Inquiry</h2>
          <p className="whitespace-pre-wrap text-sm text-ink-soft">{lead.inquiry_text}</p>
        </div>
      )}

      {tab === "Tasks" && <LeadTasks leadId={lead.id} />}

      <ReassignModal
        open={reassignOpen}
        onClose={() => setReassignOpen(false)}
        staffList={staffList}
        currentAssignee={lead.assigned_to}
        onReassigned={(updated) => { setLead(updated); setReassignOpen(false); toast.push("Lead reassigned."); }}
        leadId={lead.id}
      />

      <ConvertModal
        open={convertOpen}
        onClose={() => setConvertOpen(false)}
        currentExpected={lead.expected_revenue}
        onConvert={handleConvert}
      />
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-ink-soft">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function EditableMoney({ value, onSave, disabled }) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value);

  if (disabled) return <p className="font-mono text-sm text-ink-soft">{formatMoney(value)}</p>;

  if (!editing) {
    return (
      <button className="font-mono text-sm font-semibold text-ink hover:text-primary" onClick={() => { setVal(value); setEditing(true); }}>
        {formatMoney(value)}
      </button>
    );
  }

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSave(val); setEditing(false); }}
      className="flex items-center gap-1"
    >
      <input type="number" autoFocus className="input !w-28 !py-1 font-mono text-sm" value={val} onChange={(e) => setVal(e.target.value)} onBlur={() => setEditing(false)} />
    </form>
  );
}

function LeadTasks({ leadId }) {
  const toast = useToast();
  const { user } = useAuth();
  const [tasks, setTasks] = useState(null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [deadline, setDeadline] = useState("");
  const [urgency, setUrgency] = useState("MEDIUM");

  const load = () => api.get("/tasks", { page: 1, page_size: 50 }).then((res) => setTasks(res.items.filter((t) => t.lead_id === leadId)));

  useEffect(() => { load(); }, [leadId]); // eslint-disable-line react-hooks/exhaustive-deps

  const createTask = async () => {
    if (!name || !deadline) return;
    try {
      await api.post("/tasks", { name, deadline: new Date(deadline).toISOString(), urgency, lead_id: leadId, assigned_to: user.id });
      setOpen(false); setName(""); setDeadline(""); load(); toast.push("Task created.");
    } catch (err) { toast.push(err.message, "error"); }
  };

  const toggleComplete = async (task) => {
    try {
      await api.patch(`/tasks/${task.id}`, { status: task.status === "COMPLETED" ? "PENDING" : "COMPLETED" });
      load();
    } catch (err) { toast.push(err.message, "error"); }
  };

  if (!tasks) return <Spinner />;

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-sm font-semibold">Tasks for this lead</h2>
        <button className="btn-secondary !py-1.5" onClick={() => setOpen(true)}><Plus size={15} /> Add task</button>
      </div>
      {tasks.length === 0 ? (
        <p className="text-sm text-ink-soft">No tasks linked to this lead yet.</p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((t) => (
            <li key={t.id} className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5">
              <div className="flex items-center gap-3">
                <input type="checkbox" checked={t.status === "COMPLETED"} onChange={() => toggleComplete(t)} className="h-4 w-4 rounded accent-primary" />
                <div>
                  <p className={`text-sm ${t.status === "COMPLETED" ? "text-ink-soft line-through" : "text-ink"}`}>{t.name}</p>
                  <p className="text-xs text-ink-soft">Due {formatDate(t.deadline)}</p>
                </div>
              </div>
              <StatusPill value={t.urgency} />
            </li>
          ))}
        </ul>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add task"
        footer={<><button className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button><button className="btn-primary" onClick={createTask}>Add task</button></>}
      >
        <div className="space-y-4">
          <div><label className="label">Task name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Prepare quotation" /></div>
          <div><label className="label">Deadline</label><input type="datetime-local" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
          <div><label className="label">Urgency</label>
            <select className="input" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
              <option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option>
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function ReassignModal({ open, onClose, staffList, currentAssignee, onReassigned, leadId }) {
  const toast = useToast();
  const [staffId, setStaffId] = useState("");

  useEffect(() => { if (open) setStaffId(currentAssignee || ""); }, [open, currentAssignee]);

  const submit = async () => {
    try {
      const updated = await api.patch(`/leads/${leadId}/assign`, { assigned_to: Number(staffId) });
      onReassigned(updated);
    } catch (err) { toast.push(err.message, "error"); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Reassign lead"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={submit}>Reassign</button></>}
    >
      <label className="label">Assign to</label>
      <select className="input" value={staffId} onChange={(e) => setStaffId(e.target.value)}>
        {staffList.map((s) => (<option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>))}
      </select>
    </Modal>
  );
}


function ConvertModal({ open, onClose, currentExpected, onConvert }) {
  const [expectedRevenue, setExpectedRevenue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setExpectedRevenue(currentExpected > 0 ? String(currentExpected) : "");
  }, [open, currentExpected]);

  const submit = async () => {
    const val = Number(expectedRevenue);
    if (!val || val <= 0) return;
    setSubmitting(true);
    await onConvert(val);
    setSubmitting(false);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Convert lead — set expected revenue"
      footer={
        <>
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={submit} disabled={submitting || !expectedRevenue || Number(expectedRevenue) <= 0}>
            {submitting ? "Converting..." : "Convert lead"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-soft">
          Before converting this lead, please enter the total expected revenue for this project.
          This is the agreed amount the customer will pay (including installments).
        </p>
        <div>
          <label className="label">Expected revenue (Rs.)</label>
          <input
            type="number"
            min="1"
            step="1"
            className="input"
            value={expectedRevenue}
            onChange={(e) => setExpectedRevenue(e.target.value)}
            placeholder="e.g. 300000"
            autoFocus
          />
        </div>
      </div>
    </Modal>
  );
}