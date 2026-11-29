import { useState } from 'react';
import { KeyRound, Sprout } from 'lucide-react';
import { useApp, type User } from '../context/AppContext';
import { api, jsonBody } from '../lib/api';

export function PasswordChangePage() {
  const { currentUser, setCurrentUser } = useApp();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || isSaving) return;
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setError('');
    setIsSaving(true);
    try {
      const { user } = await api<{ user: User }>('/auth/change-password', {
        method: 'POST',
        body: jsonBody({ currentPassword, newPassword }),
      });
      setCurrentUser(user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your password could not be changed.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-green-50 to-white px-4 py-10">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-5 flex items-center justify-center gap-2 text-green-800">
          <Sprout className="h-7 w-7 text-green-600" />
          <span className="text-xl font-bold">KisanMilan</span>
        </div>
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-700">
            <KeyRound className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Set your password</h1>
          <p className="mt-2 text-sm text-gray-600">Your admin issued a temporary password. Choose a private password before continuing.</p>
          <p className="mt-2 text-sm font-medium text-gray-700">{currentUser?.email}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="temporary-password" className="mb-1 block text-sm font-medium text-gray-700">Temporary password</label>
            <input id="temporary-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500" />
          </div>
          <div>
            <label htmlFor="new-password" className="mb-1 block text-sm font-medium text-gray-700">New password</label>
            <input id="new-password" type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={12} required className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500" />
            <p className="mt-1 text-xs text-gray-500">Use at least 12 characters.</p>
          </div>
          <div>
            <label htmlFor="confirm-password" className="mb-1 block text-sm font-medium text-gray-700">Confirm new password</label>
            <input id="confirm-password" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={12} required className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500" />
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={isSaving || !currentPassword || newPassword.length < 12 || !confirmPassword} className="w-full rounded-lg bg-green-700 py-3 font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50">
            {isSaving ? 'Saving...' : 'Save new password'}
          </button>
        </form>
      </section>
    </main>
  );
}
