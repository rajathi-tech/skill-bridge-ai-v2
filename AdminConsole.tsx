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
import { Trash2 } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ApplicationStatusText } from '../../components/StatusText';
import { apiFetch } from '../../lib/firebase';
import type { TrainingModuleRecord, UserSummary } from '../../types';

interface AdminPayload {
  kpis: {
    totalStudents: number;
    totalRecruiters: number;
    openInternships: number;
    totalApplications: number;
    avgReadiness: number;
    trainingModuleCount: number;
  };
  users: UserSummary[];
  internships: Array<{
    id: number;
    title: string;
    companyName: string;
    location: string;
    workMode: string;
    status: string;
    requiredSkills: string[];
    deadline: string;
  }>;
  trainingModules: TrainingModuleRecord[];
  skillGapChart: Array<{ skill: string; demand: number; covered: number }>;
  readinessBuckets: Array<{ range: string; count: number }>;
  applicationFunnel: Array<{ stage: string; count: number }>;
}

export function AdminConsole() {
  const [data, setData] = useState<AdminPayload | null>(null);
  const [tab, setTab] = useState<'analytics' | 'training' | 'users' | 'internships'>('analytics');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add training module state
  const [modTitle, setModTitle] = useState('');
  const [skillTag, setSkillTag] = useState('');
  const [category, setCategory] = useState<'Technical' | 'Data & AI' | 'System Design' | 'Interview Prep' | 'Soft Skills'>('Technical');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [durationHours, setDurationHours] = useState(6);
  const [provider, setProvider] = useState('SkillBridge Academy');
  const [resourceUrl, setResourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [creatingMod, setCreatingMod] = useState(false);

  const load = async () => {
    try {
      const res = await apiFetch('/api/admin/overview');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load placement console.');
      setData(json as AdminPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRoleChange = async (userId: number, role: 'student' | 'recruiter' | 'admin') => {
    try {
      const res = await apiFetch(`/api/admin/users/${userId}/role`, {
        method: 'PUT',
        body: JSON.stringify({ role }),
      });
      if (!res.ok) throw new Error('Unable to update user role.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Role update failed.');
    }
  };

  const handleCreateModule = async (e: FormEvent) => {
    e.preventDefault();
    setCreatingMod(true);
    setError(null);
    try {
      const res = await apiFetch('/api/admin/training', {
        method: 'POST',
        body: JSON.stringify({
          title: modTitle,
          skillTag,
          category,
          difficulty,
          durationHours: Number(durationHours),
          provider,
          resourceUrl,
          summary,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create module.');
      setModTitle('');
      setSkillTag('');
      setResourceUrl('');
      setSummary('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Module creation failed.');
    } finally {
      setCreatingMod(false);
    }
  };

  const handleDeleteModule = async (id: number) => {
    try {
      await apiFetch(`/api/admin/training/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleDeleteInternship = async (id: number) => {
    try {
      await apiFetch(`/api/admin/internships/${id}`, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <AppShell breadcrumb="Placement Cell" title="Administration Console">
      {error && (
        <div className="mb-5 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
          {error}
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div className="mb-6 inline-flex flex-wrap items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-md">
        {(
          [
            { key: 'analytics', label: 'Analytics' },
            { key: 'training', label: 'Training Catalog' },
            { key: 'users', label: 'Users & Roles' },
            { key: 'internships', label: 'All Internships' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              tab === item.key
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-80 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      ) : data ? (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8F0] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Students / Recruiters</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.totalStudents} / {data.kpis.totalRecruiters}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Open internships</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                {data.kpis.openInternships}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Cohort avg readiness</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.avgReadiness}%
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Training modules</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.trainingModuleCount}
              </p>
            </div>
          </div>

          {tab === 'analytics' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Skill demand vs. student coverage
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5 mb-4">
                  Number of open listings requiring each skill vs. students holding it
                </p>
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.skillGapChart}
                      margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="skill"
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
                      <Bar dataKey="demand" name="Role demand" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="covered" name="Students ready" fill="#94A3B8" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Application stage funnel
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5 mb-4">
                  Total applications submitted: {data.kpis.totalApplications}
                </p>
                <div className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.applicationFunnel}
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
                      <Bar dataKey="count" name="Applications" fill="#0F172A" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {tab === 'training' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleCreateModule}
                className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-3"
              >
                <h2 className="text-sm font-semibold text-[#0F172A]">Add training module</h2>
                <input
                  type="text"
                  required
                  value={modTitle}
                  onChange={(e) => setModTitle(e.target.value)}
                  placeholder="Module title"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={skillTag}
                    onChange={(e) => setSkillTag(e.target.value)}
                    placeholder="Skill tag (e.g. SQL)"
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                  />
                  <input
                    type="number"
                    min={1}
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    placeholder="Hours"
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value as
                          | 'Technical'
                          | 'Data & AI'
                          | 'System Design'
                          | 'Interview Prep'
                          | 'Soft Skills',
                      )
                    }
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
                  >
                    <option value="Technical">Technical</option>
                    <option value="Data & AI">Data &amp; AI</option>
                    <option value="System Design">System Design</option>
                    <option value="Interview Prep">Interview Prep</option>
                    <option value="Soft Skills">Soft Skills</option>
                  </select>
                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')
                    }
                    className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  placeholder="Provider"
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
                <input
                  type="url"
                  value={resourceUrl}
                  onChange={(e) => setResourceUrl(e.target.value)}
                  placeholder="https://resource-link..."
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
                <textarea
                  rows={2}
                  required
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Concise summary of learning outcomes..."
                  className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
                />
                <button
                  type="submit"
                  disabled={creatingMod}
                  className="w-full py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
                >
                  {creatingMod ? 'Adding...' : 'Add module'}
                </button>
              </form>

              <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                      <th className="py-3 px-4">Module</th>
                      <th className="py-3 px-4">Skill</th>
                      <th className="py-3 px-4 text-right">Hours</th>
                      <th className="py-3 px-4 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm">
                    {data.trainingModules.map((mod) => (
                      <tr key={mod.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0F172A]">{mod.title}</p>
                          <p className="text-xs text-[#64748B]">
                            {mod.category} · {mod.difficulty} · {mod.provider}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-xs text-[#475569]">{mod.skillTag}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                          {mod.durationHours}h
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteModule(mod.id)}
                            className="p-1 text-[#64748B] hover:text-[#B91C1C]"
                            aria-label={`Delete ${mod.title}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'users' && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                    <th className="py-3 px-5">Name</th>
                    <th className="py-3 px-5">Email</th>
                    <th className="py-3 px-5">Role</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3.5 px-5 font-semibold text-[#0F172A]">
                        {u.fullName || '—'}
                      </td>
                      <td className="py-3.5 px-5 text-[#475569]">{u.email}</td>
                      <td className="py-3.5 px-5">
                        <select
                          aria-label={`Role for ${u.email}`}
                          value={u.role === 'pending' ? 'student' : u.role}
                          onChange={(e) =>
                            handleRoleChange(
                              u.id,
                              e.target.value as 'student' | 'recruiter' | 'admin',
                            )
                          }
                          className="text-xs border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
                        >
                          <option value="student">Student</option>
                          <option value="recruiter">Recruiter</option>
                          <option value="admin">Admin (Placement Officer)</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'internships' && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                    <th className="py-3 px-5">Role &amp; Company</th>
                    <th className="py-3 px-5">Location</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {data.internships.map((role) => (
                    <tr key={role.id}>
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-[#0F172A]">{role.title}</p>
                        <p className="text-xs text-[#64748B]">{role.companyName}</p>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#475569]">
                        {role.location} · {role.workMode}
                      </td>
                      <td className="py-3.5 px-5">
                        <ApplicationStatusText status={role.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteInternship(role.id)}
                          className="text-xs font-medium text-[#B91C1C] hover:underline"
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </AppShell>
  );
}
