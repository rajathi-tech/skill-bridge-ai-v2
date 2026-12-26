import { useEffect, useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { ApplicationStatusText } from '../../components/StatusText';
import { apiFetch } from '../../lib/firebase';
import type { TrainingModuleRecord } from '../../types';

export function TrainingPage() {
  const [modules, setModules] = useState<TrainingModuleRecord[]>([]);
  const [category, setCategory] = useState('All');
  const [onlyGaps, setOnlyGaps] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  useEffect(() => {
    apiFetch('/api/training/modules')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not load training modules.');
        return (data.modules || []) as TrainingModuleRecord[];
      })
      .then(setModules)
      .catch((err) => setError(err instanceof Error ? err.message : 'Load error'))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(modules.map((m) => m.category)))],
    [modules],
  );

  const visible = useMemo(() => {
    return modules.filter((m) => {
      if (category !== 'All' && m.category !== category) return false;
      if (onlyGaps && !m.recommendedForGap) return false;
      return true;
    });
  }, [modules, category, onlyGaps]);

  const completedCount = modules.filter((m) => m.status === 'completed').length;
  const pct = modules.length ? Math.round((completedCount / modules.length) * 100) : 0;

  const updateStatus = async (
    moduleId: number,
    status: 'not_started' | 'in_progress' | 'completed',
  ) => {
    setUpdatingId(moduleId);
    const progressPercent = status === 'completed' ? 100 : status === 'in_progress' ? 50 : 0;
    try {
      const res = await apiFetch(`/api/training/modules/${moduleId}/progress`, {
        method: 'PUT',
        body: JSON.stringify({ status, progressPercent }),
      });
      if (!res.ok) throw new Error('Could not update module progress.');
      setModules((prev) =>
        prev.map((m) => (m.id === moduleId ? { ...m, status, progressPercent } : m)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <AppShell breadcrumb="Student Workspace" title="Placement Training Roadmap">
      {error && (
        <div className="mb-5 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
          {error}
        </div>
      )}

      {/* Progress Summary Strip */}
      <div className="mb-6 bg-white border border-[#E2E8F0] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#64748B]">Overall training progress</p>
          <p className="mt-1 text-lg font-semibold text-[#0F172A] tabular-nums">
            {completedCount} of {modules.length} modules completed ({pct}%)
          </p>
        </div>
        <div className="w-full sm:w-64 h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#1D4ED8] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Filters */}
      <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E8F0]/70 rounded-md self-start">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                category === cat
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
          <input
            type="checkbox"
            checked={onlyGaps}
            onChange={(e) => setOnlyGaps(e.target.checked)}
            className="rounded border-[#CBD5E1] text-[#1D4ED8] focus:ring-[#1D4ED8]"
          />
          <span>Show only skill-gap recommendations</span>
        </label>
      </div>

      {loading ? (
        <div className="h-80 bg-white border border-[#E2E8F0] rounded-lg animate-pulse" />
      ) : (
        <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#64748B]">
                  <th className="py-3 px-5">Module</th>
                  <th className="py-3 px-5">Skill &amp; Level</th>
                  <th className="py-3 px-5 text-right">Duration</th>
                  <th className="py-3 px-5">Status</th>
                  <th className="py-3 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] text-sm">
                {visible.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[#64748B]">
                      No training modules match the current filters.
                    </td>
                  </tr>
                ) : (
                  visible.map((mod) => (
                    <tr key={mod.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-4 px-5 max-w-md">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#0F172A]">{mod.title}</span>
                          {mod.recommendedForGap && (
                            <span className="text-xs font-semibold text-[#1D4ED8]">
                              · Recommended
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] mt-1">{mod.summary}</p>
                        {mod.resourceUrl && (
                          <a
                            href={mod.resourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline mt-1.5"
                          >
                            <span>Open {mod.provider}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                      <td className="py-4 px-5 text-xs text-[#475569] whitespace-nowrap">
                        {mod.skillTag} · {mod.difficulty}
                      </td>
                      <td className="py-4 px-5 text-right font-mono tabular-nums text-[#475569] whitespace-nowrap">
                        {mod.durationHours}h
                      </td>
                      <td className="py-4 px-5 whitespace-nowrap">
                        <ApplicationStatusText status={mod.status ?? 'not_started'} />
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <select
                          aria-label={`Progress for ${mod.title}`}
                          disabled={updatingId === mod.id}
                          value={mod.status ?? 'not_started'}
                          onChange={(e) =>
                            updateStatus(
                              mod.id,
                              e.target.value as 'not_started' | 'in_progress' | 'completed',
                            )
                          }
                          className="text-xs border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                        >
                          <option value="not_started">Not started</option>
                          <option value="in_progress">In progress</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  );
}
