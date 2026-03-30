import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import '../styles/globals.css';
import '../styles/design-system.css';
import '../styles/sidebar.css';
import '../components/components.css';
import { ServerStatusBanner, TopBar } from '../components/components';
import { Sidebar } from '../components/Sidebar';
import { loadPermissions } from '../lib/permissions';

// Pages that render their own full-screen layout (no sidebar/topbar)
const NO_LAYOUT_ROUTES = ['/login', '/register', '/', '/404'];

function shouldShowLayout(pathname) {
  return !NO_LAYOUT_ROUTES.includes(pathname) && !pathname.startsWith('/api/');
}

import { FloatingChat } from '../components/FloatingChat';

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile sidebar on route change
  useEffect(() => { setMobileOpen(false); }, [router.asPath]);

  // Pre-warm the permission cache once the user is on an authenticated page
  useEffect(() => { loadPermissions(); }, []);

  const withLayout = shouldShowLayout(router.pathname);

  if (!withLayout) {
    return (
      <>
        <ServerStatusBanner />
        <Component {...pageProps} />
      </>
    );
  }

  return (
    <>
      <ServerStatusBanner />
      <div className="page-wrapper">
        {/* Mobile overlay */}
        {mobileOpen && (
          <div
            className="sidebar-mobile-overlay"
            onClick={() => setMobileOpen(false)}
          />
        )}
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed(v => !v)}
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
        />
        <main className={`main-content ${collapsed ? 'main-content-wide' : ''}`}>
          {/* Mobile hamburger */}
          <button
            className="sidebar-mobile-toggle"
            onClick={() => setMobileOpen(v => !v)}
            aria-label="Open menu"
          >
            <span /><span /><span />
          </button>
          <Component {...pageProps} key={router.asPath} />
        </main>
      </div>
      <FloatingChat />
    </>
  );
}
