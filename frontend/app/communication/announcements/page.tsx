"use client";

import { useEffect, useMemo, useState } from "react";
import Navbar from "@/components/Navbar";
import { Announcement, AnnouncementCreatePayload, commApi } from "@/lib/commApi";

const EMPTY_NOTICE: AnnouncementCreatePayload = {
  title: "",
  content: "",
  priority: "Medium",
};

const priorityStyles: Record<Announcement["priority"], { accent: string; chip: string }> = {
  High: { accent: "#ef4444", chip: "rgba(239,68,68,0.14)" },
  Medium: { accent: "#f59e0b", chip: "rgba(245,158,11,0.14)" },
  Low: { accent: "#10b981", chip: "rgba(16,185,129,0.14)" },
};

function formatRemaining(expiresAt: string) {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  const hours = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60)));
  const minutes = Math.max(0, Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60)));
  return `${hours}h ${minutes}m remaining`;
}

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [newNotice, setNewNotice] = useState<AnnouncementCreatePayload>(EMPTY_NOTICE);
  const [userName, setUserName] = useState("User");
  const [error, setError] = useState("");

  const loadAnnouncements = async () => {
    try {
      const data = await commApi.getAnnouncements(50);
      setAnnouncements(data);
    } catch (fetchError) {
      console.error("Failed to fetch notices", fetchError);
      setError("Unable to load company notices right now.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const role = localStorage.getItem("role");
    setIsAdmin(role === "Admin" || role === "HR");
    setUserName(localStorage.getItem("name") || "User");
    void loadAnnouncements();

    const intervalId = window.setInterval(() => {
      void loadAnnouncements();
    }, 60000);

    return () => window.clearInterval(intervalId);
  }, []);

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await commApi.createAnnouncement(newNotice);
      setShowModal(false);
      setNewNotice(EMPTY_NOTICE);
      await loadAnnouncements();
    } catch (createError) {
      console.error("Failed to publish notice", createError);
      setError("Notice could not be published.");
    } finally {
      setSaving(false);
    }
  };

  const noticeStats = useMemo(() => {
    const critical = announcements.filter((item) => item.priority === "High").length;
    return {
      total: announcements.length,
      critical,
      expiresSoon: announcements.filter((item) => new Date(item.expires_at).getTime() - Date.now() < 1000 * 60 * 60 * 6).length,
    };
  }, [announcements]);

  return (
    <div style={{ minHeight: "100vh", background: "#06070b", color: "#e5e7eb", fontFamily: "Inter, sans-serif" }}>
      <Navbar name={userName} />

      <div style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 28px 80px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 24, marginBottom: 32, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 11, letterSpacing: "0.32em", textTransform: "uppercase", color: "#6b7280", fontWeight: 800, marginBottom: 12 }}>
              Internal Communication
            </div>
            <h1 style={{ fontSize: 40, fontWeight: 900, letterSpacing: "-0.04em", margin: 0, color: "#fff" }}>Company Notice Board</h1>
            <p style={{ color: "#94a3b8", marginTop: 12, fontSize: 15, maxWidth: 760 }}>
              Publish time-sensitive company notices for employees. Every notice stays visible for 24 hours and is automatically removed after expiry.
            </p>
          </div>
          {isAdmin && (
            <button
              onClick={() => setShowModal(true)}
              style={{
                padding: "14px 22px",
                borderRadius: 16,
                background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
                color: "#fff",
                border: "1px solid rgba(96,165,250,0.4)",
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 20px 40px rgba(37,99,235,0.22)",
              }}
            >
              Publish Notice
            </button>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 18, marginBottom: 32 }}>
          {[
            { label: "Active Notices", value: noticeStats.total, tone: "#60a5fa" },
            { label: "High Priority", value: noticeStats.critical, tone: "#f87171" },
            { label: "Expiring Soon", value: noticeStats.expiresSoon, tone: "#fbbf24" },
          ].map((card) => (
            <div
              key={card.label}
              style={{
                background: "linear-gradient(180deg, rgba(17,24,39,0.9) 0%, rgba(10,13,18,0.92) 100%)",
                border: "1px solid rgba(148,163,184,0.14)",
                borderRadius: 24,
                padding: 24,
              }}
            >
              <div style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.18em", fontWeight: 800 }}>
                {card.label}
              </div>
              <div style={{ fontSize: 34, fontWeight: 900, color: "#fff", marginTop: 14 }}>{card.value}</div>
              <div style={{ width: 42, height: 4, borderRadius: 999, background: card.tone, marginTop: 16 }} />
            </div>
          ))}
        </div>

        {error && (
          <div style={{ marginBottom: 24, borderRadius: 18, border: "1px solid rgba(248,113,113,0.24)", background: "rgba(127,29,29,0.22)", color: "#fca5a5", padding: "14px 18px", fontWeight: 700 }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ color: "#94a3b8" }}>Loading active company notices...</div>
        ) : announcements.length === 0 ? (
          <div
            style={{
              borderRadius: 28,
              border: "1px dashed rgba(148,163,184,0.2)",
              background: "rgba(15,23,42,0.5)",
              padding: 48,
              textAlign: "center",
              color: "#64748b",
            }}
          >
            No active notices right now.
          </div>
        ) : (
          <div style={{ display: "grid", gap: 20 }}>
            {announcements.map((announcement) => {
              const palette = priorityStyles[announcement.priority];
              return (
                <article
                  key={announcement.id}
                  style={{
                    position: "relative",
                    overflow: "hidden",
                    borderRadius: 28,
                    border: "1px solid rgba(148,163,184,0.14)",
                    background: "linear-gradient(180deg, rgba(17,24,39,0.96) 0%, rgba(8,11,16,0.96) 100%)",
                    padding: 28,
                  }}
                >
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, background: palette.accent }} />

                  <div style={{ display: "flex", justifyContent: "space-between", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }}>
                    <div>
                      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
                        <span
                          style={{
                            padding: "6px 12px",
                            borderRadius: 999,
                            background: palette.chip,
                            color: palette.accent,
                            fontSize: 12,
                            fontWeight: 800,
                            border: `1px solid ${palette.accent}33`,
                          }}
                        >
                          {announcement.priority} Priority
                        </span>
                        <span style={{ fontSize: 12, color: "#6b7280", fontWeight: 700 }}>
                          Auto-removes in {formatRemaining(announcement.expires_at)}
                        </span>
                      </div>
                      <h2 style={{ fontSize: 24, lineHeight: 1.2, fontWeight: 900, margin: 0, color: "#fff" }}>{announcement.title}</h2>
                    </div>

                    <div style={{ minWidth: 220, textAlign: "right" }}>
                      <div style={{ fontSize: 12, color: "#6b7280", textTransform: "uppercase", letterSpacing: "0.16em", fontWeight: 800 }}>
                        Expires
                      </div>
                      <div style={{ marginTop: 8, fontWeight: 800, color: "#e2e8f0" }}>
                        {new Date(announcement.expires_at).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <p style={{ color: "#cbd5e1", lineHeight: 1.8, marginTop: 18, marginBottom: 22, whiteSpace: "pre-wrap", fontSize: 15 }}>
                    {announcement.content}
                  </p>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, paddingTop: 18, borderTop: "1px solid rgba(148,163,184,0.12)", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ width: 38, height: 38, borderRadius: "50%", background: "rgba(51,65,85,0.9)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900 }}>
                        {announcement.creator?.name?.[0] || "A"}
                      </div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>{announcement.creator?.name || "Administrator"}</div>
                        <div style={{ fontSize: 12, color: "#64748b" }}>Published {new Date(announcement.created_at).toLocaleString()}</div>
                      </div>
                    </div>

                    <div style={{ fontSize: 12, color: "#64748b", fontWeight: 700 }}>
                      Visible to all employees in your company
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(2,6,23,0.82)", backdropFilter: "blur(10px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, zIndex: 100 }}>
          <div style={{ width: "100%", maxWidth: 620, borderRadius: 30, border: "1px solid rgba(148,163,184,0.16)", background: "#0b1120", padding: 30 }}>
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 12, color: "#64748b", fontWeight: 800, letterSpacing: "0.22em", textTransform: "uppercase", marginBottom: 10 }}>
                Publish Notice
              </div>
              <h2 style={{ margin: 0, fontSize: 28, fontWeight: 900, color: "#fff" }}>Create a 24-hour company notice</h2>
              <p style={{ color: "#94a3b8", marginTop: 10 }}>
                This notice will be visible to employees immediately and will be deleted automatically 24 hours after publication.
              </p>
            </div>

            <form onSubmit={handleCreate}>
              <div style={{ display: "grid", gap: 18 }}>
                <div>
                  <label style={{ display: "block", marginBottom: 8, color: "#cbd5e1", fontSize: 13, fontWeight: 700 }}>Notice title</label>
                  <input
                    required
                    value={newNotice.title}
                    onChange={(event) => setNewNotice({ ...newNotice, title: event.target.value })}
                    style={{ width: "100%", padding: "14px 16px", borderRadius: 16, background: "#111827", border: "1px solid #1f2937", color: "white", fontSize: 15 }}
                    placeholder="Payroll schedule updated"
                  />
                </div>

                <div>
                  <label style={{ display: "block", marginBottom: 8, color: "#cbd5e1", fontSize: 13, fontWeight: 700 }}>Priority</label>
                  <select
                    value={newNotice.priority}
                    onChange={(event) => setNewNotice({ ...newNotice, priority: event.target.value as Announcement["priority"] })}
                    style={{ width: "100%", padding: "14px 16px", borderRadius: 16, background: "#111827", border: "1px solid #1f2937", color: "white", fontSize: 15 }}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", marginBottom: 8, color: "#cbd5e1", fontSize: 13, fontWeight: 700 }}>Message</label>
                  <textarea
                    required
                    rows={7}
                    value={newNotice.content}
                    onChange={(event) => setNewNotice({ ...newNotice, content: event.target.value })}
                    style={{ width: "100%", padding: "14px 16px", borderRadius: 16, background: "#111827", border: "1px solid #1f2937", color: "white", fontSize: 15, resize: "vertical" }}
                    placeholder="Share the update employees need to act on."
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{ flex: 1, padding: "14px", borderRadius: 16, background: "transparent", border: "1px solid #334155", color: "#94a3b8", fontWeight: 700, cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ flex: 1, padding: "14px", borderRadius: 16, background: "#2563eb", border: "none", color: "#fff", fontWeight: 800, cursor: "pointer", opacity: saving ? 0.7 : 1 }}
                >
                  {saving ? "Publishing..." : "Publish Notice"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
