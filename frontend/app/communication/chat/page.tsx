"use client";

import { useEffect, useState, useRef, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { commApi } from "@/lib/commApi";
import { getEmployees, getDepartments, Employee, Department } from "@/lib/hrApi";
import {
  Hash,
  Send,
  Plus,
  MessageSquare,
  Search,
  Users,
  Info,
  Circle,
  FolderOpen
} from "lucide-react";

interface ChatRoom {
  id: number;
  room_type: "direct" | "channel";
  name: string;
  department_id?: number;
  created_at: string;
  unread_count: number;
  other_user?: {
    id: number;
    name: string;
    email: string;
  };
}

interface ChatMessage {
  id: number;
  room_id: number;
  sender_id: number;
  sender_name: string;
  content: string;
  sent_at: string;
  is_read: boolean;
}

export default function ChatPage() {
  const router = useRouter();
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);

  // Connection State
  const [wsStatus, setWsStatus] = useState<"connected" | "connecting" | "disconnected">("disconnected");
  
  // User/Auth States
  const [userName, setUserName] = useState("User");
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [userRole, setUserRole] = useState("Employee");

  // Search/Filters
  const [searchQuery, setSearchQuery] = useState("");

  // Modal / Compose Dialogs
  const [showNewRoomModal, setShowNewRoomModal] = useState(false);
  const [newRoomData, setNewRoomData] = useState({
    room_type: "direct" as "direct" | "channel",
    name: "",
    recipient_id: 0,
    department_id: 0
  });

  // Directory lists for modal
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  // Refs
  const messageEndRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<WebSocket | null>(null);

  // Initialize
  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUserId = localStorage.getItem("userId");
    const name = localStorage.getItem("name") || "User";
    const role = localStorage.getItem("role") || "Employee";

    if (!token) {
      router.push("/login");
      return;
    }

    setUserName(name);
    setUserRole(role);
    if (storedUserId) {
      setCurrentUserId(parseInt(storedUserId, 10));
    }

    fetchRooms();
    loadDirectoryData();

    return () => {
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [router]);

  // Fetch lists
  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const data = await commApi.getRooms();
      setRooms(data);
    } catch (err) {
      console.error("Failed to load chat rooms", err);
    } finally {
      setLoadingRooms(false);
    }
  };

  const loadDirectoryData = async () => {
    try {
      const empData = await getEmployees();
      const deptData = await getDepartments();
      setEmployees(empData);
      setDepartments(deptData);
    } catch (err) {
      console.error("Failed to load directory lists", err);
    }
  };

  // Scroll to bottom when messages update
  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // WebSocket Connection
  useEffect(() => {
    if (activeRoomId === null) return;

    // Disconnect old socket if open
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }

    setWsStatus("connecting");
    setMessages([]);
    loadRoomMessages(activeRoomId);

    const token = localStorage.getItem("token") || "";
    const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000';
    const wsBase = apiBase.replace(/^http/, 'ws');
    // Build WebSocket URI
    const wsUri = `${wsBase}/ws/chat/${activeRoomId}?token=${encodeURIComponent(token)}`;
    const ws = new WebSocket(wsUri);
    socketRef.current = ws;

    ws.onopen = () => {
      setWsStatus("connected");
      // Clear unread counts locally for this room
      setRooms((prev: any) =>
        prev.map((r: any) => (r.id === activeRoomId ? { ...r, unread_count: 0 } : r))
      );
    };

    ws.onmessage = (event: any) => {
      try {
        const msg: ChatMessage = JSON.parse(event.data);
        if (msg.room_id === activeRoomId) {
          setMessages((prev: any) => {
            // Prevent duplicate message renders
            if (prev.some((m: any) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
        }
      } catch (err) {
        console.error("WebSocket payload error", err);
      }
    };

    ws.onerror = (err: any) => {
      console.error("WebSocket connection error", err);
      setWsStatus("disconnected");
    };

    ws.onclose = () => {
      setWsStatus("disconnected");
    };

    return () => {
      ws.close();
      socketRef.current = null;
    };
  }, [activeRoomId]);

  const loadRoomMessages = async (roomId: number) => {
    setLoadingMessages(true);
    try {
      const res = await commApi.getRoomMessages(roomId);
      if (res && res.messages) {
        setMessages(res.messages);
      }
    } catch (err) {
      console.error("Failed to load message history", err);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Send Message
  const handleSendMessage = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newMessage.trim() || activeRoomId === null || !socketRef.current) return;

    if (socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ content: newMessage.trim() }));
      setNewMessage("");
    } else {
      console.error("WebSocket is offline. Cannot send message.");
    }
  };

  // Create room modal action
  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const { room_type, name, recipient_id, department_id } = newRoomData;
    
    if (room_type === "direct" && recipient_id === 0) return;
    if (room_type === "channel" && !name.trim()) return;

    try {
      const payload: any = { room_type };
      if (room_type === "direct") {
        payload.recipient_id = recipient_id;
      } else {
        payload.name = name.trim();
        if (department_id > 0) {
          payload.department_id = department_id;
        }
      }

      const resRoom = await commApi.createRoom(payload);
      setShowNewRoomModal(false);
      setNewRoomData({
        room_type: "direct",
        name: "",
        recipient_id: 0,
        department_id: 0
      });
      
      // Reload rooms and open the newly created room
      await fetchRooms();
      setActiveRoomId(resRoom.id);
    } catch (err) {
      console.error("Failed to create room", err);
      alert("Error creating conversation room.");
    }
  };

  // Filter DMs and Channels based on search
  const filteredRooms = useMemo(() => {
    if (!searchQuery.trim()) return rooms;
    const query = searchQuery.toLowerCase();
    return rooms.filter((r: any) => r.name.toLowerCase().includes(query));
  }, [rooms, searchQuery]);

  const activeRoom = useMemo(() => {
    return rooms.find((r: any) => r.id === activeRoomId) || null;
  }, [rooms, activeRoomId]);

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#050505", color: "#e2e8f0", fontFamily: "'Inter', sans-serif" }}>
      
      {/* ──────────────────────────────────────────────────────────── */}
      {/* SIDEBAR                                                      */}
      {/* ──────────────────────────────────────────────────────────── */}
      <aside style={{
        width: 250,
        background: "#09090b",
        borderRight: "1px solid rgba(255,255,255,0.05)",
        display: "flex",
        flexDirection: "column",
        padding: 0,
        flexShrink: 0
      }}>
        <div style={{ padding: "32px 24px 24px", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
          <div style={{ fontSize: 22, fontWeight: 900, color: "#fff", letterSpacing: "-1px", display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 32, height: 32, background: "linear-gradient(to tr, #2563eb, #6366f1)", borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>⚡</div>
            InteliCore
          </div>
          <div style={{ fontSize: 10, color: "#52525b", marginTop: 4, letterSpacing: "2px", textTransform: "uppercase", fontWeight: 700 }}>Workspace</div>
        </div>

        <nav style={{ flex: 1, padding: "24px 16px", overflowY: "auto" }}>
          <Link href={`/dashboard/${userRole.toLowerCase()}`} style={{ textDecoration: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 12, marginBottom: 8, fontSize: 14, color: "#71717a", transition: "all 0.2s" }}
              onMouseEnter={(e: any) => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.color = "#fff"; }}
              onMouseLeave={(e: any) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#71717a"; }}>
              🏠 Dashboard
            </div>
          </Link>

          {['Admin', 'SuperAdmin', 'HR'].includes(userRole) && (
            <>
              <div style={{ fontSize: 10, color: "#3f3f46", fontWeight: 800, letterSpacing: "1.5px", textTransform: "uppercase", padding: "0 16px", marginBottom: 12, marginTop: 24 }}>System Intelligence</div>
              
              <Link href="/ai" style={{ textDecoration: "none" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 12, marginBottom: 4, fontSize: 14, color: "#71717a", transition: "all 0.2s" }}
                  onMouseEnter={(e: any) => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.color = "#fff"; }}
                  onMouseLeave={(e: any) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#71717a"; }}>
                  <span>🧠</span> AI Insights
                </div>
              </Link>
            </>
          )}

          <Link href="/communication/announcements" style={{ textDecoration: "none" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 12, marginBottom: 4, fontSize: 14, color: "#71717a", transition: "all 0.2s" }}
              onMouseEnter={(e: any) => { e.currentTarget.style.background = "rgba(255,255,255,0.03)"; e.currentTarget.style.color = "#fff"; }}
              onMouseLeave={(e: any) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#71717a"; }}>
              <span>📢</span> Notice Board
            </div>
          </Link>

          <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", borderRadius: 12, marginBottom: 4, fontSize: 14, color: "#fff", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.05)" }}>
            <span>💬</span> Chat Room
          </div>
        </nav>

        <div style={{ padding: "24px", borderTop: "1px solid rgba(255,255,255,0.03)" }}>
          <div style={{ padding: "12px", background: "rgba(255,255,255,0.02)", borderRadius: 16, border: "1px solid rgba(255,255,255,0.05)" }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#fff" }}>{userName}</div>
            <div style={{ fontSize: 11, color: "#52525b", marginTop: 2 }}>{userRole}</div>
          </div>
        </div>
      </aside>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* CHAT CHANNELS PANEL (MIDDLE LEFT)                           */}
      {/* ──────────────────────────────────────────────────────────── */}
      <div style={{
        width: 300,
        background: "#0b0c10",
        borderRight: "1px solid rgba(255,255,255,0.04)",
        display: "flex",
        flexDirection: "column"
      }}>
        {/* Panel Header */}
        <div style={{ padding: "24px 20px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.03)" }}>
          <h2 style={{ fontSize: 16, fontWeight: 800, margin: 0, color: "#fff" }}>Conversations</h2>
          {(userRole === "Admin" || userRole === "SuperAdmin") && (
            <button
              onClick={() => setShowNewRoomModal(true)}
              style={{
                width: 28, height: 28, borderRadius: "50%", background: "#6366f1", border: "none",
                color: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                transition: "transform 0.2s"
              }}
              onMouseEnter={(e: any) => e.currentTarget.style.transform = "scale(1.05)"}
              onMouseLeave={(e: any) => e.currentTarget.style.transform = "scale(1)"}
            >
              <Plus size={16} />
            </button>
          )}
        </div>

        {/* Directory Search */}
        <div style={{ padding: "16px 20px" }}>
          <div style={{ position: "relative" }}>
            <Search size={14} style={{ position: "absolute", left: 12, top: 12, color: "#52525b" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e: any) => setSearchQuery(e.target.value)}
              placeholder="Search chat rooms..."
              style={{
                width: "100%", background: "rgba(255,255,255,0.02)", color: "#fff",
                border: "1px solid rgba(255,255,255,0.05)", borderRadius: 10, padding: "10px 10px 10px 36px",
                fontSize: 12, outline: "none"
              }}
            />
          </div>
        </div>

        {/* Channels & DMs List */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 10px 20px" }}>
          
          {loadingRooms ? (
            <div style={{ padding: 20, fontSize: 13, color: "#71717a", textAlign: "center" }}>Loading workspace chat...</div>
          ) : filteredRooms.length === 0 ? (
            <div style={{ padding: 20, fontSize: 13, color: "#52525b", textAlign: "center" }}>No active chats found.</div>
          ) : (
            <div>
              {/* Channels Section */}
              <div style={{ margin: "16px 10px 6px", fontSize: 10, color: "#52525b", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px" }}>
                Channels
              </div>
              {filteredRooms.filter((r: any) => r.room_type === "channel").map((room: any) => {
                const isActive = room.id === activeRoomId;
                return (
                  <div
                    key={room.id}
                    onClick={() => setActiveRoomId(room.id)}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "10px 14px", borderRadius: 8, cursor: "pointer", marginBottom: 2,
                      background: isActive ? "rgba(99,102,241,0.12)" : "transparent",
                      color: isActive ? "#818cf8" : "#94a3b8",
                      fontWeight: isActive ? 600 : 400,
                      transition: "all 0.15s"
                    }}
                    onMouseEnter={(e: any) => { if(!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.02)"; }}
                    onMouseLeave={(e: any) => { if(!isActive) e.currentTarget.style.background = "transparent"; }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, overflow: "hidden" }}>
                      <Hash size={16} style={{ color: isActive ? "#818cf8" : "#52525b", flexShrink: 0 }} />
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{room.name}</span>
                    </div>
                    {room.unread_count > 0 && (
                      <span style={{ fontSize: 9, padding: "2px 6px", borderRadius: 10, background: "#6366f1", color: "#fff", fontWeight: 800 }}>
                        {room.unread_count}
                      </span>
                    )}
                  </div>
                );
              })}

              {/* Direct Messages Section */}
              <div style={{ margin: "24px 10px 6px", fontSize: 10, color: "#52525b", fontWeight: 800, textTransform: "uppercase", letterSpacing: "1px" }}>
                Direct Messages
              </div>
              {filteredRooms.filter((r: any) => r.room_type === "direct").map((room: any) => {
                const isActive = room.id === activeRoomId;
                return (
                  <div
                    key={room.id}
                    onClick={() => setActiveRoomId(room.id)}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "10px 14px", borderRadius: 8, cursor: "pointer", marginBottom: 2,
                      background: isActive ? "rgba(99,102,241,0.12)" : "transparent",
                      color: isActive ? "#818cf8" : "#94a3b8",
                      fontWeight: isActive ? 600 : 400,
                      transition: "all 0.15s"
                    }}
                    onMouseEnter={(e: any) => { if(!isActive) e.currentTarget.style.background = "rgba(255,255,255,0.02)"; }}
                    onMouseLeave={(e: any) => { if(!isActive) e.currentTarget.style.background = "transparent"; }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 10, overflow: "hidden" }}>
                      <div style={{
                        width: 20, height: 20, borderRadius: "50%", background: "#1f2937",
                        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, flexShrink: 0
                      }}>
                        {room.name.charAt(0)}
                      </div>
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{room.name}</span>
                    </div>
                    {room.unread_count > 0 && (
                      <span style={{ fontSize: 9, padding: "2px 6px", borderRadius: 10, background: "#6366f1", color: "#fff", fontWeight: 800 }}>
                        {room.unread_count}
                      </span>
                    )}
                  </div>
                );
              })}

            </div>
          )}

        </div>
      </div>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MAIN CHAT DISPLAY AREA (RIGHT PANEL)                        */}
      {/* ──────────────────────────────────────────────────────────── */}
      <main style={{ flex: 1, display: "flex", flexDirection: "column", height: "100vh", background: "#050505" }}>
        
        {activeRoom ? (
          <>
            {/* Active Header */}
            <div style={{
              padding: "20px 32px", borderBottom: "1px solid rgba(255,255,255,0.03)", background: "#09090b",
              display: "flex", justifyContent: "space-between", alignItems: "center"
            }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontWeight: 800, fontSize: 16, color: "#fff" }}>
                    {activeRoom.room_type === "channel" ? `# ${activeRoom.name}` : activeRoom.name}
                  </span>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                    <Circle size={8} fill={wsStatus === "connected" ? "#10b981" : wsStatus === "connecting" ? "#f59e0b" : "#ef4444"} stroke="none" />
                    <span style={{ color: wsStatus === "connected" ? "#10b981" : wsStatus === "connecting" ? "#f59e0b" : "#ef4444" }}>
                      {wsStatus}
                    </span>
                  </div>
                </div>
                <div style={{ fontSize: 11, color: "#52525b", marginTop: 2 }}>
                  {activeRoom.room_type === "channel" ? "Department Channel" : "Direct Message Room"}
                </div>
              </div>
            </div>

            {/* Message Area */}
            <div style={{ flex: 1, overflowY: "auto", padding: "32px 40px", display: "flex", flexDirection: "column", gap: 20 }}>
              {loadingMessages ? (
                <div style={{ textAlign: "center", padding: 20, color: "#52525b" }}>Fetching message history...</div>
              ) : messages.length === 0 ? (
                <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#52525b" }}>
                  <MessageSquare size={48} style={{ opacity: 0.15, marginBottom: 12 }} />
                  <div style={{ fontSize: 14, fontWeight: 600 }}>This is the beginning of the conversation.</div>
                  <div style={{ fontSize: 12, marginTop: 4 }}>Say hello to start chatting!</div>
                </div>
              ) : (
                messages.map((msg: any) => {
                  const isOwn = msg.sender_id === currentUserId;
                  return (
                    <div key={msg.id} style={{
                      display: "flex", flexDirection: "column", alignSelf: isOwn ? "flex-end" : "flex-start",
                      maxWidth: "70%"
                    }}>
                      {/* Sender Info (Only if not own message) */}
                      {!isOwn && (
                        <span style={{ fontSize: 11, color: "#52525b", marginBottom: 4, fontWeight: 700, marginLeft: 12 }}>
                          {msg.sender_name}
                        </span>
                      )}
                      {/* Msg bubble */}
                      <div style={{
                        background: isOwn ? "linear-gradient(to tr, #2563eb, #6366f1)" : "rgba(255,255,255,0.02)",
                        border: isOwn ? "none" : "1px solid rgba(255,255,255,0.05)",
                        borderRadius: isOwn ? "16px 16px 2px 16px" : "16px 16px 16px 2px",
                        padding: "12px 18px", fontSize: 13, lineHeight: 1.5, color: "#fff",
                        boxShadow: "0 2px 10px rgba(0,0,0,0.15)"
                      }}>
                        {msg.content}
                      </div>
                      {/* Sent Time */}
                      <span style={{
                        fontSize: 9, color: "#475569", marginTop: 4, alignSelf: isOwn ? "flex-end" : "flex-start",
                        marginRight: isOwn ? 8 : 0, marginLeft: isOwn ? 0 : 8
                      }}>
                        {new Date(msg.sent_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messageEndRef} />
            </div>

            {/* Input Composer Block */}
            <div style={{ padding: "24px 32px", borderTop: "1px solid rgba(255,255,255,0.03)", background: "#09090b" }}>
              <form onSubmit={handleSendMessage} style={{ display: "flex", gap: 12 }}>
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e: any) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  style={{
                    flex: 1, background: "rgba(255,255,255,0.02)", color: "#fff",
                    border: "1px solid rgba(255,255,255,0.05)", borderRadius: 12, padding: "14px 20px",
                    fontSize: 13, outline: "none"
                  }}
                />
                <button
                  type="submit"
                  disabled={!newMessage.trim()}
                  style={{
                    padding: "0 24px", borderRadius: 12, background: "#6366f1", border: "none",
                    color: "white", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                    opacity: newMessage.trim() ? 1 : 0.5, transition: "all 0.2s"
                  }}
                >
                  <Send size={16} />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#52525b" }}>
            <MessageSquare size={64} style={{ opacity: 0.15, marginBottom: 16 }} />
            <h3 style={{ color: "#fff", margin: 0 }}>Start a conversation</h3>
            <p style={{ fontSize: 13, marginTop: 6, maxWidth: 300, textAlign: "center", lineHeight: 1.5 }}>
              Select an active channel from the sidebar or click the "+" button to start a new chat.
            </p>
          </div>
        )}

      </main>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* COMPOSE MODAL (NEW ROOM)                                    */}
      {/* ──────────────────────────────────────────────────────────── */}
      {showNewRoomModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }}>
          <div style={{ background: "#0b0c10", padding: 32, borderRadius: 20, width: "100%", maxWidth: 450, border: "1px solid rgba(255,255,255,0.08)" }}>
            <h2 style={{ fontSize: 18, fontWeight: 800, marginBottom: 24, color: "#fff" }}>New Conversation</h2>
            
            <form onSubmit={handleCreateRoom}>
              {/* Type selector */}
              <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
                <button
                  type="button"
                  onClick={() => setNewRoomData((prev: any) => ({ ...prev, room_type: "direct" }))}
                  style={{
                    flex: 1, padding: 12, borderRadius: 10, border: "1px solid #334155",
                    background: newRoomData.room_type === "direct" ? "#6366f1" : "transparent",
                    color: "#fff", fontWeight: 600, cursor: "pointer"
                  }}
                >
                  Direct Message
                </button>
                <button
                  type="button"
                  onClick={() => setNewRoomData((prev: any) => ({ ...prev, room_type: "channel" }))}
                  style={{
                    flex: 1, padding: 12, borderRadius: 10, border: "1px solid #334155",
                    background: newRoomData.room_type === "channel" ? "#6366f1" : "transparent",
                    color: "#fff", fontWeight: 600, cursor: "pointer"
                  }}
                >
                  Group Channel
                </button>
              </div>

              {/* Direct Message selection */}
              {newRoomData.room_type === "direct" ? (
                <div style={{ marginBottom: 24 }}>
                  <label style={{ display: "block", marginBottom: 8, fontSize: 12, color: "#94a3b8", fontWeight: 600 }}>Select Employee</label>
                  <select
                    required
                    value={newRoomData.recipient_id}
                    onChange={(e: any) => setNewRoomData((prev: any) => ({ ...prev, recipient_id: parseInt(e.target.value, 10) }))}
                    style={{ width: "100%", padding: 12, borderRadius: 10, background: "#1f2937", border: "1px solid #334155", color: "white", outline: "none" }}
                  >
                    <option value={0}>Select recipient...</option>
                    {employees.map((e: any) => (
                      e.user && e.user.id !== currentUserId && (
                        <option key={e.id} value={e.user.id}>
                          {e.name} ({e.designation})
                        </option>
                      )
                    ))}
                  </select>
                </div>
              ) : (
                /* Group Channel setup */
                <>
                  <div style={{ marginBottom: 16 }}>
                    <label style={{ display: "block", marginBottom: 8, fontSize: 12, color: "#94a3b8", fontWeight: 600 }}>Channel Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. general, tech-team"
                      value={newRoomData.name}
                      onChange={(e: any) => setNewRoomData((prev: any) => ({ ...prev, name: e.target.value }))}
                      style={{ width: "100%", padding: 12, borderRadius: 10, background: "#1f2937", border: "1px solid #334155", color: "white", outline: "none" }}
                    />
                  </div>

                  <div style={{ marginBottom: 24 }}>
                    <label style={{ display: "block", marginBottom: 8, fontSize: 12, color: "#94a3b8", fontWeight: 600 }}>Link to Department (Optional)</label>
                    <select
                      value={newRoomData.department_id}
                      onChange={(e: any) => setNewRoomData((prev: any) => ({ ...prev, department_id: parseInt(e.target.value, 10) }))}
                      style={{ width: "100%", padding: 12, borderRadius: 10, background: "#1f2937", border: "1px solid #334155", color: "white", outline: "none" }}
                    >
                      <option value={0}>All Departments (Company Wide)</option>
                      {departments.map((d: any) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {/* Action buttons */}
              <div style={{ display: "flex", gap: 12 }}>
                <button
                  type="button"
                  onClick={() => setShowNewRoomModal(false)}
                  style={{ flex: 1, padding: 12, borderRadius: 10, background: "transparent", border: "1px solid #334155", color: "#94a3b8", cursor: "pointer" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  style={{ flex: 1, padding: 12, borderRadius: 10, background: "#6366f1", border: "none", color: "white", fontWeight: 600, cursor: "pointer" }}
                >
                  Start Chat
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
