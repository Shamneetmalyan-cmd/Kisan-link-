import { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { Link } from 'react-router';
import { api } from '../lib/api';

interface Scheme {
  id: string;
  title: string;
  description: string;
  category: string;
  eligibility: string;
  officialUrl: string;
}

export function GovernmentSchemes({ showHeading = true }: { showHeading?: boolean }) {
  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<{ schemes: Scheme[] }>('/schemes')
      .then(({ schemes: results }) => { if (active) setSchemes(results); })
      .catch(() => { if (active) setError('Schemes could not be loaded right now.'); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-4">
      {showHeading && (
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-2xl font-bold text-green-800">Government Schemes</h2>
          <Link to="/schemes" className="shrink-0 text-sm font-semibold text-green-700 hover:text-green-900">View all</Link>
        </div>
      )}
      {isLoading ? <p className="text-sm text-gray-600" role="status">Loading schemes…</p> : null}
      {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
      {!isLoading && !error && schemes.length === 0 ? <p className="text-sm text-gray-600">No schemes are available yet.</p> : null}
      {schemes.map((scheme) => (
        <article key={scheme.id} className="rounded-lg border border-green-200 bg-gradient-to-br from-green-50 to-emerald-50 p-4 shadow-md">
          <div className="mb-2 flex items-start gap-2">
            <FileText className="mt-1 h-5 w-5 shrink-0 text-green-700" />
            <div>
              <h3 className="font-bold text-green-900">{scheme.title}</h3>
              <span className="mt-1 inline-block rounded bg-green-700 px-2 py-1 text-xs text-white">{scheme.category}</span>
            </div>
          </div>
          <p className="mb-3 text-sm text-gray-700">{scheme.description}</p>
          {scheme.eligibility && <p className="mb-3 text-xs text-gray-600"><span className="font-semibold">Eligibility:</span> {scheme.eligibility}</p>}
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-gray-500">Check current eligibility and dates on the official portal.</span>
            <a href={scheme.officialUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-sm font-medium text-green-800 hover:text-green-950">
              Official details <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </article>
      ))}
    </div>
  );
}
