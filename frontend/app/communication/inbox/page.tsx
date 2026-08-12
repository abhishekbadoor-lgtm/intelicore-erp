"use client";

import { useEffect, useState } from 'react';
import { commApi } from '@/lib/commApi';
import { getEmployees } from '@/lib/hrApi';
import Navbar from '@/components/Navbar';

export default function InboxPage() {
  const [messages, setMessages] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCompose, setShowCompose] = useState(false);
  const [newMessage, setNewMessage] = useState({ recipient_id: 0, content: '' });
  const [userName, setUserName] = useState('User');
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  useEffect(() => {
    const storedName = localStorage.getItem('name') || 'User';
    const storedId = localStorage.getItem('userId');
    setUserName(storedName);
    if (storedId) setCurrentUserId(parseInt(storedId));
    
    fetchMessages();
    fetchUsers();
  }, []);

  const fetchMessages = async () => {
    try {
      const data = await commApi.getMessages();
      setMessages(data);
    } catch (error) {
      console.error('Failed to fetch messages', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      // Reusing employee list for messaging recipients
      const data = await getEmployees();
      setUsers(data);
    } catch (error) {
      console.error('Failed to fetch users', error);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newMessage.recipient_id === 0 || !newMessage.content.trim()) return;
    
    try {
      await commApi.sendMessage(newMessage);
      setShowCompose(false);
      setNewMessage({ recipient_id: 0, content: '' });
      fetchMessages();
    } catch (error) {
      console.error('Failed to send message', error);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0f1117', color: '#e2e8f0', fontFamily: 'Inter, sans-serif' }}>
      <Navbar name={userName} />
      
      <div style={{ padding: 40, maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700, marginBottom: 8 }}>Internal Inbox</h1>
            <p style={{ color: '#94a3b8' }}>Secure peer-to-peer messaging</p>
          </div>
          <button 
            onClick={() => setShowCompose(true)}
            style={{ padding: '12px 24px', borderRadius: 8, background: '#6366f1', color: 'white', border: 'none', fontWeight: 600, cursor: 'pointer' }}
          >
            + Compose Message
          </button>
        </div>

        {loading ? (
          <div style={{ color: '#94a3b8' }}>Loading inbox...</div>
        ) : (
          <div style={{ background: '#111827', borderRadius: 16, border: '1px solid #1f2937', overflow: 'hidden' }}>
            {messages.length === 0 ? (
              <div style={{ padding: 60, textAlign: 'center', color: '#64748b' }}>
                <div style={{ fontSize: 40, marginBottom: 16 }}>📩</div>
                <div>Your inbox is empty. Start a conversation!</div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {messages.map((msg) => {
                  const isSent = msg.sender_id === currentUserId;
                  const otherUser = isSent ? msg.recipient : msg.sender;
                  return (
                    <div key={msg.id} style={{ 
                      padding: '20px 24px', 
                      borderBottom: '1px solid #1f2937',
                      display: 'flex',
                      gap: 16,
                      background: (!isSent && !msg.is_read) ? 'rgba(99,102,241,0.05)' : 'transparent'
                    }}>
                      <div style={{ 
                        width: 44, height: 44, borderRadius: '50%', background: '#334155', 
                        display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0
                      }}>
                        {otherUser?.name[0]}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <span style={{ fontWeight: 600, color: isSent ? '#818cf8' : '#e2e8f0' }}>
                            {isSent ? `To: ${otherUser?.name}` : otherUser?.name}
                            {!isSent && !msg.is_read && <span style={{ marginLeft: 8, fontSize: 8, verticalAlign: 'middle', color: '#6366f1' }}>●</span>}
                          </span>
                          <span style={{ fontSize: 11, color: '#475569' }}>
                            {new Date(msg.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: 13, color: '#94a3b8', lineHeight: 1.5 }}>{msg.content}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {showCompose && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100 }}>
          <div style={{ background: '#1e293b', padding: 32, borderRadius: 16, width: '100%', maxWidth: 450, border: '1px solid rgba(99,102,241,0.3)' }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 24 }}>Compose Message</h2>
            <form onSubmit={handleSend}>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 14, color: '#94a3b8' }}>Recipient</label>
                <select 
                  required 
                  value={newMessage.recipient_id} 
                  onChange={(e) => setNewMessage({ ...newMessage, recipient_id: parseInt(e.target.value) })}
                  style={{ width: '100%', padding: '12px', borderRadius: 8, background: '#0f172a', border: '1px solid #334155', color: 'white' }}
                >
                  <option value={0}>Select Employee</option>
                  {users.map(u => (
                    u.user_id !== currentUserId && <option key={u.id} value={u.user_id}>{u.user?.name} ({u.designation})</option>
                  ))}
                </select>
              </div>
              <div style={{ marginBottom: 24 }}>
                <label style={{ display: 'block', marginBottom: 8, fontSize: 14, color: '#94a3b8' }}>Message</label>
                <textarea 
                  required 
                  rows={4} 
                  value={newMessage.content} 
                  onChange={(e) => setNewMessage({ ...newMessage, content: e.target.value })}
                  placeholder="Type your message here..."
                  style={{ width: '100%', padding: '12px', borderRadius: 8, background: '#0f172a', border: '1px solid #334155', color: 'white', resize: 'none' }} 
                />
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <button type="button" onClick={() => setShowCompose(false)} style={{ flex: 1, padding: '12px', borderRadius: 8, background: 'transparent', border: '1px solid #334155', color: '#94a3b8' }}>Cancel</button>
                <button type="submit" style={{ flex: 1, padding: '12px', borderRadius: 8, background: '#6366f1', border: 'none', color: 'white', fontWeight: 600 }}>Send Message</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
