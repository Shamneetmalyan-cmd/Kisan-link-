import { TrendingUp, Hash } from 'lucide-react';
import { Link } from 'react-router';
import { useApp } from '../context/AppContext';

export function TrendingTopics() {
  const { posts } = useApp();
  const topics = new Map<string, { tag: string; posts: number }>();

  for (const post of posts) {
    const postTopics = new Set<string>();
    if (post.category?.trim()) postTopics.add(post.category.trim());
    for (const match of post.content.match(/#([\p{L}\p{N}_-]+)/gu) || []) postTopics.add(match.slice(1));
    for (const tag of postTopics) {
      const key = tag.toLocaleLowerCase();
      const entry = topics.get(key);
      topics.set(key, { tag: entry?.tag || tag, posts: (entry?.posts || 0) + 1 });
    }
  }

  const trending = [...topics.values()].sort((left, right) => right.posts - left.posts || left.tag.localeCompare(right.tag)).slice(0, 6);

  return (
    <div className="rounded-lg border border-green-100 bg-white p-4 shadow-md">
      <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold text-gray-900">
        <TrendingUp className="h-5 w-5 text-green-600" />Topics in the feed
      </h3>
      {trending.length === 0 ? (
        <p className="text-sm text-gray-500">Add a topic or a #hashtag to a post to start a conversation.</p>
      ) : (
        <div className="space-y-2">
          {trending.map((topic, index) => (
            <Link key={topic.tag} to={`/community?topic=${encodeURIComponent(topic.tag)}`} className="flex items-center justify-between gap-3 rounded-lg p-2 transition-colors hover:bg-green-50">
              <span className="flex min-w-0 items-center gap-2">
                <span className="text-sm font-semibold text-gray-500">#{index + 1}</span>
                <span className="flex min-w-0 items-center gap-1 truncate font-semibold text-sm">
                  <Hash className="h-3 w-3 shrink-0 text-green-600" />{topic.tag}
                </span>
              </span>
              <span className="shrink-0 text-xs text-gray-500">{topic.posts} {topic.posts === 1 ? 'post' : 'posts'}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
