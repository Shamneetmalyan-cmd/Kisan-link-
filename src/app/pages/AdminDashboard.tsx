import { useEffect, useState } from 'react';
import { Users, MessageSquare, Heart, TrendingUp, LogOut, Search, FileText, Ban, CheckCircle, UserPlus, MapPin, KeyRound, Copy, Settings, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { useNavigate } from 'react-router';
import { api } from '../lib/api';
import type { Post, User } from '../context/AppContext';

interface AdminOverview {
  users: User[];
  posts: Post[];
  counts: { users: number; todayUsers: number; posts: number; likes: number; comments: number; openReports: number; listings: number };
}

export function AdminDashboard() {
  const navigate = useNavigate();
  const { currentUser, setCurrentUser, users, posts, notifications, blockUser, unblockUser, logout } = useApp();
  const [activeTab, setActiveTab] = useState<'users' | 'posts' | 'analytics' | 'notifications'>('analytics');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [pendingUserId, setPendingUserId] = useState<string | null>(null);
  const [credentialNotice, setCredentialNotice] = useState<{ email: string; temporaryPassword: string } | null>(null);
  const [credentialCopied, setCredentialCopied] = useState(false);
  const [error, setError] = useState('');
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [passwordCurrentPassword, setPasswordCurrentPassword] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [confirmAdminPassword, setConfirmAdminPassword] = useState('');
  const [accountSaving, setAccountSaving] = useState<'email' | 'password' | null>(null);
  const [accountNotice, setAccountNotice] = useState('');

  useEffect(() => {
    let active = true;
    api<AdminOverview>('/admin/overview')
      .then((result) => { if (active) setOverview(result); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Dashboard data could not be loaded.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) { setSearchResults(null); setSearching(false); return; }
    let active = true;
    setSearching(true);
    const timer = window.setTimeout(() => {
      api<{ users: User[] }>(`/admin/users?q=${encodeURIComponent(query)}&limit=100`)
        .then(({ users: results }) => { if (active) { setSearchResults(results); setError(''); } })
        .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'User search failed.'); })
        .finally(() => { if (active) setSearching(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [searchQuery]);

  const handleLogout = () => { void logout().then(() => navigate('/')).catch((error) => window.alert(error.message || 'Logout failed.')); };

  const handleBlockUser = async (userId: string) => {
    if (!window.confirm('Are you sure you want to block this user?')) return;
    setPendingUserId(userId);
    setError('');
    try {
      await blockUser(userId);
      setOverview((previous) => previous ? { ...previous, users: previous.users.map((user) => user.id === userId ? { ...user, isBlocked: true } : user) } : previous);
      setSearchResults((previous) => previous?.map((user) => user.id === userId ? { ...user, isBlocked: true } : user) ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'User could not be blocked.');
    } finally {
      setPendingUserId(null);
    }
  };

  const handleUnblockUser = async (userId: string) => {
    setPendingUserId(userId);
    setError('');
    try {
      await unblockUser(userId);
      setOverview((previous) => previous ? { ...previous, users: previous.users.map((user) => user.id === userId ? { ...user, isBlocked: false } : user) } : previous);
      setSearchResults((previous) => previous?.map((user) => user.id === userId ? { ...user, isBlocked: false } : user) ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'User could not be unblocked.');
    } finally {
      setPendingUserId(null);
    }
  };

  const handleIssueTemporaryPassword = async (user: User) => {
    if (!window.confirm(`Issue a new temporary password for ${user.email}? Their existing sessions will be signed out.`)) return;
    setPendingUserId(user.id);
    setCredentialNotice(null);
    setCredentialCopied(false);
    setError('');
    try {
      const credentials = await api<{ email: string; temporaryPassword: string }>(`/admin/users/${encodeURIComponent(user.id)}/temporary-password`, { method: 'POST' });
      setCredentialNotice(credentials);
      setOverview((previous) => previous ? { ...previous, users: previous.users.map((item) => item.id === user.id ? { ...item, mustChangePassword: true } : item) } : previous);
      setSearchResults((previous) => previous?.map((item) => item.id === user.id ? { ...item, mustChangePassword: true } : item) ?? null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'A temporary password could not be issued.');
    } finally {
      setPendingUserId(null);
    }
  };

  const handleDeleteUser = async (user: User) => {
    const warning = `Delete ${user.email} permanently? This removes their profile, posts, comments, likes, messages, listings, sessions, and related reports. This cannot be undone.`;
    if (!window.confirm(warning)) return;
    if (!window.confirm(`Final confirmation: permanently delete ${user.email}?`)) return;
    setPendingUserId(user.id);
    setError('');
    try {
      await api(`/admin/users/${encodeURIComponent(user.id)}`, { method: 'DELETE' });
      setSearchResults((previous) => previous?.filter((item) => item.id !== user.id) ?? null);
      setOverview(await api<AdminOverview>('/admin/overview'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'User account could not be deleted.');
    } finally {
      setPendingUserId(null);
    }
  };

  const copyTemporaryPassword = async () => {
    if (!credentialNotice) return;
    try {
      await navigator.clipboard.writeText(credentialNotice.temporaryPassword);
      setCredentialCopied(true);
    } catch {
      setError('Copy failed. Select the temporary password and copy it manually.');
    }
  };

  const openAccountSettings = () => {
    setNewAdminEmail(currentUser?.email || '');
    setEmailCurrentPassword('');
    setPasswordCurrentPassword('');
    setNewAdminPassword('');
    setConfirmAdminPassword('');
    setAccountNotice('');
    setError('');
    setShowAccountSettings((previous) => !previous);
  };

  const handleChangeAdminEmail = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || accountSaving) return;
    setError('');
    setAccountNotice('');
    setAccountSaving('email');
    try {
      const { user } = await api<{ user: User }>('/auth/change-email', {
        method: 'POST',
        body: jsonBody({ newEmail: newAdminEmail, currentPassword: emailCurrentPassword }),
      });
      setCurrentUser(user);
      setNewAdminEmail(user.email);
      setEmailCurrentPassword('');
      setAccountNotice('Admin email updated successfully.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Admin email could not be changed.');
    } finally {
      setAccountSaving(null);
    }
  };

  const handleChangeAdminPassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || accountSaving) return;
    if (newAdminPassword !== confirmAdminPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setError('');
    setAccountNotice('');
    setAccountSaving('password');
    try {
      const { user } = await api<{ user: User }>('/auth/change-password', {
        method: 'POST',
        body: jsonBody({ currentPassword: passwordCurrentPassword, newPassword: newAdminPassword }),
      });
      setCurrentUser(user);
      setPasswordCurrentPassword('');
      setNewAdminPassword('');
      setConfirmAdminPassword('');
      setAccountNotice('Admin password updated successfully. Other active sessions have been signed out.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Admin password could not be changed.');
    } finally {
      setAccountSaving(null);
    }
  };

  const adminUsers = overview?.users ?? users;
  const adminPosts = overview?.posts ?? posts;
  const visibleUsers = searchResults ?? adminUsers;
  const totalLikes = overview?.counts.likes ?? posts.reduce((sum, post) => sum + (post.likeCount ?? post.likes.length), 0);
  const totalComments = overview?.counts.comments ?? posts.reduce((sum, post) => sum + post.comments.length, 0);

  // Today's new users
  const todayParts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const todayPart = (type: string) => todayParts.find((part) => part.type === type)?.value || '';
  const today = `${todayPart('year')}-${todayPart('month')}-${todayPart('day')}`;
  const todaysUsers = adminUsers.filter(user => user.joinedDate === today);
  const usersByLocation = adminUsers.reduce((acc, user) => {
    const location = user.location.trim() || 'Location not set';
    acc[location] = (acc[location] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Admin Header */}
      <div className="bg-gradient-to-r from-amber-600 to-orange-600 text-white">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">Admin Dashboard</h1>
              <p className="text-amber-100 mt-1">KisanMilan Management Portal</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={openAccountSettings}
                aria-expanded={showAccountSettings}
                className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-700 px-4 py-2 font-medium text-white transition-colors hover:bg-amber-800"
              >
                <Settings className="h-4 w-4" />
                Account settings
              </button>
              <button
                onClick={handleLogout}
                className="flex items-center gap-2 bg-white text-amber-700 px-4 py-2 rounded-lg hover:bg-amber-50 transition-colors font-medium"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-8">
        {error && <p role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {showAccountSettings && (
          <section className="mb-6 rounded-xl border border-amber-200 bg-white p-6 shadow-md">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Admin account settings</h2>
                <p className="mt-1 text-sm text-gray-600">Signed in as {currentUser?.email}. Confirm your current password before changing account details.</p>
              </div>
              <button type="button" onClick={() => setShowAccountSettings(false)} aria-label="Close account settings" className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-gray-800"><X className="h-5 w-5" /></button>
            </div>
            {accountNotice && <p role="status" className="mb-5 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{accountNotice}</p>}
            <div className="grid gap-6 lg:grid-cols-2">
              <form onSubmit={handleChangeAdminEmail} className="rounded-lg border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900">Change admin email</h3>
                <p className="mt-1 text-sm text-gray-600">Use the email address you want to sign in with.</p>
                <div className="mt-4">
                  <label htmlFor="admin-email" className="mb-1 block text-sm font-medium text-gray-700">New email address</label>
                  <input id="admin-email" type="email" autoComplete="email" value={newAdminEmail} onChange={(event) => setNewAdminEmail(event.target.value)} required className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div className="mt-4">
                  <label htmlFor="admin-email-current-password" className="mb-1 block text-sm font-medium text-gray-700">Current password</label>
                  <input id="admin-email-current-password" type="password" autoComplete="current-password" value={emailCurrentPassword} onChange={(event) => setEmailCurrentPassword(event.target.value)} required className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <button type="submit" disabled={accountSaving !== null || !newAdminEmail || !emailCurrentPassword} className="mt-5 rounded-lg bg-amber-700 px-4 py-2 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50">
                  {accountSaving === 'email' ? 'Updating...' : 'Update email'}
                </button>
              </form>

              <form onSubmit={handleChangeAdminPassword} className="rounded-lg border border-gray-200 p-5">
                <h3 className="font-semibold text-gray-900">Change admin password</h3>
                <p className="mt-1 text-sm text-gray-600">Use at least 12 characters. Other active sessions will be signed out.</p>
                <div className="mt-4">
                  <label htmlFor="admin-current-password" className="mb-1 block text-sm font-medium text-gray-700">Current password</label>
                  <input id="admin-current-password" type="password" autoComplete="current-password" value={passwordCurrentPassword} onChange={(event) => setPasswordCurrentPassword(event.target.value)} required className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div className="mt-4">
                  <label htmlFor="admin-new-password" className="mb-1 block text-sm font-medium text-gray-700">New password</label>
                  <input id="admin-new-password" type="password" autoComplete="new-password" minLength={12} value={newAdminPassword} onChange={(event) => setNewAdminPassword(event.target.value)} required className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <div className="mt-4">
                  <label htmlFor="admin-confirm-password" className="mb-1 block text-sm font-medium text-gray-700">Confirm new password</label>
                  <input id="admin-confirm-password" type="password" autoComplete="new-password" minLength={12} value={confirmAdminPassword} onChange={(event) => setConfirmAdminPassword(event.target.value)} required className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500" />
                </div>
                <button type="submit" disabled={accountSaving !== null || !passwordCurrentPassword || newAdminPassword.length < 12 || !confirmAdminPassword} className="mt-5 rounded-lg bg-amber-700 px-4 py-2 font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50">
                  {accountSaving === 'password' ? 'Updating...' : 'Update password'}
                </button>
              </form>
            </div>
          </section>
        )}
        {credentialNotice && (
          <section role="status" className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-bold">Temporary login for {credentialNotice.email}</h2>
                <p className="mt-1 text-sm">Share these details with the user through a trusted channel. This password is shown once; the user must replace it at first sign-in.</p>
              </div>
              <button type="button" onClick={() => setCredentialNotice(null)} aria-label="Close temporary credentials" className="rounded p-1 hover:bg-amber-100"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <code className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-base font-semibold">{credentialNotice.temporaryPassword}</code>
              <button type="button" onClick={() => void copyTemporaryPassword()} className="inline-flex items-center gap-2 rounded-lg bg-amber-800 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-900"><Copy className="h-4 w-4" />{credentialCopied ? 'Copied' : 'Copy password'}</button>
            </div>
          </section>
        )}
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Total Users</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{overview?.counts.users ?? users.length}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-lg">
                <Users className="w-8 h-8 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-emerald-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Today's Users</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{overview?.counts.todayUsers ?? todaysUsers.length}</p>
              </div>
              <div className="bg-emerald-100 p-3 rounded-lg">
                <UserPlus className="w-8 h-8 text-emerald-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Total Posts</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{overview?.counts.posts ?? posts.length}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-lg">
                <FileText className="w-8 h-8 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-red-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Total Likes</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{totalLikes}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-lg">
                <Heart className="w-8 h-8 text-red-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm font-medium">Total Comments</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">{totalComments}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-lg">
                <MessageSquare className="w-8 h-8 text-purple-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-md mb-6">
          <div className="border-b border-gray-200">
            <div className="flex">
              <button
                onClick={() => setActiveTab('analytics')}
                className={`px-6 py-4 font-medium transition-colors ${
                  activeTab === 'analytics'
                    ? 'border-b-2 border-amber-600 text-amber-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <TrendingUp className="w-5 h-5 inline mr-2" />
                Analytics
              </button>
              <button
                onClick={() => setActiveTab('users')}
                className={`px-6 py-4 font-medium transition-colors ${
                  activeTab === 'users'
                    ? 'border-b-2 border-amber-600 text-amber-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Users className="w-5 h-5 inline mr-2" />
                All Users
              </button>
              <button
                onClick={() => setActiveTab('posts')}
                className={`px-6 py-4 font-medium transition-colors ${
                  activeTab === 'posts'
                    ? 'border-b-2 border-amber-600 text-amber-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <FileText className="w-5 h-5 inline mr-2" />
                All Posts
              </button>
              <button
                onClick={() => setActiveTab('notifications')}
                className={`px-6 py-4 font-medium transition-colors ${
                  activeTab === 'notifications'
                    ? 'border-b-2 border-amber-600 text-amber-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <MessageSquare className="w-5 h-5 inline mr-2" />
                Notifications
              </button>
            </div>
          </div>

          <div className="p-6">
            {/* Analytics Tab */}
            {activeTab === 'analytics' && (
              <div className="space-y-6">
                <h2 className="text-2xl font-bold text-gray-900">Platform Analytics</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 p-6 rounded-lg">
                    <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <UserPlus className="w-5 h-5" />
                      Today's New Users ({overview?.counts.todayUsers ?? todaysUsers.length})
                    </h3>
                    <div className="space-y-3">
                      {todaysUsers.length === 0 ? (
                        <p className="text-sm text-gray-600">No new users today</p>
                      ) : (
                        todaysUsers.map((user) => (
                          <div key={user.id} className="flex items-center justify-between bg-white p-2 rounded">
                            <span className="text-sm text-gray-700">{user.name || 'New User'}</span>
                            <span className="text-xs text-gray-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {user.location}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-6 rounded-lg">
                    <h3 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <MapPin className="w-5 h-5" />
                      Recent Users by Location
                    </h3>
                    <div className="space-y-3">
                      {Object.entries(usersByLocation).map(([location, count]) => (
                        <div key={location} className="flex items-center justify-between">
                          <span className="text-sm text-gray-700">{location}</span>
                          <span className="text-sm font-semibold text-blue-700 bg-white px-3 py-1 rounded">
                            {count} users
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-green-50 to-green-100 p-6 rounded-lg">
                    <h3 className="font-semibold text-gray-900 mb-4">Post Engagement</h3>
                    <div className="space-y-3">
                      {adminPosts.slice(0, 5).map((post) => (
                        <div key={post.id} className="flex items-center justify-between">
                          <span className="text-sm text-gray-700 truncate max-w-[200px]">
                            {post.content.substring(0, 30)}...
                          </span>
                          <span className="text-sm font-semibold text-green-700">
                            {post.likeCount ?? post.likes.length} likes
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-lg">
                    <h3 className="font-semibold text-gray-900 mb-4">User Activity</h3>
                    <div className="space-y-3">
                      {adminUsers.slice(0, 5).map((user) => (
                        <div key={user.id} className="flex items-center justify-between">
                          <span className="text-sm text-gray-700">{user.name || 'New User'}</span>
                          <span className="text-sm font-semibold text-purple-700">
                            {user.followers} followers
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Users Tab */}
            {activeTab === 'users' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-2xl font-bold text-gray-900">All Users</h2>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                      placeholder="Search users..."
                      className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  {searching ? <p role="status" className="py-6 text-center text-sm text-gray-500">Searching users…</p> : null}
                  {!searching && visibleUsers.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">No users found.</p> : null}
                  {visibleUsers.map((user) => (
                    <div key={user.id} className={`flex items-center gap-4 p-4 rounded-lg transition-colors ${
                      user.isBlocked ? 'bg-red-50 border border-red-200' : 'bg-gray-50 hover:bg-gray-100'
                    }`}>
                      <ImageWithFallback
                        src={user.avatar}
                        alt={user.name}
                        className="w-16 h-16 rounded-full object-cover"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-gray-900">{user.name || 'New User'}</h3>
                          {user.isBlocked && (
                            <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                              Blocked
                            </span>
                          )}
                          {user.mustChangePassword && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-800">Password setup pending</span>
                          )}
                          {user.joinedDate === today && (
                            <span className="bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">
                              New
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-600">{user.email}</p>
                        <p className="text-sm text-gray-500 flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {user.location}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-gray-900">{user.followers} followers</p>
                        <p className="text-sm text-gray-600">{user.postCount ?? user.posts.length} posts</p>
                      </div>
                      <div>
                        {user.isBlocked ? (
                          <button
                            onClick={() => handleUnblockUser(user.id)}
                            disabled={pendingUserId === user.id}
                            className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                          >
                            <CheckCircle className="w-4 h-4" />
                            Unblock
                          </button>
                        ) : (
                          <button
                            onClick={() => handleBlockUser(user.id)}
                            disabled={pendingUserId === user.id}
                            className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                          >
                            <Ban className="w-4 h-4" />
                            Block
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleIssueTemporaryPassword(user)}
                          disabled={pendingUserId === user.id}
                          className="mt-2 flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-800 transition-colors hover:bg-amber-50 disabled:cursor-wait disabled:opacity-60"
                        >
                          <KeyRound className="h-4 w-4" />
                          {pendingUserId === user.id ? 'Issuing...' : 'Issue temporary password'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteUser(user)}
                          disabled={pendingUserId === user.id}
                          className="mt-2 flex items-center gap-2 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50 disabled:cursor-wait disabled:opacity-60"
                        >
                          <Trash2 className="h-4 w-4" />
                          {pendingUserId === user.id ? 'Working...' : 'Delete permanently'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Posts Tab */}
            {activeTab === 'posts' && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">All Posts</h2>
                <div className="space-y-4">
                  {adminPosts.map((post) => (
                    <div key={post.id} className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                      <div className="flex items-center gap-3 mb-3">
                        <ImageWithFallback
                          src={post.author.avatar}
                          alt={post.author.name}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        <div>
                          <p className="font-semibold text-gray-900">{post.author.name}</p>
                          <p className="text-sm text-gray-500">{post.timestamp}</p>
                        </div>
                      </div>
                      <p className="text-gray-800 mb-3">{post.content}</p>
                      {post.image && (
                        <ImageWithFallback
                          src={post.image}
                          alt="Post"
                          className="w-full h-48 object-cover rounded-lg mb-3"
                        />
                      )}
                      <div className="flex items-center gap-6 text-sm text-gray-600">
                        <span className="flex items-center gap-1">
                          <Heart className="w-4 h-4" />
                          {post.likeCount ?? post.likes.length} likes
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-4 h-4" />
                          {post.comments.length} comments
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Notifications Tab */}
            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <h2 className="text-2xl font-bold text-gray-900 mb-4">All Notifications</h2>
                {notifications.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No notifications yet</p>
                ) : (
                  <div className="space-y-3">
                    {notifications.map((notif) => (
                      <div key={notif.id} className="flex items-start gap-3 p-4 bg-gray-50 rounded-lg">
                        <ImageWithFallback
                          src={notif.from.avatar}
                          alt={notif.from.name}
                          className="w-10 h-10 rounded-full object-cover"
                        />
                        <div className="flex-1">
                          <p className="text-sm text-gray-800">{notif.message}</p>
                          <p className="text-xs text-gray-500 mt-1">{notif.timestamp}</p>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          notif.read ? 'bg-gray-200 text-gray-600' : 'bg-green-100 text-green-700'
                        }`}>
                          {notif.read ? 'Read' : 'Unread'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
