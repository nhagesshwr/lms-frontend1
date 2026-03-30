/**
 * Navbar.jsx — Standalone top navigation bar.
 * - Real-time notifications via WebSocket (ws://.../notifications/ws/{token})
 * - Polls notificationsAPI on mount then receives WS push events
 * - Notification bell badge auto-increments on new push
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiBell, FiUser, FiLogOut, FiMessageSquare, FiAward, FiVideo, FiInfo, FiCompass, FiCheckCircle } from 'react-icons/fi';
import { authAPI, getUser, getToken, notificationsAPI } from '../lib/api';

const WS_BASE = typeof window !== 'undefined'
  ? (window.location.hostname === 'localhost' ? 'ws://127.0.0.1:8000' : 'wss://lms-backend-production-e985.up.railway.app')
  : 'wss://lms-backend-production-e985.up.railway.app';

// Close dropdown when clicking outside
function useOutsideClick(ref, handler) {
  useEffect(() => {
    function listener(e) {
      if (!ref.current || ref.current.contains(e.target)) return;
      handler();
    }
    document.addEventListener('mousedown', listener);
    return () => document.removeEventListener('mousedown', listener);
  }, [ref, handler]);
}

function UserInitials(name = '') {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
}

const TYPE_ICON = {
  message:     <FiMessageSquare size={14} />,
  certificate: <FiAward size={14} />,
  live_class:  <FiVideo size={14} />,
  enrollment:  <FiInfo size={14} />,
};

const TYPE_COLOR = {
  message:     '#6366f1',
  certificate: '#f59e0b',
  live_class:  '#10b981',
  enrollment:  '#3b82f6',
};

export function Navbar({ title, subtitle, actions }) {
  const router = useRouter();

  const [notifs,     setNotifs]     = useState([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUser,   setShowUser]   = useState(false);
  const [userName,   setUserName]   = useState('');
  const [userInits,  setUserInits]  = useState('');
  const [user,       setUser_]      = useState(null);
  const [scrolled,   setScrolled]   = useState(false);

  const notifRef = useRef(null);
  const userRef  = useRef(null);
  const wsRef    = useRef(null);
  const pingRef  = useRef(null);

  useOutsideClick(notifRef, () => setShowNotifs(false));
  useOutsideClick(userRef,  () => setShowUser(false));

  const loadNotifs = useCallback(() => {
    notificationsAPI.getAll().then(data => { if (Array.isArray(data)) setNotifs(data); }).catch(() => {});
  }, []);

  useEffect(() => {
    const u = getUser();
    setUser_(u);
    setUserName(u?.name?.split(' ')[0] || '');
    setUserInits(UserInitials(u?.name || ''));

    // Scroll listener for navbar glass effect
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });

    // Initial fetch — only once on mount
    loadNotifs();

    // Poll every 5 minutes instead of every 60 seconds
    const pollInterval = setInterval(loadNotifs, 5 * 60 * 1000);

    const token = getToken();
    let destroyed = false;
    let reconnectTimer = null;
    let wsFailCount = 0;
    const MAX_WS_FAILS = 3; // stop trying after 3 consecutive failures

    if (token) {
      const wsUrl = `${WS_BASE}/notifications/ws?token=${token}`;

      const connect = () => {
        if (destroyed || wsFailCount >= MAX_WS_FAILS) return;
        if (wsRef.current && wsRef.current.readyState < 2) {
          wsRef.current.onclose = null;
          wsRef.current.close();
        }
        if (pingRef.current) clearInterval(pingRef.current);

        const socket = new WebSocket(wsUrl);
        wsRef.current = socket;

        socket.onopen = () => { wsFailCount = 0; }; // reset on success

        socket.onmessage = (event) => {
          try {
            const payload = JSON.parse(event.data);
            // Only refresh on explicit server push, not on every close
            if (payload.type === 'refresh_notifications') { loadNotifs(); return; }
            setNotifs(prev => prev.find(n => n.id === payload.id) ? prev : [payload, ...prev]);
          } catch {}
        };

        socket.onclose = () => {
          if (destroyed) return;
          wsFailCount++;
          if (wsFailCount < MAX_WS_FAILS) {
            // Exponential backoff: 5s, 10s, 20s
            const delay = Math.min(5000 * Math.pow(2, wsFailCount - 1), 30000);
            reconnectTimer = setTimeout(connect, delay);
          }
          // Do NOT call loadNotifs() here — that was causing the spam
        };

        pingRef.current = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) socket.send('ping');
        }, 30000);
      };

      connect();
    }

    return () => {
      destroyed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) { wsRef.current.onclose = null; wsRef.current.close(); }
      if (pingRef.current) clearInterval(pingRef.current);
      clearInterval(pollInterval);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const unread = notifs.filter(n => !n.read).length;

  const handleMarkAllRead = () => {
    setNotifs(prev => prev.map(n => ({ ...n, read: true })));
  };

  const handleLogout = () => {
    authAPI.logout();
    router.push('/login');
  };

  return (
    <header className={`navbar${scrolled ? ' scrolled' : ''}`}>
      {/* ── Left: intentionally empty — page names live in the content area ── */}
      <div className="navbar-left" />

      {/* ── Right: actions + explore + bell + user ── */}
      <div className="navbar-right">
        {actions && <div className="navbar-actions">{actions}</div>}

        {/* Explore link — only for employees */}
        {user?.role === 'employee' && (
          <Link href="/employee/explore" className="nav-explore-btn" title="Explore Courses">
            <FiCompass size={18} />
            <span>Explore</span>
          </Link>
        )}

        {/* Notifications */}
        <div className="nav-notif-wrap" ref={notifRef}>
          <button
            className={`nav-notif-btn ${showNotifs ? 'active' : ''}`}
            onClick={() => {
              const opening = !showNotifs;
              setShowNotifs(v => !v);
              // Auto-mark all as read when opening — Jakob's Law: expected behavior
              if (opening && unread > 0) {
                setTimeout(() => setNotifs(prev => prev.map(n => ({ ...n, read: true }))), 1500);
              }
            }}
            title="Notifications"
            aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
          >
            <FiBell size={18} />
            {unread > 0 && <span className="nav-notif-badge">{unread > 9 ? '9+' : unread}</span>}
          </button>

          {showNotifs && (
            <div className="nav-notif-dropdown">
              <div className="nav-notif-header">
                <span className="nav-notif-title">Notifications</span>
                {unread > 0 && (
                  <span className="nav-notif-count">{unread} new</span>
                )}
              </div>
              <div className="nav-notif-list">
                {notifs.length === 0 ? (
                  <div className="nav-notif-empty"><FiCheckCircle size={14} style={{ marginRight: 6, verticalAlign: 'middle', color: 'var(--emerald)' }} />You're all caught up</div>
                ) : notifs.map(n => (
                  <div 
                    key={n.id} 
                    className={`nav-notif-item ${!n.read ? 'unread' : ''}`}
                    onClick={() => {
                      if (n.type === 'message' && n.userId) {
                        window.dispatchEvent(new CustomEvent('open_chat_thread', { detail: { userId: n.userId } }));
                        setShowNotifs(false);
                      }
                    }}
                    style={{ cursor: n.type === 'message' ? 'pointer' : 'default' }}
                  >
                    <div
                      className="nav-notif-dot"
                      style={{
                        background: n.read ? 'transparent' : (TYPE_COLOR[n.type] || 'var(--brand)'),
                        width: 8, height: 8, borderRadius: '50%', flexShrink: 0, marginTop: 5
                      }}
                    />
                    <div className="nav-notif-content">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ color: TYPE_COLOR[n.type] || 'var(--brand)' }}>
                          {n.icon || TYPE_ICON[n.type] || <FiBell size={14} />}
                        </span>
                        <div className="nav-notif-msg">{n.message}</div>
                      </div>
                      <div className="nav-notif-time">{n.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User chip */}
        <div className="nav-user-wrap" ref={userRef}>
          <button
            className={`nav-user-chip ${showUser ? 'active' : ''}`}
            onClick={() => setShowUser(v => !v)}
            aria-label={`Account menu for ${userName}`}
          >
            <div className="nav-user-avatar">{userInits}</div>
            <span className="nav-user-name">{userName}</span>
          </button>

          {showUser && (
            <div className="nav-user-dropdown">
              <Link href="/profile" className="nav-user-item" onClick={() => setShowUser(false)}>
                <FiUser size={14} />
                <span>My Account</span>
              </Link>
              <div className="nav-user-divider" />
              <button className="nav-user-item danger" onClick={handleLogout}>
                <FiLogOut size={14} />
                <span>Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Navbar;
