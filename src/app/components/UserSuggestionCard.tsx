import { useState } from 'react';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface UserSuggestionCardProps {
  name: string;
  username: string;
  avatar: string;
  artworkCount: number;
  followers: string;
}

export function UserSuggestionCard({
  name,
  username,
  avatar,
  artworkCount,
  followers,
}: UserSuggestionCardProps) {
  const [following, setFollowing] = useState(false);

  return (
    <div className="flex items-center gap-3 p-3 bg-white rounded-lg border border-gray-200 hover:shadow-md transition-shadow">
      <ImageWithFallback
        src={avatar}
        alt={name}
        className="w-12 h-12 rounded-full object-cover"
      />
      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate">{name}</p>
        <p className="text-sm text-gray-500 truncate">@{username}</p>
        <p className="text-xs text-gray-400">
          {artworkCount} artworks • {followers} followers
        </p>
      </div>
      <button
        onClick={() => setFollowing(!following)}
        className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
          following
            ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            : 'bg-blue-500 text-white hover:bg-blue-600'
        }`}
      >
        {following ? 'Following' : 'Follow'}
      </button>
    </div>
  );
}
