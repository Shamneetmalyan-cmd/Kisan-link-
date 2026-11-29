import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { MapPin, Users, Camera, UserPlus, UserMinus } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { api, ApiError } from '../lib/api';

export function ProfilePage() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { currentUser, users, posts, followUser, unfollowUser } = useApp();
  const [loadedProfile, setLoadedProfile] = useState<import('../context/AppContext').User | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isUpdatingFollow, setIsUpdatingFollow] = useState(false);
  const [error, setError] = useState('');

  const isOwnProfile = !userId || userId === currentUser?.id;
  const profileUser = isOwnProfile
    ? currentUser
    : (loadedProfile?.id === userId ? loadedProfile : null) || users.find((user) => user.id === userId) || null;
  const isFollowing = !isOwnProfile && Boolean(profileUser && (currentUser?.followingUsers?.includes(profileUser.id) ?? profileUser.isFollowing));
  const userPosts = posts.filter(p => p.userId === (profileUser?.id || ''));

  useEffect(() => {
    if (!userId || userId === currentUser?.id || users.some((user) => user.id === userId)) return;
    let active = true;
    setIsLoadingProfile(true);
    setError('');
    api<{ user: import('../context/AppContext').User }>(`/users/${encodeURIComponent(userId)}`)
      .then(({ user }) => { if (active) setLoadedProfile(user); })
      .catch((cause) => {
        if (active) {
          setLoadedProfile(null);
          setError(cause instanceof ApiError && cause.status === 404 ? 'This farmer could not be found.' : 'This profile could not be loaded. Please try again.');
        }
      })
      .finally(() => { if (active) setIsLoadingProfile(false); });
    return () => { active = false; };
  }, [userId, currentUser?.id, users]);

  const handleFollowToggle = async () => {
    if (!profileUser || isUpdatingFollow) return;
    setIsUpdatingFollow(true);
    setError('');
    try {
      if (isFollowing) await unfollowUser(profileUser.id);
      else await followUser(profileUser.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Follow status could not be updated.');
    } finally {
      setIsUpdatingFollow(false);
    }
  };

  if (!profileUser) {
    return (
      <div className="max-w-4xl mx-auto py-12 px-4 text-center">
        <p role={error ? 'alert' : undefined} className="text-gray-600">{isLoadingProfile ? 'Loading farmer profile…' : error || 'User not found'}</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      <div className="bg-white rounded-2xl shadow-lg overflow-hidden mb-6">
        <div className="h-48 bg-gradient-to-r from-green-600 to-emerald-600"></div>

        <div className="px-8 pb-8">
          <div className="flex items-end justify-between -mt-16 mb-6">
            <ImageWithFallback
              src={profileUser.avatar}
              alt={profileUser.name}
              className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-lg"
            />
            {isOwnProfile && (
              <button onClick={() => navigate('/profile/edit')} className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 font-medium">
                Edit Profile
              </button>
            )}
            {!isOwnProfile && (
              <button
                onClick={() => void handleFollowToggle()}
                disabled={isUpdatingFollow}
                aria-pressed={isFollowing}
                className={`flex items-center gap-2 px-6 py-2 rounded-lg font-medium transition-colors ${
                  isFollowing
                    ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    : 'bg-green-600 text-white hover:bg-green-700'
                }`}
              >
                {isUpdatingFollow ? 'Saving…' : isFollowing ? (
                  <>
                    <UserMinus className="w-4 h-4" />
                    Unfollow
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    Follow
                  </>
                )}
              </button>
            )}
          </div>

          <h1 className="text-3xl font-bold text-gray-900 mb-2">{profileUser.name}</h1>

          <div className="flex items-center gap-4 text-gray-600 mb-4">
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              {profileUser.location}
            </span>
            <span className="flex items-center gap-1">
              <Users className="w-4 h-4" />
              {profileUser.followers} followers
            </span>
          </div>

          <p className="text-gray-700 mb-4">{profileUser.bio}</p>

          {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}

          <div className="flex flex-wrap gap-2">
            {profileUser.interests.map((interest, idx) => (
              <span
                key={idx}
                className="bg-green-100 text-green-800 px-3 py-1 rounded-full text-sm font-medium"
              >
                {interest}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md p-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">
          {isOwnProfile ? 'My Posts' : 'Posts'}
        </h2>

        {userPosts.length === 0 ? (
          <div className="text-center py-12">
            <Camera className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">No posts yet</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {userPosts.map((post) => (
              <div
                key={post.id}
                className="aspect-square bg-gray-100 rounded-lg overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => navigate(`/community#${encodeURIComponent(post.id)}`)}
              >
                {post.image ? (
                  <ImageWithFallback
                    src={post.image}
                    alt="Post"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-4">
                    <p className="text-sm text-gray-600 line-clamp-6">{post.content}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
