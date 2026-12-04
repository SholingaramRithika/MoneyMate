import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileNav from './MobileNav';

const SIDEBAR_KEY = 'smartspend-sidebar';

export default function Layout() {
  // Collapsed by default on narrower screens, expanded on wide desktops. The user's choice is remembered.
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    const stored = localStorage.getItem(SIDEBAR_KEY);
    if (stored === 'collapsed' || stored === 'expanded') return stored === 'collapsed';
    return window.innerWidth < 1200;
  });

  useEffect(() => {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? 'collapsed' : 'expanded');
  }, [collapsed]);

  return (
    <div className="flex h-dvh overflow-hidden bg-canvas text-fg">
      <Sidebar collapsed={collapsed} onToggle={() => setCollapsed((v) => !v)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <main className="flex-1 overflow-y-auto overflow-x-hidden px-4 pb-28 pt-5 sm:px-6 md:pb-10 lg:px-8">
          <div className="mx-auto w-full max-w-[1600px]">
            {/* Keyed by path so each page fades in on navigation. */}
            <div key={location.pathname} className="animate-fade-in">
              <Outlet />
            </div>
          </div>
        </main>
      </div>
      <MobileNav />
    </div>
  );
}
