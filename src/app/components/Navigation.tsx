import { useState } from 'react';
import { MessageCircle, Leaf, Search, Bell, User, Home, BookOpen, FileText, Briefcase, LogOut } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import { useApp } from '../context/AppContext';

interface NavigationProps {
  onSearchClick: () => void;
  onNotificationClick: () => void;
}

export function Navigation({ onSearchClick, onNotificationClick }: NavigationProps) {
  const location = useLocation();
  const { currentUser, notifications, logout } = useApp();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const unreadCount = notifications.filter(n => !n.read).length;

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav className="bg-white border-b border-green-100 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto px-3 py-3 sm:px-4 sm:py-4">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Leaf className="h-6 w-6 text-green-600 md:h-8 md:w-8" />
            <h1 className="text-lg font-bold text-green-800 sm:text-xl md:text-2xl">
              KisanMilan
            </h1>
          </Link>

          <div className="flex items-center gap-2 sm:gap-4 md:gap-6">
            <Link
              to="/community"
              aria-label="Community"
              className={`flex items-center gap-2 transition-colors ${
                isActive('/community') ? 'text-green-600' : 'text-gray-700 hover:text-green-600'
              }`}
            >
              <Home className="w-5 h-5" />
              <span className="hidden md:inline font-medium">Community</span>
            </Link>

            <Link
              to="/schemes"
              aria-label="Schemes"
              className={`flex items-center gap-2 transition-colors ${
                isActive('/schemes') ? 'text-green-600' : 'text-gray-700 hover:text-green-600'
              }`}
            >
              <Briefcase className="w-5 h-5" />
              <span className="hidden md:inline font-medium">Schemes</span>
            </Link>

            <Link
              to="/resources"
              aria-label="Resources"
              className={`flex items-center gap-2 transition-colors ${
                isActive('/resources') ? 'text-green-600' : 'text-gray-700 hover:text-green-600'
              }`}
            >
              <BookOpen className="w-5 h-5" />
              <span className="hidden md:inline font-medium">Resources</span>
            </Link>

            <Link
              to="/chat"
              aria-label="Chat"
              className={`flex items-center gap-2 transition-colors ${
                isActive('/chat') ? 'text-green-600' : 'text-gray-700 hover:text-green-600'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
              <span className="hidden md:inline font-medium">Chat</span>
            </Link>

            <button
              onClick={onSearchClick}
              type="button"
              aria-label="Search farmers"
              className="text-gray-700 hover:text-green-600 transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>

            <button
              onClick={onNotificationClick}
              type="button"
              aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
              className="text-gray-700 hover:text-green-600 transition-colors relative"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs font-bold text-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>

            {currentUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((open) => !open)}
                  aria-label="Open account menu"
                  aria-haspopup="menu"
                  aria-expanded={accountMenuOpen}
                  className="flex items-center rounded-full focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-offset-2"
                >
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-8 h-8 rounded-full object-cover border-2 border-green-600"
                  />
                </button>
                {accountMenuOpen && (
                  <div role="menu" className="absolute right-0 mt-2 w-44 rounded-xl border border-green-100 bg-white p-1.5 shadow-lg">
                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-green-50 hover:text-green-700"
                    >
                      <User className="h-4 w-4" />
                      Profile
                    </Link>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        void logout().catch((error) => window.alert(error instanceof Error ? error.message : 'Logout failed.'));
                        setAccountMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
