import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Plus, Search } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";
import Pagination from "../components/Pagination";
import StatusPill from "../components/StatusPill";
import Modal from "../components/Modal";
import { formatMoney, timeAgo } from "../utils/format";

const STATUS_OPTIONS = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"];

export default function Leads() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState({ items: [], total: 0, page: 1, pages: 0 });
  const [status, setStatus] = useState("");
  const [unpaid, setUnpaid] = useState(false);
  const [assignedFilter, setAssignedFilter] = useState("");
  const [staffList, setStaffList] = useState([]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [customers, setCustomers] = useState([]);

  // Load staff list for admin filter
  useEffect(() => {
    if (isAdmin) api.get("/users").then((users) => setStaffList(users.filter((u) => u.role === "STAFF"))).catch(() => {});
  }, [isAdmin]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/leads", {
        status: status || undefined,
        unpaid: unpaid || undefined,
        assigned_to: assignedFilter || undefined,
        q: q || undefined,
        page,
        page_size: 12,
      });
      setLeads(res);
    } catch (err) {
      toast.push(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const searchMounted = useRef(false);

  useEffect(() => { load(); }, [status, unpaid, assignedFilter, page]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!searchMounted.current) { searchMounted.current = true; return; }
    const t = setTimeout(() => { setPage(1); load(); }, 350);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const openCreate = async () => {
    const res = await api.get("/customers", { page: 1, page_size: 100 });
    setCustomers(res.items);
    setCreateOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Leads</h1>
          <p className="mt-0.5 text-sm text-ink-soft">Track inquiries from first contact through conversion.</p>
        </div>
        <button className="btn-primary" onClick={openCreate}><Plus size={16} /> New lead</button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-xs">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input className="input pl-9" placeholder="Search leads..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {isAdmin && staffList.length > 0 && (
          <select
            className="input !w-auto"
            value={assignedFilter}
            onChange={(e) => { setAssignedFilter(e.target.value); setPage(1); }}
          >
            <option value="">All staff</option>
            {staffList.map((s) => (
              <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
            ))}
          </select>
        )}
        <div className="flex flex-wrap gap-1.5">
          <FilterChip active={status === "" && !unpaid} onClick={() => { setStatus(""); setUnpaid(false); setPage(1); }}>All</FilterChip>
          {STATUS_OPTIONS.map((s) => (
            <FilterChip key={s} active={status === s && !unpaid} onClick={() => { setStatus(s); setUnpaid(false); setPage(1); }}>{s}</FilterChip>
          ))}
          <FilterChip active={unpaid} onClick={() => { setUnpaid(!unpaid); setStatus(""); setPage(1); }} tone="warning">Unpaid</FilterChip>
        </div>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <Spinner />
        ) : leads.items.length === 0 ? (
          <EmptyState icon={Building2} title="No leads found" description={q || status || unpaid ? "Try a different search or filter." : "New WhatsApp inquiries will appear here automatically."} />
        ) : (
          <>
            {/* Column headers */}
            <div className="hidden grid-cols-12 gap-3 border-b border-border px-5 py-3 text-xs font-medium uppercase tracking-wide text-ink-soft md:grid">
              <div className={isAdmin ? "col-span-3" : "col-span-4"}>Lead</div>
              {isAdmin && <div className="col-span-2">Assigned to</div>}
              <div className="col-span-2">Status</div>
              <div className="col-span-2">Expected</div>
              <div className="col-span-2">Actual</div>
              <div className="col-span-1">Contact</div>
            </div>
            <ul>
              {leads.items.map((lead) => (
                <li key={lead.id} className="border-b border-border last:border-0">
                  <Link
                    to={`/leads/${lead.id}`}
                    className="grid grid-cols-1 gap-2 px-5 py-4 hover:bg-canvas md:grid-cols-12 md:items-center md:gap-3"
                  >
                    <div className={isAdmin ? "md:col-span-3" : "md:col-span-4"}>
                      <p className="font-medium text-ink">{lead.title}</p>
                      <div className="mt-1 md:hidden"><StatusPill value={lead.status} /></div>
                    </div>
                    {isAdmin && (
                      <div className="hidden md:col-span-2 md:block">
                        <span className="text-sm text-ink-soft">{lead.assigned_to_name || "Unassigned"}</span>
                      </div>
                    )}
                    <div className="hidden md:col-span-2 md:block">
                      <StatusPill value={lead.status} />
                    </div>
                    <div className="text-sm text-ink-soft md:col-span-2">
                      <span className="md:hidden">Expected: </span>
                      <span className="font-mono text-ink">{formatMoney(lead.expected_revenue)}</span>
                    </div>
                    <div className="text-sm text-ink-soft md:col-span-2">
                      <span className="md:hidden">Actual: </span>
                      <span className="font-mono text-success">{formatMoney(lead.actual_revenue)}</span>
                    </div>
                    <div className="text-xs text-ink-soft md:col-span-1">{timeAgo(lead.last_contacted_at)}</div>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination page={leads.page} pages={leads.pages} total={leads.total} onChange={setPage} />
          </>
        )}
      </div>

      <CreateLeadModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        customers={customers}
        onCreated={() => { setCreateOpen(false); toast.push("Lead created and assigned."); load(); }}
      />
    </div>
  );
}

function FilterChip({ active, onClick, children, tone }) {
  const activeClass = tone === "warning"
    ? "bg-warning text-white"
    : "bg-primary text-white";
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
        active ? activeClass : "bg-white text-ink-soft border border-border hover:bg-canvas"
      }`}
    >
      {children}
    </button>
  );
}

function CreateLeadModal({ open, onClose, customers, onCreated }) {
  const toast = useToast();
  const [customerId, setCustomerId] = useState("");
  const [title, setTitle] = useState("");
  const [inquiry, setInquiry] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) { setCustomerId(customers[0]?.id || ""); setTitle(""); setInquiry(""); }
  }, [open, customers]);

  const submit = async () => {
    if (!customerId) return;
    setSubmitting(true);
    try {
      await api.post("/leads", { customer_id: Number(customerId), title: title || "", inquiry_text: inquiry || "" });
      onCreated();
    } catch (err) { toast.push(err.message, "error"); }
    finally { setSubmitting(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create a new lead"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={submit} disabled={submitting}>{submitting ? "Creating..." : "Create lead"}</button></>}
    >
      <div className="space-y-4">
        <div>
          <label className="label">Customer</label>
          <select className="input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            {customers.length === 0 && <option value="">No customers yet</option>}
            {customers.map((c) => (<option key={c.id} value={c.id}>{c.first_name} {c.last_name} — {c.phone}</option>))}
          </select>
        </div>
        <div>
          <label className="label">Title</label>
          <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. E-commerce website (can fill later)" />
        </div>
        <div>
          <label className="label">Inquiry details <span className="font-normal text-ink-soft/60">(optional — fill once known)</span></label>
          <textarea className="input min-h-24" value={inquiry} onChange={(e) => setInquiry(e.target.value)} placeholder="What does the customer need? You can fill this in later." />
        </div>
        <p className="text-xs text-ink-soft">Title and inquiry can be left blank and edited later. This lead will be auto-assigned to the staff with the lowest workload.</p>
      </div>
    </Modal>
  );
}