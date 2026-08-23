import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Users, Plus } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";
import Pagination from "../components/Pagination";
import Avatar from "../components/Avatar";
import Modal from "../components/Modal";

export default function Customers() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 0 });
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/customers", { q: q || undefined, page, page_size: 12 });
      setData(res);
    } catch (err) {
      toast.push(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const searchMounted = useRef(false);

  useEffect(() => { load(); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!searchMounted.current) { searchMounted.current = true; return; }
    const t = setTimeout(() => { setPage(1); load(); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Customers</h1>
          <p className="mt-0.5 text-sm text-ink-soft">People and companies who've reached out.</p>
        </div>
        {isAdmin && (
          <button className="btn-primary" onClick={() => setCreateOpen(true)}>
            <Plus size={16} /> New customer
          </button>
        )}
      </div>

      <div className="relative max-w-xs">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input className="input pl-9" placeholder="Search customers..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <EmptyState icon={Users} title="No customers found" description="Customers appear automatically from WhatsApp inquiries." />
        ) : (
          <>
            <ul>
              {data.items.map((c) => (
                <li key={c.id} className="border-b border-border last:border-0">
                  <Link to={`/customers/${c.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-canvas">
                    <Avatar firstName={c.first_name} lastName={c.last_name} />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-ink">{c.first_name} {c.last_name} {c.company && <span className="font-normal text-ink-soft">· {c.company}</span>}</p>
                      <p className="text-xs text-ink-soft">{c.phone}{c.email ? ` · ${c.email}` : ""}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
          </>
        )}
      </div>

      <CreateCustomerModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); toast.push("Customer created."); load(); }} />
    </div>
  );
}

function CreateCustomerModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({ first_name: "", last_name: "", company: "", phone: "", email: "" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setForm({ first_name: "", last_name: "", company: "", phone: "", email: "" });
  }, [open]);

  const submit = async () => {
    if (!form.first_name || !form.phone) return;
    setSubmitting(true);
    try {
      await api.post("/customers", form);
      onCreated();
    } catch (err) {
      toast.push(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New customer"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={submit} disabled={submitting}>{submitting ? "Creating..." : "Create"}</button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label">First name</label><input className="input" value={form.first_name} onChange={set("first_name")} /></div>
        <div><label className="label">Last name</label><input className="input" value={form.last_name} onChange={set("last_name")} /></div>
        <div className="sm:col-span-2"><label className="label">Company</label><input className="input" value={form.company} onChange={set("company")} /></div>
        <div><label className="label">Phone</label><input className="input" value={form.phone} onChange={set("phone")} placeholder="+92300..." /></div>
        <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={set("email")} /></div>
      </div>
    </Modal>
  );
}