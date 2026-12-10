import React, { lazy, Suspense, useEffect, useState } from 'react';
import { AppProvider } from './AppContext.jsx';
import Storefront from './Storefront.jsx';

const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

function AdminBootSkeleton() {
  return (
    <div className="min-h-dvh bg-[#0c0d10] text-white p-4 sm:p-6" aria-label="এডমিন প্যানেল লোড হচ্ছে">
      <div className="max-w-6xl mx-auto space-y-4 animate-pulse">
        <div className="h-14 rounded-2xl bg-white/5" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-24 rounded-2xl bg-white/5" />
          ))}
        </div>
        <div className="h-80 rounded-2xl bg-white/5" />
      </div>
    </div>
  );
}

function isAdminRoute() {
  return /^#\/?admin\/?$/i.test(window.location.hash);
}

export default function App() {
  const [adminMode, setAdminMode] = useState(isAdminRoute);

  useEffect(() => {
    const sync = () => setAdminMode(isAdminRoute());
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  if (adminMode) {
    return (
      <Suspense fallback={<AdminBootSkeleton />}>
        <AdminApp />
      </Suspense>
    );
  }

  return (
    <AppProvider>
      <Storefront />
    </AppProvider>
  );
}
