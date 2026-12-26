import { useEffect, useState, type FormEvent } from 'react';
import { AppShell } from '../../components/AppShell';
import { ApplicationStatusText, MatchScoreFigure } from '../../components/StatusText';
import { apiFetch } from '../../lib/firebase';
import type { InternshipWithMatch, InterviewSessionRecord } from '../../types';

export function InterviewsPage() {
  const [sessions, setSessions] = useState<InterviewSessionRecord[]>([]);
  const [internships, setInternships] = useState<InternshipWithMatch[]>([]);
  const [activeSession, setActiveSession] = useState<InterviewSessionRecord | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);

  const [selectedInternshipId, setSelectedInternshipId] = useState<string>('');
  const [customRole, setCustomRole] = useState('Full-Stack Software Engineering Intern');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch('/api/interviews').then((r) => r.json()),
      apiFetch('/api/internships').then((r) => r.json()),
    ])
      .then(([intData, roleData]) => {
        const list = (intData.sessions || []) as InterviewSessionRecord[];
        setSessions(list);
        setInternships((roleData.internships || []) as InternshipWithMatch[]);
        if (list.length > 0) {
          setActiveSession(list[0]);
          setAnswers(list[0].questions.map((q) => q.answer ?? ''));
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load interviews.'))
      .finally(() => setLoading(false));
  }, []);

  const handleStart = async (e: FormEvent) => {
    e.preventDefault();
    setStarting(true);
    setError(null);
    try {
      const targetRole = selectedInternshipId
        ? internships.find((r) => r.id === Number(selectedInternshipId))?.title || customRole
        : customRole;

      const res = await apiFetch('/api/interviews', {
        method: 'POST',
        body: JSON.stringify({
          internshipId: selectedInternshipId ? Number(selectedInternshipId) : null,
          roleTitle: targetRole.trim(),
          difficulty,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start mock interview.');
      const created = data.session as InterviewSessionRecord;
      setSessions((prev) => [created, ...prev]);
      setActiveSession(created);
      setAnswers(created.questions.map(() => ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation error');
    } finally {
      setStarting(false);
    }
  };

  const handleEvaluate = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    setEvaluating(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/interviews/${activeSession.id}/evaluate`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not evaluate answers.');
      const updated = data.session as InterviewSessionRecord;
      setActiveSession(updated);
      setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Evaluation error');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <AppShell breadcrumb="Student Workspace" title="AI Mock Interview Studio">
      {error && (
        <div className="mb-5 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
          {error}
        </div>
      )}

      {/* New Session Creator */}
      <form
        onSubmit={handleStart}
        className="mb-6 bg-white border border-[#E2E8F0] rounded-lg p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-4">
          <label className="block text-xs font-semibold text-[#334155] mb-1">
            Target internship (optional)
          </label>
          <select
            value={selectedInternshipId}
            onChange={(e) => {
              setSelectedInternshipId(e.target.value);
              const found = internships.find((r) => r.id === Number(e.target.value));
              if (found) setCustomRole(found.title);
            }}
            className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
          >
            <option value="">Custom target role</option>
            {internships.map((role) => (
              <option key={role.id} value={role.id}>
                {role.title} — {role.companyName}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4">
          <label className="block text-xs font-semibold text-[#334155] mb-1">
            Role title
          </label>
          <input
            type="text"
            required
            value={customRole}
            onChange={(e) => setCustomRole(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-[#334155] mb-1">
            Difficulty
          </label>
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

        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={starting}
            className="w-full py-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap"
          >
            {starting ? 'Generating...' : 'Start session'}
          </button>
        </div>
      </form>

      {loading ? (
        <div className="h-80 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* History List */}
          <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0] overflow-hidden">
            <div className="px-4 py-3 bg-[#F8FAFC] text-xs font-semibold text-[#64748B]">
              Practice history ({sessions.length})
            </div>
            {sessions.length === 0 ? (
              <div className="p-6 text-sm text-[#64748B]">
                Start a session above to generate 4 role-specific interview questions.
              </div>
            ) : (
              sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveSession(s);
                    setAnswers(s.questions.map((q) => q.answer ?? ''));
                  }}
                  className={`w-full text-left p-4 transition-colors ${
                    activeSession?.id === s.id ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold text-[#0F172A] leading-snug">
                      {s.roleTitle}
                    </span>
                    {s.overallScore !== null ? (
                      <MatchScoreFigure score={s.overallScore} />
                    ) : (
                      <ApplicationStatusText status={s.status} />
                    )}
                  </div>
                  <p className="text-xs text-[#64748B] mt-1">
                    {s.difficulty} · {new Date(s.createdAt).toLocaleDateString()}
                  </p>
                </button>
              ))
            )}
          </div>

          {/* Active Interview Workbench */}
          <div className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-lg p-6">
            {!activeSession ? (
              <p className="text-sm text-[#64748B]">
                Create or select an interview session to answer questions and receive rubric feedback.
              </p>
            ) : (
              <form onSubmit={handleEvaluate} className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                  <div>
                    <p className="text-xs text-[#64748B]">
                      {activeSession.difficulty} level · {activeSession.questions.length} questions
                    </p>
                    <h2 className="text-lg font-bold text-[#0F172A] mt-0.5">
                      {activeSession.roleTitle}
                    </h2>
                  </div>
                  {activeSession.overallScore !== null && (
                    <div className="sm:text-right">
                      <p className="text-xs text-[#64748B]">Overall score</p>
                      <p className="font-mono text-2xl font-semibold text-[#1D4ED8] tabular-nums">
                        {activeSession.overallScore}%
                      </p>
                    </div>
                  )}
                </div>

                {activeSession.summaryFeedback && (
                  <div className="p-4 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md text-sm text-[#0F172A]">
                    <span className="font-semibold">Evaluator summary: </span>
                    {activeSession.summaryFeedback}
                  </div>
                )}

                <div className="space-y-5">
                  {activeSession.questions.map((q, idx) => (
                    <div key={idx} className="border-b border-[#E2E8F0] pb-5 last:border-b-0">
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <span className="text-xs font-semibold text-[#1D4ED8]">
                          Question {idx + 1} · {q.type} · {q.skill}
                        </span>
                        {typeof q.score === 'number' && (
                          <MatchScoreFigure score={q.score} />
                        )}
                      </div>
                      <p className="text-sm font-medium text-[#0F172A] leading-relaxed mb-3">
                        {q.question}
                      </p>

                      {activeSession.status === 'completed' ? (
                        <div className="space-y-2 text-sm">
                          <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded text-[#334155]">
                            {q.answer || '(No answer submitted)'}
                          </div>
                          {q.feedback && (
                            <p className="text-xs text-[#475569]">
                              <span className="font-semibold text-[#0F172A]">Feedback: </span>
                              {q.feedback}
                            </p>
                          )}
                        </div>
                      ) : (
                        <textarea
                          rows={3}
                          value={answers[idx] ?? ''}
                          onChange={(e) => {
                            const copy = [...answers];
                            copy[idx] = e.target.value;
                            setAnswers(copy);
                          }}
                          placeholder="Write your structured response here..."
                          className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {activeSession.status !== 'completed' && (
                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={evaluating}
                      className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors"
                    >
                      {evaluating ? 'Evaluating responses...' : 'Submit answers for evaluation'}
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
