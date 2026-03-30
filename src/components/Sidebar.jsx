import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  FiGrid, FiBookOpen, FiUsers, FiLayers,
  FiChevronLeft, FiChevronRight,
  FiAward, FiActivity,
  FiCompass, FiBarChart2, FiClipboard, FiVideo,
  FiTrendingUp, FiRadio, FiSettings, FiZap, FiShield,
  FiHelpCircle, FiLogOut,
} from 'react-icons/fi';
import { getUser, authAPI } from '../lib/api';
import { useRouter as useNextRouter } from 'next/router';

// ─── Nav groups per role ───────────────────────────────────────────────────────
const employeeNav = {
  main: [
    { href: '/employee/dashboard',    Icon: FiGrid,       label: 'Dashboard'    },
    { href: '/employee/my-courses',   Icon: FiBookOpen,   label: 'My Courses'   },
    { href: '/employee/assignments',  Icon: FiClipboard,  label: 'Assignments'  },
    { href: '/employee/live-classes', Icon: FiVideo,      label: 'Live Classes' },
    { href: '/employee/explore',      Icon: FiCompass,    label: 'Explore'      },
    { href: '/employee/leaderboard',  Icon: FiTrendingUp, label: 'Leaderboard'  },
    { href: '/employee/certificates', Icon: FiAward,      label: 'Certificates' },
    { href: '/employee/study-groups', Icon: FiUsers,      label: 'Study Groups' },
    { href: '/employee/progress',     Icon: FiBarChart2,  label: 'Progress'     },
  ],
};

const hrNav = {
  main: [
    { href: '/dashboard',              Icon: FiGrid,     label: 'Overview'     },
    { href: '/employees',              Icon: FiUsers,    label: 'Users'        },
    { href: '/courses',                Icon: FiBookOpen, label: 'Courses'      },
    { href: '/departments',            Icon: FiLayers,   label: 'Departments'  },
    { href: '/live-classes',           Icon: FiVideo,    label: 'Live Classes' },
    { href: '/superadmin/auto-assign', Icon: FiZap,      label: 'Auto-Assign'  },
    { href: '/admin/activity',         Icon: FiActivity, label: 'Activity'     },
  ],
};

const managerNav = {
  main: [
    { href: '/dashboard',     Icon: FiGrid,     label: 'Overview'    },
    { href: '/employees',     Icon: FiUsers,    label: 'My Team'     },
    { href: '/courses',       Icon: FiBookOpen, label: 'Courses'     },
    { href: '/departments',   Icon: FiLayers,   label: 'Departments' },
    { href: '/live-classes',  Icon: FiVideo,    label: 'Live Classes'},
  ],
};

const superNav = {
  main: [
    { href: '/superadmin/overview',         Icon: FiGrid,     label: 'Overview'     },
    { href: '/superadmin/users',            Icon: FiUsers,    label: 'Users'        },
    { href: '/superadmin/courses',          Icon: FiBookOpen, label: 'Courses'      },
    { href: '/superadmin/departments',      Icon: FiLayers,   label: 'Departments'  },
    { href: '/superadmin/content',          Icon: FiVideo,    label: 'Content'      },
    { href: '/live-classes',                Icon: FiRadio,    label: 'Live Classes' },
    { href: '/superadmin/auto-assign',      Icon: FiZap,      label: 'Auto-Assign'  },
    { href: '/superadmin/role-permissions', Icon: FiShield,   label: 'Permissions'  },
    { href: '/superadmin/activity',         Icon: FiActivity, label: 'Activity'     },
  ],
};

