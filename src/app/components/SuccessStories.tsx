import { Award, TrendingUp } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';

interface Story {
  name: string;
  location: string;
  image: string;
  achievement: string;
  description: string;
}

export function SuccessStories() {
  const stories: Story[] = [
    {
      name: 'Suresh Reddy',
      location: 'Telangana',
      image: 'https://images.unsplash.com/photo-1618886850494-c79fd48305b8?w=300&q=80',
      achievement: '300% Profit Increase',
      description: 'Switched to organic farming and tripled income through KisanMilan community guidance.'
    },
    {
      name: 'Meena Devi',
      location: 'Punjab',
      image: 'https://images.unsplash.com/photo-1614000112680-b22f853c3db5?w=300&q=80',
      achievement: 'Award-Winning Farmer',
      description: 'Received National Agriculture Award for innovative water conservation techniques.'
    },
    {
      name: 'Ramesh Singh',
      location: 'Uttar Pradesh',
      image: 'https://images.unsplash.com/photo-1686774272000-7096622ba435?w=300&q=80',
      achievement: 'Community Leader',
      description: 'Built a network of 500+ farmers sharing modern farming techniques and resources.'
    }
  ];

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-green-800 mb-4">Success Stories</h2>
      {stories.map((story, index) => (
        <div key={index} className="bg-white rounded-lg shadow-md overflow-hidden border border-green-100">
          <ImageWithFallback
            src={story.image}
            alt={story.name}
            className="w-full h-48 object-cover"
          />
          <div className="p-4">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="font-bold text-gray-900">{story.name}</h3>
                <p className="text-sm text-gray-600">{story.location}</p>
              </div>
              <Award className="w-6 h-6 text-yellow-500" />
            </div>
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-green-600" />
              <span className="text-sm font-semibold text-green-700">
                {story.achievement}
              </span>
            </div>
            <p className="text-gray-700 text-sm">{story.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
