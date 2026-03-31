import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import '../styles/globals.css';
import '../styles/design-system.css';
import '../styles/sidebar.css';
import '../components/components.css';
import { ServerStatusBanner, TopBar } from '../components/components';
import { Sidebar } from '../components/Sidebar';
import { loadPermissions } from '../lib/permissions';

const NO_LAYOUT_ROUTES = ['/login', '/register', '/', '/404'];

function shouldShowLayout(pathname) {
  return !NO_LAYOUT_ROUTES.includes(pathname) && !pathname.startsWith('/api/');
}

import { FloatingChat } from '../components/FloatingChat';

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [visible, setVisible] = useState(false);

  // Fade-in on every route change
  useEffect(() => {
    setVisible(false);
    const t = setTimeout(() => setVisible(true), 30);
    return () => clearTimeout(t);
  }, [router.asPath]);

  useEffect(() => { setMobileOpen(false); }, [router.asPath]);
  useEffect(() => { loadPermissions(); }, []);

  const withLayout = shouldShowLayout(router.pathname);

  const fadeStyle = {
    opacity: visible ? 1 : 0,
    transition: 'opacity 0.45s ease',
  };

  if (!withLayout) {
    return (
      <>
        <ServerStatusBanner />
        <div style={fadeStyle}>
          <Component {...pageProps} />
        </div>
      </>
    );
  }

  return (
    <>
      <ServerStatusBanner />
      <div className="page-wrapper">
        {mobileOpen && (
          <div className="sidebar-mobile-overlay" onClick={() => setMobileOpen(false)} />
        )}
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed(v => !v)}
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
        />
        <main className={`main-content ${collapsed ? 'main-content-wide' : ''}`}>
          <button
            className="sidebar-mobile-toggle"
            onClick={() => setMobileOpen(v => !v)}
            aria-label="Open menu"
          >
            <span /><span /><span />
          </button>
          <div style={fadeStyle}>
            <Component {...pageProps} key={router.asPath} />
          </div>
        </main>
      </div>
      <FloatingChat />
    </>
  );
}
