import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Sparkles } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ApplicationStatusText, MatchScoreFigure } from '../../components/StatusText';
import { apiFetch } from '../../lib/firebase';
import type { InternshipWithMatch, MatchAnalysisResult } from '../../types';

export function InternshipsPage() {
  const [searchParams] = useSearchParams();
  const [internships, setInternships] = useState<InternshipWithMatch[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [workModeFilter, setWorkModeFilter] = useState<string>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail panel states
  const [coverNote, setCoverNote] = useState('');
  const [applying, setApplying] = useState(false);
  const [applyFeedback, setApplyFeedback] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<MatchAnalysisResult | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const loadInternships = async () => {
    try {
      const res = await apiFetch('/api/internships');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not load internships.');
      const list = (data.internships || []) as InternshipWithMatch[];
      setInternships(list);
      const fromQuery = Number(searchParams.get('role'));
      if (fromQuery && list.some((r) => r.id === fromQuery)) {
        setSelectedId(fromQuery);
      } else if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Load error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInternships();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return internships.filter((item) => {
      if (workModeFilter !== 'All' && item.workMode !== workModeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.companyName.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [internships, search, workModeFilter]);

  const selected = useMemo(
    () => internships.find((r) => r.id === selectedId) ?? filtered[0] ?? null,
    [internships, filtered, selectedId],
  );

  // Load cached AI analysis whenever selected role changes
  useEffect(() => {
    setApplyFeedback(null);
    setCoverNote('');
    setAnalysis(null);
    setAnalysisError(null);
    if (!selected) return;
    apiFetch(`/api/ai/match-analysis/${selected.id}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.analysis) setAnalysis(data.analysis);
      })
      .catch(() => {});
  }, [selected?.id]);

  const handleApply = async () => {
    if (!selected) return;
    setApplying(true);
    setApplyFeedback(null);
    try {
      const res = await apiFetch(`/api/internships/${selected.id}/apply`, {
        method: 'POST',
        body: JSON.stringify({ coverNote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit application.');
      setApplyFeedback('Application submitted.');
      setInternships((prev) =>
        prev.map((item) =>
          item.id === selected.id ? { ...item, applicationStatus: 'applied' } : item,
        ),
      );
      setCoverNote('');
    } catch (err) {
      setApplyFeedback(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setApplying(false);
    }
  };

  const handleRunAnalysis = async () => {
    if (!selected) return;
    setAnalysisLoading(true);
    setAnalysisError(null);
    try {
      const res = await apiFetch(`/api/ai/match-analysis/${selected.id}`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to generate AI analysis.');
      setAnalysis(data.analysis);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'AI analysis error');
    } finally {
      setAnalysisLoading(false);
    }
  };

  return (
    <AppShell breadcrumb="Student Workspace" title="Internship Directory & Matching">
      {error && (
        <div className="mb-5 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
          {error}
        </div>
      )}

      {/* Search + Segmented Filter */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search role, company, location, or skill..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-md self-start">
          {['All', 'Hybrid', 'Remote', 'Onsite'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setWorkModeFilter(mode)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                workModeFilter === mode
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-96 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left List */}
          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0] overflow-hidden">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B]">
                No internships match your filter criteria.
              </div>
            ) : (
              filtered.map((role) => {
                const isActive = selected?.id === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedId(role.id)}
                    className={`w-full text-left p-4 transition-colors ${
                      isActive ? 'bg-[#EFF6FF]' : 'bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {role.title}
                        </p>
                        <p className="text-xs text-[#64748B] mt-0.5 truncate">
                          {role.companyName} · {role.location} · {role.workMode}
                        </p>
                      </div>
                      <MatchScoreFigure score={role.matchScore ?? 0} />
                    </div>
                    <div className="mt-2.5 flex items-center justify-between text-xs text-[#475569]">
                      <span className="truncate">
                        ₹{role.stipendMonthly.toLocaleString('en-IN')}/mo · {role.durationMonths} mo
                      </span>
                      {role.applicationStatus ? (
                        <ApplicationStatusText status={role.applicationStatus} />
                      ) : (
                        <span className="text-[#64748B]">{role.strengthLabel}</span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Detail Panel */}
          <div className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-6">
            {!selected ? (
              <p className="text-sm text-[#64748B]">Select an internship to inspect skill match details.</p>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E2E8F0] pb-5">
                  <div>
                    <p className="text-xs font-medium text-[#64748B]">
                      {selected.companyName} · {selected.department}
                    </p>
                    <h2 className="text-xl font-bold text-[#0F172A] mt-1">
                      {selected.title}
                    </h2>
                    <p className="text-xs text-[#475569] mt-2">
                      {selected.location} · {selected.workMode} · ₹
                      {selected.stipendMonthly.toLocaleString('en-IN')}/month ·{' '}
                      {selected.durationMonths} months · Deadline {selected.deadline}
                    </p>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <p className="text-xs text-[#64748B]">Match score</p>
                    <p className="font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                      {selected.matchScore ?? 0}%
                    </p>
                    <p className="text-xs text-[#475569]">{selected.strengthLabel}</p>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A] mb-2">Role overview</h3>
                  <p className="text-sm text-[#475569] leading-relaxed">{selected.description}</p>
                </div>

                {/* Matched vs Missing Skills Breakdown */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-y border-[#E2E8F0] py-5">
                  <div>
                    <h3 className="text-xs font-semibold text-[#15803D] mb-2">
                      Matched required skills ({selected.matchedSkills?.length ?? 0})
                    </h3>
                    <p className="text-sm text-[#0F172A]">
                      {selected.matchedSkills && selected.matchedSkills.length > 0
                        ? selected.matchedSkills.join(' · ')
                        : 'No required skills matched yet. Update your profile.'}
                    </p>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-[#B91C1C] mb-2">
                      Missing required skills ({selected.missingSkills?.length ?? 0})
                    </h3>
                    <p className="text-sm text-[#0F172A]">
                      {selected.missingSkills && selected.missingSkills.length > 0
                        ? selected.missingSkills.join(' · ')
                        : 'All required skills covered.'}
                    </p>
                  </div>
                </div>

                {/* On-demand Gemini AI Skill-Gap Analysis */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        AI skill-gap analysis &amp; action plan
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Tailored to your current profile and this listing&apos;s requirements.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={analysisLoading}
                      onClick={handleRunAnalysis}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap self-start sm:self-auto"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {analysisLoading
                          ? 'Analyzing...'
                          : analysis
                            ? 'Refresh analysis'
                            : 'Analyze skill gap'}
                      </span>
                    </button>
                  </div>

                  {analysisError && (
                    <p className="text-xs text-[#B91C1C]">{analysisError}</p>
                  )}

                  {analysis && (
                    <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-4 space-y-4">
                      <p className="text-sm text-[#0F172A] leading-relaxed">
                        {analysis.matchSummary}
                      </p>

                      {analysis.gapPriorities.length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold text-[#334155] mb-2">
                            Prioritized remediation steps
                          </h4>
                          <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
                            {analysis.gapPriorities.map((item) => (
                              <div key={item.skill} className="py-2.5 text-sm">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-[#0F172A]">
                                    {item.skill}
                                  </span>
                                  <span className="font-mono text-xs text-[#64748B] tabular-nums">
                                    {item.priority} · ~{item.estimatedHours}h
                                  </span>
                                </div>
                                <p className="text-xs text-[#475569] mt-1">{item.actionPlan}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {analysis.interviewTips.length > 0 && (
                        <div>
                          <h4 className="text-xs font-semibold text-[#334155] mb-1.5">
                            Interview preparation tips
                          </h4>
                          <ul className="list-disc pl-5 space-y-1 text-xs text-[#475569]">
                            {analysis.interviewTips.map((tip) => (
                              <li key={tip}>{tip}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Apply Section */}
                <div className="border-t border-[#E2E8F0] pt-5">
                  {selected.applicationStatus ? (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-[#475569]">Current application status</span>
                      <ApplicationStatusText status={selected.applicationStatus} />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <label className="block text-xs font-semibold text-[#334155]">
                        Short cover note (optional)
                      </label>
                      <textarea
                        rows={2}
                        value={coverNote}
                        onChange={(e) => setCoverNote(e.target.value)}
                        placeholder="Highlight relevant coursework, projects, or availability..."
                        className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                      />
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-xs text-[#475569]">{applyFeedback ?? ''}</span>
                        <button
                          type="button"
                          disabled={applying}
                          onClick={handleApply}
                          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
                        >
                          {applying ? 'Submitting...' : 'Submit application'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
