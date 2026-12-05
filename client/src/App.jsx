import React, { useEffect, useState } from 'react';
import { AppProvider } from './AppContext.jsx';
import Storefront from './Storefront.jsx';
import AdminApp from './admin/AdminApp.jsx';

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

  if (adminMode) return <AdminApp />;

  return (
    <AppProvider>
      <Storefront />
    </AppProvider>
  );
}
