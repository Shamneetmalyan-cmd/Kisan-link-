import { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, FileText } from 'lucide-react';
import { api } from '../lib/api';

interface Resource {
  id: string;
  title: string;
  type: string;
  description: string;
  url: string;
  category: string;
  language: string;
}

export function ResourcesPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<{ resources: Resource[] }>('/resources')
      .then(({ resources: results }) => { if (active) setResources(results); })
      .catch(() => { if (active) setError('Resources could not be loaded right now.'); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <h1 className="mb-2 text-3xl font-bold text-green-800">Resources</h1>
      <p className="mb-6 text-gray-600">Official learning, weather, market, and scheme resources for farmers.</p>

      {isLoading && <p role="status" className="text-sm text-gray-600">Loading resources…</p>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!isLoading && !error && resources.length === 0 && <p className="text-sm text-gray-600">No resources are available yet.</p>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {resources.map((resource) => {
          const Icon = /portal|market|weather/i.test(`${resource.type} ${resource.category}`) ? ExternalLink : /video|guide|learn/i.test(resource.type) ? BookOpen : FileText;
          return (
            <article key={resource.id} className="rounded-lg border border-green-100 bg-white p-6 shadow-md transition-shadow hover:shadow-lg">
              <div className="flex items-start gap-4">
                <div className="rounded-lg bg-green-100 p-3"><Icon className="h-6 w-6 text-green-700" /></div>
                <div className="min-w-0 flex-1">
                  <span className="mb-2 inline-block rounded bg-green-600 px-2 py-1 text-xs text-white">{resource.type}</span>
                  <h2 className="mb-2 font-bold text-gray-900">{resource.title}</h2>
                  <p className="mb-3 text-sm text-gray-600">{resource.description}</p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-gray-500">{resource.category} · {resource.language.toUpperCase()}</span>
                    <a href={resource.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-green-700 hover:text-green-900">
                      Open resource <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
