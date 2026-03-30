import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/router';
import {
  FiShield, FiRefreshCw, FiCheck, FiX, FiInfo,
  FiEye, FiPlus, FiEdit2, FiTrash2, FiZap,
} from 'react-icons/fi';
import { getToken, getUser, rolePermissionsAPI } from '../../lib/api';
import { clearPermissionsCache } from '../../lib/permissions';
import { Layout, Loading, useToast } from '../../components/components';

// ─── Data ─────────────────────────────────────────────────────────────────────
const RESOURCES = [
  { id: 'users',        label: 'User Management',    desc: 'View, create, edit and delete employees' },
  { id: 'courses',      label: 'Course Management',  desc: 'Create, publish and delete courses' },
  { id: 'content',      label: 'Content & Lessons',  desc: 'Upload videos, PDFs and manage lessons' },
  { id: 'departments',  label: 'Departments',         desc: 'Create and manage departments' },
  { id: 'enrollments',  label: 'Enrollments',         desc: 'Assign and manage course enrollments' },
  { id: 'live_classes', label: 'Live Classes',        desc: 'Create and manage live sessions' },
  { id: 'assignments',  label: 'Assignments',         desc: 'Create, grade and delete assignments' },
  { id: 'certificates', label: 'Certificates',        desc: 'Issue and revoke certificates' },
  { id: 'reports',      label: 'Reports & Activity',  desc: 'View activity logs and analytics' },
  { id: 'auto_assign',  label: 'Auto-Assign Rules',   desc: 'Configure course auto-assignment' },
];

const MANAGED_ROLES = [
  { id: 'hr_admin',  label: 'HR Admin',  color: '#8b5cf6', bg: '#ede9fe' },
  { id: 'manager',   label: 'Manager',   color: '#0ea5e9', bg: '#e0f2fe' },
  { id: 'employee',  label: 'Employee',  color: '#10b981', bg: '#d1fae5' },
];

const ACTIONS = [
  { key: 'can_view',   label: 'View',   short: 'V', icon: FiEye    },
  { key: 'can_create', label: 'Create', short: 'C', icon: FiPlus   },
  { key: 'can_update', label: 'Edit',   short: 'E', icon: FiEdit2  },
  { key: 'can_delete', label: 'Delete', short: 'D', icon: FiTrash2 },
];

const PRESETS = [
  { label: 'Full Access',  values: { can_view: true,  can_create: true,  can_update: true,  can_delete: true  } },
  { label: 'View Only',    values: { can_view: true,  can_create: false, can_update: false, can_delete: false } },
  { label: 'No Access',    values: { can_view: false, can_create: false, can_update: false, can_delete: false } },
];

