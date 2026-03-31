import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useRouter } from 'next/router';
import {
  FiMessageCircle, FiX, FiMinus, FiSearch, FiSend,
  FiChevronDown, FiAlertCircle, FiRefreshCw
} from 'react-icons/fi';
import { getToken, getUser, employeesAPI, messagesAPI, API_BASE } from '../lib/api';

export function FloatingChat() {
  const router = useRouter();
  const [isOpen, setIsOpen]           = useState(false);
  const [messages, setMessages]       = useState([]);
  const [users, setUsers]             = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [reply, setReply]             = useState('');
  const [search, setSearch]           = useState('');
  const [position, setPosition]       = useState({ x: 30, y: 30 });
  const [isDragging, setIsDragging]   = useState(false);
  const [loading, setLoading]         = useState(false);
  const [wsStatus, setWsStatus]       = useState('disconnected'); // 'connecting'|'connected'|'disconnected'
  const [currentUser, setCurrentUser] = useState(null);

  const ws                = useRef(null);
  const currentUserRef    = useRef(null);
  const scrollRef         = useRef(null);
  const searchDebounceRef = useRef(null);
  const reconnectTimer    = useRef(null);
  const reconnectCount    = useRef(0);
  const isOnLoginPage     = router.pathname === '/login' || router.pathname === '/register';

  // ── Load message history from REST API ──────────────────────────────────────
  const loadMessages = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    try {
      setLoading(true);
      const data = await messagesAPI.getAll();
      if (Array.isArray(data) && data.length > 0) {
        setMessages(data);
      }
    } catch {
      // silently ignore — WS will still work
    } finally {
      setLoading(false);
    }
  }, []);

  // ── WebSocket setup with auto-reconnect ─────────────────────────────────────
  const connectWS = useCallback(() => {
    const token = getToken();
    if (!token || isOnLoginPage) return;

    // Close existing socket if any
    if (ws.current && ws.current.readyState <= WebSocket.OPEN) {
      ws.current.onclose = null; // prevent reconnect loop
      ws.current.close();
    }

    const backendHttpUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://127.0.0.1:8000';
    const wsBase = backendHttpUrl.startsWith('https://')
      ? backendHttpUrl.replace('https://', 'wss://')
      : backendHttpUrl.replace('http://', 'ws://');

    setWsStatus('connecting');
    const socket = new WebSocket(`${wsBase}/messages/ws`);
    ws.current = socket;

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'auth', token }));
      setWsStatus('connected');
      reconnectCount.current = 0;
    };

    socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        // Normalise time field
        if (payload.sent_at && !payload.time) payload.time = payload.sent_at;
        setMessages(prev => {
          // Deduplicate by id
          if (prev.find(m => m.id === payload.id)) return prev;
          return [...prev, payload];
        });
      } catch {}
    };

    socket.onclose = () => {
      setWsStatus('disconnected');
      // Exponential backoff: 2s, 4s, 8s … max 30s
      const delay = Math.min(2000 * Math.pow(2, reconnectCount.current), 30000);
      reconnectCount.current += 1;
      reconnectTimer.current = setTimeout(connectWS, delay);
    };

    socket.onerror = () => {
      socket.close();
    };
  }, [isOnLoginPage]);

  // ── Initial setup ────────────────────────────────────────────────────────────
  useEffect(() => {
    const token = getToken();
    if (!token || isOnLoginPage) return;

    const user = getUser();
    currentUserRef.current = user;
    setCurrentUser(user);

    loadMessages();
    connectWS();

    return () => {
      clearTimeout(reconnectTimer.current);
      if (ws.current) {
        ws.current.onclose = null;
        if (ws.current.readyState <= WebSocket.OPEN) ws.current.close();
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnLoginPage]);

  // ── Group messages into per-contact threads ──────────────────────────────────
  const threads = useMemo(() => {
    const mapped = {};
    messages.forEach(m => {
      const otherId = m.is_mine ? m.receiver_id : m.sender_id;
      if (!mapped[otherId]) mapped[otherId] = { unread: 0, messages: [], lastTime: m.time };
      mapped[otherId].messages.push(m);
      if (new Date(m.time) > new Date(mapped[otherId].lastTime)) mapped[otherId].lastTime = m.time;
      if (!m.is_mine && m.unread) mapped[otherId].unread++;
    });
    return mapped;
  }, [messages]);

  // ── Contacts list (from threads + search results) ───────────────────────────
  const contacts = useMemo(() => {
    let result = [];

    Object.keys(threads).forEach(id => {
      let u = users.find(x => x.id === parseInt(id));
      if (!u && threads[id].messages.length > 0) {
        const any = threads[id].messages[0];
        const isMine = any.sender_id === currentUserRef.current?.id;
        u = {
          id: parseInt(id),
          name: isMine ? (any.to_name || 'Unknown') : (any.from_name || 'Unknown'),
          role: isMine ? (any.to_role  || 'User')    : (any.from_role  || 'User'),
        };
      }
      if (u) result.push({ ...u, thread: threads[id] });
    });

    if (search.trim()) {
      const s = search.toLowerCase();
      
      // Filter the existing threads based on the search
      result = result.filter(u => 
        (u.name && u.name.toLowerCase().includes(s)) || 
        (u.email && u.email.toLowerCase().includes(s)) ||
        (u.role && u.role.toLowerCase().includes(s))
      );

      // Add matching users from directory
      users.forEach(u => {
        if (u.id === currentUserRef.current?.id) return;
        if (!result.find(x => x.id === u.id) &&
            ((u.name && u.name.toLowerCase().includes(s)) || 
             (u.email && u.email.toLowerCase().includes(s)) ||
             (u.role && u.role.toLowerCase().includes(s)))) {
          result.push({ ...u, thread: { messages: [], unread: 0 } });
        }
      });
    }

    return result.sort((a, b) =>
      new Date(b.thread?.lastTime || 0) - new Date(a.thread?.lastTime || 0)
    );
  }, [users, threads, search]);

  // ── Lazy-load employee list only when searching ──────────────────────────────
  useEffect(() => {
    if (search.trim() && users.length === 0) {
      clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = setTimeout(() => {
        employeesAPI.getAll().then(setUsers).catch(() => {});
      }, 300);
    }
    return () => clearTimeout(searchDebounceRef.current);
  }, [search, users.length]);

  // ── Open thread from external events (e.g. "Message" button on profile) ─────
  useEffect(() => {
    const handleOpenThread = (e) => {
      const { userId } = e.detail;
      const u = users.find(x => x.id === userId);
      if (u) {
        setSelectedUser(u);
        setIsOpen(true);
        return;
      }
      const thread = threads[userId];
      if (thread && thread.messages.length > 0) {
        const any = thread.messages[0];
        const isMine = any.sender_id === currentUserRef.current?.id;
        setSelectedUser({
          id: userId,
          name: isMine ? any.to_name : any.from_name,
          role: isMine ? any.to_role  : any.from_role,
        });
        setIsOpen(true);
      } else {
        // Unknown user — fetch their info
        employeesAPI.getById(userId).then(emp => {
          if (emp) {
            setSelectedUser({ id: emp.id, name: emp.name, role: emp.role });
            setIsOpen(true);
          }
        }).catch(() => {});
      }
    };
    window.addEventListener('open_chat_thread', handleOpenThread);
    return () => window.removeEventListener('open_chat_thread', handleOpenThread);
  }, [users, threads]);

  // ── Mark thread as read when opened ─────────────────────────────────────────
  useEffect(() => {
    if (selectedUser && threads[selectedUser.id]?.unread > 0) {
      const timer = setTimeout(() => {
        fetch(`${API_BASE}/messages/read-thread/${selectedUser.id}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${getToken()}` },
        }).then(res => {
          if (res.ok) {
            setMessages(prev =>
              prev.map(m =>
                m.sender_id === selectedUser.id && !m.is_mine ? { ...m, unread: false } : m
              )
            );
          }
        }).catch(() => {});
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [selectedUser, threads]);

  // ── Auto-scroll to latest message ───────────────────────────────────────────
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedUser, messages]);

  // ── Drag logic ───────────────────────────────────────────────────────────────
  const handleMouseDown = (e) => {
    if (e.target.closest('.no-drag')) return;
    setIsDragging(true);
    const startX = e.clientX + position.x;
    const startY = e.clientY + position.y;

    const onMouseMove = (ev) => {
      setPosition({
        x: Math.max(0, startX - ev.clientX),
        y: Math.max(0, startY - ev.clientY),
      });
    };
    const onMouseUp = () => {
      setIsDragging(false);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  // ── Send message ─────────────────────────────────────────────────────────────
  const handleSend = async () => {
    const text = reply.trim();
    if (!text || !selectedUser) return;

    const optimistic = {
      id: `opt_${Date.now()}`,
      sender_id: currentUserRef.current?.id,
      receiver_id: selectedUser.id,
      is_mine: true,
      content: text,
      time: new Date().toISOString(),
      unread: false,
    };
    setMessages(prev => [...prev, optimistic]);
    setReply('');

    try {
      const res = await fetch(`${API_BASE}/messages/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ receiver_id: selectedUser.id, content: text }),
      });

      if (res.ok) {
        const saved = await res.json();
        const normalised = {
          ...saved,
          time: saved.time || saved.sent_at,
          is_mine: true,
        };
        setMessages(prev => prev.map(m => m.id === optimistic.id ? normalised : m));
      } else {
        setMessages(prev => prev.filter(m => m.id !== optimistic.id));
        setReply(text);
      }
    } catch {
      setMessages(prev => prev.filter(m => m.id !== optimistic.id));
      setReply(text);
    }
  };

  const totalUnread = Object.values(threads).reduce((acc, t) => acc + t.unread, 0);
  const currentThread = selectedUser ? (threads[selectedUser.id] || { messages: [], unread: 0 }) : null;

  if (!currentUser) return null;

  return (
    <div className="floating-chat-container" style={{
      position: 'fixed',
      bottom: position.y,
      right: position.x,
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-end',
      transition: isDragging ? 'none' : 'bottom 0.2s, right 0.2s',
      pointerEvents: 'none',
    }}>
      {isOpen && (
        <div className="chat-panel" style={{
          width: 380,
          height: 520,
          background: 'var(--bg-white)',
          borderRadius: 16,
          boxShadow: '0 20px 80px rgba(0,0,0,0.25), 0 0 1px rgba(0,0,0,0.1)',
          border: '1px solid var(--border)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          marginBottom: 16,
          animation: 'chatZoomIn 0.3s cubic-bezier(0.19, 1, 0.22, 1)',
          pointerEvents: 'auto',
        }}>

          {/* ── Header ── */}
          <div onMouseDown={handleMouseDown} style={{
            background: 'var(--brand)', color: '#fff', padding: '14px 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            cursor: isDragging ? 'grabbing' : 'grab', userSelect: 'none',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {selectedUser ? (
                <button
                  onClick={() => setSelectedUser(null)}
                  className="no-drag"
                  style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', padding: 4 }}
                >
                  <FiChevronDown style={{ transform: 'rotate(90deg)' }} size={18} />
                </button>
              ) : (
                <div style={{ background: 'rgba(255,255,255,0.2)', padding: 6, borderRadius: '50%', display: 'flex' }}>
                  <FiMessageCircle size={14} />
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontWeight: 800, fontSize: '0.85rem', letterSpacing: '0.01em' }}>
                  {selectedUser ? selectedUser.name : 'Messaging'}
                </span>
                {!selectedUser && (
                  <span style={{ fontSize: '0.65rem', opacity: 0.8, fontWeight: 500 }}>
                    {wsStatus === 'connected' ? 'Online' : wsStatus === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
                  </span>
                )}
              </div>
            </div>

            <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* WS status dot */}
              <div style={{
                width: 8, height: 8, borderRadius: '50%',
                background: wsStatus === 'connected' ? '#22c55e' : wsStatus === 'connecting' ? '#f59e0b' : '#ef4444',
                boxShadow: wsStatus === 'connected' ? '0 0 6px #22c55e' : 'none',
              }} />
              {wsStatus === 'disconnected' && (
                <button
                  className="no-drag"
                  onClick={() => { clearTimeout(reconnectTimer.current); reconnectCount.current = 0; connectWS(); }}
                  title="Reconnect"
                  style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', display: 'flex', opacity: 0.8 }}
                >
                  <FiRefreshCw size={14} />
                </button>
              )}
              <FiMinus style={{ cursor: 'pointer', opacity: 0.8 }} onClick={() => setIsOpen(false)} />
              <FiX style={{ cursor: 'pointer', opacity: 0.8 }} onClick={() => { setIsOpen(false); setSelectedUser(null); }} />
            </div>
          </div>

          {/* ── Body ── */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>

            {/* ── Thread view ── */}
            {selectedUser ? (
              <>
                <div style={{
                  padding: '8px 16px', borderBottom: '1px solid var(--border)',
                  background: 'rgba(99,102,241,0.03)',
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                    {selectedUser.role}
                  </span>
                </div>

                <div style={{
                  flex: 1, padding: '16px', overflowY: 'auto',
                  display: 'flex', flexDirection: 'column', gap: 12,
                }}>
                  {loading && currentThread.messages.length === 0 && (
                    <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-dim)' }}>
                      <div className="spinner-sm" style={{ margin: '0 auto 8px' }} />
                      <p style={{ fontSize: '0.8rem' }}>Loading messages…</p>
                    </div>
                  )}

                  {!loading && currentThread.messages.length === 0 && (
                    <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-dim)' }}>
                      <FiAlertCircle size={24} style={{ marginBottom: 8, opacity: 0.4 }} />
                      <p style={{ fontSize: '0.8rem' }}>No messages yet. Say hello!</p>
                    </div>
                  )}

                  {currentThread.messages.map((m) => {
                    const isMe = m.sender_id === currentUserRef.current?.id;
                    return (
                      <div key={m.id} style={{ alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                        <div style={{
                          padding: '10px 14px',
                          borderRadius: isMe ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                          background: isMe ? 'var(--brand)' : 'var(--bg-soft)',
                          color: isMe ? '#fff' : 'var(--text)',
                          fontSize: '0.86rem',
                          lineHeight: 1.5,
                          boxShadow: isMe ? '0 4px 15px rgba(99,102,241,0.2)' : 'none',
                          fontWeight: 500,
                          wordBreak: 'break-word',
                        }}>
                          {m.content}
                        </div>
                        <div style={{
                          fontSize: '0.62rem', color: 'var(--text-dim)', marginTop: 4,
                          textAlign: isMe ? 'right' : 'left', fontWeight: 600,
                        }}>
                          {m.time ? new Date(m.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                        </div>
                      </div>
                    );
                  })}
                  <div ref={scrollRef} />
                </div>

                {/* ── Input bar ── */}
                <div style={{ padding: '10px 14px 16px', borderTop: '1px solid var(--border)', background: 'var(--bg-white)' }}>
                  <div style={{
                    display: 'flex', gap: 8, background: 'var(--bg-soft)',
                    borderRadius: 24, padding: '4px 6px 4px 14px', alignItems: 'center',
                    border: '1px solid var(--border)',
                  }}>
                    <input
                      style={{ flex: 1, background: 'none', border: 'none', padding: '8px 0', fontSize: '0.88rem', outline: 'none', color: 'var(--text)' }}
                      placeholder="Type a message…"
                      value={reply}
                      onChange={e => setReply(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleSend()}
                      maxLength={5000}
                    />
                    <button
                      onClick={handleSend}
                      disabled={!reply.trim()}
                      style={{
                        background: reply.trim() ? 'var(--brand)' : 'var(--border-dark)',
                        color: '#fff', border: 'none', borderRadius: '50%',
                        width: 34, height: 34, display: 'flex', alignItems: 'center',
                        justifyContent: 'center', cursor: reply.trim() ? 'pointer' : 'default',
                        transition: '0.2s', flexShrink: 0,
                        boxShadow: reply.trim() ? '0 4px 12px rgba(99,102,241,0.3)' : 'none',
                      }}
                    >
                      <FiSend size={15} />
                    </button>
                  </div>
                </div>
              </>
            ) : (

              /* ── Contact list ── */
              <>
                <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <FiSearch size={14} color="var(--text-dim)" style={{ position: 'absolute', left: 11 }} />
                    <input
                      style={{
                        width: '100%', padding: '9px 12px 9px 34px', borderRadius: 10,
                        border: '1px solid var(--border)', fontSize: '0.86rem', outline: 'none',
                        background: 'var(--bg-soft)', transition: '0.2s',
                      }}
                      placeholder="Search people…"
                      value={search}
                      onChange={e => setSearch(e.target.value)}
                      onFocus={e => e.target.style.borderColor = 'var(--brand)'}
                      onBlur={e => e.target.style.borderColor = 'var(--border)'}
                    />
                  </div>
                </div>

                <div style={{ flex: 1, overflowY: 'auto' }}>
                  {loading && contacts.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text-dim)' }}>
                      <div className="spinner-sm" style={{ margin: '0 auto 10px' }} />
                      <p style={{ fontSize: '0.82rem' }}>Loading…</p>
                    </div>
                  ) : contacts.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text-dim)' }}>
                      <FiSearch size={28} style={{ opacity: 0.25, marginBottom: 10 }} />
                      <p style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                        {search.trim() ? 'No people found' : 'Search to start a new conversation'}
                      </p>
                      {!search.trim() && (
                        <p style={{ fontSize: '0.75rem', marginTop: 4, opacity: 0.7 }}>
                          Your past conversations will appear here
                        </p>
                      )}
                    </div>
                  ) : contacts.map(c => {
                    const lastMsg = c.thread.messages[c.thread.messages.length - 1];
                    const initials = (c.name || '?').split(' ').map(x => x[0]).join('').slice(0, 2).toUpperCase();
                    return (
                      <div
                        key={c.id}
                        onClick={() => setSelectedUser(c)}
                        style={{
                          display: 'flex', gap: 12, padding: '12px 16px',
                          borderBottom: '1px solid rgba(0,0,0,0.04)',
                          cursor: 'pointer', transition: '0.12s',
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(99,102,241,0.04)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                      >
                        <div style={{
                          width: 42, height: 42, borderRadius: '50%', flexShrink: 0,
                          background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: '0.88rem', fontWeight: 800,
                          boxShadow: '0 3px 8px rgba(99,102,241,0.2)',
                        }}>
                          {initials}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
                            <span style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text)' }}>{c.name}</span>
                            {lastMsg && (
                              <span style={{ fontSize: '0.67rem', color: 'var(--text-dim)', fontWeight: 500, flexShrink: 0 }}>
                                {new Date(lastMsg.time).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                              </span>
                            )}
                          </div>
                          <div style={{
                            fontSize: '0.78rem', color: 'var(--text-muted)',
                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                          }}>
                            {lastMsg ? lastMsg.content : c.role}
                          </div>
                        </div>
                        {c.thread.unread > 0 && (
                          <div style={{
                            alignSelf: 'center', minWidth: 20, height: 20, borderRadius: 10,
                            background: 'var(--brand)', color: '#fff', fontSize: '0.68rem',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontWeight: 'bold', padding: '0 5px', flexShrink: 0,
                          }}>
                            {c.thread.unread > 9 ? '9+' : c.thread.unread}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Launcher button ── */}
      <div
        className="chat-launcher"
        onMouseDown={handleMouseDown}
        onClick={() => !isDragging && setIsOpen(v => !v)}
        style={{
          width: 60, height: 60, borderRadius: '50%',
          background: 'var(--brand)', color: '#fff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 10px 28px rgba(99,102,241,0.45)',
          cursor: isDragging ? 'grabbing' : 'pointer',
          position: 'relative', pointerEvents: 'auto',
          transform: isOpen ? 'scale(0.95)' : 'scale(1)',
          transition: 'transform 0.2s, background 0.2s',
        }}
        onMouseEnter={e => { if (!isOpen) e.currentTarget.style.transform = 'scale(1.1)'; }}
        onMouseLeave={e => { if (!isOpen) e.currentTarget.style.transform = isOpen ? 'scale(0.95)' : 'scale(1)'; }}
      >
        {isOpen ? <FiChevronDown size={26} /> : <FiMessageCircle size={28} />}

        {totalUnread > 0 && !isOpen && (
          <div style={{
            position: 'absolute', top: -3, right: -3,
            minWidth: 22, height: 22, padding: '0 4px',
            borderRadius: 11, background: 'var(--red)', border: '2px solid #fff',
            color: '#fff', fontSize: '0.72rem', fontWeight: 900,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 3px 8px rgba(225,29,72,0.3)',
            animation: 'pulse 2s infinite',
          }}>
            {totalUnread > 9 ? '9+' : totalUnread}
          </div>
        )}

        <div className="launcher-tooltip" style={{
          position: 'absolute', right: 76,
          background: 'rgba(15,23,42,0.9)', backdropFilter: 'blur(8px)',
          color: '#fff', padding: '7px 13px', borderRadius: 9,
          fontSize: '0.78rem', fontWeight: 700, whiteSpace: 'nowrap',
          opacity: 0, pointerEvents: 'none', transition: '0.25s',
        }}>
          Messaging
        </div>
      </div>

      <style jsx global>{`
        .chat-launcher:hover .launcher-tooltip { opacity: 1; right: 72px; }
        @keyframes chatZoomIn {
          from { opacity: 0; transform: scale(0.88) translateY(30px); transform-origin: bottom right; }
          to   { opacity: 1; transform: scale(1)    translateY(0); }
        }
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50%       { transform: scale(1.15); }
        }
      `}</style>
    </div>
  );
}
