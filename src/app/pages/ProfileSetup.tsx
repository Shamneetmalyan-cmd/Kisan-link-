import { useRef, useState } from 'react';
import { Camera, MapPin, Tag } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useApp } from '../context/AppContext';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { api, jsonBody } from '../lib/api';

interface ProfileSetupProps {
  editing?: boolean;
}

const availableInterests = [
  'Organic Farming', 'Sustainable Agriculture', 'Water Conservation', 'Crop Management',
  'Soil Health', 'Modern Technology', 'Livestock', 'Horticulture',
];

export function ProfileSetup({ editing = false }: ProfileSetupProps) {
  const { currentUser, setCurrentUser } = useApp();
  const navigate = useNavigate();
  const photoInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [location, setLocation] = useState(currentUser?.location || '');
  const [interests, setInterests] = useState<string[]>(currentUser?.interests || []);
  const [avatar, setAvatar] = useState(currentUser?.avatar || 'https://images.unsplash.com/photo-1554454188-f84071b1695f?w=200&q=80');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const toggleInterest = (interest: string) => {
    setInterests((previous) => previous.includes(interest)
      ? previous.filter((item) => item !== interest)
      : [...previous, interest]);
  };

  const handlePhoto = (file?: File) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setError('Choose a PNG, JPG, WEBP, or GIF photo.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Profile photos must be smaller than 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatar(reader.result);
        setError('');
      }
    };
    reader.onerror = () => setError('That photo could not be opened. Please choose another one.');
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentUser || isSaving) return;
    setError('');
    setIsSaving(true);
    try {
      const { user } = await api<{ user: typeof currentUser }>('/profile', {
        method: 'PUT',
        body: jsonBody({
          name: name.trim(), email: email.trim(), bio: bio.trim(), location: location.trim(), interests,
          ...(avatar.startsWith('data:image/') ? { avatar } : { avatarUrl: avatar }),
        }),
      });
      if (user) setCurrentUser(user);
      if (editing) navigate('/profile');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your profile could not be saved.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-white px-4 py-12">
      <div className="mx-auto max-w-2xl">
        <div className="rounded-2xl bg-white p-8 shadow-lg">
          {editing && <button type="button" onClick={() => navigate('/profile')} className="mb-4 text-sm font-semibold text-green-700 hover:text-green-900">Back to profile</button>}
          <h1 className="mb-2 text-3xl font-bold text-green-800">{editing ? 'Edit Your Profile' : 'Set Up Your Profile'}</h1>
          <p className="mb-8 text-gray-600">{editing ? 'Keep your details current so other farmers can find and learn from you.' : 'Tell us about yourself to connect with other farmers.'}</p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="mb-6 flex justify-center">
              <div className="relative">
                <ImageWithFallback src={avatar} alt="Profile photo preview" className="h-32 w-32 rounded-full border-4 border-green-100 object-cover" />
                <button type="button" onClick={() => photoInput.current?.click()} aria-label="Choose a profile photo" className="absolute bottom-0 right-0 rounded-full bg-green-600 p-2 text-white hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2">
                  <Camera className="h-5 w-5" />
                </button>
                <input ref={photoInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={(event) => handlePhoto(event.target.files?.[0])} />
              </div>
            </div>

            <div>
              <label htmlFor="profile-name" className="mb-2 block text-sm font-medium text-gray-700">Full Name *</label>
              <input id="profile-name" type="text" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Enter your full name" className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500" required />
            </div>

            <div>
              <label htmlFor="profile-email" className="mb-2 block text-sm font-medium text-gray-700">Email address (for password reset) *</label>
              <input id="profile-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} maxLength={190} autoComplete="email" placeholder="you@example.com" className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500" required />
              <p className="mt-1 text-xs text-gray-500">Use an email you can access. Password reset codes will be sent here.</p>
            </div>

            <div>
              <label htmlFor="profile-location" className="mb-2 block text-sm font-medium text-gray-700"><MapPin className="mr-1 inline h-4 w-4" />Location *</label>
              <input id="profile-location" type="text" value={location} onChange={(event) => setLocation(event.target.value)} maxLength={120} placeholder="City, State" className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500" required />
            </div>

            <div>
              <label htmlFor="profile-bio" className="mb-2 block text-sm font-medium text-gray-700">Bio</label>
              <textarea id="profile-bio" value={bio} onChange={(event) => setBio(event.target.value)} maxLength={600} placeholder="Tell us about your farming experience..." rows={4} className="w-full rounded-lg border border-gray-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-green-500" />
            </div>

            <fieldset>
              <legend className="mb-3 block text-sm font-medium text-gray-700"><Tag className="mr-1 inline h-4 w-4" />Interests (select at least 2)</legend>
              <div className="flex flex-wrap gap-2">
                {availableInterests.map((interest) => (
                  <button key={interest} type="button" aria-pressed={interests.includes(interest)} onClick={() => toggleInterest(interest)} className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${interests.includes(interest) ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                    {interest}
                  </button>
                ))}
              </div>
            </fieldset>

            {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

            <button type="submit" disabled={!name.trim() || !email.trim() || !location.trim() || interests.length < 2 || isSaving} className="w-full rounded-lg bg-green-600 py-3 font-semibold text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-gray-300">
              {isSaving ? 'Saving…' : editing ? 'Save Changes' : 'Complete Profile'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
