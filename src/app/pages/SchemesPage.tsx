import { GovernmentSchemes } from '../components/GovernmentSchemes';

export function SchemesPage() {
  return (
    <div className="max-w-4xl mx-auto py-6 px-4">
      <h1 className="text-3xl font-bold text-green-800 mb-6">Government Schemes</h1>
      <GovernmentSchemes showHeading={false} />
    </div>
  );
}
