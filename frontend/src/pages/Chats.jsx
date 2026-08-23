import { useEffect, useRef, useState, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Search, MessageCircle, ExternalLink } from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import ConversationPanel from "../components/ConversationPanel";
import Avatar from "../components/Avatar";
import Spinner from "../components/Spinner";
import EmptyState from "../components/EmptyState";
import { timeAgo } from "../utils/format";

export default function Chats() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCustomerId = searchParams.get("customer")
    ? Number(searchParams.get("customer"))
    : null;

  const [chatList, setChatList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  // Track which conversations the user has "opened" (read) in this session
  const [readSet, setReadSet] = useState(new Set());
  const prevChatListRef = useRef([]);

  // Load chat list
  const loadChatList = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const list = await api.get("/chats");
      setChatList((prev) => {
        // Preserve unread counts for chats that haven't been explicitly opened
        const newList = list.map((item) => {
          const prevItem = prevChatListRef.current.find(
            (p) => p.customer_id === item.customer_id
          );
          // If this chat is currently selected OR was explicitly read, use server count
          // Otherwise, if server count went up, show the increase
          return item;
        });
        prevChatListRef.current = newList;
        return newList;
      });
    } catch (err) {
      if (!silent) toast.push(err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  // Initial load + polling for sidebar
  useEffect(() => {
    loadChatList();
    const interval = setInterval(() => loadChatList(true), 3000);
    return () => clearInterval(interval);
  }, [loadChatList]);

  // Select a customer
  const selectCustomer = (customerId) => {
    setSearchParams({ customer: customerId });
    // Mark as read locally
    setReadSet((prev) => new Set(prev).add(customerId));
  };

  // Filter chat list by search
  const filtered = chatList.filter((c) => {
    if (!q) return true;
    const lower = q.toLowerCase();
    return (
      c.customer_name.toLowerCase().includes(lower) ||
      c.customer_phone.includes(lower)
    );
  });

  // Get selected customer info
  const selectedChat = chatList.find(
    (c) => c.customer_id === selectedCustomerId
  );

  // Get leads for selected customer (needed by ConversationPanel for payment modal)
  const [selectedLeads, setSelectedLeads] = useState([]);
  useEffect(() => {
    if (!selectedCustomerId) {
      setSelectedLeads([]);
      return;
    }
    (async () => {
      try {
        const res = await api.get("/leads", { page: 1, page_size: 50 });
        setSelectedLeads(
          res.items.filter((l) => l.customer_id === selectedCustomerId)
        );
      } catch {
        setSelectedLeads([]);
      }
    })();
  }, [selectedCustomerId]);

  return (
    <div className="flex h-[calc(100vh-7rem)] gap-0 overflow-hidden rounded-card border border-border bg-surface">
      {/* Left sidebar — chat list */}
      <div className="flex w-80 shrink-0 flex-col border-r border-border lg:w-96">
        {/* Header */}
        <div className="border-b border-border px-4 py-3">
          <h2 className="font-display text-base font-semibold">Chats</h2>
          <div className="relative mt-2">
            <Search
              size={14}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-soft"
            />
            <input
              className="input !py-1.5 !pl-8 !text-xs"
              placeholder="Search customers..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <Spinner />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={MessageCircle}
              title="No chats"
              description={
                q
                  ? "No customers match your search."
                  : "Customers will appear here when they message."
              }
            />
          ) : (
            <ul>
              {filtered.map((chat) => {
                const isActive = chat.customer_id === selectedCustomerId;
                const isRead = readSet.has(chat.customer_id);
                const showUnread = chat.unread_count > 0 && !isActive && !isRead;
                const nameParts = chat.customer_name.split(" ");

                return (
                  <li key={chat.customer_id}>
                    <button
                      onClick={() => selectCustomer(chat.customer_id)}
                      className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas ${
                        isActive
                          ? "bg-primary-light"
                          : showUnread
                          ? "bg-accent-light/40"
                          : ""
                      }`}
                    >
                      <Avatar
                        firstName={nameParts[0]}
                        lastName={nameParts[1]}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between">
                          <p className="truncate text-sm font-medium text-ink">
                            {chat.customer_name}
                            {chat.escalated && (
                              <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-warning-light px-1 py-0.5 text-[9px] font-semibold uppercase text-warning">
                                Escalated
                              </span>
                            )}
                          </p>
                          {chat.last_message_time && (
                            <span className="shrink-0 text-[10px] text-ink-soft">
                              {timeAgo(chat.last_message_time)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="mt-0.5 truncate text-xs text-ink-soft">
                            {chat.last_message_body
                              ? chat.last_message_sender_type === "STAFF"
                                ? `You: ${chat.last_message_body}`
                                : chat.last_message_sender_type === "SYSTEM_AI"
                                ? `🤖 ${chat.last_message_body}`
                                : chat.last_message_body
                              : chat.customer_phone}
                          </p>
                          {showUnread && (
                            <span className="ml-1 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white">
                              +{chat.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Right side — conversation */}
      <div className="flex flex-1 flex-col">
        {!selectedCustomerId ? (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState
              icon={MessageCircle}
              title="Select a conversation"
              description="Pick a customer from the sidebar to view their chat."
            />
          </div>
        ) : (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Chat header — customer name links to their profile */}
            {selectedChat && (
              <div className="flex items-center gap-3 border-b border-border px-5 py-3">
                <Avatar
                  firstName={selectedChat.customer_name.split(" ")[0]}
                  lastName={selectedChat.customer_name.split(" ")[1]}
                />
                <Link
                  to={`/customers/${selectedChat.customer_id}`}
                  className="group flex-1"
                >
                  <p className="flex items-center gap-1.5 text-sm font-medium text-ink group-hover:text-primary">
                    {selectedChat.customer_name}
                    <ExternalLink size={12} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                  </p>
                  <p className="text-xs text-ink-soft">
                    {selectedChat.customer_phone}
                  </p>
                </Link>
              </div>
            )}
            <div className="flex-1 overflow-hidden">
              <ConversationPanel
                key={`${selectedCustomerId}-${searchParams.get("_t") || ""}`}
                customerId={selectedCustomerId}
                leads={selectedLeads}
                fullHeight
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}