import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '../../components/AppShell';
import { ApplicationStatusText, MatchScoreFigure } from '../../components/StatusText';
import { apiFetch } from '../../lib/firebase';
import type { ApplicationRecord } from '../../types';

export function ApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/student/applications')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load applications.');
        return (data.applications || []) as ApplicationRecord[];
      })
      .then(setApplications)
      .catch((err) => setError(err instanceof Error ? err.message : 'Load error'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      breadcrumb="Student Workspace"
      title="My Applications"
      action={
        <Link
          to="/app/internships"
          className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
        >
          Browse roles
        </Link>
      }
    >
      {error && (
        <div className="mb-5 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-64 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      ) : applications.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-12 text-center">
          <h2 className="text-base font-semibold text-[#0F172A]">No applications submitted yet</h2>
          <p className="text-sm text-[#64748B] mt-1">
            Explore recommended internships and submit your first application with a skill match snapshot.
          </p>
          <Link
            to="/app/internships"
            className="inline-block mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
          >
            Find internships
          </Link>
        </div>
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                  <th className="py-3 px-5">Internship</th>
                  <th className="py-3 px-5">Applied</th>
                  <th className="py-3 px-5 text-right">Match</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5">Recruiter feedback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {applications.map((app) => (
                  <tr key={app.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-semibold text-[#0F172A]">{app.internshipTitle}</p>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        {app.companyName} · {app.location} · {app.workMode}
                      </p>
                    </td>
                    <td className="py-4 px-5 font-mono text-xs text-[#475569] tabular-nums whitespace-nowrap">
                      {new Date(app.appliedAt).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-5 text-right">
                      <MatchScoreFigure score={app.matchScore} />
                    </td>
                    <td className="py-4 px-5 whitespace-nowrap">
                      <ApplicationStatusText status={app.status} />
                    </td>
                    <td className="py-4 px-5 text-xs text-[#475569] max-w-xs">
                      {app.recruiterNotes || 'No recruiter notes yet.'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
