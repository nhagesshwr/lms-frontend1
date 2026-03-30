import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  FiMail, FiServer, FiUser, FiLock, FiSend,
  FiCheckCircle, FiAlertCircle, FiTrash2, FiSave,
  FiShield, FiToggleLeft, FiToggleRight, FiInfo,
} from 'react-icons/fi';
import { getToken, getUser, isSuperAdmin, smtpAPI } from '../../lib/api';
import { Layout, Loading } from '../../components/components';

// ─── small inline helpers ─────────────────────────────────────────────────────
function Field({ label, icon: Icon, children, hint }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <label style={{
        display: 'flex', alignItems: 'center', gap: 6,
        fontSize: 13, fontWeight: 600, color: 'var(--text-sub)',
        marginBottom: 6,
      }}>
        {Icon && <Icon size={13} />} {label}
      </label>
      {children}
      {hint && (
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>{hint}</p>
      )}
    </div>
  );
}

function Input({ value, onChange, type = 'text', placeholder, disabled }) {
  return (
    <input
      type={type}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      style={{
        width: '100%', boxSizing: 'border-box',
        padding: '10px 14px', borderRadius: 10,
        border: '1.5px solid var(--border)',
        background: disabled ? 'var(--bg-soft)' : 'var(--bg)',
        color: 'var(--text)', fontSize: 14,
        outline: 'none', transition: 'border 0.15s',
      }}
      onFocus={e => { e.target.style.borderColor = 'var(--brand)'; }}
      onBlur={e  => { e.target.style.borderColor = 'var(--border)'; }}
    />
  );
}

