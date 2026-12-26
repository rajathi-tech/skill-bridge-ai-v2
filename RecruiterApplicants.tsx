import { useEffect, useState } from 'react';
import { AppShell } from '../../components/AppShell';
import { ApplicationStatusText, MatchScoreFigure } from '../../components/StatusText';
import { apiFetch } from '../../lib/firebase';
import type { ApplicationRecord } from '../../types';

export function RecruiterApplicants() {
  const [applicants, setApplicants] = useState<ApplicationRecord[]>([]);
  const [selected, setSelected] = useState<ApplicationRecord | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [statusDraft, setStatusDraft] = useState<ApplicationRecord['status']>('applied');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await apiFetch('/api/recruiter/applicants');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load applicants.');
      const list = (data.applicants || []) as ApplicationRecord[];
      setApplicants(list);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
        setNoteDraft(list[0].recruiterNotes);
        setStatusDraft(list[0].status);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelect = (app: ApplicationRecord) => {
    setSelected(app);
    setNoteDraft(app.recruiterNotes);
    setStatusDraft(app.status);
    setFeedback(null);
  };

  const handleUpdate = async () => {
    if (!selected) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await apiFetch(`/api/recruiter/applications/${selected.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: statusDraft, recruiterNotes: noteDraft }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save decision.');
      setApplicants((prev) =>
        prev.map((a) =>
          a.id === selected.id
            ? { ...a, status: statusDraft, recruiterNotes: noteDraft }
            : a,
        ),
      );
      setSelected((prev) =>
        prev ? { ...prev, status: statusDraft, recruiterNotes: noteDraft } : null,
      );
      setFeedback('Candidate status saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell breadcrumb="Recruiter Workspace" title="Ranked Applicants">
      {error && (
        <div className="mb-5 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-72 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      ) : applicants.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-lg p-12 text-center">
          <h2 className="text-base font-semibold text-[#0F172A]">No applicants yet</h2>
          <p className="text-sm text-[#64748B] mt-1">
            When students apply to your published internship listings, they will appear here ranked by skill match score.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                  <th className="py-3 px-4">Candidate</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4 text-right">Match</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {applicants.map((app) => (
                  <tr
                    key={app.id}
                    onClick={() => handleSelect(app)}
                    className={`cursor-pointer transition-colors ${
                      selected?.id === app.id ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#0F172A]">
                        {app.studentName || 'Student'}
                      </p>
                      <p className="text-xs text-[#64748B]">{app.college || app.studentEmail}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#475569]">
                      {app.internshipTitle}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <MatchScoreFigure score={app.matchScore} />
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <ApplicationStatusText status={app.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
            {selected && (
              <>
                <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F172A]">
                      {selected.studentName}
                    </h2>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {selected.studentEmail}
                      {selected.degree ? ` · ${selected.degree}` : ''}
                      {selected.cgpa ? ` · CGPA ${selected.cgpa}` : ''}
                    </p>
                  </div>
                  <MatchScoreFigure score={selected.matchScore} />
                </div>

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-xs font-semibold text-[#15803D]">Matched skills</p>
                    <p className="text-[#0F172A] mt-0.5">
                      {selected.matchedSkills.length
                        ? selected.matchedSkills.join(' · ')
                        : 'None listed'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#B91C1C]">Missing skills</p>
                    <p className="text-[#0F172A] mt-0.5">
                      {selected.missingSkills.length
                        ? selected.missingSkills.join(' · ')
                        : 'Covers all required skills'}
                    </p>
                  </div>
                  {selected.coverNote && (
                    <div>
                      <p className="text-xs font-semibold text-[#334155]">Cover note</p>
                      <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                        {selected.coverNote}
                      </p>
                    </div>
                  )}
                </div>

                <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Stage decision
                    </label>
                    <select
                      value={statusDraft}
                      onChange={(e) =>
                        setStatusDraft(e.target.value as ApplicationRecord['status'])
                      }
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
                    >
                      <option value="applied">Applied</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="interview">Interview</option>
                      <option value="offered">Offered</option>
                      <option value="rejected">Not selected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">
                      Recruiter feedback / notes (visible to student)
                    </label>
                    <textarea
                      rows={3}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Add interview schedule details or constructive feedback..."
                      className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[#475569]">{feedback ?? ''}</span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleUpdate}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md"
                    >
                      {saving ? 'Saving...' : 'Update candidate'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
