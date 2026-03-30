import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/router';
import {
  FiPlus, FiTrash2, FiToggleLeft, FiToggleRight,
  FiBookOpen, FiLayers, FiInfo, FiZap,
} from 'react-icons/fi';
import {
  getToken, getUser, autoAssignAPI, coursesAPI, departmentsAPI,
} from '../../lib/api';
import { Layout, Loading, useToast } from '../../components/components';

// ─── helpers ──────────────────────────────────────────────────────────────────
function canAccessAutoAssign(role) {
  return role === 'super_admin' || role === 'hr_admin';
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function AutoAssignPage() {
  const router = useRouter();
  const { showToast, ToastComponent } = useToast();

  const [loading, setLoading]       = useState(true);
  const [rules, setRules]           = useState([]);
  const [courses, setCourses]       = useState([]);
  const [departments, setDepartments] = useState([]);

  // Add-rule form
  const [showForm, setShowForm]     = useState(false);
  const [form, setForm]             = useState({ course_id: '', department_id: '' });
  const [saving, setSaving]         = useState(false);

  // ── Auth guard ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    const u = getUser();
    if (!canAccessAutoAssign(u?.role)) { router.push('/dashboard'); return; }

    Promise.all([
      autoAssignAPI.getRules(),
      coursesAPI.getAll(),
      departmentsAPI.getAll().catch(() => []),
    ]).then(([r, c, d]) => {
      setRules(r);
      setCourses(c);
      setDepartments(d);
    }).finally(() => setLoading(false));
  }, []);

  const loadRules = () => autoAssignAPI.getRules().then(setRules).catch(() => {});

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!form.course_id) { showToast('Select a course', 'error'); return; }
    setSaving(true);
    try {
      const payload = {
        course_id: parseInt(form.course_id),
        department_id: form.department_id ? parseInt(form.department_id) : null,
      };
      const rule = await autoAssignAPI.addRule(payload);
      setRules(prev => [rule, ...prev]);
      setShowForm(false);
      setForm({ course_id: '', department_id: '' });
      showToast('Auto-assign rule added!');
    } catch (err) {
      showToast(err?.message || 'Failed to add rule', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (rule) => {
    try {
      const updated = await autoAssignAPI.toggleRule(rule.id);
      setRules(prev => prev.map(r => r.id === rule.id ? { ...r, is_active: updated.is_active } : r));
    } catch {
      showToast('Failed to update rule', 'error');
    }
  };

  const handleDelete = async (rule) => {
    if (!confirm(`Remove auto-assign rule for "${rule.course_title}"?`)) return;
    try {
      await autoAssignAPI.deleteRule(rule.id);
      setRules(prev => prev.filter(r => r.id !== rule.id));
      showToast('Rule removed');
    } catch {
      showToast('Failed to remove rule', 'error');
    }
  };

  if (loading) return <Layout><Loading /></Layout>;

  const activeRules  = rules.filter(r => r.is_active);
  const inactiveRules = rules.filter(r => !r.is_active);

  return (
    <Layout>
      {ToastComponent}

      {/* ── Page header ── */}
      <div className="page-header-block">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 className="page-header-title">Auto-Assign Courses</h1>
            <p className="page-header-desc">
              Courses listed here are automatically enrolled to new employees the moment their role is approved.
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(v => !v)}
            style={{ display: 'flex', alignItems: 'center', gap: 6 }}
          >
            <FiPlus size={14} />
            Add Rule
          </button>
        </div>
      </div>

      {/* ── Info banner ── */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: 12,
        padding: '14px 18px', borderRadius: 12, marginBottom: 24,
        background: 'var(--brand-light,#ede9fe)',
        border: '1.5px solid #c4b5fd',
      }}>
        <FiZap size={16} color="var(--brand)" style={{ marginTop: 2, flexShrink: 0 }} />
        <div style={{ fontSize: 13, color: 'var(--brand)', lineHeight: 1.6 }}>
          <strong>How it works:</strong> When an admin approves a new employee and assigns their role,
          all active rules that match their department (or all-department rules) instantly enroll
          them in the configured courses — no manual action needed.
        </div>
      </div>

      {/* ── Add Rule Form ── */}
      {showForm && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: 18, display: 'flex', alignItems: 'center', gap: 8 }}>
            <FiPlus size={15} /> New Auto-Assign Rule
          </h2>
          <form onSubmit={handleAdd}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-sub)', marginBottom: 6 }}>
                  <FiBookOpen size={12} style={{ marginRight: 4 }} /> Course *
                </label>
                <select
                  className="form-input"
                  value={form.course_id}
                  onChange={e => setForm(f => ({ ...f, course_id: e.target.value }))}
                  required
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1.5px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: 14, outline: 'none' }}
                >
                  <option value="">Select a course…</option>
                  {courses.map(c => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-sub)', marginBottom: 6 }}>
                  <FiLayers size={12} style={{ marginRight: 4 }} /> Department (optional)
                </label>
                <select
                  className="form-input"
                  value={form.department_id}
                  onChange={e => setForm(f => ({ ...f, department_id: e.target.value }))}
                  style={{ width: '100%', padding: '10px 14px', borderRadius: 10, border: '1.5px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: 14, outline: 'none' }}
                >
                  <option value="">All Departments</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-muted)' }}>
                  Leave blank to apply to every new employee regardless of department.
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button type="submit" className="btn btn-primary" disabled={saving} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <FiPlus size={13} />
                {saving ? 'Adding…' : 'Add Rule'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setShowForm(false)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Rules list ── */}
      {rules.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--text-muted)' }}>
          <FiZap size={40} style={{ marginBottom: 16, opacity: 0.3 }} />
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 8 }}>No rules yet</div>
          <div style={{ fontSize: 13 }}>Add a rule to start auto-enrolling new employees.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Active */}
          {activeRules.length > 0 && (
            <div className="card">
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-sub)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
                Active — {activeRules.length} rule{activeRules.length !== 1 ? 's' : ''}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {activeRules.map(rule => (
                  <RuleRow key={rule.id} rule={rule} onToggle={handleToggle} onDelete={handleDelete} />
                ))}
              </div>
            </div>
          )}

          {/* Inactive */}
          {inactiveRules.length > 0 && (
            <div className="card">
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
                Paused — {inactiveRules.length} rule{inactiveRules.length !== 1 ? 's' : ''}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {inactiveRules.map(rule => (
                  <RuleRow key={rule.id} rule={rule} onToggle={handleToggle} onDelete={handleDelete} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Layout>
  );
}

// ─── RuleRow ──────────────────────────────────────────────────────────────────
function RuleRow({ rule, onToggle, onDelete }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 14,
      padding: '12px 0',
      borderBottom: '1px solid var(--border)',
      opacity: rule.is_active ? 1 : 0.55,
    }}>
      {/* Course thumbnail */}
      <div style={{
        width: 46, height: 46, borderRadius: 10, flexShrink: 0, overflow: 'hidden',
        background: 'var(--bg-soft)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        {rule.course_thumbnail
          ? <img src={rule.course_thumbnail} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          : <FiBookOpen size={18} color="var(--text-muted)" />
        }
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {rule.course_title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
          <FiLayers size={11} color="var(--text-muted)" />
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            {rule.department_name}
          </span>
        </div>
      </div>

      {/* Status badge */}
      <div style={{
        padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700,
        background: rule.is_active ? '#dcfce7' : 'var(--bg-soft)',
        color: rule.is_active ? '#16a34a' : 'var(--text-muted)',
        border: rule.is_active ? '1px solid #86efac' : '1px solid var(--border)',
        whiteSpace: 'nowrap',
      }}>
        {rule.is_active ? 'Active' : 'Paused'}
      </div>

      {/* Actions */}
      <button
        onClick={() => onToggle(rule)}
        title={rule.is_active ? 'Pause rule' : 'Activate rule'}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: rule.is_active ? 'var(--brand)' : 'var(--text-muted)', display: 'flex', alignItems: 'center', padding: 4 }}
      >
        {rule.is_active
          ? <FiToggleRight size={22} />
          : <FiToggleLeft  size={22} />}
      </button>
      <button
        onClick={() => onDelete(rule)}
        title="Delete rule"
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--red,#ef4444)', display: 'flex', alignItems: 'center', padding: 4 }}
      >
        <FiTrash2 size={16} />
      </button>
    </div>
  );
}
