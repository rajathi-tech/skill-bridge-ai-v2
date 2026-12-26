import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ApplicationStatusText, MatchScoreFigure } from '../../components/StatusText';
import { apiFetch } from '../../lib/firebase';
import type { InternshipWithMatch, StudentProfile } from '../../types';

interface DashboardPayload {
  profile: StudentProfile;
  kpis: {
    readinessScore: number;
    topMatchScore: number;
    activeApplications: number;
    completedModules: number;
    totalModules: number;
    avgInterviewScore: number | null;
  };
  recommendedInternships: InternshipWithMatch[];
  topSkillGaps: Array<{ skill: string; demandCount: number }>;
  skillChartData: Array<{ skill: string; current: number; required: number }>;
  interviewTrend: Array<{ session: string; role: string; score: number }>;
}

export function StudentDashboard() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/student/dashboard')
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Failed to load dashboard.');
        return json as DashboardPayload;
      })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Load error'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      breadcrumb="Student Workspace"
      title="Placement Overview"
      action={
        <Link
          to="/app/internships"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
        >
          <span>Explore internships</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      }
    >
      {error && (
        <div className="mb-6 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="h-24 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="h-72 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
            <div className="h-72 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
          </div>
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Prompt to complete profile when sparse */}
          {data.profile.skills.length === 0 && (
            <div className="bg-white border border-[#BFDBFE] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Complete your skill profile to unlock accurate match scores
                </h2>
                <p className="text-sm text-[#475569] mt-0.5">
                  Add your degree, skills with proficiency levels, and resume to personalize internship recommendations.
                </p>
              </div>
              <Link
                to="/app/profile"
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap self-start sm:self-auto"
              >
                Update profile
              </Link>
            </div>
          )}

          {/* Flat KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E8F0] rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-[#E2E8F0]">
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Placement readiness</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.readinessScore}%
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Skills · training · interviews
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Top internship match</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                {data.kpis.topMatchScore}%
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Across open listings
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Training completed</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.completedModules} / {data.kpis.totalModules}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {data.kpis.activeApplications} submitted applications
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs font-medium text-[#64748B]">Avg mock interview</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {data.kpis.avgInterviewScore !== null
                  ? `${data.kpis.avgInterviewScore}%`
                  : '—'}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                {data.interviewTrend.length} evaluated session{data.interviewTrend.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          {/* Analytics Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Skill proficiency vs. internship benchmark
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Scale 0–5 across your skills and top required gaps
                  </p>
                </div>
                <Link
                  to="/app/profile"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  Edit skills
                </Link>
              </div>
              <div className="h-[240px] w-full">
                {data.skillChartData.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-sm text-[#64748B]">
                    Add skills in your profile to visualize proficiency coverage.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data.skillChartData}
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
                        domain={[0, 5]}
                        ticks={[0, 1, 2, 3, 4, 5]}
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
                      <Bar dataKey="current" name="Your Level" fill="#1D4ED8" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="required" name="Target Benchmark" fill="#CBD5E1" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    Mock interview progress
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Scores from rubric-evaluated practice rounds
                  </p>
                </div>
                <Link
                  to="/app/interviews"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  Start session
                </Link>
              </div>
              <div className="h-[240px] w-full">
                {data.interviewTrend.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-4">
                    <p className="text-sm font-medium text-[#334155]">
                      No completed interviews yet
                    </p>
                    <p className="text-xs text-[#64748B] mt-1">
                      Complete a role-specific mock interview to track your readiness trend.
                    </p>
                    <Link
                      to="/app/interviews"
                      className="mt-4 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md"
                    >
                      Launch mock interview
                    </Link>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={data.interviewTrend}
                      margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis
                        dataKey="session"
                        tick={{ fontSize: 11, fill: '#475569' }}
                        axisLine={{ stroke: '#E2E8F0' }}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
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
                      <Line
                        type="monotone"
                        dataKey="score"
                        name="Score (%)"
                        stroke="#1D4ED8"
                        strokeWidth={2}
                        dot={{ r: 4, fill: '#1D4ED8' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          {/* Recommendations & Skill Gaps */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Recommended internships
                </h2>
                <Link
                  to="/app/internships"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  View all matches
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                      <th className="py-2.5 px-5">Internship</th>
                      <th className="py-2.5 px-5">Missing skills</th>
                      <th className="py-2.5 px-5 text-right">Match</th>
                      <th className="py-2.5 px-5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm">
                    {data.recommendedInternships.map((role) => (
                      <tr key={role.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-5">
                          <Link
                            to={`/app/internships?role=${role.id}`}
                            className="font-semibold text-[#0F172A] hover:text-[#1D4ED8]"
                          >
                            {role.title}
                          </Link>
                          <p className="text-xs text-[#64748B] mt-0.5">
                            {role.companyName} · {role.location} · {role.workMode}
                          </p>
                        </td>
                        <td className="py-3.5 px-5 text-xs text-[#475569]">
                          {role.missingSkills && role.missingSkills.length > 0
                            ? role.missingSkills.slice(0, 3).join(' · ')
                            : 'All required skills matched'}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <MatchScoreFigure score={role.matchScore ?? 0} />
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          {role.applicationStatus ? (
                            <ApplicationStatusText status={role.applicationStatus} />
                          ) : (
                            <Link
                              to={`/app/internships?role=${role.id}`}
                              className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
                            >
                              Inspect
                            </Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Priority skill gaps
                </h2>
                <Link
                  to="/app/training"
                  className="text-xs font-medium text-[#1D4ED8] hover:underline"
                >
                  Training plan
                </Link>
              </div>
              {data.topSkillGaps.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  Your profile covers all required skills for your top-matching roles.
                </p>
              ) : (
                <ul className="divide-y divide-[#E2E8F0]">
                  {data.topSkillGaps.map((gap) => (
                    <li key={gap.skill} className="py-3 flex items-center justify-between text-sm">
                      <span className="font-medium text-[#0F172A]">{gap.skill}</span>
                      <span className="font-mono text-xs text-[#64748B] tabular-nums">
                        {gap.demandCount} target role{gap.demandCount === 1 ? '' : 's'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
