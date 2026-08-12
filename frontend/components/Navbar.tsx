"use client";

import { useEffect, useState } from 'react';
import { notifyApi, Notification } from '@/lib/notifyApi';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function Navbar({ name }: { name: string }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationsPath, setNotificationsPath] = useState('/dashboard/employee/notifications');
  const router = useRouter();

  useEffect(() => {
    fetchNotifications();

    const role = localStorage.getItem('role')?.toLowerCase() || 'employee';
    setNotificationsPath(`/dashboard/${role}/notifications`);

    const userId = localStorage.getItem('userId');
    let socket: WebSocket | null = null;

    if (userId) {
      socket = new WebSocket(notifyApi.getWebSocketUrl(parseInt(userId)));
      socket.onmessage = (event) => {
        fetchNotifications();
      };
    }

    const intervalId = window.setInterval(fetchNotifications, 15000);
    const onFocus = () => fetchNotifications();
    window.addEventListener('focus', onFocus);

    return () => {
      if (socket) socket.close();
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const fetchNotifications = async () => {
    try {
      const data = await notifyApi.getNotifications(5);
      setNotifications(data);
      setUnreadCount(data.filter((n: any) => !n.is_read).length);
    } catch (error) {
      console.error('Failed to fetch notifications', error);
    }
  };

  const markRead = async (id: number) => {
    await notifyApi.markRead(id);
    fetchNotifications();
  };

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.is_read) {
      await markRead(notification.id);
    }
    if (notification.link) {
      setShowDropdown(false);
      router.push(notification.link);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    router.push('/');
  };

  return (
    <>
      <div style={{ 
        display: 'flex', 
        justifyContent: 'flex-end', 
        alignItems: 'center', 
        padding: '0 24px', 
        height: 64, 
        background: 'rgba(15, 17, 23, 0.8)', 
        backdropFilter: 'blur(8px)',
        borderBottom: '1px solid rgba(99,102,241,0.1)',
        position: 'sticky',
        top: 0,
        zIndex: 50
      }}>
        <div style={{ position: 'relative', marginRight: 24 }}>
          <button 
            onClick={() => setShowDropdown(!showDropdown)}
            style={{ background: 'transparent', border: 'none', fontSize: 20, cursor: 'pointer', position: 'relative' }}
          >
            🔔
            {unreadCount > 0 && (
              <span style={{ 
                position: 'absolute', top: -4, right: -4, background: '#ef4444', color: 'white', 
                fontSize: 10, borderRadius: '50%', padding: '2px 5px', fontWeight: 700 
              }}>
                {unreadCount}
              </span>
            )}
          </button>

          {showDropdown && (
            <div style={{ 
              position: 'absolute', top: 40, right: 0, width: 320, background: '#1e293b', 
              borderRadius: 12, border: '1px solid #334155', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
              overflow: 'hidden', padding: '8px 0'
            }}>
              <div style={{ padding: '8px 16px', borderBottom: '1px solid #334155', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>Notifications</span>
                <button 
                  onClick={async () => { await notifyApi.markAllRead(); fetchNotifications(); }}
                  style={{ background: 'transparent', border: 'none', color: '#818cf8', fontSize: 11, cursor: 'pointer' }}
                >
                  Mark all read
                </button>
              </div>
              
              <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                {notifications.length === 0 ? (
                  <div style={{ padding: 20, textAlign: 'center', color: '#64748b', fontSize: 12 }}>No new notifications</div>
                ) : (
                  notifications.map(n => (
                    <div 
                      key={n.id} 
                      onClick={() => { void handleNotificationClick(n); }}
                      style={{ 
                        padding: '12px 16px', borderBottom: '1px solid #1f2937', cursor: 'pointer',
                        background: n.is_read ? 'transparent' : 'rgba(99,102,241,0.05)'
                      }}
                    >
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 2 }}>{n.title}</div>
                      <div style={{ fontSize: 12, color: '#94a3b8' }}>{n.message}</div>
                      <div style={{ fontSize: 10, color: '#475569', marginTop: 4 }}>
                        {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  ))
                )}
              </div>
              
              <div style={{ padding: '8px 16px', textAlign: 'center' }}>
                 <Link href={notificationsPath} style={{ fontSize: 11, color: '#818cf8', textDecoration: 'none' }}>View all notifications</Link>
              </div>
            </div>
          )}
        </div>

        <div style={{ position: 'relative' }}>
          <div 
            onClick={() => setShowProfileDropdown(!showProfileDropdown)}
            style={{ display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer', padding: '4px 8px', borderRadius: 8, transition: 'background 0.2s' }}
            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'}
            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
          >
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{name}</div>
              <div style={{ fontSize: 11, color: '#10b981', display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                Online
              </div>
            </div>
            <div style={{ width: 36, height: 36, background: 'linear-gradient(135deg, #6366f1, #818cf8)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 14, color: '#fff', boxShadow: '0 4px 12px rgba(99, 102, 241, 0.2)' }}>
              {name ? name[0].toUpperCase() : 'U'}
            </div>
          </div>

          {showProfileDropdown && (
            <div style={{ 
              position: 'absolute', top: 48, right: 0, width: 200, background: '#0f0f13', 
              borderRadius: 16, border: '1px solid rgba(255, 255, 255, 0.08)', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.7), 0 0 16px rgba(255,255,255,0.02)',
              overflow: 'hidden', padding: '8px 0', zIndex: 100
            }}>
              <div style={{ padding: '12px 16px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#fff' }}>{name}</div>
                <div style={{ fontSize: 11, color: '#71717a', marginTop: 2 }}>{localStorage.getItem('role') || 'User'}</div>
              </div>
              
              <Link 
                href="/dashboard/employee/profile" 
                onClick={() => setShowProfileDropdown(false)}
                style={{ display: 'block', padding: '10px 16px', fontSize: 13, color: '#e2e8f0', textDecoration: 'none', transition: 'background 0.2s' }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                👤 My Profile
              </Link>
              
              <div style={{ height: '1px', background: 'rgba(255,255,255,0.05)', margin: '4px 0' }} />
              
              <button 
                onClick={() => {
                  setShowProfileDropdown(false);
                  setShowLogoutModal(true);
                }}
                style={{ width: '100%', textAlign: 'left', background: 'transparent', border: 'none', padding: '10px 16px', fontSize: 13, color: '#f87171', cursor: 'pointer', transition: 'background 0.2s', fontWeight: 600 }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(239,68,68,0.08)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                🚪 Sign Out
              </button>
            </div>
          )}
        </div>
      </div>

      {showLogoutModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: '#0f0f13', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 24, width: '100%', maxWidth: 400, overflow: 'hidden', padding: 32, textAlign: 'center', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7), 0 0 40px rgba(239,68,68,0.1)' }}>
            <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239,68,68,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', border: '1px solid rgba(239,68,68,0.2)' }}>
              🚪
            </div>
            <h3 style={{ fontSize: 20, fontWeight: 900, color: '#fff', margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Sign Out</h3>
            <p style={{ color: '#a1a1aa', fontSize: 14, margin: '0 0 24px', lineHeight: '1.5' }}>
              Are you sure you want to securely log out of InteliCore? You will need to re-enter your credentials to access your workspace.
            </p>
            
            <div style={{ display: 'flex', gap: 12 }}>
              <button 
                onClick={() => setShowLogoutModal(false)}
                style={{ flex: 1, padding: '12px', borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', color: '#a1a1aa', fontWeight: 700, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button 
                onClick={handleLogout}
                style={{ flex: 1, padding: '12px', borderRadius: 12, background: '#ef4444', border: 'none', color: 'white', fontWeight: 700, cursor: 'pointer' }}
              >
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
