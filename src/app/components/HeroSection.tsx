import { ImageWithFallback } from './figma/ImageWithFallback';
import { Link } from 'react-router';

export function HeroSection() {
  return (
    <section className="relative h-[500px] bg-gradient-to-br from-green-900 to-green-700 overflow-hidden">
      <div className="absolute inset-0 opacity-20">
        <ImageWithFallback
          src="https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1600&q=80"
          alt="Farmers working in field"
          className="w-full h-full object-cover"
        />
      </div>

      <div className="relative max-w-7xl mx-auto px-4 h-full flex items-center">
        <div className="text-white max-w-2xl">
          <h1 className="text-5xl md:text-6xl font-bold mb-6 leading-tight">
            Connecting Farmers, Building Futures
          </h1>
          <p className="text-xl md:text-2xl mb-8 text-green-100">
            Join a community of farmers sharing knowledge, accessing resources, and growing together.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link to="/community" className="bg-white text-green-800 px-8 py-3 rounded-lg font-semibold hover:bg-green-50 transition-colors shadow-lg">
              Join Community
            </Link>
            <Link to="/schemes" className="bg-green-800 text-white px-8 py-3 rounded-lg font-semibold hover:bg-green-900 transition-colors border-2 border-white">
              Explore Schemes
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
