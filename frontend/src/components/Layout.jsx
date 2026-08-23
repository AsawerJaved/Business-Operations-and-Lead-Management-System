import { useEffect, useRef, useState, useCallback } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  UsersRound,
  ListChecks,
  Wallet,
  Bell,
  Menu,
  X,
  LogOut,
  Building2,
  MessageCircle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../api/client";
import Avatar from "./Avatar";
import NotificationPanel from "./NotificationPanel";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/leads", label: "Leads", icon: Building2 },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/chats", label: "Chats", icon: MessageCircle, badgeKey: "chatUnread" },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/payments", label: "Payments", icon: Wallet },
  { to: "/staff", label: "Staff", icon: UsersRound, adminOnly: true },
];

// ── Notification sound via Web Audio API ────────────────────────────────
let audioCtx = null;
function playNotificationSound() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.type = "sine";
    // two-tone "ding-dong"
    osc.frequency.setValueAtTime(830, audioCtx.currentTime);
    osc.frequency.setValueAtTime(660, audioCtx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + 0.35);
  } catch {
    // AudioContext blocked until user interaction — ignore silently
  }
}

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatUnread, setChatUnread] = useState(0);
  const panelRef = useRef(null);
  const prevUnreadRef = useRef(0);

  const items = NAV_ITEMS.filter((i) => !i.adminOnly || isAdmin);

  // ── Poll notification count ────────────────────────────────────────
  const refreshUnread = useCallback(async () => {
    try {
      const res = await api.get("/notifications", { unread_only: true, page: 1, page_size: 1 });
      const newCount = res.total;

      // Play sound when unread count increases (new notification arrived)
      if (newCount > prevUnreadRef.current && prevUnreadRef.current !== -1) {
        playNotificationSound();
      }
      prevUnreadRef.current = newCount;
      setUnreadCount(newCount);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    // Mark initial as -1 so the first load doesn't ding
    prevUnreadRef.current = -1;
    refreshUnread().then(() => {
      // After first load, set the real count so next increase triggers sound
      prevUnreadRef.current = unreadCount;
    });
    const interval = setInterval(refreshUnread, 15000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshUnread]);

  // ── Poll unread chat count ─────────────────────────────────────────
  const refreshChatUnread = useCallback(async () => {
    try {
      const list = await api.get("/chats");
      const total = list.reduce((sum, c) => sum + (c.unread_count || 0), 0);
      setChatUnread(total);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    refreshChatUnread();
    const interval = setInterval(refreshChatUnread, 5000);
    return () => clearInterval(interval);
  }, [refreshChatUnread]);

  // ── Click-outside to close notif panel ─────────────────────────────
  useEffect(() => {
    function onClickOutside(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) setNotifOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleLogout = () => { logout(); navigate("/login"); };

  // Build badge map
  const badges = { chatUnread };

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-border bg-surface lg:flex">
        <SidebarContent items={items} badges={badges} />
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-surface shadow-popover">
            <div className="flex items-center justify-between px-5 py-4">
              <BrandMark />
              <button onClick={() => setMobileNavOpen(false)} className="rounded-md p-1 text-ink-soft" aria-label="Close menu"><X size={20} /></button>
            </div>
            <SidebarNav items={items} badges={badges} onNavigate={() => setMobileNavOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button className="rounded-md p-1.5 text-ink-soft hover:bg-canvas lg:hidden" onClick={() => setMobileNavOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
            <span className="font-display text-sm font-semibold text-ink-soft lg:hidden">Business Ops</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative" ref={panelRef}>
              <button onClick={() => setNotifOpen((v) => !v)} className="relative rounded-full p-2 text-ink-soft hover:bg-canvas hover:text-ink" aria-label="Notifications">
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && <NotificationPanel onChanged={refreshUnread} onClose={() => setNotifOpen(false)} />}
            </div>
            <div className="hidden items-center gap-2 border-l border-border pl-3 sm:flex">
              <Avatar firstName={user?.first_name} lastName={user?.last_name} size="sm" />
              <div className="leading-tight">
                <p className="text-sm font-medium text-ink">{user?.first_name} {user?.last_name}</p>
                <p className="text-xs text-ink-soft">{isAdmin ? "Admin" : "Staff"}</p>
              </div>
            </div>
            <button onClick={handleLogout} className="btn-ghost !px-2" aria-label="Log out" title="Log out"><LogOut size={18} /></button>
          </div>
        </header>
        <main className="p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}

function BrandMark() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-display text-sm font-bold text-white">B</div>
      <span className="font-display text-sm font-semibold text-ink">Business Ops</span>
    </div>
  );
}

function SidebarContent({ items, badges }) {
  return (
    <>
      <div className="px-5 py-5"><BrandMark /></div>
      <SidebarNav items={items} badges={badges} />
      <div className="mt-auto px-5 py-4 text-xs text-ink-soft">Lead &amp; revenue management — v1.0</div>
    </>
  );
}

function SidebarNav({ items, badges = {}, onNavigate }) {
  return (
    <nav className="flex flex-1 flex-col gap-0.5 px-3">
      {items.map(({ to, label, icon: Icon, end, badgeKey }) => {
        const count = badgeKey ? badges[badgeKey] || 0 : 0;
        return (
          <NavLink
            key={to} to={to} end={end} onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? "bg-primary-light text-primary" : "text-ink-soft hover:bg-canvas hover:text-ink"}`
            }
          >
            <Icon size={18} />
            <span className="flex-1">{label}</span>
            {count > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-semibold text-white">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );
}
