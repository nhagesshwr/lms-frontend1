import { useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import {
  FiArrowRight, FiCheckCircle, FiCode, FiLayers,
  FiZap, FiGlobe, FiShield, FiBarChart2, FiPlayCircle,
  FiTerminal, FiCpu, FiCloud
} from 'react-icons/fi';
import { getToken, getUser } from '../lib/api';

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');

  :root {
    --p-color: #0066ff;
    --p-hover: #0052cc;
    --bg-light: #f6f9fc;
    --text-dark: #0a2540;
    --text-muted: #425466;
    --dark-bg: #0a2540;
    --darker-bg: #041427;
    --border-light: #e6ebf1;
    --card-shadow: 0 13px 27px -5px rgba(50,50,93,0.1), 0 8px 16px -8px rgba(0,0,0,0.06);
    --bento-radius: 24px;
  }

  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    color: var(--text-dark);
    -webkit-font-smoothing: antialiased;
    background: #ffffff;
    overflow-x: hidden;
  }

  .container {
    max-width: 1080px;
    margin: 0 auto;
    padding: 0 24px;
    width: 100%;
  }

  /* ─ Navigation ─ */
  .nav {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 20px 0;
    position: absolute;
    top: 0; left: 0; right: 0;
    z-index: 100;
  }
  .nav-logo {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 800;
    font-size: 1.3rem;
    color: var(--text-dark);
    text-decoration: none;
    letter-spacing: -0.02em;
  }
  .nav-dots {
    width: 20px; height: 20px;
    background: var(--p-color);
    border-radius: 6px;
    position: relative;
    overflow: hidden;
  }
  .nav-dots::after {
    content:''; position:absolute; top:25%; left:25%; width:50%; height:50%; background:#fff; border-radius:50%;
  }
  .nav-links { display: flex; gap: 32px; }
  .nav-links a {
    color: var(--text-dark); font-weight: 600; text-decoration: none; font-size: 0.95rem;
    transition: color 0.2s ease;
  }
  .nav-links a:hover { color: var(--p-color); }
  .nav-actions { display: flex; gap: 16px; align-items: center; }

  /* Buttons */
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    padding: 8px 16px; border-radius: 999px; font-weight: 600; font-size: 0.95rem;
    text-decoration: none; cursor: pointer; border: none; font-family: inherit;
    transition: all 0.2s ease;
  }
  .btn-primary {
    background: var(--p-color); color: #fff; box-shadow: 0 4px 14px 0 rgba(0,102,255,0.3);
  }
  .btn-primary:hover {
    background: var(--p-hover); transform: translateY(-1px); box-shadow: 0 6px 20px rgba(0,102,255,0.4);
  }
  .btn-ghost {
    background: transparent; color: var(--text-dark); border: 2px solid transparent; padding: 6px 16px;
  }
  .btn-ghost:hover { color: var(--text-dark); opacity: 0.7; }

  /* ─ Hero Section ─ */
  .hero {
    position: relative;
    padding: 160px 0 100px;
    text-align: center;
    overflow: hidden;
  }
  .hero-bg {
    position: absolute; top: -150px; left: 0; right: 0; height: 1000px;
    background: radial-gradient(circle at 50% 0%, #f1f5fa 0%, #ffffff 70%);
    transform: skewY(-6deg); transform-origin: top left; z-index: -1;
  }
  .hero-badge {
    display: inline-flex; align-items: center; gap: 6px; font-weight: 600; font-size: 0.85rem;
    color: var(--p-color); padding: 4px 16px; border-radius: 99px; border: 1px solid rgba(0,102,255,0.2);
    margin-bottom: 24px; background: rgba(0,102,255,0.05);
  }
  .hero h1 {
    font-size: clamp(3.5rem, 6vw, 5.8rem); font-weight: 800;
    line-height: 1.05; letter-spacing: -0.04em; margin: 0 auto 24px;
    max-width: 900px; color: var(--text-dark);
  }
  .hero h1 span {
    background: linear-gradient(135deg, #6366f1, #0066ff);
    -webkit-background-clip: text; color: transparent;
  }
  .hero p {
    font-size: 1.25rem; font-weight: 500; color: var(--text-muted);
    line-height: 1.6; max-width: 600px; margin: 0 auto 36px;
  }
  
  /* Logos */
  .logos-row {
    margin-top: 80px; display: flex; flex-direction: column; align-items: center;
  }
  .logos-title { font-size: 0.8rem; font-weight: 600; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 30px; }
  .logos-grid { display: flex; gap: 60px; align-items: center; justify-content: center; opacity: 0.6; filter: grayscale(1); flex-wrap: wrap; }
  .logo-text { font-weight: 800; font-size: 1.3rem; letter-spacing: -0.03em; display: flex; align-items: center; gap: 6px; }

  /* ─ Bento Grid Section ─ */
  .section-spacing { padding: 120px 0; }
  .section-header { margin-bottom: 60px; max-width: 650px; }
  .section-header h2 { font-size: 2.5rem; font-weight: 800; margin: 0 0 20px; letter-spacing: -0.03em; }
  .section-header p { font-size: 1.15rem; color: var(--text-muted); line-height: 1.6; margin: 0; }
  
  .bento-grid {
    display: grid; grid-template-columns: 1fr 1fr 1fr; grid-template-rows: minmax(auto, 280px) minmax(auto, 280px); gap: 24px;
  }
  .bcard {
    background: #fff; border-radius: var(--bento-radius); padding: 36px;
    border: 1px solid var(--border-light); 
    box-shadow: 0 4px 6px -1px rgba(0,0,0,0.01), 0 24px 38px 3px rgba(0,0,0,0.03), 0 9px 46px 8px rgba(0,0,0,0.02);
    display: flex; flex-direction: column; position: relative; overflow: hidden;
  }
  .bcard.tall { grid-row: span 2; padding-bottom: 0; }
  .bcard.wide { grid-column: span 2; flex-direction: row; align-items: center; padding: 0; }
  
  .bc-title { font-size: 1.25rem; font-weight: 700; color: var(--text-dark); margin: 0 0 10px; display: flex; align-items: center; gap: 8px; }
  .bc-title svg { color: var(--p-color); }
  .bc-desc { font-size: 1rem; color: var(--text-muted); line-height: 1.5; margin: 0; }
  
  /* Mockups */
  .phone-mock {
    width: 220px; height: 320px; background: #fff; border: 8px solid #f1f5f9;
    border-radius: 28px 28px 0 0; border-bottom: none; margin: auto auto 0;
    box-shadow: 0 -10px 40px rgba(0,0,0,0.05); padding: 20px; display: flex; flex-direction: column; gap: 12px;
  }
  .pm-line { height: 8px; background: #f1f5f9; border-radius: 99px; }
  .pm-box { height: 60px; background: #f8fafc; border-radius: 12px; display: flex; align-items: center; padding: 10px; gap: 10px; }
  .pm-avatar { width: 30px; height: 30px; background: #e2e8f0; border-radius: 8px; }
  
  .code-mock {
    background: #0d1b2a; padding: 32px; border-radius: 20px; font-family: 'Consolas', monospace;
    font-size: 0.85rem; color: #a0aec0; line-height: 1.8; height: 100%; display: flex; align-items: center; width: 50%;
  }
  
  /* ─ Dark Banner ─ */
  .dark-alert {
    background: var(--dark-bg); color: #fff; border-radius: 20px; padding: 40px;
    display: flex; align-items: center; justify-content: space-between; overflow: hidden; position: relative;
    box-shadow: 0 30px 60px -12px rgba(10,37,64,0.4);
  }
  .dark-alert-bg {
    position: absolute; right: -50px; top: -100px; width: 400px; height: 400px;
    background: radial-gradient(circle, rgba(99,102,241,0.2) 0%, transparent 60%); pointer-events: none;
  }
  .dark-alert h3 { font-size: 1.8rem; font-weight: 800; margin: 0; letter-spacing: -0.02em; }

  /* ─ Stats Section ─ */
  .stats-bg {
    background-color: var(--dark-bg); color: #fff; padding: 100px 0; position: relative;
    background-image: linear-gradient(to right, rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.02) 1px, transparent 1px);
    background-size: 60px 60px;
  }
  .stats-grid {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 40px; margin-top: 60px;
  }
  .stat-item {
    border-left: 2px solid rgba(255,255,255,0.1); padding-left: 24px;
  }
  .s-val { font-size: 3rem; font-weight: 800; margin-bottom: 8px; letter-spacing: -0.03em; }
  .s-lbl { font-size: 1rem; color: #8898aa; font-weight: 500; }

  /* ─ Split Section ─ */
  .split { display: grid; grid-template-columns: 1fr 1fr; gap: 80px; align-items: center; }
  .split-pre { color: var(--p-color); font-weight: 700; font-size: 0.95rem; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 16px; }
  .checklist { display: flex; flex-direction: column; gap: 16px; margin-top: 32px; }
  .check-item { background: #fff; padding: 16px 20px; border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.05); display: flex; align-items: center; gap: 12px; border: 1px solid var(--border-light); font-weight: 600; font-size: 0.95rem; }
  
  /* ─ Foundation section ─ */
  .foundation-grid {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-top: 50px;
  }
  .f-c-dark {
    background: #0f172a; border-radius: 20px; padding: 30px; color: #fff; text-align: center;
    box-shadow: inset 0 1px 0 rgba(255,255,255,0.1);
  }
  .f-icon-wrap {
    width: 56px; height: 56px; border-radius: 16px; margin: 0 auto 20px;
    display: flex; align-items: center; justify-content: center;
  }
  .f-card-row { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px; }
  .f-c-light {
    background: var(--bg-light); border-radius: 20px; padding: 24px; border: 1px solid var(--border-light);
    display: flex; align-items: center; gap: 20px;
  }
  .f-c-light .c-ico { width: 56px; height: 56px; border-radius: 16px; flex-shrink: 0; }

  /* ─ Quote ─ */
  .quote-sec { text-align: center; padding: 100px 0; max-width: 800px; margin: 0 auto; }
  .quote-txt { font-size: 2rem; font-weight: 600; line-height: 1.4; letter-spacing: -0.02em; color: var(--text-dark); margin-bottom: 30px; }

  /* ─ Final Dark Infrastructure ─ */
  .dark-split { background: var(--darker-bg); padding: 120px 0; color: #fff; position: relative; }
  .dark-terminal { background: #1e293b; border-radius: 16px; padding: 24px; font-family: monospace; font-size: 0.9rem; border: 1px solid rgba(255,255,255,0.05); box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); }
  .d-term-dots { display: flex; gap: 8px; margin-bottom: 20px; }
  .d-dot { width: 12px; height: 12px; border-radius: 50%; }

  /* Footer */
  .footer { padding: 80px 0 40px; border-top: 1px solid var(--border-light); font-size: 0.9rem; color: var(--text-muted); }
  .ft-grid { display: grid; grid-template-columns: 2fr 1fr 1fr 1fr 1fr; gap: 40px; margin-bottom: 60px; }
  .ft-col h4 { font-weight: 700; color: var(--text-dark); margin: 0 0 20px; }
  .ft-col a { display: block; color: var(--text-muted); text-decoration: none; margin-bottom: 12px; }
  .ft-col a:hover { color: var(--p-color); }

  @media(max-width: 900px) {
    .nav-links { display: none; }
    .bento-grid { grid-template-columns: 1fr; }
    .bcard.tall, .bcard.wide { grid-column: span 1; grid-row: span 1; }
    .bcard.wide { flex-direction: column; }
    .code-mock { width: 100%; }
    .split, .foundation-grid, .stats-grid, .f-card-row { grid-template-columns: 1fr; gap: 40px; }
  }
`;

export default function Landing() {
  const router = useRouter();

  useEffect(() => {
    const token = getToken();
    if (token) {
      const u = getUser();
      if (u?.role === 'super_admin') router.replace('/superadmin/overview');
      else if (u?.role === 'hr_admin' || u?.role === 'manager') router.replace('/dashboard');
      else router.replace('/employee/dashboard');
    }
  }, []);

  return (
    <>
      <style>{CSS}</style>

      {/* Nav */}
      <nav className="nav container">
        <Link href="/" className="nav-logo">
          <div className="nav-dots" /> Bryte
        </Link>
        <div className="nav-links">
          <a href="#">Products</a>
          <a href="#">Solutions</a>
          <a href="#">Developers</a>
          <a href="#">Resources</a>
          <a href="#">Pricing</a>
        </div>
        <div className="nav-actions">
          <Link href="/login" className="btn btn-ghost">Sign in</Link>
          <Link href="/register" className="btn btn-primary" style={{ padding: '8px 20px' }}>
            Get started <FiArrowRight size={14} />
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <section className="hero">
        <div className="hero-bg" />
        <div className="container">
          <div className="hero-badge"><FiCheckCircle size={14} /> Discover robust learning infrastructure</div>
          <h1>Educational infrastructure to <span>grow your mind</span>.</h1>
          <p>A complete platform for structured courses, live sessions, and community learning — start your educational journey effortlessly.</p>
          <div style={{ display: 'flex', gap: 16, justifyContent: 'center' }}>
            <Link href="/register" className="btn btn-primary" style={{ padding: '12px 28px', fontSize: '1.05rem' }}>Start learning <FiArrowRight /></Link>
            <Link href="#" className="btn btn-ghost" style={{ padding: '12px 28px', fontSize: '1.05rem', background: 'rgba(0,0,0,0.02)' }}>Contact sales</Link>
          </div>

          <div className="logos-row">
            <div className="logos-title">Companies of all sizes use Bryte to train their teams</div>
            <div className="logos-grid">
              <div className="logo-text" style={{ fontFamily: 'Georgia, serif', fontWeight: 600 }}>Instacart</div>
              <div className="logo-text"><FiCloud size={24} color="#00a1e0" /> salesforce</div>
              <div className="logo-text" style={{ fontSize: '1.6rem' }}>amazon</div>
              <div className="logo-text"><FiCode size={24} /> slack</div>
              <div className="logo-text" style={{ fontFamily: 'Georgia, serif', fontWeight: 600, fontSize: '1.4rem' }}>Google</div>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Grid */}
      <section className="section-spacing container">
        <div className="section-header">
          <h2>Flexible learning for every educational model.</h2>
          <p>We provide the flexibility to customize and scale your learning platform exactly the way you need it to meet compliance and global standards.</p>
        </div>

        <div className="bento-grid">
          <div className="bcard tall" style={{ padding: '36px 36px 0 36px' }}>
            <h3 className="bc-title"><FiTerminal /> Build modern platforms</h3>
            <p className="bc-desc">A seamless interface for any device with adaptive content rendering.</p>
            <div className="phone-mock">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="pm-line" style={{ width: '40%' }} />
                <div className="pm-avatar" style={{ width: 20, height: 20, borderRadius: '50%' }} />
              </div>
              <div className="pm-line" style={{ width: '80%', height: 16 }} />
              <div className="pm-line" style={{ width: '30%' }} />
              <div className="pm-box">
                <div className="pm-avatar" />
                <div style={{ width: '100%' }}>
                  <div className="pm-line" style={{ width: '90%', marginBottom: 6 }} />
                  <div className="pm-line" style={{ width: '60%', height: 6 }} />
                </div>
              </div>
              <div className="pm-box" style={{ opacity: 0.5 }}>
                <div className="pm-avatar" />
                <div style={{ width: '100%' }}>
                  <div className="pm-line" style={{ width: '70%', marginBottom: 6 }} />
                  <div className="pm-line" style={{ width: '50%', height: 6 }} />
                </div>
              </div>
              <div className="btn-primary" style={{ width: '100%', height: 36, borderRadius: 8, marginTop: 'auto' }} />
            </div>
          </div>

          <div className="bcard wide">
            <div style={{ padding: 40, width: '50%' }}>
              <h3 className="bc-title"><FiCpu /> Embed logic & integration</h3>
              <p className="bc-desc">Easily integrate REST APIs to trigger manual enrollments or assign courses automatically via metadata tags.</p>
            </div>
            <div className="code-mock">
              <div>
                <span style={{ color: '#ff79c6' }}>POST</span> /v1/enrollments<br/><br/>
                {'{'}<br/>
                &nbsp;&nbsp;<span style={{ color: '#8be9fd' }}>"employee_id"</span>: <span style={{ color: '#f1fa8c' }}>"emp_X3f9"</span>,<br/>
                &nbsp;&nbsp;<span style={{ color: '#8be9fd' }}>"course_id"</span>: <span style={{ color: '#f1fa8c' }}>"crs_react"</span>,<br/>
                &nbsp;&nbsp;<span style={{ color: '#8be9fd' }}>"notify"</span>: <span style={{ color: '#bd93f9' }}>true</span><br/>
                {'}'}
              </div>
            </div>
          </div>

          <div className="bcard">
            <h3 className="bc-title"><FiGlobe /> Global delivery network</h3>
            <p className="bc-desc" style={{ marginBottom: 30 }}>Instantly stream 4K videos and manuals securely to employees everywhere.</p>
            <div style={{ margin: 'auto auto 0', display: 'flex', justifyContent: 'center' }}>
              <FiGlobe size={100} color="rgba(0,102,255,0.15)" strokeWidth={1} />
            </div>
          </div>

          <div className="bcard">
            <h3 className="bc-title"><FiBarChart2 /> Deep insights & tracking</h3>
            <p className="bc-desc" style={{ marginBottom: 30 }}>Watch metrics in real-time as users progress through assignments.</p>
            <div style={{ margin: 'auto auto 0', display: 'flex', alignItems: 'flex-end', gap: 12, height: 80 }}>
              <div style={{ width: 24, height: '40%', background: '#e2e8f0', borderRadius: '4px 4px 0 0' }} />
              <div style={{ width: 24, height: '70%', background: '#94a3b8', borderRadius: '4px 4px 0 0' }} />
              <div style={{ width: 24, height: '100%', background: 'var(--p-color)', borderRadius: '4px 4px 0 0' }} />
            </div>
          </div>
        </div>
      </section>

      {/* Dark Banner */}
      <section className="container">
        <div className="dark-alert">
          <div className="dark-alert-bg" />
          <div style={{ zIndex: 1 }}>
            <h3>The global education conference</h3>
            <p style={{ margin: '8px 0 0', opacity: 0.8 }}>Watch keynotes, sessions, and insights on the future of EdTech.</p>
          </div>
          <button className="btn" style={{ background: '#fff', color: 'var(--text-dark)', padding: '10px 24px', zIndex: 1 }}>
            Recordings available <FiArrowRight />
          </button>
        </div>
      </section>

      {/* Stats Section */}
      <section className="stats-bg">
        <div className="container">
          <h2 style={{ fontSize: '2.5rem', fontWeight: 800, margin: 0, letterSpacing: '-0.03em' }}>
            The backbone of global learning
          </h2>
          <div className="stats-grid">
            <div className="stat-item">
              <div className="s-val">250+</div>
              <div className="s-lbl">API integrations</div>
            </div>
            <div className="stat-item">
              <div className="s-val">50M+</div>
              <div className="s-lbl">API requests daily</div>
            </div>
            <div className="stat-item">
              <div className="s-val">99.999%</div>
              <div className="s-lbl">Historical uptime</div>
            </div>
            <div className="stat-item">
              <div className="s-val">18+</div>
              <div className="s-lbl">Supported regions</div>
            </div>
          </div>
        </div>
      </section>

      {/* Split Section */}
      <section className="section-spacing container split">
        <div>
          <div className="split-pre">Designed for engineering</div>
          <h2 style={{ fontSize: '2.5rem', fontWeight: 800, margin: '0 0 20px', letterSpacing: '-0.03em' }}>Designed around your goals</h2>
          <p style={{ fontSize: '1.15rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
            A simple integration process lets you rapidly create robust curricula. Setup automated rules so courses are assigned exactly when an employee profile is updated.
          </p>
          <div style={{ marginTop: 24, display: 'flex', gap: 20 }}>
            <Link href="#" style={{ color: 'var(--p-color)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>See documentation <FiArrowRight/></Link>
            <Link href="#" style={{ color: 'var(--text-dark)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, textDecoration: 'none' }}>Explore API <FiArrowRight/></Link>
          </div>
        </div>
        <div style={{ background: 'var(--bg-light)', padding: 40, borderRadius: 32, border: '1px solid var(--border-light)' }}>
          <div className="checklist">
            <div className="check-item"><FiCheckCircle color="var(--p-color)" size={22} /> User authentication verified</div>
            <div className="check-item"><FiCheckCircle color="var(--p-color)" size={22} /> Course "Intro to UI" assigned</div>
            <div className="check-item" style={{ boxShadow: '0 10px 25px rgba(0,0,0,0.1)', transform: 'scale(1.05)' }}><FiShield color="#10b981" size={22} /> Certificate Automatically Issued</div>
          </div>
        </div>
      </section>

      {/* Foundation Grid */}
      <section className="section-spacing container" style={{ paddingTop: 0 }}>
        <div className="section-header">
          <h2>Build a foundation for your academy that enables faster growth</h2>
          <p>Pre-built components and modular architecture let you quickly assemble complex learning pipelines.</p>
        </div>
        
        <div className="foundation-grid">
          <div className="f-c-dark">
            <div className="f-icon-wrap" style={{ background: 'linear-gradient(135deg, #ef4444, #f97316)' }}>
              <div style={{ width: 22, height: 22, background: '#fff', borderRadius: 4, transform: 'rotate(10deg)' }} />
            </div>
            <h4 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}>UI/UX flow</h4>
            <div style={{ fontSize: '0.9rem', color: '#94a3b8', lineHeight: 1.5 }}>Pre-built processes that increase retention.</div>
          </div>
          <div className="f-c-dark" style={{ background: '#111827' }}>
            <div className="f-icon-wrap" style={{ border: '2px solid #334155' }}>
              <span style={{ fontSize: '24px', fontStyle: 'italic', fontWeight: '800' }}>R</span>
            </div>
            <h4 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}>Routing API</h4>
            <div style={{ fontSize: '0.9rem', color: '#94a3b8', lineHeight: 1.5 }}>Advanced pathing for custom journeys.</div>
          </div>
          <div className="f-c-dark">
            <div className="f-icon-wrap" style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}>
              <div style={{ width: 24, height: 24, background: '#fff', borderRadius: '50%' }} />
            </div>
            <h4 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}>Database lock</h4>
            <div style={{ fontSize: '0.9rem', color: '#94a3b8', lineHeight: 1.5 }}>Secure transactions and data protection.</div>
          </div>
          <div className="f-c-dark">
            <div className="f-icon-wrap" style={{ background: '#000' }}>
              <div style={{ width: 24, height: 24, border: '4px solid #6366f1', borderRadius: '50%' }} />
            </div>
            <h4 style={{ margin: '0 0 8px', fontSize: '1.05rem', fontWeight: 700 }}>User logs</h4>
            <div style={{ fontSize: '0.9rem', color: '#94a3b8', lineHeight: 1.5 }}>Complete profiling and secure access checks.</div>
          </div>
        </div>

        <div className="f-card-row">
          <div className="f-c-light">
            <div className="c-ico" style={{ background: 'linear-gradient(135deg, #c084fc, #9333ea)' }} />
            <div>
              <h4 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>Custom Reports</h4>
              <Link href="#" style={{ fontSize: '0.9rem', color: 'var(--p-color)', textDecoration: 'none', fontWeight: 600 }}>Explore reports <FiArrowRight size={12} /></Link>
            </div>
          </div>
          <div className="f-c-light">
            <div className="c-ico" style={{ background: 'linear-gradient(135deg, #fcd34d, #f59e0b)' }} />
            <div>
              <h4 style={{ margin: '0 0 6px', fontSize: '1.05rem' }}>Certificate Gen</h4>
              <Link href="#" style={{ fontSize: '0.9rem', color: 'var(--p-color)', textDecoration: 'none', fontWeight: 600 }}>Explore certs <FiArrowRight size={12} /></Link>
            </div>
          </div>
        </div>
      </section>

      {/* Quote */}
      <section className="quote-sec container">
        <div style={{ fontSize: '4rem', color: 'var(--border-light)', lineHeight: 0.5, marginBottom: 20 }}>"</div>
        <div className="quote-txt">Bryte's platform gave us a robust, flexible ecosystem to build our internal educational programs. We launched 10 courses in our first week.</div>
        <div style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Jane Doe, VP of Engineering at TechGlobal</div>
      </section>

      {/* Dark Infrastructure Section */}
      <section className="dark-split">
        <div className="container split" style={{ alignItems: 'flex-start' }}>
          <div style={{ paddingRight: 40 }}>
            <h2 style={{ fontSize: '2.5rem', fontWeight: 800, margin: '0 0 20px', letterSpacing: '-0.03em', lineHeight: 1.1 }}>
              Reliable, extensible infrastructure for every scale.
            </h2>
            <p style={{ fontSize: '1.15rem', color: '#94a3b8', lineHeight: 1.6, margin: '0 0 24px' }}>
              Adapt to your technical needs with flexible integration options. 
              Our platform lets you build custom logic using webhooks and robust open APIs.
            </p>
          </div>
          
          <div className="dark-terminal">
            <div className="d-term-dots">
              <div className="d-dot" style={{ background: '#f43f5e' }} />
              <div className="d-dot" style={{ background: '#facc15' }} />
              <div className="d-dot" style={{ background: '#4ade80' }} />
            </div>
            <div>
              <span style={{ color: '#c084fc' }}>from</span> bryte <span style={{ color: '#c084fc' }}>import</span> CourseClient<br/><br/>
              client = CourseClient(api_key=<span style={{ color: '#34d399' }}>'sk_live_123'</span>)<br/><br/>
              <span style={{ color: '#64748b' }}># Retrieve a list of enrollments</span><br/>
              res = client.enrollments.list(<br/>
              &nbsp;&nbsp;limit=<span style={{ color: '#fb923c' }}>100</span>,<br/>
              &nbsp;&nbsp;course=<span style={{ color: '#34d399' }}>'crs_react_patterns'</span><br/>
              )<br/><br/>
              <span style={{ color: '#64748b' }}># Bulk issue certificates</span><br/>
              <span style={{ color: '#c084fc' }}>for</span> e <span style={{ color: '#c084fc' }}>in</span> res.data:<br/>
              &nbsp;&nbsp;client.certificates.issue(e.id)
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer container">
        <div className="ft-grid">
          <div className="ft-col">
            <div className="nav-logo" style={{ marginBottom: 20 }}>
              <div className="nav-dots" style={{ width: 16, height: 16, borderRadius: 4 }} /> Bryte
            </div>
          </div>
          <div className="ft-col">
            <h4>Products</h4>
            <a href="#">Courses</a>
            <a href="#">Live Sessions</a>
            <a href="#">Assessments</a>
            <a href="#">Certificates</a>
          </div>
          <div className="ft-col">
            <h4>Developers</h4>
            <a href="#">Documentation</a>
            <a href="#">API Reference</a>
            <a href="#">API Status</a>
          </div>
          <div className="ft-col">
            <h4>Company</h4>
            <a href="#">About</a>
            <a href="#">Customers</a>
            <a href="#">Careers</a>
            <a href="#">Blog</a>
          </div>
          <div className="ft-col">
            <h4>Use Cases</h4>
            <a href="#">B2B SaaS</a>
            <a href="#">Platforms</a>
            <a href="#">Creators</a>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-light)', paddingTop: 20 }}>
          <div>© 2026 Arohak Technologies. All rights reserved.</div>
          <div style={{ display: 'flex', gap: 20 }}>
            <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>Privacy Policy</a>
            <a href="#" style={{ color: 'inherit', textDecoration: 'none' }}>Terms of Service</a>
          </div>
        </div>
      </footer>
    </>
  );
}
