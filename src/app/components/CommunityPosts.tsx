import { MessageCircle, ThumbsUp } from 'lucide-react';
import { Link } from 'react-router';
import { useApp } from '../context/AppContext';
import { ImageWithFallback } from './figma/ImageWithFallback';

export function CommunityPosts() {
  const { posts } = useApp();
  const recentPosts = posts.slice(0, 3);

  return (
    <div className="space-y-4">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-2xl font-bold text-green-800">Community Posts</h2>
        <Link to="/community" className="shrink-0 text-sm font-semibold text-green-700 hover:text-green-900">View feed</Link>
      </div>
      {recentPosts.length === 0 ? (
        <div className="rounded-lg border border-green-100 bg-white p-5 text-sm text-gray-600">No community posts yet.</div>
      ) : recentPosts.map((post) => (
        <article key={post.id} className="rounded-lg border border-green-100 bg-white p-4 shadow-md">
          <div className="mb-3 flex items-center gap-3">
            <ImageWithFallback src={post.author.avatar} alt="" className="h-10 w-10 rounded-full object-cover" />
            <div className="min-w-0">
              <p className="truncate font-semibold text-gray-800">{post.author.name}</p>
              <p className="text-sm text-gray-500">{post.timestamp}</p>
            </div>
          </div>
          <p className="mb-4 line-clamp-4 whitespace-pre-wrap text-gray-700">{post.content}</p>
          <div className="flex items-center gap-6 text-gray-600">
            <span className="flex items-center gap-2"><ThumbsUp className="h-5 w-5" /><span className="text-sm">{post.likeCount ?? post.likes.length}</span></span>
            <Link to="/community" className="flex items-center gap-2 hover:text-green-700"><MessageCircle className="h-5 w-5" /><span className="text-sm">{post.commentCount ?? post.comments.length}</span></Link>
          </div>
        </article>
      ))}
    </div>
  );
}
