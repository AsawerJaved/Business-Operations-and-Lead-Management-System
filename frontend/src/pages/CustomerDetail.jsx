import { useEffect, useState, useMemo } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { ArrowLeft, MessageCircle, Save } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Spinner from "../components/Spinner";
import Avatar from "../components/Avatar";
import StatusPill from "../components/StatusPill";
import { formatMoney } from "../utils/format";

export default function CustomerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [customer, setCustomer] = useState(null);
  const [leads, setLeads] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const c = await api.get(`/customers/${id}`);
      setCustomer(c);
      setForm({ ...c });
      const leadsRes = await api.get("/leads", { page: 1, page_size: 50 });
      setLeads(leadsRes.items.filter((l) => l.customer_id === Number(id)));
    } catch (err) {
      toast.push(err.message, "error");
    }
  };

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Dirty detection — button disabled unless form differs from saved customer
  const isDirty = useMemo(() => {
    if (!customer || !form) return false;
    return (
      form.first_name !== customer.first_name ||
      (form.last_name || "") !== (customer.last_name || "") ||
      (form.company || "") !== (customer.company || "") ||
      form.phone !== customer.phone ||
      (form.email || "") !== (customer.email || "")
    );
  }, [customer, form]);

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api.patch(`/customers/${id}`, {
        first_name: form.first_name,
        last_name: form.last_name,
        phone: form.phone,
        email: form.email,
        ...(isAdmin ? { company: form.company } : {}),
      });
      setCustomer(updated);
      setForm({ ...updated });
      toast.push("Customer updated.");
    } catch (err) {
      toast.push(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const openChat = () => {
    navigate(`/chats?customer=${id}`);
  };

  if (!customer || !form) return <Spinner />;

  return (
    <div className="space-y-5">
      <button onClick={() => navigate("/customers")} className="flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink">
        <ArrowLeft size={16} /> Back to customers
      </button>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Left column — customer info */}
        <div className="card space-y-4 p-5 lg:col-span-1">
          <div className="flex items-center gap-3">
            <Avatar firstName={customer.first_name} lastName={customer.last_name} size="lg" />
            <div>
              <p className="font-display font-semibold">{customer.first_name} {customer.last_name}</p>
              {customer.company && <p className="text-sm text-ink-soft">{customer.company}</p>}
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div>
              <label className="label">First name</label>
              <input className="input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </div>
            <div>
              <label className="label">Last name</label>
              <input className="input" value={form.last_name || ""} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </div>
            {isAdmin && (
              <div>
                <label className="label">Company</label>
                <input className="input" value={form.company || ""} onChange={(e) => setForm({ ...form, company: e.target.value })} />
              </div>
            )}
            <div>
              <label className="label">Phone</label>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="label">Email</label>
              <input className="input" value={form.email || ""} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <button className="btn-primary w-full" onClick={save} disabled={saving || !isDirty}>
              <Save size={15} /> {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>

        {/* Right column — leads + chat button */}
        <div className="space-y-5 lg:col-span-2">
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold">Leads</h2>
              <button onClick={openChat} className="btn-primary !py-1.5">
                <MessageCircle size={15} /> Chat
              </button>
            </div>
            {leads === null ? (
              <Spinner />
            ) : leads.length === 0 ? (
              <p className="text-sm text-ink-soft">No leads for this customer yet.</p>
            ) : (
              <ul className="space-y-2">
                {leads.map((l) => (
                  <li key={l.id}>
                    <Link to={`/leads/${l.id}`} className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 hover:bg-canvas">
                      <span className="text-sm font-medium text-ink">{l.title}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-xs text-ink-soft">{formatMoney(l.actual_revenue)}</span>
                        <StatusPill value={l.status} />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
