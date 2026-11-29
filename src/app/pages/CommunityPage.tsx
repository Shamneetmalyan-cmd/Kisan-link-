import { useRef, useState } from 'react';
import { Heart, MessageCircle, Share2, Send, ImagePlus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { SuggestedUsers } from '../components/SuggestedUsers';
import { TrendingTopics } from '../components/TrendingTopics';

export function CommunityPage() {
  const { posts, currentUser, addPost, toggleLike, addComment } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const topicFilter = searchParams.get('topic')?.trim() || '';
  const photoInput = useRef<HTMLInputElement>(null);
  const [commentTexts, setCommentTexts] = useState<Record<string, string>>({});
  const [postText, setPostText] = useState('');
  const [postCategory, setPostCategory] = useState('');
  const [postImage, setPostImage] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [pendingLikes, setPendingLikes] = useState<Set<string>>(new Set());
  const [pendingComments, setPendingComments] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState('');
  const visiblePosts = posts.filter((post) => !topicFilter || post.category?.toLowerCase() === topicFilter.toLowerCase() || post.content.toLowerCase().includes(`#${topicFilter.toLowerCase()}`));

  const handlePhotoSelect = (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setMessage('Choose a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setMessage('Photos must be smaller than 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPostImage(reader.result);
        setMessage('');
      }
    };
    reader.onerror = () => setMessage('That photo could not be opened. Please choose another one.');
    reader.readAsDataURL(file);
  };

  const handlePost = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = postText.trim();
    if (!currentUser || !content || isPosting) return;
    setIsPosting(true);
    setMessage('');
    try {
      await addPost({
        userId: currentUser.id,
        author: { name: currentUser.name, avatar: currentUser.avatar, username: currentUser.email.split('@')[0] },
        content,
        category: postCategory.trim() || undefined,
        image: postImage || undefined,
      });
      setPostText('');
      setPostCategory('');
      setPostImage('');
      if (photoInput.current) photoInput.current.value = '';
      setMessage('Your post is live.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Your post could not be published.');
    } finally {
      setIsPosting(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (pendingLikes.has(postId)) return;
    setPendingLikes((previous) => new Set(previous).add(postId));
    try {
      await toggleLike(postId);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Your like could not be saved.');
    } finally {
      setPendingLikes((previous) => {
        const next = new Set(previous);
        next.delete(postId);
        return next;
      });
    }
  };

  const handleComment = async (postId: string) => {
    const text = commentTexts[postId]?.trim();
    if (!currentUser || !text || pendingComments.has(postId)) return;
    setPendingComments((previous) => new Set(previous).add(postId));
    try {
      await addComment(postId, { userId: currentUser.id, author: currentUser.name, avatar: currentUser.avatar, text });
      setCommentTexts((previous) => ({ ...previous, [postId]: '' }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Your reply could not be saved.');
    } finally {
      setPendingComments((previous) => {
        const next = new Set(previous);
        next.delete(postId);
        return next;
      });
    }
  };

  const handleShare = async (postId: string) => {
    const url = new URL('/community', window.location.origin);
    url.hash = postId;
    try {
      if (navigator.share) await navigator.share({ title: 'KisanMilan community post', url: url.toString() });
      else {
        await navigator.clipboard.writeText(url.toString());
        setMessage('Post link copied.');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setMessage('The post link could not be shared.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto py-6 px-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-3xl font-bold text-green-800">{topicFilter ? `#${topicFilter}` : 'Community Feed'}</h1>
            {topicFilter && <Link to="/community" className="text-sm font-semibold text-green-700 hover:text-green-900">Clear topic filter</Link>}
          </div>

          <form onSubmit={handlePost} className="bg-white rounded-lg shadow-md border border-green-100 p-4 mb-6">
            <label htmlFor="new-post" className="block font-semibold text-gray-900 mb-3">Share with the farming community</label>
            <textarea
              id="new-post"
              value={postText}
              onChange={(event) => setPostText(event.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Ask a question or share what is happening on your farm..."
              className="w-full resize-y rounded-lg border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <input
              type="text"
              value={postCategory}
              onChange={(event) => setPostCategory(event.target.value)}
              maxLength={60}
              placeholder="Topic, crop, or region (optional)"
              className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            {postImage && (
              <div className="relative mt-3 inline-block">
                <ImageWithFallback src={postImage} alt="Photo preview" className="max-h-56 rounded-lg object-cover" />
                <button type="button" onClick={() => { setPostImage(''); if (photoInput.current) photoInput.current.value = ''; }} aria-label="Remove photo" className="absolute right-2 top-2 rounded-full bg-black/70 p-1 text-white hover:bg-black">
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
            <input ref={photoInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(event) => handlePhotoSelect(event.target.files?.[0])} />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-gray-500" aria-live="polite">{message || `${postText.length}/2000 characters`}</p>
              <div className="flex shrink-0 items-center gap-2">
                <button type="button" onClick={() => photoInput.current?.click()} aria-label="Add a photo" className="rounded-lg border border-green-200 p-2 text-green-800 hover:bg-green-50">
                  <ImagePlus className="h-5 w-5" />
                </button>
                <button type="submit" disabled={!postText.trim() || isPosting} className="inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50">
                  <Send className="h-4 w-4" />{isPosting ? 'Publishing...' : 'Publish'}
                </button>
              </div>
            </div>
          </form>

          <div className="space-y-6">
            {visiblePosts.length === 0 ? (
              <div className="rounded-lg border border-green-100 bg-white p-10 text-center text-gray-600">{topicFilter ? `No posts found for “${topicFilter}”.` : 'No posts yet. Start the conversation with your community.'}</div>
            ) : visiblePosts.map((post) => {
              const isLiked = currentUser ? post.likes.includes(currentUser.id) : false;
              return (
                <article id={post.id} key={post.id} className="rounded-lg border border-green-100 bg-white shadow-md">
                  <div className="p-4">
                    <button type="button" className="mb-3 flex items-center gap-3 text-left" onClick={() => navigate(`/profile/${post.userId}`)}>
                      <ImageWithFallback src={post.author.avatar} alt="" className="h-12 w-12 rounded-full object-cover" />
                      <span>
                        <span className="block font-semibold text-gray-900">{post.author.name}</span>
                        <span className="block text-sm text-gray-500">{post.timestamp}</span>
                      </span>
                    </button>

                    <p className="mb-3 whitespace-pre-wrap text-gray-800">{post.content}</p>
                    {post.image && <ImageWithFallback src={post.image} alt="Photo shared with this post" className="mb-3 max-h-[32rem] w-full rounded-lg object-cover" />}

                    <div className="mb-4 flex items-center gap-6 border-b border-gray-100 pb-4">
                      <button type="button" disabled={pendingLikes.has(post.id)} onClick={() => void handleLike(post.id)} aria-label={isLiked ? 'Unlike post' : 'Like post'} aria-pressed={isLiked} className="flex items-center gap-2 transition-colors hover:text-green-600 disabled:opacity-60">
                        <Heart className={`h-6 w-6 ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
                        <span className="text-sm font-medium">{post.likeCount ?? post.likes.length}</span>
                      </button>
                      <button type="button" onClick={() => document.getElementById(`comment-${post.id}`)?.focus()} className="flex items-center gap-2 transition-colors hover:text-green-600" aria-label="Write a reply">
                        <MessageCircle className="h-6 w-6" />
                        <span className="text-sm font-medium">{post.commentCount ?? post.comments.length}</span>
                      </button>
                      <button type="button" onClick={() => void handleShare(post.id)} className="ml-auto flex items-center gap-2 transition-colors hover:text-green-600" aria-label="Share post">
                        <Share2 className="h-5 w-5" />
                        <span className="sr-only">Share</span>
                      </button>
                    </div>

                    {post.comments.length > 0 && (
                      <div className="mb-3 space-y-3">
                        {post.comments.map((comment) => (
                          <div key={comment.id} className="flex gap-2">
                            <ImageWithFallback src={comment.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
                            <div className="min-w-0 flex-1 rounded-lg bg-gray-50 px-3 py-2">
                              <p className="text-sm font-semibold">{comment.author}</p>
                              <p className="whitespace-pre-wrap break-words text-sm text-gray-700">{comment.text}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {currentUser && (
                      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void handleComment(post.id); }}>
                        <ImageWithFallback src={currentUser.avatar} alt="" className="h-8 w-8 rounded-full object-cover" />
                        <div className="flex min-w-0 flex-1 gap-2">
                          <input
                            id={`comment-${post.id}`}
                            type="text"
                            value={commentTexts[post.id] || ''}
                            maxLength={1000}
                            onChange={(event) => setCommentTexts((previous) => ({ ...previous, [post.id]: event.target.value }))}
                            placeholder="Write a reply..."
                            className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                          />
                          <button type="submit" disabled={!commentTexts[post.id]?.trim() || pendingComments.has(post.id)} aria-label="Send reply" className="rounded-lg bg-green-600 p-2 text-white hover:bg-green-700 disabled:opacity-50">
                            <Send className="h-4 w-4" />
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="sticky top-20 self-start space-y-6">
          <SuggestedUsers />
          <TrendingTopics />
        </div>
      </div>
    </div>
  );
}
