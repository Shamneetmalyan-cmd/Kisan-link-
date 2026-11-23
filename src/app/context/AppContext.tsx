import { createContext, useCallback, useContext, useEffect, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { api, jsonBody } from '../lib/api';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
  bio: string;
  location: string;
  interests: string[];
  followers: number;
  following: number;
  postCount?: number;
  posts: Post[];
  isBlocked?: boolean;
  isFollowing?: boolean;
  mustChangePassword?: boolean;
  joinedDate?: string;
  followingUsers?: string[];
  role?: string;
}

export interface Post {
  id: string;
  userId: string;
  author: { name: string; avatar: string; username: string };
  content: string;
  category?: string;
  kind?: string;
  image?: string;
  likes: string[];
  likeCount?: number;
  commentCount?: number;
  comments: Comment[];
  timestamp: string;
}

export interface Comment {
  id: string;
  userId: string;
  author: string;
  avatar: string;
  text: string;
  timestamp: string;
}

export interface Notification {
  id: string;
  type: 'like' | 'follow' | 'comment' | 'follow_request';
  from: { name: string; avatar: string; userId: string };
  message: string;
  timestamp: string;
  read: boolean;
}

interface AppContextType {
  currentUser: User | null;
  setCurrentUser: Dispatch<SetStateAction<User | null>>;
  ready: boolean;
  users: User[];
  setUsers: Dispatch<SetStateAction<User[]>>;
  posts: Post[];
  addPost: (post: Omit<Post, 'id' | 'likes' | 'comments' | 'timestamp'>) => Promise<void>;
  toggleLike: (postId: string) => Promise<void>;
  addComment: (postId: string, comment: Omit<Comment, 'id' | 'timestamp'>) => Promise<void>;
  notifications: Notification[];
  markNotificationAsRead: (notificationId: string) => void;
  followUser: (userId: string) => Promise<void>;
  unfollowUser: (userId: string) => Promise<void>;
  blockUser: (userId: string) => Promise<void>;
  unblockUser: (userId: string) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

interface ApiUser extends Omit<User, 'email' | 'posts'> { email?: string; posts?: Post[] }
type ApiPost = Omit<Post, 'comments'> & { liked?: boolean; likeCount?: number; comments?: Comment[]; commentCount?: number };

const AppContext = createContext<AppContextType | undefined>(undefined);

function formatTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const units: [number, Intl.RelativeTimeFormatUnit][] = [[60, 'second'], [60, 'minute'], [24, 'hour'], [7, 'day']];
  let amount = seconds;
  for (const [limit, unit] of units) {
    if (Math.abs(amount) < limit) return new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }).format(amount, unit);
    amount = Math.round(amount / limit);
  }
  return date.toLocaleDateString();
}

function mapUser(user: ApiUser): User {
  return { ...user, email: user.email || '', posts: user.posts || [], interests: user.interests || [], followingUsers: user.followingUsers || [] };
}