function Alert({ type, message }) {
  const isOk  = type === 'success';
  const isErr = type === 'error';
  if (!message) return null;
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      padding: '12px 16px', borderRadius: 10, marginBottom: 20,
      background: isOk ? 'var(--green-50, #f0fdf4)' : isErr ? 'var(--red-50, #fef2f2)' : 'var(--blue-50, #eff6ff)',
      border: `1.5px solid ${isOk ? '#86efac' : isErr ? '#fca5a5' : '#93c5fd'}`,
      color: isOk ? '#166534' : isErr ? '#991b1b' : '#1e40af',
      fontSize: 13,
    }}>
      {isOk  ? <FiCheckCircle size={15} style={{ marginTop: 1, flexShrink: 0 }} /> : null}
      {isErr ? <FiAlertCircle size={15} style={{ marginTop: 1, flexShrink: 0 }} /> : null}
      {!isOk && !isErr ? <FiInfo size={15} style={{ marginTop: 1, flexShrink: 0 }} /> : null}
      <span>{message}</span>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export default function SuperAdminSettings() {
  const router = useRouter();
  const [loading, setLoading]       = useState(true);
  const [saving,  setSaving]        = useState(false);
  const [testing, setTesting]       = useState(false);
  const [deleting, setDeleting]     = useState(false);
  const [configured, setConfigured] = useState(false);
  const [alert, setAlert]           = useState({ type: '', message: '' });

  // Form state
  const [form, setForm] = useState({
    smtp_host:  '',
    smtp_port:  587,
    smtp_user:  '',
    smtp_pass:  '',
    from_email: '',
    from_name:  'Bryte LMS',
    use_tls:    true,
    is_active:  true,
  });

  // Test email modal state
  const [showTest, setShowTest]   = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [testAlert, setTestAlert] = useState({ type: '', message: '' });
  const [showPass, setShowPass]   = useState(false);

  const set = (key) => (val) => setForm(f => ({ ...f, [key]: val }));

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    const u = getUser();
    if (!isSuperAdmin(u?.role)) { router.push('/dashboard'); return; }

    smtpAPI.get()
      .then(cfg => {
        setForm({
          smtp_host:  cfg.smtp_host  || '',
          smtp_port:  cfg.smtp_port  || 587,
          smtp_user:  cfg.smtp_user  || '',
          smtp_pass:  cfg.smtp_pass  || '',
          from_email: cfg.from_email || '',
          from_name:  cfg.from_name  || 'Bryte LMS',
          use_tls:    cfg.use_tls    ?? true,
          is_active:  cfg.is_active  ?? true,
        });
        setConfigured(true);
      })
      .catch(() => setConfigured(false))
      .finally(() => setLoading(false));
  }, []);

  // ── Save handler ────────────────────────────────────────────────────────────
  const handleSave = async () => {
    setAlert({ type: '', message: '' });
    if (!form.smtp_host || !form.smtp_user || !form.smtp_pass) {
      setAlert({ type: 'error', message: 'Host, Username, and Password are required.' });
      return;
    }
    setSaving(true);
    try {
      await smtpAPI.save({ ...form, smtp_port: Number(form.smtp_port) });
      setConfigured(true);
      setAlert({ type: 'success', message: 'SMTP settings saved successfully.' });
    } catch (e) {
      setAlert({ type: 'error', message: e?.message || 'Failed to save settings.' });
    } finally {
      setSaving(false);
    }
  };

  // ── Delete handler ──────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!confirm('Remove SMTP config? The system will fall back to environment variables.')) return;
    setDeleting(true);
    try {
      await smtpAPI.delete();
      setConfigured(false);
      setForm({ smtp_host:'', smtp_port:587, smtp_user:'', smtp_pass:'', from_email:'', from_name:'Bryte LMS', use_tls:true, is_active:true });
      setAlert({ type: 'success', message: 'SMTP config removed. System now uses environment variables.' });
    } catch {
      setAlert({ type: 'error', message: 'Failed to remove SMTP config.' });
    } finally {
      setDeleting(false);
    }
  };

  // ── Test handler ────────────────────────────────────────────────────────────
  const handleTest = async () => {
    setTestAlert({ type: '', message: '' });
    if (!testEmail) { setTestAlert({ type: 'error', message: 'Enter a recipient email.' }); return; }
    setTesting(true);
    try {
      const res = await smtpAPI.test(testEmail);
      setTestAlert({ type: 'success', message: res.message || 'Test email sent!' });
    } catch (e) {
      setTestAlert({ type: 'error', message: e?.message || 'SMTP test failed.' });
    } finally {
      setTesting(false);
    }
  };

  if (loading) return <Layout><Loading /></Layout>;

  return (
    <Layout>
      {/* ── Page header ── */}
      <div className="page-header-block">
        <h1 className="page-header-title">Platform Settings</h1>
        <p className="page-header-desc">Configure email delivery and other platform-level settings.</p>
      </div>

      {/* ── Status banner ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '14px 20px', borderRadius: 12, marginBottom: 28,
        background: configured && form.is_active
          ? 'linear-gradient(135deg,#f0fdf4,#dcfce7)'
          : 'linear-gradient(135deg,#fefce8,#fef9c3)',
        border: `1.5px solid ${configured && form.is_active ? '#86efac' : '#fde68a'}`,
      }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          background: configured && form.is_active ? '#bbf7d0' : '#fde68a',
        }}>
          <FiMail size={17} color={configured && form.is_active ? '#166534' : '#92400e'} />
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, color: configured && form.is_active ? '#166534' : '#92400e' }}>
            {configured && form.is_active ? 'SMTP Configured & Active' : configured ? 'SMTP Configured but Disabled' : 'SMTP Not Configured'}
          </div>
          <div style={{ fontSize: 12, color: configured && form.is_active ? '#15803d' : '#a16207' }}>
            {configured && form.is_active
              ? `Emails will be sent via ${form.smtp_host}:${form.smtp_port}`
              : configured
              ? 'Toggle "Active" below to start sending emails'
              : 'Fill in the form below to enable email delivery'}
          </div>
        </div>
        {configured && (
          <button
            onClick={() => setShowTest(true)}
            className="btn btn-sm"
            style={{ marginLeft: 'auto', display:'flex', alignItems:'center', gap:6 }}
          >
            <FiSend size={13} /> Send Test Email
          </button>
        )}
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* ── Left: SMTP form ── */}
        <div className="card">
          <div className="section-heading" style={{ marginBottom: 24 }}>
            <h2 style={{ display:'flex', alignItems:'center', gap:8 }}>
              <FiServer size={16} /> SMTP Configuration
            </h2>
          </div>

          <Alert type={alert.type} message={alert.message} />

          {/* Row: host + port */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 120px', gap:12 }}>
            <Field label="SMTP Host" icon={FiServer}>
              <Input value={form.smtp_host} onChange={set('smtp_host')} placeholder="smtp.gmail.com" />
            </Field>
            <Field label="Port">
              <Input value={form.smtp_port} onChange={set('smtp_port')} type="number" placeholder="587" />
            </Field>
          </div>

          <Field label="Username / Email" icon={FiUser}
            hint="This is used to authenticate with your SMTP server.">
            <Input value={form.smtp_user} onChange={set('smtp_user')} placeholder="you@company.com" />
          </Field>

          <Field label="Password / App Password" icon={FiLock}>
            <div style={{ position:'relative' }}>
              <Input
                value={form.smtp_pass}
                onChange={set('smtp_pass')}
                type={showPass ? 'text' : 'password'}
                placeholder="App password or SMTP password"
              />
              <button
                onClick={() => setShowPass(v => !v)}
                style={{
                  position:'absolute', right:12, top:'50%', transform:'translateY(-50%)',
                  background:'none', border:'none', cursor:'pointer',
                  color:'var(--text-muted)', fontSize:12, padding:0,
                }}
              >
                {showPass ? 'Hide' : 'Show'}
              </button>
            </div>
          </Field>

          {/* Row: From email + From name */}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            <Field label="From Email" icon={FiMail}
              hint="Defaults to Username if blank.">
              <Input value={form.from_email} onChange={set('from_email')} placeholder="noreply@company.com" />
            </Field>
            <Field label="From Name"
              hint='Display name in the inbox.'>
              <Input value={form.from_name} onChange={set('from_name')} placeholder="Bryte LMS" />
            </Field>
          </div>

          {/* Toggles */}
          <div style={{ display:'flex', gap:16, marginBottom:24 }}>
            {/* TLS toggle */}
            <button
              onClick={() => set('use_tls')(!form.use_tls)}
              style={{
                display:'flex', alignItems:'center', gap:8, padding:'10px 16px',
                borderRadius:10, border:'1.5px solid var(--border)',
                background: form.use_tls ? 'var(--brand-light,#ede9fe)' : 'var(--bg-soft)',
                cursor:'pointer', fontSize:13, fontWeight:600,
                color: form.use_tls ? 'var(--brand)' : 'var(--text-sub)',
                transition:'all 0.15s',
              }}
            >
              {form.use_tls
                ? <FiToggleRight size={18} color="var(--brand)" />
                : <FiToggleLeft  size={18} />}
              STARTTLS
            </button>

            {/* Active toggle */}
            <button
              onClick={() => set('is_active')(!form.is_active)}
              style={{
                display:'flex', alignItems:'center', gap:8, padding:'10px 16px',
                borderRadius:10, border:'1.5px solid var(--border)',
                background: form.is_active ? '#f0fdf4' : 'var(--bg-soft)',
                cursor:'pointer', fontSize:13, fontWeight:600,
                color: form.is_active ? '#16a34a' : 'var(--text-sub)',
                transition:'all 0.15s',
              }}
            >
              {form.is_active
                ? <FiToggleRight size={18} color="#16a34a" />
                : <FiToggleLeft  size={18} />}
              Active
            </button>
          </div>

          {/* Action buttons */}
          <div style={{ display:'flex', gap:10 }}>
            <button
              className="btn btn-primary"
              onClick={handleSave}
              disabled={saving}
              style={{ display:'flex', alignItems:'center', gap:6 }}
            >
              <FiSave size={14} />
              {saving ? 'Saving…' : 'Save SMTP Settings'}
            </button>

            {configured && (
              <button
                className="btn btn-ghost"
                onClick={handleDelete}
                disabled={deleting}
                style={{ display:'flex', alignItems:'center', gap:6, color:'var(--red,#ef4444)' }}
              >
                <FiTrash2 size={14} />
                {deleting ? 'Removing…' : 'Remove Config'}
              </button>
            )}
          </div>
        </div>

        {/* ── Right: tips + supported providers ── */}
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          {/* Tip card */}
          <div className="card">
            <div className="section-heading" style={{ marginBottom: 16 }}>
              <h2 style={{ display:'flex', alignItems:'center', gap:8 }}>
                <FiShield size={16} /> Setup Tips
              </h2>
            </div>
            {[
              { label: 'Gmail', tip: 'Enable 2-Step Verification, then generate an App Password under Google Account → Security → App Passwords. Use port 587 with STARTTLS.' },
              { label: 'Outlook / Microsoft 365', tip: 'Use smtp.office365.com:587 with your full email as the username and your account password (or app password if MFA is on).' },
              { label: 'SendGrid / Mailgun', tip: 'Use the SMTP relay credentials from your SendGrid/Mailgun dashboard. Username is typically "apikey" and the password is your API key.' },
              { label: 'Amazon SES', tip: 'Use your SES SMTP credentials (from AWS Console → SES → SMTP Settings). Use port 587 with STARTTLS.' },
            ].map(({ label, tip }) => (
              <div key={label} style={{ marginBottom: 16 }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text)', marginBottom: 4 }}>
                  {label}
                </div>
                <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: 0, lineHeight: 1.6 }}>{tip}</p>
              </div>
            ))}
          </div>

          {/* Common ports card */}
          <div className="card">
            <div className="section-heading" style={{ marginBottom: 14 }}>
              <h2>Common Port Reference</h2>
            </div>
            {[
              { port: '25',  label: 'SMTP (plain, often blocked by ISPs)' },
              { port: '465', label: 'SMTP over SSL (SMTPS)' },
              { port: '587', label: 'SMTP with STARTTLS (Recommended)' },
              { port: '2525', label: 'Alternate SMTP (some providers)' },
            ].map(({ port, label }) => (
              <div key={port} style={{
                display:'flex', alignItems:'center', gap:12,
                padding:'8px 0', borderBottom:'1px solid var(--border)',
              }}>
                <div style={{
                  fontFamily:'monospace', fontWeight:700, fontSize:13,
                  color:'var(--brand)', minWidth:36,
                }}>{port}</div>
                <div style={{ fontSize:12, color:'var(--text-sub)' }}>{label}</div>
              </div>
            ))}
          </div>

          {/* When does mail send */}
          <div className="card">
            <div className="section-heading" style={{ marginBottom: 14 }}>
              <h2>When Emails Are Sent</h2>
            </div>
            {[
              { icon: FiUser, text: 'A new user registers → admins are notified via in-app message' },
              { icon: FiShield, text: 'Admin assigns a role → user receives a welcome email' },
              { icon: FiLock, text: 'User requests password reset → receives a reset link email' },
            ].map(({ icon: Icon, text }, i) => (
              <div key={i} style={{
                display:'flex', alignItems:'flex-start', gap:10, marginBottom:10,
              }}>
                <div style={{
                  width:28, height:28, borderRadius:8, flexShrink:0,
                  background:'var(--brand-light,#ede9fe)',
                  display:'flex', alignItems:'center', justifyContent:'center',
                }}>
                  <Icon size={13} color="var(--brand)" />
                </div>
                <p style={{ fontSize:12, color:'var(--text-sub)', margin:0, lineHeight:1.6 }}>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Test Email Modal ── */}
      {showTest && (
        <div style={{
          position:'fixed', inset:0, background:'rgba(0,0,0,0.45)',
          display:'flex', alignItems:'center', justifyContent:'center',
          zIndex:1000, padding:24,
        }} onClick={() => { setShowTest(false); setTestAlert({ type:'', message:'' }); }}>
          <div
            style={{
              background:'var(--bg)', borderRadius:16, padding:32,
              width:'100%', maxWidth:420,
              boxShadow:'0 20px 60px rgba(0,0,0,0.25)',
            }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:20 }}>
              <div style={{
                width:40, height:40, borderRadius:12, background:'var(--brand-light,#ede9fe)',
                display:'flex', alignItems:'center', justifyContent:'center',
              }}>
                <FiSend size={18} color="var(--brand)" />
              </div>
              <div>
                <div style={{ fontWeight:700, fontSize:16 }}>Send Test Email</div>
                <div style={{ fontSize:12, color:'var(--text-muted)' }}>Verify your SMTP settings work</div>
              </div>
            </div>

            <Alert type={testAlert.type} message={testAlert.message} />

            <Field label="Recipient Email" icon={FiMail}>
              <Input
                value={testEmail}
                onChange={setTestEmail}
                type="email"
                placeholder="someone@example.com"
              />
            </Field>

            <div style={{ display:'flex', gap:10, marginTop:8 }}>
              <button
                className="btn btn-primary"
                onClick={handleTest}
                disabled={testing}
                style={{ display:'flex', alignItems:'center', gap:6 }}
              >
                <FiSend size={13} />
                {testing ? 'Sending…' : 'Send Test'}
              </button>
              <button
                className="btn btn-ghost"
                onClick={() => { setShowTest(false); setTestAlert({ type:'', message:'' }); }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
