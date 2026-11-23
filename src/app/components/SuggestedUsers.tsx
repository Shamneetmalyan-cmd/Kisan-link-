import { useState } from 'react';
import { UserPlus, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { useNavigate } from 'react-router';

export function SuggestedUsers() {
  const navigate = useNavigate();
  const { users, currentUser, followUser } = useApp();
  const [pendingUsers, setPendingUsers] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');

  const suggestedUsers = users
    .filter(user => user.id !== currentUser?.id && !user.isBlocked)
    .slice(0, 5);

  const handleFollow = async (userId: string) => {
    setPendingUsers((previous) => new Set(previous).add(userId));
    setError('');
    try {
      await followUser(userId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not follow this farmer.');
    } finally {
      setPendingUsers((previous) => {
        const next = new Set(previous);
        next.delete(userId);
        return next;
      });
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-4 border border-green-100">
      <h3 className="font-semibold text-lg mb-4 text-gray-900">Suggested For You</h3>
      <div className="space-y-3">
        {suggestedUsers.map((user) => {
          const isFollowing = Boolean(currentUser?.followingUsers?.includes(user.id) ?? user.isFollowing);
          const isPending = pendingUsers.has(user.id);

          return (
            <div key={user.id} className="flex items-center gap-3">
              <ImageWithFallback
                src={user.avatar}
                alt={user.name}
                className="w-10 h-10 rounded-full object-cover cursor-pointer"
                onClick={() => navigate(`/profile/${user.id}`)}
              />
              <div
                className="flex-1 min-w-0 cursor-pointer"
                onClick={() => navigate(`/profile/${user.id}`)}
              >
                <p className="font-semibold text-sm truncate">{user.name || 'New User'}</p>
                <p className="text-xs text-gray-500 truncate">{user.location}</p>
              </div>
              <button
                onClick={() => void handleFollow(user.id)}
                disabled={isFollowing || isPending}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                  isFollowing
                    ? 'bg-gray-200 text-gray-600 cursor-default'
                    : 'bg-green-600 text-white hover:bg-green-700'
                }`}
              >
                {isPending ? 'Saving…' : isFollowing ? (
                  <span className="flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    Following
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <UserPlus className="w-3 h-3" />
                    Follow
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>}
    </div>
  );
}
