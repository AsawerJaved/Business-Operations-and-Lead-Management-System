import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Plus, ListChecks, Clock, AlertTriangle, CheckCircle2 } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";
import StatusPill from "../components/StatusPill";
import Modal from "../components/Modal";
import Avatar from "../components/Avatar";
import { formatDate } from "../utils/format";

const URGENCY_BORDER = {
  HIGH: "border-l-danger",
  MEDIUM: "border-l-warning",
  LOW: "border-l-slate",
};

export default function Tasks() {
  const { isAdmin, user } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [assignedFilter, setAssignedFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [createOpen, setCreateOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/tasks", { assigned_to: assignedFilter || undefined, status: statusFilter || undefined, page: 1, page_size: 100 });
      setTasks(res.items);
    } catch (err) {
      toast.push(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [assignedFilter, statusFilter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (isAdmin) api.get("/users").then((users) => setStaffList(users.filter((u) => u.role === "STAFF")));
  }, [isAdmin]);

  const moveTask = async (task, status) => {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
    try {
      await api.patch(`/tasks/${task.id}`, { status });
    } catch (err) {
      toast.push(err.message, "error");
      load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Tasks</h1>
          <p className="mt-0.5 text-sm text-ink-soft">Follow-ups and to-dos, organized as cards.</p>
        </div>
        <div className="flex items-center gap-2">
          {isAdmin && (
            <select className="input !w-auto" value={assignedFilter} onChange={(e) => setAssignedFilter(e.target.value)}>
              <option value="">All staff</option>
              {staffList.map((s) => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
            </select>
          )}
          <select className="input !w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
          <button className="btn-primary" onClick={() => setCreateOpen(true)}><Plus size={16} /> New task</button>
        </div>
      </div>

      {loading ? (
        <Spinner />
      ) : tasks.length === 0 ? (
        <div className="card"><EmptyState icon={ListChecks} title="No tasks yet" description="Create a task to track follow-ups and to-dos." /></div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tasks.map((t) => (
            <TaskTile key={t.id} task={t} isAdmin={isAdmin} onMove={moveTask} />
          ))}
        </div>
      )}

      <CreateTaskModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        staffList={staffList}
        currentUserId={user?.id}
        isAdmin={isAdmin}
        onCreated={() => { setCreateOpen(false); toast.push("Task created."); load(); }}
      />
    </div>
  );
}


function TaskTile({ task, isAdmin, onMove }) {
  const overdue = task.status !== "COMPLETED" && new Date(task.deadline) < new Date();
  const borderColor = URGENCY_BORDER[task.urgency] || "border-l-border";
  const nameParts = (task.assigned_to_name || "").split(" ");

  return (
    <div className={`card overflow-hidden border-l-4 ${borderColor} p-4`}>
      {/* Title */}
      <div className="flex items-start justify-between gap-2">
        <p className={`text-sm font-medium ${task.status === "COMPLETED" ? "text-ink-soft line-through" : "text-ink"}`}>
          {task.name}
        </p>
        <StatusPill value={task.urgency} />
      </div>

      {/* Meta info */}
      <div className="mt-3 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs text-ink-soft">
          {overdue ? <AlertTriangle size={12} className="text-danger" /> : task.status === "COMPLETED" ? <CheckCircle2 size={12} className="text-success" /> : <Clock size={12} />}
          <span className={overdue ? "font-medium text-danger" : ""}>
            {overdue ? "Overdue · " : ""}Due {formatDate(task.deadline)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <StatusPill value={task.status} />
        </div>

        {/* Lead */}
        {task.lead_title && (
          <Link to={`/leads/${task.lead_id}`} className="block text-xs text-primary hover:underline">
            Lead: {task.lead_title}
          </Link>
        )}

        {/* Assigned to (admin view) */}
        {isAdmin && task.assigned_to_name && (
          <div className="flex items-center gap-1.5">
            <Avatar firstName={nameParts[0]} lastName={nameParts[1]} size="sm" />
            <span className="text-xs text-ink-soft">{task.assigned_to_name}</span>
          </div>
        )}
      </div>

      {/* Move buttons */}
      {task.status !== "COMPLETED" && (
        <div className="mt-3 flex gap-1.5 border-t border-border pt-3">
          {task.status !== "PENDING" && (
            <button onClick={() => onMove(task, "PENDING")} className="rounded-md border border-border px-2 py-1 text-[11px] font-medium text-ink-soft hover:bg-canvas hover:text-ink">
              → Pending
            </button>
          )}
          {task.status !== "IN_PROGRESS" && (
            <button onClick={() => onMove(task, "IN_PROGRESS")} className="rounded-md border border-border px-2 py-1 text-[11px] font-medium text-ink-soft hover:bg-canvas hover:text-ink">
              → In Progress
            </button>
          )}
          <button onClick={() => onMove(task, "COMPLETED")} className="rounded-md border border-success px-2 py-1 text-[11px] font-medium text-success hover:bg-success-light">
            ✓ Complete
          </button>
        </div>
      )}
    </div>
  );
}


function CreateTaskModal({ open, onClose, staffList, currentUserId, isAdmin, onCreated }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [deadline, setDeadline] = useState("");
  const [urgency, setUrgency] = useState("MEDIUM");
  const [assignedTo, setAssignedTo] = useState("");

  useEffect(() => {
    if (open) { setName(""); setDeadline(""); setUrgency("MEDIUM"); setAssignedTo(currentUserId || ""); }
  }, [open, currentUserId]);

  const submit = async () => {
    if (!name || !deadline) return;
    try {
      await api.post("/tasks", { name, deadline: new Date(deadline).toISOString(), urgency, assigned_to: Number(assignedTo) });
      onCreated();
    } catch (err) { toast.push(err.message, "error"); }
  };

  return (
    <Modal open={open} onClose={onClose} title="New task"
      footer={<><button className="btn-secondary" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={submit}>Create task</button></>}
    >
      <div className="space-y-4">
        <div><label className="label">Task name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Call back customer" /></div>
        <div><label className="label">Deadline</label><input type="datetime-local" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
        <div><label className="label">Urgency</label>
          <select className="input" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
            <option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option>
          </select>
        </div>
        {isAdmin && (
          <div><label className="label">Assign to</label>
            <select className="input" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
              <option value={currentUserId}>Myself</option>
              {staffList.map((s) => <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>)}
            </select>
          </div>
        )}
      </div>
    </Modal>
  );
}
