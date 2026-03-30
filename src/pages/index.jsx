import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import { getToken, getUser } from '../lib/api';
import {
  FiClipboard, FiTrendingDown, FiClock, FiLink,
  FiBook, FiVideo, FiBarChart2, FiAward,
  FiShield, FiEdit, FiRadio, FiActivity,
  FiBell, FiMessageSquare, FiUsers, FiCloud,
  FiZap, FiCheckCircle, FiGlobe, FiCode,
  FiDatabase, FiServer, FiArrowRight, FiArrowLeft,
} from 'react-icons/fi';

export async function getServerSideProps({ res }) {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  return { props: {} };
}

// ── Slide data (icons as component references) ────────────────────────────────
const slides = [
  { id: 1, type: 'cover', title: 'Bryte', subtitle: 'Enterprise Learning Management System', tagline: 'Upskill your team. Faster than ever.', meta: 'Arohak Technologies · 2026' },
  {
    id: 2, type: 'problem', label: 'The Problem', title: 'Traditional training is broken',
    points: [
      { Icon: FiClipboard,    text: 'Scattered content across emails, drives and spreadsheets' },
      { Icon: FiTrendingDown, text: 'No visibility into employee learning progress' },
      { Icon: FiClock,        text: 'Manual tracking wastes HR time and resources' },
      { Icon: FiLink,         text: 'Disconnected tools with no unified workflow' },
    ],
  },
  {
    id: 3, type: 'solution', label: 'Our Solution', title: 'One platform for all your learning needs',
    desc: 'Bryte LMS brings structured courses, live sessions, progress tracking and team management into a single, seamless platform.',
    cards: [
      { Icon: FiBook,       title: 'Structured Courses',  desc: 'Videos, PDFs, quizzes and lessons in one place' },
      { Icon: FiVideo,      title: 'Live Classes',        desc: 'Zoom, Meet & Teams integration built-in' },
      { Icon: FiBarChart2,  title: 'Progress Tracking',   desc: 'Real-time dashboards and completion reports' },
      { Icon: FiAward,      title: 'Certificates',        desc: 'Auto-issued on course completion' },
    ],
  },
  {
    id: 4, type: 'features', label: 'Key Features', title: 'Everything your organisation needs',
    features: [
      { Icon: FiShield,      title: 'Role-Based Access',  desc: 'Super Admin, HR Admin, Manager, Employee — each with tailored permissions' },
      { Icon: FiEdit,        title: 'Course Builder',     desc: 'Create courses with lessons, upload videos & PDFs, add quizzes' },
      { Icon: FiRadio,       title: 'Live Sessions',      desc: 'Schedule live classes with audience targeting — all employees, by course or selected' },
      { Icon: FiActivity,    title: 'Analytics',          desc: 'Track enrollments, completions, leaderboards and activity logs' },
      { Icon: FiBell,        title: 'Notifications',      desc: 'Real-time alerts via WebSocket for new courses, classes and role changes' },
      { Icon: FiMessageSquare, title: 'Messaging',        desc: 'Built-in chat between employees and admins' },
    ],
  },
  {
    id: 5, type: 'roles', label: 'User Roles', title: 'Built for every stakeholder',
    roles: [
      { Icon: FiShield,       name: 'Super Admin', color: '#6366f1', points: ['Full platform control', 'Manage all users & roles', 'Create departments', 'View all analytics'] },
      { Icon: FiUsers,        name: 'HR Admin',    color: '#0891b2', points: ['Create & publish courses', 'Manage employees', 'Assign learning paths', 'Schedule live classes'] },
      { Icon: FiCode,         name: 'Manager',     color: '#059669', points: ['View team progress', 'Assign courses to team', 'Monitor department KPIs', 'Access live sessions'] },
      { Icon: FiAward,        name: 'Employee',    color: '#f59e0b', points: ['Explore & enroll in courses', 'Attend live classes', 'Track personal progress', 'Earn certificates'] },
    ],
  },
  {
    id: 6, type: 'tech', label: 'Tech Stack', title: 'Modern, scalable architecture',
    stack: [
      { layer: 'Frontend',       color: '#6366f1', Icon: FiGlobe,    items: ['Next.js 16', 'React 19', 'CSS3 (custom design system)', 'React Icons'] },
      { layer: 'Backend',        color: '#0891b2', Icon: FiServer,   items: ['FastAPI (Python)', 'SQLAlchemy ORM', 'PostgreSQL (Neon)', 'JWT Authentication'] },
      { layer: 'Storage',        color: '#059669', Icon: FiDatabase, items: ['Backblaze B2 (S3-compatible)', 'Video & PDF uploads', 'Signed URL delivery', 'Course thumbnails'] },
      { layer: 'Infrastructure', color: '#f59e0b', Icon: FiCloud,    items: ['Vercel (Frontend)', 'Railway (Backend)', 'WebSocket notifications', 'REST API proxy'] },
    ],
  },
  {
    id: 7, type: 'stats', label: 'Platform Highlights', title: 'What Bryte delivers',
    stats: [
      { Icon: FiUsers,        val: '4',         label: 'User Roles',     sub: 'Granular access control' },
      { Icon: FiBook,         val: '50+',       label: 'Courses',        sub: 'Across 6 categories' },
      { Icon: FiCloud,        val: '100%',      label: 'Cloud-Based',    sub: 'Access from anywhere' },
      { Icon: FiBell,         val: 'Real-time', label: 'Notifications',  sub: 'WebSocket powered' },
      { Icon: FiAward,        val: 'Auto',      label: 'Certificates',   sub: 'On course completion' },
      { Icon: FiZap,          val: '24/7',      label: 'Availability',   sub: 'Always on platform' },
    ],
  },
  {
    id: 8, type: 'workflow', label: 'How It Works', title: 'Simple 4-step workflow',
    steps: [
      { num: '01', title: 'Register & Get Approved', desc: 'Employee registers → Admin assigns role → Email confirmation sent' },
      { num: '02', title: 'Explore & Enroll',        desc: 'Browse course catalogue by category → Enroll or get assigned by HR/Manager' },
      { num: '03', title: 'Learn & Engage',           desc: 'Watch videos, read PDFs, take quizzes, attend live classes' },
      { num: '04', title: 'Track & Certify',          desc: 'Monitor progress on dashboard → Complete course → Earn certificate' },
    ],
  },
  { id: 9, type: 'closing', title: 'Bryte', subtitle: 'Attitude Determines Altitude', tagline: 'Empowering teams through structured, measurable learning.', cta: 'arohak.com' },
];