// Build key: "hr_admin::courses"
const key = (role, resource) => `${role}::${resource}`;

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function RolePermissionsPage() {
  const router = useRouter();
  const { showToast, ToastComponent } = useToast();

  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(null); // key of the cell being saved
  const [perms,    setPerms]    = useState({});   // { "role::resource": {can_view,can_create,...} }
  const [resetting, setResetting] = useState(null);

  // ── Auth guard ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!getToken()) { router.push('/login'); return; }
    const u = getUser();
    if (u?.role !== 'super_admin') { router.push('/dashboard'); return; }
    loadAll();
  }, []);

  const loadAll = async () => {
    setLoading(true);
    try {
      const rows = await rolePermissionsAPI.getAll();
      const map = {};
      rows.forEach(r => { map[key(r.role, r.resource)] = r; });
      setPerms(map);
    } catch {
      showToast('Failed to load permissions', 'error');
    } finally {
      setLoading(false);
    }
  };

  // ── Toggle a single checkbox ─────────────────────────────────────────────────
  const toggle = useCallback(async (role, resource, action) => {
    const k = key(role, resource);
    const current = perms[k];
    if (!current) return;

    const newVal = !current[action];
    const patch  = { [action]: newVal };

    // Optimistic update
    setPerms(prev => ({ ...prev, [k]: { ...prev[k], [action]: newVal } }));
    setSaving(`${k}::${action}`);

    try {
      await rolePermissionsAPI.update(role, resource, patch);
      clearPermissionsCache();
    } catch (err) {
      // Revert on failure
      setPerms(prev => ({ ...prev, [k]: { ...prev[k], [action]: !newVal } }));
      showToast(err?.message || 'Failed to save', 'error');
    } finally {
      setSaving(null);
    }
  }, [perms]);

  // ── Apply preset to all resources for a role ──────────────────────────────────
  const applyPreset = async (role, preset) => {
    if (!confirm(`Apply "${preset.label}" to all resources for ${role}?`)) return;
    setSaving(`bulk::${role}`);
    try {
      await rolePermissionsAPI.bulkUpdate(role, preset.values);
      clearPermissionsCache();
      await loadAll();
      showToast(`"${preset.label}" applied to ${role}`);
    } catch {
      showToast('Failed to apply preset', 'error');
    } finally {
      setSaving(null);
    }
  };

  // ── Reset a role to factory defaults ─────────────────────────────────────────
  const resetRole = async (role) => {
    if (!confirm(`Reset ${role} permissions to factory defaults?`)) return;
    setResetting(role);
    try {
      await rolePermissionsAPI.resetDefaults(role);
      clearPermissionsCache();
      await loadAll();
      showToast(`${role} reset to defaults`);
    } catch {
      showToast('Failed to reset', 'error');
    } finally {
      setResetting(null);
    }
  };

  const resetAll = async () => {
    if (!confirm('Reset ALL role permissions to factory defaults?')) return;
    setResetting('all');
    try {
      await rolePermissionsAPI.resetDefaults(null);
      clearPermissionsCache();
      await loadAll();
      showToast('All permissions reset to defaults');
    } catch {
      showToast('Failed to reset', 'error');
    } finally {
      setResetting(null);
    }
  };

  if (loading) return <Layout><Loading /></Layout>;

  return (
    <Layout>
      {ToastComponent}

      {/* ── Header ── */}
      <div className="page-header-block">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 className="page-header-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <FiShield size={22} color="var(--brand)" /> Role Permissions
            </h1>
            <p className="page-header-desc">
              Control what each role can see and do. Super Admin always has full access and cannot be restricted.
            </p>
          </div>
          <button
            className="btn btn-ghost"
            onClick={resetAll}
            disabled={!!resetting}
            style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
          >
            <FiRefreshCw size={13} /> Reset All to Defaults
          </button>
        </div>
      </div>

      {/* ── Legend ── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
        padding: '12px 18px', borderRadius: 12, marginBottom: 24,
        background: 'var(--brand-light,#ede9fe)', border: '1.5px solid #c4b5fd',
        fontSize: 12, color: 'var(--brand)',
      }}>
        <FiInfo size={14} style={{ flexShrink: 0 }} />
        <span><strong>V</strong> = View &nbsp;|&nbsp; <strong>C</strong> = Create &nbsp;|&nbsp; <strong>E</strong> = Edit &nbsp;|&nbsp; <strong>D</strong> = Delete</span>
        <span style={{ marginLeft: 'auto', color: 'var(--text-muted)', fontWeight: 500 }}>
          Changes save instantly · clears user permission cache
        </span>
      </div>

      {/* ── Permission matrix ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>

        {/* Role header cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '240px repeat(3, 1fr)',
          gap: 0, marginBottom: 4,
        }}>
          <div /> {/* empty cell above resource labels */}
          {MANAGED_ROLES.map(role => (
            <RoleHeaderCard
              key={role.id}
              role={role}
              onPreset={(preset) => applyPreset(role.id, preset)}
              onReset={() => resetRole(role.id)}
              resetting={resetting === role.id}
              savingBulk={saving === `bulk::${role.id}`}
            />
          ))}
        </div>

        {/* Action sub-headers */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '240px repeat(3, 1fr)',
          gap: 0,
          background: 'var(--bg-soft)',
          borderRadius: '10px 10px 0 0',
          border: '1.5px solid var(--border)',
          borderBottom: 'none',
        }}>
          <div style={{ padding: '10px 16px', fontSize: 11, fontWeight: 700, color: 'var(--text-sub)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Resource
          </div>
          {MANAGED_ROLES.map(role => (
            <div key={role.id} style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', borderLeft: '1px solid var(--border)' }}>
              {ACTIONS.map(a => (
                <div key={a.key} style={{
                  padding: '10px 4px', textAlign: 'center',
                  fontSize: 10, fontWeight: 700, color: 'var(--text-muted)',
                  textTransform: 'uppercase', letterSpacing: '0.05em',
                }}>
                  {a.short}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Resource rows */}
        {RESOURCES.map((resource, idx) => {
          const isLast = idx === RESOURCES.length - 1;
          return (
            <div
              key={resource.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '240px repeat(3, 1fr)',
                gap: 0,
                border: '1.5px solid var(--border)',
                borderTop: 'none',
                borderRadius: isLast ? '0 0 10px 10px' : 0,
                background: idx % 2 === 0 ? 'var(--bg)' : 'var(--bg-soft)',
              }}
            >
              {/* Resource label */}
              <div style={{ padding: '14px 16px' }}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text)' }}>{resource.label}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.4 }}>{resource.desc}</div>
              </div>

              {/* Permission cells per role */}
              {MANAGED_ROLES.map(role => {
                const perm = perms[key(role.id, resource.id)] || {};
                return (
                  <div
                    key={role.id}
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', borderLeft: '1px solid var(--border)' }}
                  >
                    {ACTIONS.map(action => {
                      const cellKey = `${key(role.id, resource.id)}::${action.key}`;
                      const isChecked = !!perm[action.key];
                      const isSaving  = saving === cellKey;
                      return (
                        <PermCell
                          key={action.key}
                          checked={isChecked}
                          saving={isSaving}
                          roleColor={role.color}
                          onClick={() => toggle(role.id, resource.id, action.key)}
                          label={`${role.label} ${action.label} ${resource.label}`}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* ── Super admin note ── */}
      <div style={{
        marginTop: 24, padding: '14px 18px', borderRadius: 12,
        background: '#fefce8', border: '1.5px solid #fde68a',
        fontSize: 13, color: '#92400e', display: 'flex', alignItems: 'center', gap: 10,
      }}>
        <FiShield size={15} style={{ flexShrink: 0 }} />
        <span>
          <strong>Super Admin</strong> always has full unrestricted access to all features and cannot be configured here.
        </span>
      </div>
    </Layout>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function RoleHeaderCard({ role, onPreset, onReset, resetting, savingBulk }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{
      padding: '12px 14px', margin: '0 4px 4px',
      borderRadius: 12, border: `1.5px solid ${role.color}33`,
      background: role.bg, position: 'relative',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: '0.88rem', color: role.color }}>{role.label}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Click cells to toggle</div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <div style={{ position: 'relative' }}>
            <button
              onClick={() => setOpen(v => !v)}
              disabled={savingBulk}
              title="Quick presets"
              style={{
                padding: '5px 10px', borderRadius: 8, fontSize: 11, fontWeight: 600,
                border: `1.5px solid ${role.color}66`, background: 'white',
                color: role.color, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4,
              }}
            >
              <FiZap size={11} />
              {savingBulk ? 'Applying…' : 'Preset'}
            </button>
            {open && (
              <div style={{
                position: 'absolute', top: '110%', right: 0, zIndex: 100,
                background: 'var(--bg)', border: '1.5px solid var(--border)',
                borderRadius: 10, boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                minWidth: 130, overflow: 'hidden',
              }}
                onMouseLeave={() => setOpen(false)}
              >
                {PRESETS.map(p => (
                  <button
                    key={p.label}
                    onClick={() => { setOpen(false); onPreset(p); }}
                    style={{
                      display: 'block', width: '100%', textAlign: 'left',
                      padding: '9px 14px', fontSize: 12, fontWeight: 600,
                      background: 'none', border: 'none', cursor: 'pointer',
                      color: 'var(--text)', borderBottom: '1px solid var(--border)',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-soft)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'none'}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <button
            onClick={onReset}
            disabled={resetting}
            title="Reset to defaults"
            style={{
              padding: '5px 8px', borderRadius: 8, fontSize: 11,
              border: '1.5px solid var(--border)', background: 'white',
              color: 'var(--text-muted)', cursor: 'pointer',
            }}
          >
            <FiRefreshCw size={11} />
          </button>
        </div>
      </div>
    </div>
  );
}

function PermCell({ checked, saving, roleColor, onClick, label }) {
  return (
    <button
      onClick={onClick}
      disabled={saving}
      title={label}
      aria-label={label}
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        height: '100%', minHeight: 52, width: '100%',
        background: 'none', border: 'none', cursor: saving ? 'wait' : 'pointer',
        transition: 'background 0.1s',
      }}
      onMouseEnter={e => { e.currentTarget.style.background = 'var(--bg-soft)'; }}
      onMouseLeave={e => { e.currentTarget.style.background = 'none'; }}
    >
      {saving ? (
        <div style={{
          width: 20, height: 20, borderRadius: 5,
          border: `2px solid ${roleColor}44`,
          borderTopColor: roleColor,
          animation: 'spin 0.6s linear infinite',
        }} />
      ) : checked ? (
        <div style={{
          width: 22, height: 22, borderRadius: 6,
          background: roleColor, display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          boxShadow: `0 2px 8px ${roleColor}44`,
        }}>
          <FiCheck size={13} color="#fff" strokeWidth={3} />
        </div>
      ) : (
        <div style={{
          width: 22, height: 22, borderRadius: 6,
          border: '1.5px solid var(--border)',
          background: 'var(--bg-soft)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <FiX size={11} color="var(--text-dim)" />
        </div>
      )}
    </button>
  );
}
