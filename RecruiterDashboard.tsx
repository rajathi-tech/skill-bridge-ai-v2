import { useEffect, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, X } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ApplicationStatusText } from '../../components/StatusText';
import { apiFetch } from '../../lib/firebase';
import type { CompanyRecord, InternshipWithMatch } from '../../types';

interface RecruiterPayload {
  company: CompanyRecord | null;
  listings: InternshipWithMatch[];
  kpis: {
    openRoles: number;
    totalApplicants: number;
    shortlistedCount: number;
    avgMatchScore: number;
  };
  pipeline: Array<{ stage: string; count: number }>;
}

export function RecruiterDashboard() {
  const [data, setData] = useState<RecruiterPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  // Company profile form
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [companyLocation, setCompanyLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [savingCompany, setSavingCompany] = useState(false);
  const [companyMsg, setCompanyMsg] = useState<string | null>(null);

  // New internship form
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [location, setLocation] = useState('Bengaluru');
  const [workMode, setWorkMode] = useState<'Hybrid' | 'Remote' | 'Onsite'>('Hybrid');
  const [stipendMonthly, setStipendMonthly] = useState(35000);
  const [durationMonths, setDurationMonths] = useState(4);
  const [seats, setSeats] = useState(2);
  const [requiredSkillsText, setRequiredSkillsText] = useState('React, TypeScript, SQL');
  const [preferredSkillsText, setPreferredSkillsText] = useState('Docker, Git');
  const [deadline, setDeadline] = useState('2027-03-31');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const load = async () => {
    try {
      const res = await apiFetch('/api/recruiter/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load recruiter dashboard.');
      const payload = json as RecruiterPayload;
      setData(payload);
      if (payload.company) {
        setCompanyName(payload.company.name);
        setIndustry(payload.company.industry);
        setCompanyLocation(payload.company.location);
        setWebsite(payload.company.website);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveCompany = async (e: FormEvent) => {
    e.preventDefault();
    setSavingCompany(true);
    setCompanyMsg(null);
    try {
      const res = await apiFetch('/api/recruiter/company', {
        method: 'PUT',
        body: JSON.stringify({
          name: companyName,
          industry,
          location: companyLocation,
          website,
          description: '',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save company.');
      setCompanyMsg('Company profile updated.');
      await load();
    } catch (err) {
      setCompanyMsg(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSavingCompany(false);
    }
  };

  const handleCreateInternship = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const requiredSkills = requiredSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const preferredSkills = preferredSkillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiFetch('/api/recruiter/internships', {
        method: 'POST',
        body: JSON.stringify({
          title,
          department,
          location,
          workMode,
          stipendMonthly: Number(stipendMonthly),
          durationMonths: Number(durationMonths),
          seats: Number(seats),
          requiredSkills,
          preferredSkills,
          deadline,
          description,
          status: 'open',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not publish internship.');
      setShowCreate(false);
      setTitle('');
      setDescription('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create error');
    } finally {
      setCreating(false);
    }
  };

  const toggleStatus = async (role: InternshipWithMatch) => {
    const next = role.status === 'open' ? 'closed' : 'open';
    try {
      const res = await apiFetch(`/api/recruiter/internships/${role.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) throw new Error('Unable to update status.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update error');
    }
  };

  return (
    <AppShell
      breadcrumb="Recruiter Workspace"
      title="Hiring & Internship Listings"
      action={
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New internship</span>
        </button>
      }
    >
      {error && (
        <div className="mb-5 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-80 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      ) : data ? (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8F0] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Open roles</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.openRoles}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Total applicants</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.totalApplicants}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Shortlisted / Interview</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                {data.kpis.shortlistedCount}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Avg candidate match</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.avgMatchScore}%
              </p>
            </div>
          </div>

          {/* Pipeline Chart + Company Profile */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6">
              <h2 className="text-sm font-semibold text-[#0F172A] mb-1">
                Applicant stage pipeline
              </h2>
              <p className="text-xs text-[#64748B] mb-4">
                Distribution of applicants across hiring stages
              </p>
              <div className="h-[220px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.pipeline}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="stage"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={{ stroke: '#E2E8F0' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748B' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: '6px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Applicants" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <form
              onSubmit={handleSaveCompany}
              className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-3"
            >
              <h2 className="text-sm font-semibold text-[#0F172A]">Company profile</h2>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Company name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Industry</label>
                  <input
                    type="text"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] mb-1">Location</label>
                  <input
                    type="text"
                    value={companyLocation}
                    onChange={(e) => setCompanyLocation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] mb-1">Website</label>
                <input
                  type="url"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://company.com"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[#475569]">{companyMsg ?? ''}</span>
                <button
                  type="submit"
                  disabled={savingCompany}
                  className="px-4 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md"
                >
                  {savingCompany ? 'Saving...' : 'Save company'}
                </button>
              </div>
            </form>
          </div>

          {/* Listings Table */}
          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0]">
              <h2 className="text-sm font-semibold text-[#0F172A]">Published internship listings</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                    <th className="py-3 px-5">Role</th>
                    <th className="py-3 px-5">Required Skills</th>
                    <th className="py-3 px-5 text-right">Applicants</th>
                    <th className="py-3 px-5 text-right">Deadline</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Toggle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {data.listings.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#64748B]">
                        No listings yet. Click &ldquo;New internship&rdquo; to publish your first role.
                      </td>
                    </tr>
                  ) : (
                    data.listings.map((role) => (
                      <tr key={role.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3.5 px-5">
                          <p className="font-semibold text-[#0F172A]">{role.title}</p>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {role.companyName} · {role.location} · {role.workMode}
                          </p>
                        </td>
                        <td className="py-3.5 px-5 text-xs text-[#475569]">
                          {role.requiredSkills.join(' · ')}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono tabular-nums text-[#0F172A]">
                          {role.applicantCount ?? 0}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono text-xs tabular-nums text-[#475569] whitespace-nowrap">
                          {role.deadline}
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <ApplicationStatusText status={role.status} />
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => toggleStatus(role)}
                            className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                          >
                            {role.status === 'open' ? 'Close' : 'Reopen'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* Create Listing Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-lg w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#0F172A]">Publish internship listing</h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateInternship} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Role title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Backend Engineering Intern"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Department</label>
                  <input
                    type="text"
                    required
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Location</label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Mode</label>
                  <select
                    value={workMode}
                    onChange={(e) => setWorkMode(e.target.value as 'Hybrid' | 'Remote' | 'Onsite')}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
                  >
                    <option value="Hybrid">Hybrid</option>
                    <option value="Remote">Remote</option>
                    <option value="Onsite">Onsite</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Stipend / mo</label>
                  <input
                    type="number"
                    min={0}
                    value={stipendMonthly}
                    onChange={(e) => setStipendMonthly(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Duration (mo)</label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={durationMonths}
                    onChange={(e) => setDurationMonths(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Open seats</label>
                  <input
                    type="number"
                    min={1}
                    value={seats}
                    onChange={(e) => setSeats(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Deadline</label>
                  <input
                    type="date"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Required skills (comma-separated)
                </label>
                <input
                  type="text"
                  required
                  value={requiredSkillsText}
                  onChange={(e) => setRequiredSkillsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Preferred skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={preferredSkillsText}
                  onChange={(e) => setPreferredSkillsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Role description</label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md"
                >
                  {creating ? 'Publishing...' : 'Publish listing'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