// ── CSS (identical to HTML presentation) ─────────────────────────────────────
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800;900&display=swap');
  :root{--brand:#6366f1;--brand2:#818cf8;--teal:#0891b2;--green:#059669;--amber:#f59e0b}
  .deck{position:relative;width:100vw;height:100vh;overflow:hidden;font-family:'Plus Jakarta Sans',system-ui,sans-serif}
  .slide{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;padding:60px 80px;opacity:0;transform:translateX(60px);transition:all .5s cubic-bezier(.16,1,.3,1);pointer-events:none}
  .slide.active{opacity:1;transform:translateX(0);pointer-events:all}
  .slide.exit{opacity:0;transform:translateX(-60px)}
  .bg-dark{background:linear-gradient(145deg,#0a0a0f 0%,#0f0f1a 100%)}
  .bg-cover{background:linear-gradient(145deg,#0f172a 0%,#1e1b4b 40%,#312e81 100%)}
  .bg-closing{background:linear-gradient(145deg,#0f172a 0%,#1e1b4b 40%,#312e81 100%)}
  .glow{position:absolute;border-radius:50%;pointer-events:none;filter:blur(80px)}
  .glow1{width:600px;height:400px;background:radial-gradient(ellipse,rgba(99,102,241,.3) 0%,transparent 70%);top:-100px;left:-100px}
  .glow2{width:500px;height:350px;background:radial-gradient(ellipse,rgba(139,92,246,.2) 0%,transparent 70%);bottom:-80px;right:-80px}
  .slide-label{font-size:.72rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--brand2);background:rgba(99,102,241,.12);border:1px solid rgba(99,102,241,.25);padding:5px 14px;border-radius:99px;margin-bottom:18px}
  h1.hero{font-size:clamp(3rem,6vw,5.5rem);font-weight:900;line-height:1.05;letter-spacing:-.04em;text-align:center;color:#fff}
  h1.hero span{background:linear-gradient(135deg,#6366f1,#a78bfa,#818cf8);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
  h2.section-title{font-size:clamp(1.8rem,3.5vw,2.6rem);font-weight:800;letter-spacing:-.03em;text-align:center;margin-bottom:10px;color:#fff}
  .section-desc{font-size:1rem;color:rgba(255,255,255,.5);text-align:center;max-width:600px;line-height:1.7;margin-bottom:40px}
  .cover-subtitle{font-size:1.1rem;color:rgba(255,255,255,.55);margin:14px 0 8px;letter-spacing:.02em}
  .cover-tagline{font-size:1.35rem;font-weight:700;color:rgba(255,255,255,.85);margin-bottom:32px}
  .cover-meta{font-size:.8rem;color:rgba(255,255,255,.3);letter-spacing:.06em;text-transform:uppercase}
  .cover-logo{width:180px;margin-bottom:32px;filter:brightness(0) invert(1)}
  .cover-actions{display:flex;gap:14px;margin-top:32px}
  .btn-primary{padding:13px 32px;border-radius:12px;font-size:.95rem;font-weight:700;background:linear-gradient(135deg,#6366f1,#818cf8);color:#fff;border:none;cursor:pointer;font-family:inherit;transition:all .2s;box-shadow:0 6px 24px rgba(99,102,241,.4)}
  .btn-primary:hover{transform:translateY(-2px);box-shadow:0 10px 32px rgba(99,102,241,.55)}
  .btn-ghost{padding:13px 28px;border-radius:12px;font-size:.95rem;font-weight:600;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);color:rgba(255,255,255,.8);cursor:pointer;font-family:inherit;transition:all .2s}
  .btn-ghost:hover{background:rgba(255,255,255,.12);color:#fff}
  .points-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;width:100%;max-width:800px;margin-top:8px}
  .point-card{display:flex;align-items:flex-start;gap:14px;padding:20px 22px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:14px}
  .point-icon{font-size:1.6rem;flex-shrink:0;color:var(--brand2);margin-top:2px}
  .point-text{font-size:.95rem;color:rgba(255,255,255,.75);line-height:1.5;font-weight:500}
  .cards-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;width:100%;max-width:1000px}
  .sol-card{padding:22px 18px;background:rgba(99,102,241,.07);border:1px solid rgba(99,102,241,.18);border-radius:14px;text-align:center;transition:transform .2s}
  .sol-card:hover{transform:translateY(-4px)}
  .sol-icon{font-size:1.8rem;margin-bottom:12px;color:var(--brand2);display:flex;justify-content:center}
  .sol-title{font-size:.9rem;font-weight:700;color:#fff;margin-bottom:6px}
  .sol-desc{font-size:.78rem;color:rgba(255,255,255,.45);line-height:1.5}
  .feat-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;width:100%;max-width:1000px}
  .feat-card{padding:20px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:14px;transition:all .2s}
  .feat-card:hover{background:rgba(99,102,241,.07);border-color:rgba(99,102,241,.2);transform:translateY(-3px)}
  .feat-icon{font-size:1.5rem;margin-bottom:10px;color:var(--brand2)}
  .feat-title{font-size:.88rem;font-weight:700;color:#fff;margin-bottom:5px}
  .feat-desc{font-size:.78rem;color:rgba(255,255,255,.42);line-height:1.5}
  .roles-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;width:100%;max-width:1000px}
  .role-card{padding:22px 16px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:14px;text-align:center}
  .role-icon{font-size:2rem;margin-bottom:10px;display:flex;justify-content:center}
  .role-name{font-size:.95rem;font-weight:800;margin-bottom:12px}
  .role-points{list-style:none;text-align:left}
  .role-points li{font-size:.75rem;color:rgba(255,255,255,.5);padding:3px 0;display:flex;align-items:center;gap:6px}
  .role-check{flex-shrink:0}
  .tech-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;width:100%;max-width:1000px}
  .tech-card{padding:20px 16px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:14px}
  .tech-layer-badge{font-size:.7rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;margin-bottom:12px;padding:3px 10px;border-radius:99px;display:inline-flex;align-items:center;gap:6px}
  .tech-items{list-style:none;margin-top:8px}
  .tech-items li{font-size:.8rem;color:rgba(255,255,255,.55);padding:4px 0;border-bottom:1px solid rgba(255,255,255,.05)}
  .tech-items li:last-child{border-bottom:none}
  .stats-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;width:100%;max-width:900px}
  .stat-box{padding:24px 20px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:16px;text-align:center}
  .stat-icon{font-size:1.8rem;margin-bottom:8px;color:var(--brand2);display:flex;justify-content:center}
  .stat-val{font-size:2rem;font-weight:900;letter-spacing:-.03em;background:linear-gradient(135deg,#6366f1,#a78bfa);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
  .stat-label{font-size:.85rem;font-weight:700;color:#fff;margin:4px 0 2px}
  .stat-sub{font-size:.72rem;color:rgba(255,255,255,.35)}
  .steps-row{display:flex;gap:0;width:100%;max-width:1000px;position:relative}
  .steps-row::before{content:'';position:absolute;top:28px;left:60px;right:60px;height:2px;background:linear-gradient(90deg,rgba(99,102,241,.5),rgba(139,92,246,.5));z-index:0}
  .step-item{flex:1;text-align:center;padding:0 12px;position:relative;z-index:1}
  .step-num{width:56px;height:56px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#818cf8);display:flex;align-items:center;justify-content:center;font-size:1.1rem;font-weight:900;margin:0 auto 16px;box-shadow:0 8px 24px rgba(99,102,241,.4);color:#fff}
  .step-title{font-size:.9rem;font-weight:700;color:#fff;margin-bottom:8px}
  .step-desc{font-size:.75rem;color:rgba(255,255,255,.45);line-height:1.55}
  .closing-logo{width:200px;margin-bottom:28px;filter:brightness(0) invert(1)}
  .closing-sub{font-size:1rem;color:rgba(255,255,255,.5);margin:12px 0 8px;letter-spacing:.04em}
  .closing-tagline{font-size:1.3rem;font-weight:700;color:rgba(255,255,255,.85);margin-bottom:32px;max-width:500px;text-align:center;line-height:1.5}
  .closing-cta{font-size:.85rem;color:var(--brand2);letter-spacing:.06em;text-transform:uppercase;font-weight:600;display:flex;align-items:center;gap:6px}
  .nav-bar{position:fixed;bottom:32px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.06);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.1);border-radius:99px;padding:10px 20px;z-index:1000}
  .nav-btn{width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.15);background:rgba(255,255,255,.06);color:rgba(255,255,255,.7);font-size:1rem;cursor:pointer;transition:all .2s;display:flex;align-items:center;justify-content:center}
  .nav-btn:hover{background:rgba(99,102,241,.3);border-color:rgba(99,102,241,.5);color:#fff}
  .nav-counter{font-size:.8rem;font-weight:600;color:rgba(255,255,255,.5);min-width:60px;text-align:center}
  .nav-dots{display:flex;gap:6px;align-items:center}
  .nav-dot{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.2);transition:all .3s;cursor:pointer;border:none;padding:0}
  .nav-dot.active{background:var(--brand2);width:20px;border-radius:3px}
  .progress-bar{position:fixed;top:0;left:0;height:3px;background:linear-gradient(90deg,#6366f1,#a78bfa);transition:width .4s ease;z-index:1000}
  .key-hint{position:fixed;top:20px;right:24px;font-size:.7rem;color:rgba(255,255,255,.2);letter-spacing:.04em;font-family:'Plus Jakarta Sans',system-ui,sans-serif}
`;

export default function Landing() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState(0);
  const [exitIdx, setExitIdx] = useState(null);

  useEffect(() => {
    const token = getToken();
    if (token) {
      const u = getUser();
      if (u?.role === 'super_admin') router.replace('/superadmin/overview');
      else if (u?.role === 'hr_admin' || u?.role === 'manager') router.replace('/dashboard');
      else router.replace('/employee/dashboard');
    } else {
      setReady(true);
    }
  }, []);

  const goTo = useCallback((n) => {
    if (n < 0 || n >= slides.length) return;
    setExitIdx(current);
    setTimeout(() => setExitIdx(null), 500);
    setCurrent(n);
  }, [current]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') goTo(current + 1);
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp') goTo(current - 1);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [goTo, current]);

  useEffect(() => {
    let tx = 0;
    const ts = (e) => { tx = e.touches[0].clientX; };
    const te = (e) => {
      const dx = tx - e.changedTouches[0].clientX;
      if (Math.abs(dx) > 50) goTo(dx > 0 ? current + 1 : current - 1);
    };
    window.addEventListener('touchstart', ts);
    window.addEventListener('touchend', te);
    return () => { window.removeEventListener('touchstart', ts); window.removeEventListener('touchend', te); };
  }, [goTo, current]);

  if (!ready) return null;

  const progress = ((current + 1) / slides.length) * 100;

  return (
    <>
      <style>{CSS}</style>
      <div className="progress-bar" style={{ width: `${progress}%` }} />
      <div className="key-hint">← → Arrow keys or click to navigate</div>

      <div className="deck">
        {slides.map((s, i) => {
          const cls = `slide ${i === current ? 'active' : ''} ${i === exitIdx ? 'exit' : ''}`;

          if (s.type === 'cover') return (
            <div key={s.id} className={`${cls} bg-cover`}>
              <div className="glow glow1" /><div className="glow glow2" />
              <img src="/bryte.png" className="cover-logo" alt="Bryte" onError={e => e.target.style.display='none'} />
              <h1 className="hero">{s.title} <span>LMS</span></h1>
              <div className="cover-subtitle">{s.subtitle}</div>
              <div className="cover-tagline">&ldquo;{s.tagline}&rdquo;</div>
              <div className="cover-meta">{s.meta}</div>
              <div className="cover-actions">
                <button className="btn-primary" onClick={() => router.push('/register')}>Get Started</button>
                <button className="btn-ghost" onClick={() => router.push('/login')}>Sign In</button>
              </div>
            </div>
          );

          if (s.type === 'problem') return (
            <div key={s.id} className={`${cls} bg-dark`}>
              <div className="glow glow1" />
              <div className="slide-label">{s.label}</div>
              <h2 className="section-title">{s.title}</h2>
              <div className="points-grid">
                {s.points.map((p, j) => (
                  <div className="point-card" key={j}>
                    <div className="point-icon"><p.Icon size={24} /></div>
                    <div className="point-text">{p.text}</div>
                  </div>
                ))}
              </div>
            </div>
          );

          if (s.type === 'solution') return (
            <div key={s.id} className={`${cls} bg-dark`}>
              <div className="glow glow2" />
              <div className="slide-label">{s.label}</div>
              <h2 className="section-title">{s.title}</h2>
              <p className="section-desc">{s.desc}</p>
              <div className="cards-grid">
                {s.cards.map((c, j) => (
                  <div className="sol-card" key={j}>
                    <div className="sol-icon"><c.Icon size={28} /></div>
                    <div className="sol-title">{c.title}</div>
                    <div className="sol-desc">{c.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          );

          if (s.type === 'features') return (
            <div key={s.id} className={`${cls} bg-dark`}>
              <div className="glow glow1" />
              <div className="slide-label">{s.label}</div>
              <h2 className="section-title">{s.title}</h2>
              <div className="feat-grid">
                {s.features.map((f, j) => (
                  <div className="feat-card" key={j}>
                    <div className="feat-icon"><f.Icon size={22} /></div>
                    <div className="feat-title">{f.title}</div>
                    <div className="feat-desc">{f.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          );

          if (s.type === 'roles') return (
            <div key={s.id} className={`${cls} bg-dark`}>
              <div className="glow glow2" />
              <div className="slide-label">{s.label}</div>
              <h2 className="section-title">{s.title}</h2>
              <div className="roles-grid">
                {s.roles.map((r, j) => (
                  <div className="role-card" key={j} style={{ borderColor: r.color + '33' }}>
                    <div className="role-icon" style={{ color: r.color }}><r.Icon size={32} /></div>
                    <div className="role-name" style={{ color: r.color }}>{r.name}</div>
                    <ul className="role-points">
                      {r.points.map((p, k) => (
                        <li key={k}><FiCheckCircle size={11} className="role-check" style={{ color: r.color }} />{p}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );

          if (s.type === 'tech') return (
            <div key={s.id} className={`${cls} bg-dark`}>
              <div className="glow glow1" />
              <div className="slide-label">{s.label}</div>
              <h2 className="section-title">{s.title}</h2>
              <div className="tech-grid">
                {s.stack.map((t, j) => (
                  <div className="tech-card" key={j}>
                    <div className="tech-layer-badge" style={{ background: t.color + '22', color: t.color, border: `1px solid ${t.color}44` }}>
                      <t.Icon size={12} /> {t.layer}
                    </div>
                    <ul className="tech-items">
                      {t.items.map((item, k) => <li key={k}>{item}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          );

          if (s.type === 'stats') return (
            <div key={s.id} className={`${cls} bg-dark`}>
              <div className="glow glow2" />
              <div className="slide-label">{s.label}</div>
              <h2 className="section-title">{s.title}</h2>
              <div className="stats-grid">
                {s.stats.map((st, j) => (
                  <div className="stat-box" key={j}>
                    <div className="stat-icon"><st.Icon size={28} /></div>
                    <div className="stat-val">{st.val}</div>
                    <div className="stat-label">{st.label}</div>
                    <div className="stat-sub">{st.sub}</div>
                  </div>
                ))}
              </div>
            </div>
          );

          if (s.type === 'workflow') return (
            <div key={s.id} className={`${cls} bg-dark`}>
              <div className="glow glow1" />
              <div className="slide-label">{s.label}</div>
              <h2 className="section-title">{s.title}</h2>
              <div className="steps-row">
                {s.steps.map((st, j) => (
                  <div className="step-item" key={j}>
                    <div className="step-num">{st.num}</div>
                    <div className="step-title">{st.title}</div>
                    <div className="step-desc">{st.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          );

          if (s.type === 'closing') return (
            <div key={s.id} className={`${cls} bg-closing`}>
              <div className="glow glow1" /><div className="glow glow2" />
              <img src="/bryte.png" className="closing-logo" alt="Bryte" onError={e => e.target.style.display='none'} />
              <h1 className="hero">{s.title} <span>LMS</span></h1>
              <div className="closing-sub">{s.subtitle}</div>
              <div className="closing-tagline">{s.tagline}</div>
              <div className="closing-cta"><FiGlobe size={14} /> {s.cta}</div>
            </div>
          );

          return null;
        })}
      </div>

      {/* Nav bar */}
      <nav className="nav-bar">
        <button className="nav-btn" onClick={() => goTo(current - 1)} aria-label="Previous">
          <FiArrowLeft size={16} />
        </button>
        <div className="nav-dots">
          {slides.map((_, i) => (
            <button key={i} className={`nav-dot ${i === current ? 'active' : ''}`} onClick={() => goTo(i)} aria-label={`Slide ${i + 1}`} />
          ))}
        </div>
        <button className="nav-btn" onClick={() => goTo(current + 1)} aria-label="Next">
          <FiArrowRight size={16} />
        </button>
        <div className="nav-counter">{current + 1} / {slides.length}</div>
      </nav>
    </>
  );
}
