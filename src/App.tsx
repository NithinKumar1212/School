import { useState } from 'react';
import { PublicWebsite } from './components/PublicWebsite';
import { PortalLogin } from './components/PortalLogin';
import { TeacherPortal } from './components/TeacherPortal';
import { AdminPortal } from './components/AdminPortal';
import type { AuthUser } from './types';

type ActiveView = 'public' | 'login' | 'portal';

export default function App() {
  const [view, setView] = useState<ActiveView>('public');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [portalWorkspace, setPortalWorkspace] = useState<'admin' | 'teacher'>('admin');

  function handleOpenPortal() {
    if (authToken && currentUser) {
      setView('portal');
    } else {
      setView('login');
    }
  }

  function handleAuthenticated(token: string, user: AuthUser) {
    setAuthToken(token);
    setCurrentUser(user);
    setPortalWorkspace(user.role === 'admin' ? 'admin' : 'teacher');
    setView('portal');
  }

  function handleSignOut() {
    setAuthToken(null);
    setCurrentUser(null);
    setPortalWorkspace('admin');
    setView('login');
  }

  if (view === 'portal' && authToken && currentUser) {
    if (currentUser.role === 'admin' && portalWorkspace === 'admin') {
      return (
        <AdminPortal
          user={currentUser}
          token={authToken}
          onViewPublicSite={() => setView('public')}
          onOpenTeacherWorkspace={() => setPortalWorkspace('teacher')}
          onSignOut={handleSignOut}
        />
      );
    }
    return (
      <TeacherPortal
        user={currentUser}
        token={authToken}
        onViewPublicSite={() => setView('public')}
        onSwitchToAdminPortal={
          currentUser.role === 'admin' ? () => setPortalWorkspace('admin') : undefined
        }
        onSignOut={handleSignOut}
      />
    );
  }

  if (view === 'login') {
    return (
      <PortalLogin
        onBackToSite={() => setView('public')}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <PublicWebsite
      currentUser={currentUser}
      onOpenPortal={handleOpenPortal}
    />
  );
}
