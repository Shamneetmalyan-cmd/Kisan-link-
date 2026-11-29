import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router';
import { AppProvider, useApp } from './context/AppContext';
import { Navigation } from './components/Navigation';
import { LoginPage } from './components/LoginPage';
import { ProfileSetup } from './pages/ProfileSetup';
import { CommunityPage } from './pages/CommunityPage';
import { SchemesPage } from './pages/SchemesPage';
import { ResourcesPage } from './pages/ResourcesPage';
import { ChatPage } from './pages/ChatPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminDashboard } from './pages/AdminDashboard';
import { PasswordChangePage } from './pages/PasswordChangePage';
import { SearchModal } from './components/SearchModal';
import { NotificationPanel } from './components/NotificationPanel';
import { HeroSection } from './components/HeroSection';
import { CommunityPosts } from './components/CommunityPosts';
import { GovernmentSchemes } from './components/GovernmentSchemes';
import { SuggestedUsers } from './components/SuggestedUsers';
import { api, jsonBody } from './lib/api';

function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      <HeroSection />

      <div className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <CommunityPosts />
          </div>

          <div>
            <GovernmentSchemes />
          </div>

          <div>
            <SuggestedUsers />
          </div>
        </div>
      </div>

      <footer className="bg-green-900 text-white py-8 mt-12">
        <div className="max-w-7xl mx-auto px-4 text-center">
          <p className="mb-2">© 2026 KisanMilan. Empowering farmers across India.</p>
          <p className="text-green-200 text-sm">Built with love for our farming community</p>
        </div>
      </footer>
    </div>
  );
}

function AppContent() {
  const { currentUser, setCurrentUser, ready } = useApp();
  const [showLogin, setShowLogin] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  useEffect(() => {
    if (ready && !currentUser) {
      setShowLogin(true);
    }
  }, [currentUser, ready]);

  const handleLogin = async (email: string, password: string, createAccount: boolean) => {
    const { user } = await api<{ user: import('./context/AppContext').User }>(createAccount ? '/auth/signup' : '/auth/login', {
      method: 'POST', body: jsonBody({ email, password }),
    });
    setCurrentUser(user);
    setShowLogin(false);
  };

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-green-50 text-green-800" role="status">Loading KisanMilan…</div>;
  }

  if (showLogin) {
    return <LoginPage onLogin={handleLogin} />;
  }

  if (currentUser?.mustChangePassword) {
    return <PasswordChangePage />;
  }

  const isAdmin = currentUser?.role === 'admin';

  if (isAdmin) {
    return <AdminDashboard />;
  }

  const needsProfileSetup = currentUser && !currentUser.name;

  if (needsProfileSetup) {
    return <ProfileSetup />;
  }

  if (!currentUser) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white">
      <Navigation
        onSearchClick={() => setShowSearch(true)}
        onNotificationClick={() => setShowNotifications(true)}
      />

      {showSearch && <SearchModal onClose={() => setShowSearch(false)} />}
      {showNotifications && <NotificationPanel onClose={() => setShowNotifications(false)} />}

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/community" element={<CommunityPage />} />
        <Route path="/schemes" element={<SchemesPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/edit" element={<ProfileSetup editing />} />
        <Route path="/profile/:userId" element={<ProfilePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </BrowserRouter>
  );
}
