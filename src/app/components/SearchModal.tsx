import { useEffect, useState } from 'react';
import { X, Search, MapPin, Tag } from 'lucide-react';
import { useNavigate } from 'react-router';
import type { User } from '../context/AppContext';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { api } from '../lib/api';

interface SearchModalProps {
  onClose: () => void;
}

export function SearchModal({ onClose }: SearchModalProps) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    const query = searchQuery.trim();
    if (!query) { setSearchResults([]); setIsSearching(false); setError(''); return; }
    let active = true;
    setIsSearching(true);
    setError('');
    const timer = window.setTimeout(() => {
      api<{ users: User[] }>(`/users?q=${encodeURIComponent(query)}&limit=50`)
        .then(({ users }) => { if (active) setSearchResults(users); })
        .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Farmer search failed.'); })
        .finally(() => { if (active) setIsSearching(false); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [searchQuery]);

  const filteredUsers = searchResults;

  const handleUserClick = (userId: string) => {
    navigate(`/profile/${userId}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-20" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Search farmers" className="w-full max-w-2xl rounded-lg bg-white shadow-2xl">
        <div className="p-4 border-b border-gray-200 flex items-center gap-3">
          <Search className="w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search farmers by name, location, or interests..."
            className="flex-1 outline-none text-lg"
            autoFocus
          />
          <button
            type="button"
            aria-label="Close search"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto">
          {searchQuery.trim() === '' ? (
            <div className="p-8 text-center text-gray-500">
              <Search className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>Start typing to search for farmers</p>
            </div>
          ) : isSearching ? (
            <div role="status" className="p-8 text-center text-gray-500">Searching farmers...</div>
          ) : error ? (
            <div role="alert" className="p-8 text-center text-red-700">{error}</div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <p>No farmers found matching "{searchQuery}"</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredUsers.map((user) => (
                <button
                  key={user.id}
                  onClick={() => handleUserClick(user.id)}
                  type="button"
                  className="w-full cursor-pointer p-4 text-left transition-colors hover:bg-gray-50"
                >
                  <div className="flex items-center gap-4">
                    <ImageWithFallback
                      src={user.avatar}
                      alt={user.name}
                      className="w-14 h-14 rounded-full object-cover"
                    />
                    <div className="flex-1">
                      <p className="font-semibold text-gray-900">{user.name}</p>
                      <p className="text-sm text-gray-600 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {user.location}
                      </p>
                      <div className="flex gap-2 mt-1">
                        {user.interests.slice(0, 2).map((interest, idx) => (
                          <span
                            key={idx}
                            className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full"
                          >
                            {interest}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-500">{user.followers} followers</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
