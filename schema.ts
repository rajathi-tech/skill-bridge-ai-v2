import { relations } from 'drizzle-orm';
import {
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export interface StudentSkill {
  name: string;
  level: number; // 1 to 5
}

export interface GapPriority {
  skill: string;
  priority: 'High' | 'Medium' | 'Low';
  actionPlan: string;
  estimatedHours: number;
}

export interface InterviewQuestionItem {
  question: string;
  skill: string;
  type: 'Technical' | 'Scenario' | 'Behavioral';
  answer?: string;
  score?: number;
  feedback?: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  role: text('role').notNull().default('pending'), // 'student' | 'recruiter' | 'admin' | 'pending'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const studentProfiles = pgTable('student_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  college: text('college').notNull().default(''),
  degree: text('degree').notNull().default(''),
  branch: text('branch').notNull().default(''),
  graduationYear: integer('graduation_year').notNull().default(2027),
  cgpa: real('cgpa').notNull().default(0),
  skills: jsonb('skills').$type<StudentSkill[]>().notNull().default([]),
  interests: jsonb('interests').$type<string[]>().notNull().default([]),
  resumeUrl: text('resume_url').notNull().default(''),
  resumeText: text('resume_text').notNull().default(''),
  bio: text('bio').notNull().default(''),
  targetRole: text('target_role').notNull().default(''),
  readinessScore: integer('readiness_score').notNull().default(0),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const companies = pgTable('companies', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  name: text('name').notNull(),
  industry: text('industry').notNull().default(''),
  website: text('website').notNull().default(''),
  location: text('location').notNull().default(''),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const internships = pgTable('internships', {
  id: serial('id').primaryKey(),
  companyId: integer('company_id')
    .references(() => companies.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  department: text('department').notNull().default('Engineering'),
  location: text('location').notNull(),
  workMode: text('work_mode').notNull().default('Hybrid'), // 'Onsite' | 'Hybrid' | 'Remote'
  stipendMonthly: integer('stipend_monthly').notNull().default(0),
  durationMonths: integer('duration_months').notNull().default(3),
  seats: integer('seats').notNull().default(2),
  requiredSkills: jsonb('required_skills').$type<string[]>().notNull().default([]),
  preferredSkills: jsonb('preferred_skills').$type<string[]>().notNull().default([]),
  description: text('description').notNull(),
  deadline: text('deadline').notNull(), // YYYY-MM-DD
  status: text('status').notNull().default('open'), // 'open' | 'closed'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const applications = pgTable(
  'applications',
  {
    id: serial('id').primaryKey(),
    internshipId: integer('internship_id')
      .references(() => internships.id, { onDelete: 'cascade' })
      .notNull(),
    studentUserId: integer('student_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    matchScore: integer('match_score').notNull().default(0),
    matchedSkills: jsonb('matched_skills').$type<string[]>().notNull().default([]),
    missingSkills: jsonb('missing_skills').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('applied'), // 'applied' | 'shortlisted' | 'interview' | 'offered' | 'rejected'
    coverNote: text('cover_note').notNull().default(''),
    recruiterNotes: text('recruiter_notes').notNull().default(''),
    appliedAt: timestamp('applied_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('applications_student_internship_idx').on(
      table.studentUserId,
      table.internshipId,
    ),
  ],
);

export const trainingModules = pgTable('training_modules', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  skillTag: text('skill_tag').notNull(),
  category: text('category').notNull().default('Technical'),
  difficulty: text('difficulty').notNull().default('Intermediate'),
  durationHours: integer('duration_hours').notNull().default(4),
  provider: text('provider').notNull().default('SkillBridge Academy'),
  resourceUrl: text('resource_url').notNull().default(''),
  summary: text('summary').notNull().default(''),
  createdByUserId: integer('created_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentTrainingProgress = pgTable(
  'student_training_progress',
  {
    id: serial('id').primaryKey(),
    studentUserId: integer('student_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    moduleId: integer('module_id')
      .references(() => trainingModules.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('not_started'), // 'not_started' | 'in_progress' | 'completed'
    progressPercent: integer('progress_percent').notNull().default(0),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('student_module_progress_idx').on(
      table.studentUserId,
      table.moduleId,
    ),
  ],
);

export const interviewSessions = pgTable('interview_sessions', {
  id: serial('id').primaryKey(),
  studentUserId: integer('student_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  internshipId: integer('internship_id').references(() => internships.id, {
    onDelete: 'set null',
  }),
  roleTitle: text('role_title').notNull(),
  difficulty: text('difficulty').notNull().default('Intermediate'),
  questions: jsonb('questions').$type<InterviewQuestionItem[]>().notNull().default([]),
  overallScore: integer('overall_score'),
  summaryFeedback: text('summary_feedback').notNull().default(''),
  status: text('status').notNull().default('in_progress'), // 'in_progress' | 'completed'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

export const aiMatchAnalyses = pgTable(
  'ai_match_analyses',
  {
    id: serial('id').primaryKey(),
    studentUserId: integer('student_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    internshipId: integer('internship_id')
      .references(() => internships.id, { onDelete: 'cascade' })
      .notNull(),
    matchSummary: text('match_summary').notNull(),
    gapPriorities: jsonb('gap_priorities').$type<GapPriority[]>().notNull().default([]),
    interviewTips: jsonb('interview_tips').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('ai_match_student_internship_idx').on(
      table.studentUserId,
      table.internshipId,
    ),
  ],
);

export const usersRelations = relations(users, ({ one, many }) => ({
  studentProfile: one(studentProfiles, {
    fields: [users.id],
    references: [studentProfiles.userId],
  }),
  companies: many(companies),
  applications: many(applications),
  trainingProgress: many(studentTrainingProgress),
  interviewSessions: many(interviewSessions),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  owner: one(users, {
    fields: [companies.ownerUserId],
    references: [users.id],
  }),
  internships: many(internships),
}));

export const internshipsRelations = relations(internships, ({ one, many }) => ({
  company: one(companies, {
    fields: [internships.companyId],
    references: [companies.id],
  }),
  applications: many(applications),
}));

export const applicationsRelations = relations(applications, ({ one }) => ({
  internship: one(internships, {
    fields: [applications.internshipId],
    references: [internships.id],
  }),
  student: one(users, {
    fields: [applications.studentUserId],
    references: [users.id],
  }),
}));

export const trainingModulesRelations = relations(trainingModules, ({ many }) => ({
  progressRecords: many(studentTrainingProgress),
}));

export const studentTrainingProgressRelations = relations(
  studentTrainingProgress,
  ({ one }) => ({
    student: one(users, {
      fields: [studentTrainingProgress.studentUserId],
      references: [users.id],
    }),
    module: one(trainingModules, {
      fields: [studentTrainingProgress.moduleId],
      references: [trainingModules.id],
    }),
  }),
);
