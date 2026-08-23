import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, CheckCircle2, Clock, TrendingUp, Wallet } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import StatCard from "../components/StatCard";
import BarBreakdown from "../components/BarBreakdown";
import Spinner from "../components/Spinner";
import { formatMoney } from "../utils/format";

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get(isAdmin ? "/dashboard/admin" : "/dashboard/staff").then(setData);
  }, [isAdmin]);

  if (!data) return <Spinner />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl font-semibold">Welcome back, {user?.first_name}</h1>
        <p className="mt-0.5 text-sm text-ink-soft">
          {isAdmin ? "Here's how the whole team is doing today." : "Here's what's on your plate today."}
        </p>
      </div>

      {isAdmin ? <AdminDashboard data={data} /> : <StaffDashboard data={data} />}
    </div>
  );
}

function StaffDashboard({ data }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Assigned leads" value={data.leads.assigned_total} icon={Building2} />
        <StatCard label="Conversions" value={data.leads.conversions} tone="success" icon={TrendingUp} />
        {/* <StatCard label="Pending tasks" value={data.tasks.pending} icon={Clock} />
        <StatCard label="Overdue tasks" value={data.tasks.overdue} tone={data.tasks.overdue > 0 ? "danger" : "default"} icon={Clock} /> */}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Your leads by stage</h2>
          <BarBreakdown data={data.leads.by_status} />
        </div>
        <div className="card p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Your tasks</h2>
          <div className="space-y-3">
            <TaskRow label="Pending" value={data.tasks.pending} icon={Clock} />
            <TaskRow label="In progress" value={data.tasks.in_progress} icon={TrendingUp} />
            <TaskRow label="Completed" value={data.tasks.completed} icon={CheckCircle2} tone="success" />
          </div>
          <Link to="/tasks" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
            View all tasks →
          </Link>
        </div>
      </div>
    </>
  );
}

function AdminDashboard({ data }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total leads" value={data.leads.total} icon={Building2} />
        <StatCard
          label="Conversion rate"
          value={`${Math.round(data.leads.conversion_rate * 100)}%`}
          sub={`${data.leads.converted} converted`}
          tone="success"
          icon={TrendingUp}
        />
        <StatCard label="Expected revenue" value={formatMoney(data.revenue.expected)} icon={Wallet} />
        <StatCard label="Actual revenue" value={formatMoney(data.revenue.actual)} tone="success" icon={Wallet} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Leads by stage</h2>
          <BarBreakdown data={data.leads.by_status} />
        </div>
        <div className="card p-5">
          <h2 className="mb-4 font-display text-sm font-semibold">Staff performance</h2>
          {data.staff_performance.length === 0 ? (
            <p className="text-sm text-ink-soft">No staff members yet.</p>
          ) : (
            <div className="space-y-3">
              {data.staff_performance.map((s) => (
                <div key={s.staff_id} className="flex items-center justify-between text-sm">
                  <span className="text-ink">{s.name}</span>
                  <span className="text-ink-soft">
                    <span className="font-mono text-ink">{s.assigned_leads}</span> leads ·{" "}
                    <span className="font-mono text-success">{s.conversions}</span> converted
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function TaskRow({ label, value, icon: Icon, tone = "default" }) {
  const toneClass = tone === "success" ? "text-success" : "text-ink";
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-sm text-ink-soft">
        <Icon size={15} /> {label}
      </span>
      <span className={`font-mono text-sm font-semibold ${toneClass}`}>{value}</span>
    </div>
  );
}
