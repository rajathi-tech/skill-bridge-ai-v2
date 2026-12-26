import type { StudentSkill } from '../db/schema.ts';

export interface MatchBreakdown {
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  preferredMatched: string[];
  preferredMissing: string[];
  strengthLabel: 'Strong match' | 'Good match' | 'Developing fit' | 'Skill gap';
}

function normalizeSkill(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, ' ');
}

function skillsRoughlyMatch(studentSkill: string, targetSkill: string): boolean {
  const s = normalizeSkill(studentSkill);
  const t = normalizeSkill(targetSkill);
  if (!s || !t) return false;
  if (s === t) return true;
  if (s.includes(t) || t.includes(s)) return true;

  // Common industry equivalences
  const aliasGroups = [
    ['js', 'javascript', 'es6'],
    ['ts', 'typescript'],
    ['node', 'node.js', 'nodejs'],
    ['react', 'react.js', 'reactjs'],
    ['postgres', 'postgresql', 'sql', 'mysql'],
    ['ml', 'machine learning'],
    ['dl', 'deep learning'],
    ['dsa', 'data structures', 'algorithms', 'data structures & algorithms'],
    ['aws', 'cloud', 'cloud architecture', 'gcp', 'azure'],
    ['k8s', 'kubernetes'],
    ['ci/cd', 'github actions', 'jenkins', 'devops'],
    ['rest', 'rest api', 'rest apis', 'api design'],
  ];

  for (const group of aliasGroups) {
    if (group.some((a) => s === a || s.includes(a)) && group.some((a) => t === a || t.includes(a))) {
      return true;
    }
  }
  return false;
}

export function computeMatch(
  studentSkills: StudentSkill[],
  requiredSkills: string[],
  preferredSkills: string[] = [],
  interests: string[] = [],
  department = '',
): MatchBreakdown {
  const req = requiredSkills.filter((r) => r.trim().length > 0);
  const pref = preferredSkills.filter((p) => p.trim().length > 0);

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  let requiredWeightEarned = 0;

  for (const target of req) {
    const found = studentSkills.find((sk) => skillsRoughlyMatch(sk.name, target));
    if (found) {
      matchedSkills.push(target);
      // Level 1-5 contributes proficiency weight (min 0.72 so presence counts strongly)
      const levelFactor = Math.min(1, 0.65 + (Math.max(1, Math.min(5, found.level)) / 5) * 0.35);
      requiredWeightEarned += levelFactor;
    } else {
      missingSkills.push(target);
    }
  }

  const preferredMatched: string[] = [];
  const preferredMissing: string[] = [];
  for (const target of pref) {
    const found = studentSkills.find((sk) => skillsRoughlyMatch(sk.name, target));
    if (found) {
      preferredMatched.push(target);
    } else {
      preferredMissing.push(target);
    }
  }

  const requiredRatio = req.length > 0 ? requiredWeightEarned / req.length : 1;
  const preferredRatio = pref.length > 0 ? preferredMatched.length / pref.length : 0.6;
  const interestBonus =
    department &&
    interests.some((i) => {
      const ni = normalizeSkill(i);
      const nd = normalizeSkill(department);
      return ni && (nd.includes(ni) || ni.includes(nd));
    })
      ? 5
      : 0;

  const rawScore = requiredRatio * 78 + preferredRatio * 17 + interestBonus;
  const matchScore = Math.max(0, Math.min(100, Math.round(rawScore)));

  let strengthLabel: MatchBreakdown['strengthLabel'] = 'Skill gap';
  if (matchScore >= 80) strengthLabel = 'Strong match';
  else if (matchScore >= 60) strengthLabel = 'Good match';
  else if (matchScore >= 40) strengthLabel = 'Developing fit';

  return {
    matchScore,
    matchedSkills,
    missingSkills,
    preferredMatched,
    preferredMissing,
    strengthLabel,
  };
}

export function computeReadinessScore(params: {
  skillCount: number;
  hasEducation: boolean;
  hasResume: boolean;
  completedModules: number;
  avgInterviewScore: number | null;
  topMatchScore: number;
}): number {
  const profilePts = (params.hasEducation ? 12 : 0) + (params.hasResume ? 13 : 0);
  const skillPts = Math.min(25, params.skillCount * 4);
  const trainingPts = Math.min(20, params.completedModules * 5);
  const interviewPts =
    params.avgInterviewScore !== null
      ? Math.round((Math.min(100, Math.max(0, params.avgInterviewScore)) / 100) * 15)
      : 0;
  const matchPts = Math.round((Math.min(100, Math.max(0, params.topMatchScore)) / 100) * 15);
  return Math.min(100, profilePts + skillPts + trainingPts + interviewPts + matchPts);
}

export function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}