function mapPost(post: ApiPost, viewerId: string): Post {
  return {
    id: post.id,
    userId: post.userId,
    author: post.author,
    content: post.content,
    category: post.category,
    kind: post.kind,
    image: post.image,
    likes: post.liked ? [viewerId] : [],
    likeCount: Number(post.likeCount ?? post.likes?.length ?? 0),
    commentCount: Number(post.commentCount ?? post.comments?.length ?? 0),
    comments: (post.comments || []).map((comment) => ({ ...comment, timestamp: formatTimestamp(comment.timestamp) })),
    timestamp: formatTimestamp(post.timestamp),
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!currentUser) return;
    const usersPath = currentUser.role === 'admin' ? '/admin/users?limit=50' : '/users?limit=50';
    const [{ users: nextUsers }, { posts: nextPosts }, { notifications: nextNotifications }] = await Promise.all([
      api<{ users: ApiUser[] }>(usersPath),
      api<{ posts: ApiPost[] }>('/posts'),
      api<{ notifications: Notification[] }>('/notifications'),
    ]);
    setUsers(nextUsers.map(mapUser));
    setPosts(nextPosts.map((post) => mapPost(post, currentUser.id)));
    setNotifications(nextNotifications.map((item) => ({ ...item, timestamp: formatTimestamp(item.timestamp) })));
  }, [currentUser?.id, currentUser?.role]);

  useEffect(() => {
    let active = true;
    api<{ user: ApiUser | null }>('/auth/me')
      .then(({ user }) => { if (active) setCurrentUser(user ? mapUser(user) : null); })
      .catch(() => { if (active) setCurrentUser(null); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (currentUser) void refresh().catch((error) => console.error('KisanMilan data refresh failed:', error));
    else { setUsers([]); setPosts([]); setNotifications([]); }
  }, [currentUser?.id, refresh]);

  const addPost = async (post: Omit<Post, 'id' | 'likes' | 'comments' | 'timestamp'>) => {
    if (!currentUser) throw new Error('Please sign in to publish a post.');
    const { post: savedPost } = await api<{ post: ApiPost }>('/posts', { method: 'POST', body: jsonBody({ content: post.content, image: post.image, category: post.category }) });
    setPosts((previous) => [mapPost(savedPost, currentUser.id), ...previous.filter((item) => item.id !== savedPost.id)]);
  };

  const toggleLike = async (postId: string) => {
    if (!currentUser) throw new Error('Please sign in to like a post.');
    const { post: updatedPost } = await api<{ post: ApiPost }>(`/posts/${encodeURIComponent(postId)}/like`, { method: 'POST' });
    setPosts((previous) => previous.map((item) => item.id === updatedPost.id ? mapPost(updatedPost, currentUser.id) : item));
  };

  const addComment = async (postId: string, comment: Omit<Comment, 'id' | 'timestamp'>) => {
    if (!currentUser) throw new Error('Please sign in to reply.');
    const { post: updatedPost } = await api<{ post: ApiPost }>(`/posts/${encodeURIComponent(postId)}/comments`, { method: 'POST', body: jsonBody({ text: comment.text }) });
    setPosts((previous) => previous.map((item) => item.id === updatedPost.id ? mapPost(updatedPost, currentUser.id) : item));
  };

  const markNotificationAsRead = (notificationId: string) => {
    void api(`/notifications/${encodeURIComponent(notificationId)}/read`, { method: 'PATCH' })
      .then(() => setNotifications((previous) => previous.map((item) => item.id === notificationId ? { ...item, read: true } : item)))
      .catch((error) => console.error('Notification could not be updated:', error));
  };

  const setFollow = async (userId: string, method: 'POST' | 'DELETE') => {
    const { user: updatedUser, following } = await api<{ user: User; following: boolean }>(`/users/${encodeURIComponent(userId)}/follow`, { method });
    setUsers((previous) => previous.map((user) => user.id === userId ? { ...user, followers: updatedUser.followers, following: updatedUser.following, isFollowing: following } : user));
    setCurrentUser((previous) => {
      if (!previous) return previous;
      const followed = new Set(previous.followingUsers || []);
      const wasFollowing = followed.has(userId);
      if (following) followed.add(userId);
      else followed.delete(userId);
      const followingCount = previous.following + (following && !wasFollowing ? 1 : !following && wasFollowing ? -1 : 0);
      return { ...previous, following: Math.max(0, followingCount), followingUsers: [...followed] };
    });
  };

  const moderateUser = async (userId: string, blocked: boolean) => {
    await api(`/admin/users/${encodeURIComponent(userId)}/block`, { method: 'PATCH', body: jsonBody({ blocked }) });
    setUsers((previous) => previous.map((user) => user.id === userId ? { ...user, isBlocked: blocked } : user));
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' });
    setCurrentUser(null);
  };

  return (
    <AppContext.Provider value={{
      currentUser, setCurrentUser, ready, users, setUsers, posts, addPost, toggleLike, addComment,
      notifications, markNotificationAsRead,
      followUser: (id) => setFollow(id, 'POST'), unfollowUser: (id) => setFollow(id, 'DELETE'),
      blockUser: (id) => moderateUser(id, true), unblockUser: (id) => moderateUser(id, false), refresh, logout,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