function getNavForRole(role) {
  switch (role) {
    case 'super_admin': return { groups: superNav,    label: 'Super Admin' };
    case 'hr_admin':    return { groups: hrNav,        label: 'HR Admin'    };
    case 'manager':     return { groups: managerNav,   label: 'Manager'     };
    default:            return { groups: employeeNav,  label: 'Main'        };
  }
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
export function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }) {
  const router = useRouter();
  const path   = router.pathname;

  const [user, setUser] = useState(null);

  useEffect(() => { setUser(getUser()); }, []);

  const { groups, label: roleLabel } = getNavForRole(user?.role);
  const filtered = null;

  const handleLogout = () => {
    authAPI.logout();
    router.push('/login');
  };

  // Progress card — show for employees
  const isEmployee = !user?.role || user?.role === 'employee';

  return (
    <aside className={`sb ${collapsed ? 'sb-collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>

      {/* ── Header: logo + collapse btn ── */}
      <div className="sb-header">
        {!collapsed && (
          <div className="sb-logo">
            <img src="/bryte.png" alt="Bryte" className="sb-logo-img" />
          </div>
        )}
        {collapsed && (
          <div className="sb-logo-icon">
            <img src="/bryte.png" alt="Bryte" className="sb-logo-icon-img" />
          </div>
        )}
        <button className="sb-collapse-btn" onClick={onToggle || onMobileClose} title={collapsed ? 'Expand' : 'Collapse'}>
          {collapsed ? <FiChevronRight size={15} /> : <FiChevronLeft size={15} />}
        </button>
      </div>

      {/* ── Nav ── */}
      <nav className="sb-nav" suppressHydrationWarning>
        {(filtered || Object.entries(groups)).map((entry, gi) => {
          // When searching, entry is a nav item; otherwise it's [groupKey, items]
          if (filtered) {
            const item = entry;
            const active = path === item.href || path.startsWith(item.href + '/');
            return (
              <Link key={item.href} href={item.href}
                className={`sb-item ${active ? 'active' : ''}`}
                title={collapsed ? item.label : undefined}
                onClick={onMobileClose}
              >
                <span className="sb-item-icon"><item.Icon size={18} /></span>
                {!collapsed && <span className="sb-item-label">{item.label}</span>}
              </Link>
            );
          }

          const [groupKey, items] = entry;
          return (
            <div key={groupKey} className="sb-group">
              {!collapsed && (
                <div className="sb-group-label" suppressHydrationWarning>
                  {groupKey === 'main' ? roleLabel : groupKey}
                </div>
              )}
              {items.map(({ href, Icon, label }) => {
                const active = path === href || path.startsWith(href + '/');
                return (
                  <Link key={href} href={href}
                    className={`sb-item ${active ? 'active' : ''}`}
                    title={collapsed ? label : undefined}
                    onClick={onMobileClose}
                  >
                    <span className="sb-item-icon"><Icon size={18} /></span>
                    {!collapsed && <span className="sb-item-label">{label}</span>}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* ── Progress / upgrade card (employees only, expanded) ── */}
      {!collapsed && isEmployee && user && (
        <div className="sb-promo-card" suppressHydrationWarning>
          <button className="sb-promo-close" onClick={e => e.currentTarget.closest('.sb-promo-card').style.display='none'}>×</button>
          <div className="sb-promo-ring">
            <svg viewBox="0 0 44 44" className="sb-promo-svg">
              <circle cx="22" cy="22" r="18" fill="none" stroke="rgba(91,94,244,0.15)" strokeWidth="4"/>
              <circle cx="22" cy="22" r="18" fill="none" stroke="var(--brand)" strokeWidth="4"
                strokeDasharray="113" strokeDashoffset="40"
                strokeLinecap="round" transform="rotate(-90 22 22)"/>
            </svg>
            <span className="sb-promo-pct">65%</span>
          </div>
          <div className="sb-promo-title">Learning progress</div>
          <div className="sb-promo-desc">Keep going! You're making great progress on your courses.</div>
          <Link href="/employee/progress" className="sb-promo-btn">View Progress</Link>
        </div>
      )}

      {/* ── Bottom: settings + help ── */}
      <div className="sb-bottom" suppressHydrationWarning>
        <Link href={user?.role === 'super_admin' ? '/superadmin/settings' : '/profile'}
          className={`sb-item ${path.includes('settings') || path.includes('profile') ? 'active' : ''}`}
          title={collapsed ? 'Settings' : undefined}
          onClick={onMobileClose}
        >
          <span className="sb-item-icon"><FiSettings size={18} /></span>
          {!collapsed && <span className="sb-item-label">Settings</span>}
        </Link>
        <Link href="/profile"
          className="sb-item"
          title={collapsed ? 'Help' : undefined}
          onClick={onMobileClose}
        >
          <span className="sb-item-icon"><FiHelpCircle size={18} /></span>
          {!collapsed && <span className="sb-item-label">Help</span>}
        </Link>
      </div>

      {/* ── User footer ── */}
      {user && (
        <div className="sb-user" suppressHydrationWarning>
          <div className="sb-user-avatar">
            {(user.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="sb-user-info">
              <div className="sb-user-name">{user.name}</div>
              <div className="sb-user-email">{user.email}</div>
            </div>
          )}
          {!collapsed && (
            <button className="sb-logout-btn" onClick={handleLogout} title="Logout">
              <FiLogOut size={15} />
            </button>
          )}
        </div>
      )}
    </aside>
  );
}

export default Sidebar;
