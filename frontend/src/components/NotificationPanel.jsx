import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { timeAgo } from "../utils/format";
import Spinner from "./Spinner";
import EmptyState from "./EmptyState";
import { BellOff } from "lucide-react";

const ENTITY_LINKS = {
  LEAD: (id) => `/leads/${id}`,
  TASK: () => `/tasks`,
  PAYMENT: () => `/payments`,
  CONVERSATION: (customerId) => `/chats?customer=${customerId}`,
};

export default function NotificationPanel({ onChanged, onClose }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);

  useEffect(() => {
    api
      .get("/notifications", { unread_only: true, page: 1, page_size: 30 })
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, []);

  const markRead = async (n) => {
    if (n.is_read) return;
    await api.patch(`/notifications/${n.id}/read`);
    setItems((prev) => prev.filter((x) => x.id !== n.id));
    onChanged?.();
  };

  const markAllRead = async () => {
    await api.post("/notifications/read-all");
    setItems([]);
    onChanged?.();
  };

  const handleClick = (n) => {
    const link = ENTITY_LINKS[n.related_entity_type]?.(n.related_entity_id);
    markRead(n);
    onClose?.();
    if (link) {
      // Force navigation even if URL is the same — append a cache-bust
      // so React Router treats it as a new navigation
      const separator = link.includes("?") ? "&" : "?";
      navigate(`${link}${separator}_t=${Date.now()}`);
    }
  };

  return (
    <div className="absolute right-0 top-full mt-2 w-80 rounded-card border border-border bg-surface shadow-popover">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="font-display text-sm font-semibold">Notifications</p>
        {items.length > 0 && (
          <button onClick={markAllRead} className="text-xs font-medium text-primary hover:underline">
            Mark all read
          </button>
        )}
      </div>
      <div className="max-h-80 overflow-y-auto">
        {loading ? (
          <Spinner />
        ) : items.length === 0 ? (
          <EmptyState icon={BellOff} title="All caught up" description="No unread notifications." />
        ) : (
          items.map((n) => (
            <div
              key={n.id}
              onClick={() => handleClick(n)}
              className="block cursor-pointer border-b border-border bg-accent-light/40 px-4 py-3 last:border-0 hover:bg-canvas"
            >
              <div className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <div>
                  <p className="text-sm text-ink">{n.message_text}</p>
                  <p className="mt-0.5 text-xs text-ink-soft">{timeAgo(n.created_at)}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}