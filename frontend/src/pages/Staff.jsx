import { useEffect, useState } from "react";
import { Plus, UsersRound } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";
import Avatar from "../components/Avatar";
import Modal from "../components/Modal";

export default function Staff() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setUsers(await api.get("/users"));
    } catch (err) {
      toast.push(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const toggleActive = async (u) => {
    if (u.id === currentUser?.id) {
      toast.push("You can't disable your own account.", "error");
      return;
    }
    try {
      const updated = await api.patch(`/users/${u.id}`, { is_active: !u.is_active });
      setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
    } catch (err) {
      toast.push(err.message, "error");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Staff</h1>
          <p className="mt-0.5 text-sm text-ink-soft">Manage Admin and Staff accounts.</p>
        </div>
        <button className="btn-primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> New account</button>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <Spinner />
        ) : users.length === 0 ? (
          <EmptyState icon={UsersRound} title="No accounts yet" />
        ) : (
          <ul>
            {users.map((u) => (
              <li key={u.id} className="flex items-center justify-between border-b border-border px-5 py-3.5 last:border-0">
                                <div className="flex items-center gap-3">
                  <Avatar firstName={u.first_name} lastName={u.last_name} />
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {u.first_name} {u.last_name} {u.id === currentUser?.id && <span className="font-normal text-ink-soft">(You)</span>}
                    </p>
                    <p className="text-xs text-ink-soft">{u.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-medium text-ink-soft">{u.role}</span>
                  <button
                    onClick={() => toggleActive(u)}
                    disabled={u.id === currentUser?.id}
                    title={u.id === currentUser?.id ? "You can't disable your own account" : undefined}
                    className={`rounded-full px-2.5 py-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-60 ${u.is_active ? "bg-success-light text-success" : "bg-danger-light text-danger"}`}
                  >
                    {u.is_active ? "Active" : "Disabled"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <CreateStaffModal open={createOpen} onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); toast.push("Account created."); load(); }} />
    </div>
  );
}

function CreateStaffModal({ open, onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", password: "", role: "STAFF" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setForm({ first_name: "", last_name: "", email: "", password: "", role: "STAFF" });
  }, [open]);

  const submit = async () => {
    if (!form.first_name || !form.last_name || !form.email || form.password.length < 8) {
      toast.push("Please fill in all fields (password must be at least 8 characters).", "error");
      return;
    }
    setSubmitting(true);
    try {
      await api.post("/users", form);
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
      title="New staff account"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={submit} disabled={submitting}>{submitting ? "Creating..." : "Create account"}</button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label">First name</label><input className="input" value={form.first_name} onChange={set("first_name")} /></div>
        <div><label className="label">Last name</label><input className="input" value={form.last_name} onChange={set("last_name")} /></div>
        <div className="sm:col-span-2"><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={set("email")} /></div>
        <div><label className="label">Temporary password</label><input type="password" className="input" value={form.password} onChange={set("password")} /></div>
        <div>
          <label className="label">Role</label>
          <select className="input" value={form.role} onChange={set("role")}>
            <option value="STAFF">Staff</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
      </div>
    </Modal>
  );
}
