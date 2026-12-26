import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { PublicStats } from '../types';

interface PreviewInternship {
  id: number;
  title: string;
  department: string;
  location: string;
  workMode: string;
  stipendMonthly: number;
  durationMonths: number;
  requiredSkills: string[];
  companyName: string;
  companyIndustry: string;
}

const HERO_IMG = '/src/assets/images/hero_campus_studio_1798294835413.jpg';
const MAPPING_IMG = '/src/assets/images/feature_skill_mapping_1798294837488.jpg';
const MENTOR_IMG = '/src/assets/images/avatar_mentor_portrait_1798294835482.jpg';

export function LandingPage() {
  const { signIn, authError } = useAuth();
  const [stats, setStats] = useState<PublicStats>({
    openInternships: 8,
    partnerCompanies: 5,
    trainingModules: 12,
    registeredStudents: 0,
  });
  const [previews, setPreviews] = useState<PreviewInternship[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/public/overview')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.stats) setStats(data.stats);
        if (Array.isArray(data?.previewInternships)) {
          setPreviews(data.previewInternships);
        }
      })
      .catch((err) => console.error('Public overview fetch error:', err))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E2E8F0]">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            SkillBridge AI
          </a>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-[#475569]">
            <a
              href="#internships"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Internships
            </a>
            <a
              href="#matching"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Skill Matching
            </a>
            <a
              href="#roles"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Workspaces
            </a>
            <a
              href="#outcomes"
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              Placement Office
            </a>
          </nav>

          <button
            type="button"
            onClick={signIn}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Sign in
          </button>
        </div>
      </header>

      <main id="top">
        {/* Hero Split */}
        <section className="max-w-[1280px] mx-auto px-6 pt-12 pb-10">
          {authError && (
            <div className="mb-6 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
              {authError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center py-4">
              <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide mb-4">
                Campus Internship Matching &amp; Placement Training
              </p>
              <h1
                className="font-bold text-[#0F172A] tracking-tight text-balance leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)' }}
              >
                Turn student skill profiles into internship offers
              </h1>
              <p className="mt-5 text-base text-[#475569] leading-relaxed max-w-xl">
                SkillBridge AI scores every candidate against live internship requirements,
                highlights exact skill gaps with guided training roadmaps, and runs
                structured mock interviews evaluated against hiring rubrics.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={signIn}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
                >
                  <span>Continue with Google</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#internships"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-[#0F172A] bg-white border border-[#E2E8F0] hover:border-[#CBD5E1] rounded-md transition-colors whitespace-nowrap"
                >
                  Browse open roles
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[320px] rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#E2E8F0]">
                <img
                  src={HERO_IMG}
                  alt="Students collaborating inside a modern university placement studio"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover lg:h-full"
                />
              </div>
            </div>
          </div>

          {/* 4-Column KPI Row Below Split */}
          <div className="mt-10 grid grid-cols-2 md:grid-cols-4 bg-white border border-[#E2E8F0] rounded-lg divide-y md:divide-y-0 md:divide-x divide-[#E2E8F0]">
            <div className="p-6">
              <p className="text-xs font-medium text-[#64748B]">Open internships</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {stats.openInternships}
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs font-medium text-[#64748B]">Partner employers</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {stats.partnerCompanies}
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs font-medium text-[#64748B]">Curated training modules</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                {stats.trainingModules}
              </p>
            </div>
            <div className="p-6">
              <p className="text-xs font-medium text-[#64748B]">Placement cohorts</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-[#0F172A] tabular-nums">
                3 Roles
              </p>
            </div>
          </div>
        </section>

        {/* Live Internship Preview Table */}
        <section id="internships" className="max-w-[1280px] mx-auto px-6 py-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-bold text-[#0F172A] tracking-tight">
                Featured internship openings
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Live listings pulled from the placement database. Sign in to calculate your personal match percentage.
              </p>
            </div>
            <button
              type="button"
              onClick={signIn}
              className="text-sm font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap self-start sm:self-auto"
            >
              Sign in to view your match scores
            </button>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
                    <th className="py-3 px-5">Role &amp; Employer</th>
                    <th className="py-3 px-5">Location</th>
                    <th className="py-3 px-5">Core Skills</th>
                    <th className="py-3 px-5 text-right">Duration</th>
                    <th className="py-3 px-5 text-right">Stipend / mo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm">
                  {loading
                    ? Array.from({ length: 4 }).map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="py-4 px-5">
                            <div className="h-4 w-48 bg-slate-200 rounded" />
                          </td>
                          <td className="py-4 px-5">
                            <div className="h-4 w-24 bg-slate-200 rounded" />
                          </td>
                          <td className="py-4 px-5">
                            <div className="h-4 w-40 bg-slate-200 rounded" />
                          </td>
                          <td className="py-4 px-5 text-right">
                            <div className="h-4 w-12 bg-slate-200 rounded ml-auto" />
                          </td>
                          <td className="py-4 px-5 text-right">
                            <div className="h-4 w-16 bg-slate-200 rounded ml-auto" />
                          </td>
                        </tr>
                      ))
                    : previews.map((role) => (
                        <tr
                          key={role.id}
                          className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                          onClick={signIn}
                        >
                          <td className="py-4 px-5">
                            <p className="font-semibold text-[#0F172A]">{role.title}</p>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              {role.companyName} · {role.companyIndustry}
                            </p>
                          </td>
                          <td className="py-4 px-5 text-[#475569] whitespace-nowrap">
                            {role.location} · {role.workMode}
                          </td>
                          <td className="py-4 px-5 text-xs text-[#475569]">
                            {role.requiredSkills.slice(0, 4).join(' · ')}
                          </td>
                          <td className="py-4 px-5 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                            {role.durationMonths} mo
                          </td>
                          <td className="py-4 px-5 text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                            ₹{role.stipendMonthly.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Mechanism / Skill Matching Section */}
        <section id="matching" className="bg-white border-y border-[#E2E8F0]">
          <div className="max-w-[1280px] mx-auto px-6 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6">
              <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#E2E8F0] bg-[#E2E8F0]">
                <img
                  src={MAPPING_IMG}
                  alt="Overhead view of an engineering student desk with technical drawings and laptop"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-6 space-y-6">
              <h2 className="text-3xl font-bold text-[#0F172A] tracking-tight text-balance">
                Transparent matching from skill matrix to interview readiness
              </h2>
              <p className="text-base text-[#475569] leading-relaxed">
                Instead of opaque rankings, every score shows the exact required and preferred
                skills matched against a student&apos;s verified proficiency levels—then generates
                a concrete remediation plan.
              </p>

              <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                <div className="py-4 flex gap-4">
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8] pt-1">01</span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Weighted skill-match scoring
                    </h3>
                    <p className="text-sm text-[#475569] mt-1">
                      Combines required competencies, proficiency depth, preferred tools, and career track alignment.
                    </p>
                  </div>
                </div>
                <div className="py-4 flex gap-4">
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8] pt-1">02</span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      AI gap analysis &amp; learning roadmap
                    </h3>
                    <p className="text-sm text-[#475569] mt-1">
                      Generates prioritized study actions, realistic hour estimates, and links directly to placement modules.
                    </p>
                  </div>
                </div>
                <div className="py-4 flex gap-4">
                  <span className="font-mono text-xs font-semibold text-[#1D4ED8] pt-1">03</span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      Rubric-evaluated mock interviews
                    </h3>
                    <p className="text-sm text-[#475569] mt-1">
                      Role-specific technical, scenario, and behavioral questions graded with concrete improvement feedback.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Three Dedicated Roles */}
        <section id="roles" className="max-w-[1280px] mx-auto px-6 py-16">
          <div className="max-w-2xl mb-10">
            <h2 className="text-3xl font-bold text-[#0F172A] tracking-tight">
              Three dedicated workspaces, one shared pipeline
            </h2>
            <p className="mt-2 text-base text-[#475569]">
              Strict role-based access keeps students focused on growth, recruiters focused on fit, and placement cells in full visibility.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                title: 'Student Workspace',
                points: [
                  'Profile builder for education, skills, interests, and resume',
                  'Personalized internship recommendations with match breakdowns',
                  'Skill-gap roadmap, module tracking, and AI mock interviews',
                ],
              },
              {
                title: 'Recruiter Workspace',
                points: [
                  'Publish and manage internship listings with required skill tags',
                  'Review applicants automatically ranked by live skill match',
                  'Move candidates across hiring stages with persistent notes',
                ],
              },
              {
                title: 'Placement Officer Console',
                points: [
                  'Track cohort readiness distribution and top skill-demand gaps',
                  'Curate training programs linked to active recruiter needs',
                  'Manage user roles, companies, and placement listings',
                ],
              },
            ].map((card) => (
              <div
                key={card.title}
                className="bg-white border border-[#E2E8F0] rounded-lg p-6 flex flex-col justify-between"
              >
                <div>
                  <h3 className="text-lg font-semibold text-[#0F172A]">{card.title}</h3>
                  <ul className="mt-4 space-y-3 text-sm text-[#475569]">
                    {card.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#1D4ED8] shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={signIn}
                  className="mt-6 text-left text-sm font-semibold text-[#1D4ED8] hover:underline"
                >
                  Open workspace
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Placement Office Quote */}
        <section id="outcomes" className="bg-white border-t border-[#E2E8F0]">
          <div className="max-w-[1280px] mx-auto px-6 py-16 flex flex-col md:flex-row items-start md:items-center gap-8">
            <img
              src={MENTOR_IMG}
              alt="Dr. Meera Krishnan, Director of Campus Placements"
              referrerPolicy="no-referrer"
              className="w-20 h-20 rounded-full object-cover border border-[#E2E8F0] shrink-0"
            />
            <div className="max-w-3xl">
              <p className="text-lg font-medium text-[#0F172A] leading-relaxed">
                &ldquo;When students see the exact two skills separating them from a target internship—and get a structured training track plus mock interview practice—shortlist rates rise dramatically before recruiting week begins.&rdquo;
              </p>
              <p className="mt-3 text-sm text-[#64748B]">
                Dr. Meera Krishnan · Director of Campus Placements · SkillBridge Partner Network
              </p>
            </div>
            <div className="md:ml-auto shrink-0">
              <div className="flex items-center gap-2 text-xs text-[#64748B] mb-3">
                <ShieldCheck className="w-4 h-4 text-[#1D4ED8]" />
                <span>Verified Google sign-in &amp; RBAC</span>
              </div>
              <button
                type="button"
                onClick={signIn}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
              >
                Get started
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="max-w-[1280px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#64748B]">
          <span>SkillBridge AI · Internship Skill Matching &amp; Placement Training</span>
          <span>PostgreSQL · Express · React · AI-Assisted Evaluation</span>
        </div>
      </footer>
    </div>
  );
}
