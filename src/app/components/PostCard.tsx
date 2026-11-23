import { useState } from 'react';
import { Heart, MessageCircle, Share2, Bookmark } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface PostCardProps {
  author: {
    name: string;
    avatar: string;
    username: string;
  };
  artwork: {
    image: string;
    title: string;
    description: string;
  };
  stats: {
    likes: number;
    comments: number;
  };
  timestamp: string;
}

export function PostCard({ author, artwork, stats, timestamp }: PostCardProps) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [likesCount, setLikesCount] = useState(stats.likes);

  const handleLike = () => {
    setLiked(!liked);
    setLikesCount(liked ? likesCount - 1 : likesCount + 1);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm overflow-hidden border border-gray-200">
      <div className="p-4 flex items-center gap-3">
        <ImageWithFallback
          src={author.avatar}
          alt={author.name}
          className="w-10 h-10 rounded-full object-cover"
        />
        <div className="flex-1">
          <p className="font-semibold">{author.name}</p>
          <p className="text-sm text-gray-500">@{author.username} • {timestamp}</p>
        </div>
      </div>

      <ImageWithFallback
        src={artwork.image}
        alt={artwork.title}
        className="w-full aspect-square object-cover"
      />

      <div className="p-4">
        <div className="flex items-center gap-4 mb-3">
          <button
            onClick={handleLike}
            className="flex items-center gap-2 hover:text-red-500 transition-colors"
          >
            <Heart
              className={`w-6 h-6 ${liked ? 'fill-red-500 text-red-500' : ''}`}
            />
            <span className="text-sm">{likesCount}</span>
          </button>
          <button className="flex items-center gap-2 hover:text-blue-500 transition-colors">
            <MessageCircle className="w-6 h-6" />
            <span className="text-sm">{stats.comments}</span>
          </button>
          <button className="flex items-center gap-2 hover:text-green-500 transition-colors">
            <Share2 className="w-6 h-6" />
          </button>
          <button
            onClick={() => setSaved(!saved)}
            className="ml-auto hover:text-yellow-500 transition-colors"
          >
            <Bookmark
              className={`w-6 h-6 ${saved ? 'fill-yellow-500 text-yellow-500' : ''}`}
            />
          </button>
        </div>

        <div>
          <p className="font-semibold mb-1">{artwork.title}</p>
          <p className="text-gray-700 text-sm">{artwork.description}</p>
        </div>
      </div>
    </div>
  );
}
