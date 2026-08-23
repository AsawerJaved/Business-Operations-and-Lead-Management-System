import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, BellOff } from "lucide-react";
import { api } from "../api/client";
import { useToast } from "../components/Toast";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";
import Pagination from "../components/Pagination";
import { timeAgo } from "../utils/format";

const ENTITY_LINKS = {
  LEAD: (id) => `/leads/${id}`,
  TASK: () => `/tasks`,
  PAYMENT: () => `/payments`,
};

export default function Notifications() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 0 });
  const [page, setPage] = useState(1);

  const load = async () => {
    setLoading(true);
    try {
      setData(await api.get("/notifications", { page, page_size: 20 }));
    } catch (err) {
      toast.push(err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps

  const markRead = async (n) => {
    if (n.is_read) return;
    await api.patch(`/notifications/${n.id}/read`);
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)) }));
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-semibold">Notifications</h1>
          <p className="mt-0.5 text-sm text-ink-soft">Everything relevant to you, in one place.</p>
        </div>
        <button
          className="btn-secondary"
          onClick={async () => { await api.post("/notifications/read-all"); load(); }}
        >
          Mark all read
        </button>
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <Spinner />
        ) : data.items.length === 0 ? (
          <EmptyState icon={BellOff} title="No notifications" description="You're all caught up." />
        ) : (
          <>
            <ul>
              {data.items.map((n) => {
                const link = ENTITY_LINKS[n.related_entity_type]?.(n.related_entity_id);
                const Wrapper = link ? Link : "div";
                return (
                  <li key={n.id} className="border-b border-border last:border-0">
                    <Wrapper to={link} onClick={() => markRead(n)} className={`flex items-start gap-3 px-5 py-3.5 hover:bg-canvas ${n.is_read ? "" : "bg-accent-light/40"}`}>
                      <span className="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary"><Bell size={14} /></span>
                      <div className="flex-1">
                        <p className="text-sm text-ink">{n.message_text}</p>
                        <p className="mt-0.5 text-xs text-ink-soft">{timeAgo(n.created_at)}</p>
                      </div>
                      {!n.is_read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" />}
                    </Wrapper>
                  </li>
                );
              })}
            </ul>
            <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
