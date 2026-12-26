export function ApplicationStatusText({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  const map: Record<string, { label: string; color: string }> = {
    applied: { label: 'Applied', color: 'text-slate-700' },
    shortlisted: { label: 'Shortlisted', color: 'text-[#1D4ED8]' },
    interview: { label: 'Interview', color: 'text-[#B45309]' },
    offered: { label: 'Offered', color: 'text-[#15803D]' },
    rejected: { label: 'Not selected', color: 'text-[#B91C1C]' },
    open: { label: 'Open', color: 'text-[#15803D]' },
    closed: { label: 'Closed', color: 'text-slate-500' },
    completed: { label: 'Completed', color: 'text-[#15803D]' },
    in_progress: { label: 'In progress', color: 'text-[#B45309]' },
    not_started: { label: 'Not started', color: 'text-slate-500' },
  };
  const entry = map[normalized] ?? { label: status, color: 'text-slate-600' };
  return (
    <span className={`text-xs font-semibold whitespace-nowrap ${entry.color}`}>
      {entry.label}
    </span>
  );
}

export function MatchScoreFigure({ score }: { score: number }) {
  const tone =
    score >= 80
      ? 'text-[#15803D]'
      : score >= 60
        ? 'text-[#1D4ED8]'
        : score >= 40
          ? 'text-[#B45309]'
          : 'text-[#B91C1C]';

  return (
    <span className={`font-mono text-sm font-semibold tabular-nums ${tone}`}>
      {score}%
    </span>
  );
}
