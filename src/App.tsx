import { useEffect, useState } from 'react';
import { AdminPage } from './pages/AdminPage';
import { GalleryPage } from './pages/GalleryPage';
import { InvitationPage } from './pages/InvitationPage';
import type { AppView } from './types/wedding';

function getViewFromHash(): AppView {
  const hash = window.location.hash.replace('#', '');
  if (hash === 'galeria-completa' || hash === 'gallery') return 'gallery';
  if (hash === 'admin' || hash === 'panel-novios') return 'admin';
  return 'invitation';
}

export default function App() {
  const [view, setView] = useState<AppView>(() => getViewFromHash());

  useEffect(() => {
    const onHashChange = () => {
      setView(getViewFromHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = (nextView: AppView) => {
    setView(nextView);
    if (nextView === 'gallery') {
      window.location.hash = 'galeria-completa';
    } else if (nextView === 'admin') {
      window.location.hash = 'admin';
    } else {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (view === 'gallery') {
    return <GalleryPage onNavigate={handleNavigate} />;
  }

  if (view === 'admin') {
    return <AdminPage onNavigate={handleNavigate} />;
  }

  return <InvitationPage onNavigate={handleNavigate} />;
}
