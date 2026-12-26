export type UserRole = 'student' | 'recruiter' | 'admin' | 'pending';

export interface StudentSkill {
  name: string;
  level: number;
}

export interface UserSummary {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  createdAt?: string;
}

export interface StudentProfile {
  id?: number;
  userId?: number;
  college: string;
  degree: string;
  branch: string;
  graduationYear: number;
  cgpa: number;
  skills: StudentSkill[];
  interests: string[];
  resumeUrl: string;
  resumeText: string;
  bio: string;
  targetRole: string;
  readinessScore: number;
}

export interface CompanyRecord {
  id: number;
  ownerUserId: number | null;
  name: string;
  industry: string;
  website: string;
  location: string;
  description: string;
}

export interface InternshipWithMatch {
  id: number;
  companyId: number;
  companyName: string;
  companyIndustry: string;
  title: string;
  department: string;
  location: string;
  workMode: string;
  stipendMonthly: number;
  durationMonths: number;
  seats: number;
  requiredSkills: string[];
  preferredSkills: string[];
  description: string;
  deadline: string;
  status: string;
  matchScore?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  preferredMatched?: string[];
  preferredMissing?: string[];
  strengthLabel?: string;
  applicationStatus?: string | null;
  applicantCount?: number;
}

export interface ApplicationRecord {
  id: number;
  internshipId: number;
  internshipTitle: string;
  companyName: string;
  location: string;
  workMode: string;
  matchScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  status: 'applied' | 'shortlisted' | 'interview' | 'offered' | 'rejected';
  coverNote: string;
  recruiterNotes: string;
  appliedAt: string;
  studentName?: string;
  studentEmail?: string;
  college?: string;
  degree?: string;
  cgpa?: number;
}

export interface TrainingModuleRecord {
  id: number;
  title: string;
  skillTag: string;
  category: string;
  difficulty: string;
  durationHours: number;
  provider: string;
  resourceUrl: string;
  summary: string;
  status?: 'not_started' | 'in_progress' | 'completed';
  progressPercent?: number;
  recommendedForGap?: boolean;
}

export interface GapPriority {
  skill: string;
  priority: 'High' | 'Medium' | 'Low';
  actionPlan: string;
  estimatedHours: number;
}

export interface MatchAnalysisResult {
  matchSummary: string;
  gapPriorities: GapPriority[];
  interviewTips: string[];
  createdAt?: string;
}

export interface InterviewQuestionItem {
  question: string;
  skill: string;
  type: 'Technical' | 'Scenario' | 'Behavioral';
  answer?: string;
  score?: number;
  feedback?: string;
}

export interface InterviewSessionRecord {
  id: number;
  internshipId: number | null;
  roleTitle: string;
  difficulty: string;
  questions: InterviewQuestionItem[];
  overallScore: number | null;
  summaryFeedback: string;
  status: 'in_progress' | 'completed';
  createdAt: string;
  completedAt: string | null;
}

export interface PublicStats {
  openInternships: number;
  partnerCompanies: number;
  trainingModules: number;
  registeredStudents: number;
}
