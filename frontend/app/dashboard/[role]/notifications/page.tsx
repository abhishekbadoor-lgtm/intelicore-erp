"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { notifyApi, Notification } from "@/lib/notifyApi";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [dashboardPath, setDashboardPath] = useState("/dashboard/employee");
  const router = useRouter();

  const loadNotifications = async () => {
    try {
      const data = await notifyApi.getNotifications(100);
      setNotifications(data);
    } catch (error) {
      console.error("Failed to load notifications", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/login");
      return;
    }
    const role = localStorage.getItem("role")?.toLowerCase() || "employee";
    setDashboardPath(`/dashboard/${role}`);
    void loadNotifications();
  }, [router]);

  const markRead = async (notification: Notification) => {
    if (!notification.is_read) {
      await notifyApi.markRead(notification.id);
      await loadNotifications();
    }
    if (notification.link) {
      router.push(notification.link);
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await notifyApi.markAllRead();
      await loadNotifications();
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white p-10">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-10 gap-4">
          <div>
            <div className="text-zinc-500 text-xs uppercase tracking-[0.3em] font-black mb-3">Notifications</div>
            <h1 className="text-4xl font-black tracking-tight">Your Updates</h1>
            <p className="text-zinc-500 mt-3">Company alerts, leave updates, and task messages appear here.</p>
          </div>
          <div className="flex items-center gap-3">
            <Link href={dashboardPath} className="px-5 py-3 rounded-2xl border border-white/10 text-sm font-bold text-zinc-300 hover:text-white hover:border-white/20 transition-all">
              Back
            </Link>
            <button
              onClick={() => void markAllRead()}
              disabled={markingAll}
              className="px-5 py-3 rounded-2xl bg-white text-black text-sm font-black hover:bg-zinc-200 transition-all disabled:opacity-60"
            >
              {markingAll ? "Updating..." : "Mark all read"}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-10 text-zinc-500">Loading notifications...</div>
        ) : notifications.length === 0 ? (
          <div className="rounded-[2rem] border border-white/10 bg-white/[0.02] p-10 text-zinc-500">No notifications yet.</div>
        ) : (
          <div className="space-y-4">
            {notifications.map((notification) => (
              <button
                key={notification.id}
                onClick={() => void markRead(notification)}
                className={`w-full text-left rounded-[2rem] border p-6 transition-all ${
                  notification.is_read
                    ? "bg-white/[0.02] border-white/10"
                    : "bg-indigo-500/10 border-indigo-400/30"
                }`}
              >
                <div className="flex items-start justify-between gap-6">
                  <div>
                    <div className="text-lg font-black tracking-tight">{notification.title}</div>
                    <div className="text-sm text-zinc-400 mt-2">
                      {notification.message || "No extra message provided."}
                    </div>
                    {notification.link && (
                      <div className="text-xs text-indigo-300 mt-3">Open: {notification.link}</div>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    {!notification.is_read && (
                      <div className="text-[10px] uppercase tracking-[0.3em] font-black text-indigo-300 mb-2">New</div>
                    )}
                    <div className="text-xs text-zinc-500">
                      {new Date(notification.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
