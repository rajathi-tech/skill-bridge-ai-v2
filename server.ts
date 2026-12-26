import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  aiMatchAnalyses,
  applications,
  companies,
  internships,
  interviewSessions,
  studentProfiles,
  studentTrainingProgress,
  trainingModules,
  users,
} from './src/db/schema.ts';
import { ensureCatalogSeeded } from './src/db/seed.ts';
import { requireAuth, requireRole, type AuthRequest } from './src/middleware/auth.ts';
import {
  computeMatch,
  computeReadinessScore,
  sanitizeHttpUrl,
} from './src/lib/matching.ts';
import {
  evaluateInterviewAnswers,
  generateInterviewQuestions,
  generateMatchGapAnalysis,
} from './src/lib/gemini.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Helper to safely parse numeric route params
function parseId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

async function recalculateStudentReadiness(userId: number): Promise<number> {
  const [profile] = await db
    .select()
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId))
    .limit(1);

  if (!profile) return 0;

  const openListings = await db
    .select()
    .from(internships)
    .where(eq(internships.status, 'open'));

  let topMatchScore = 0;
  for (const role of openListings) {
    const match = computeMatch(
      profile.skills,
      role.requiredSkills,
      role.preferredSkills,
      profile.interests,
      role.department,
    );
    if (match.matchScore > topMatchScore) topMatchScore = match.matchScore;
  }

  const completedRes = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentTrainingProgress)
    .where(
      and(
        eq(studentTrainingProgress.studentUserId, userId),
        eq(studentTrainingProgress.status, 'completed'),
      ),
    );
  const completedModules = completedRes[0]?.count ?? 0;

  const interviewRows = await db
    .select({ overallScore: interviewSessions.overallScore })
    .from(interviewSessions)
    .where(
      and(
        eq(interviewSessions.studentUserId, userId),
        eq(interviewSessions.status, 'completed'),
      ),
    );
  const validScores = interviewRows
    .map((r) => r.overallScore)
    .filter((s): s is number => typeof s === 'number');
  const avgInterviewScore = validScores.length
    ? Math.round(validScores.reduce((a, b) => a + b, 0) / validScores.length)
    : null;

  const score = computeReadinessScore({
    skillCount: profile.skills.length,
    hasEducation: Boolean(profile.college.trim() && profile.degree.trim()),
    hasResume: Boolean(profile.resumeUrl.trim() || profile.resumeText.trim()),
    completedModules,
    avgInterviewScore,
    topMatchScore,
  });

  await db
    .update(studentProfiles)
    .set({ readinessScore: score, updatedAt: new Date() })
    .where(eq(studentProfiles.userId, userId));

  return score;
}

// ---------- PUBLIC ROUTES ----------

app.get('/api/public/overview', async (_req, res) => {
  try {
    await ensureCatalogSeeded();
    const [{ openInternships }] = await db
      .select({ openInternships: sql<number>`count(*)::int` })
      .from(internships)
      .where(eq(internships.status, 'open'));
    const [{ partnerCompanies }] = await db
      .select({ partnerCompanies: sql<number>`count(*)::int` })
      .from(companies);
    const [{ trainingCount }] = await db
      .select({ trainingCount: sql<number>`count(*)::int` })
      .from(trainingModules);
    const [{ registeredStudents }] = await db
      .select({ registeredStudents: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.role, 'student'));

    const preview = await db
      .select({
        id: internships.id,
        title: internships.title,
        department: internships.department,
        location: internships.location,
        workMode: internships.workMode,
        stipendMonthly: internships.stipendMonthly,
        durationMonths: internships.durationMonths,
        requiredSkills: internships.requiredSkills,
        companyName: companies.name,
        companyIndustry: companies.industry,
      })
      .from(internships)
      .innerJoin(companies, eq(internships.companyId, companies.id))
      .where(eq(internships.status, 'open'))
      .orderBy(desc(internships.stipendMonthly))
      .limit(4);

    res.json({
      stats: {
        openInternships,
        partnerCompanies,
        trainingModules: trainingCount,
        registeredStudents,
      },
      previewInternships: preview,
    });
  } catch (error) {
    console.error('Public overview error:', error);
    res.status(500).json({ error: 'Unable to load platform overview.' });
  }
});

// ---------- AUTH & ONBOARDING ----------

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureCatalogSeeded();
    const dbUser = req.dbUser!;

    let profile = null;
    if (dbUser.role === 'student' || dbUser.role === 'admin') {
      const [existing] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, dbUser.id))
        .limit(1);
      profile = existing ?? null;
    }

    let company = null;
    if (dbUser.role === 'recruiter' || dbUser.role === 'admin') {
      const [existing] = await db
        .select()
        .from(companies)
        .where(eq(companies.ownerUserId, dbUser.id))
        .limit(1);
      company = existing ?? null;
    }

    res.json({ user: dbUser, studentProfile: profile, company });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Unable to load account details.' });
  }
});

const onboardingSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  role: z.enum(['student', 'recruiter']),
  companyName: z.string().trim().max(120).optional(),
  college: z.string().trim().max(160).optional(),
});

app.post('/api/auth/onboarding', requireAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = onboardingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid name and account role.' });
      return;
    }

    const dbUser = req.dbUser!;
    if (dbUser.role !== 'pending' && dbUser.role !== 'admin') {
      res.status(409).json({ error: 'Account role has already been configured.' });
      return;
    }

    const nextRole = dbUser.role === 'admin' ? 'admin' : parsed.data.role;
    const [updated] = await db
      .update(users)
      .set({
        fullName: parsed.data.fullName,
        role: nextRole,
        updatedAt: new Date(),
      })
      .where(eq(users.id, dbUser.id))
      .returning();

    if (nextRole === 'student') {
      await db
        .insert(studentProfiles)
        .values({
          userId: dbUser.id,
          college: parsed.data.college ?? '',
          skills: [],
          interests: [],
        })
        .onConflictDoNothing();
    } else if (nextRole === 'recruiter') {
      const [existingCompany] = await db
        .select()
        .from(companies)
        .where(eq(companies.ownerUserId, dbUser.id))
        .limit(1);
      if (!existingCompany) {
        await db.insert(companies).values({
          ownerUserId: dbUser.id,
          name: parsed.data.companyName?.trim() || `${parsed.data.fullName} Hiring Team`,
          industry: 'Technology',
          location: 'Bengaluru',
          description: '',
        });
      }
    }

    res.json({
      user: {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        fullName: updated.fullName,
        role: updated.role,
      },
    });
  } catch (error) {
    console.error('Onboarding error:', error);
    res.status(500).json({ error: 'Could not complete account setup.' });
  }
});

// ---------- STUDENT ROUTES ----------

const studentProfileSchema = z.object({
  fullName: z.string().trim().min(1).max(120).optional(),
  college: z.string().trim().max(180),
  degree: z.string().trim().max(120),
  branch: z.string().trim().max(120),
  graduationYear: z.number().int().min(2020).max(2035),
  cgpa: z.number().min(0).max(10),
  skills: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(60),
        level: z.number().int().min(1).max(5),
      }),
    )
    .max(40),
  interests: z.array(z.string().trim().min(1).max(60)).max(20),
  resumeUrl: z.string().trim().max(500).optional().default(''),
  resumeText: z.string().trim().max(8000).optional().default(''),
  bio: z.string().trim().max(1000).optional().default(''),
  targetRole: z.string().trim().max(120).optional().default(''),
});

app.put(
  '/api/student/profile',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const parsed = studentProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid profile details provided.' });
        return;
      }

      const dbUser = req.dbUser!;
      const data = parsed.data;
      const safeResumeUrl = data.resumeUrl ? sanitizeHttpUrl(data.resumeUrl) : '';
      if (data.resumeUrl && !safeResumeUrl) {
        res.status(400).json({ error: 'Resume URL must start with http:// or https://' });
        return;
      }

      if (data.fullName) {
        await db
          .update(users)
          .set({ fullName: data.fullName, updatedAt: new Date() })
          .where(eq(users.id, dbUser.id));
      }

      await db
        .insert(studentProfiles)
        .values({
          userId: dbUser.id,
          college: data.college,
          degree: data.degree,
          branch: data.branch,
          graduationYear: data.graduationYear,
          cgpa: data.cgpa,
          skills: data.skills,
          interests: data.interests,
          resumeUrl: safeResumeUrl,
          resumeText: data.resumeText,
          bio: data.bio,
          targetRole: data.targetRole,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: studentProfiles.userId,
          set: {
            college: data.college,
            degree: data.degree,
            branch: data.branch,
            graduationYear: data.graduationYear,
            cgpa: data.cgpa,
            skills: data.skills,
            interests: data.interests,
            resumeUrl: safeResumeUrl,
            resumeText: data.resumeText,
            bio: data.bio,
            targetRole: data.targetRole,
            updatedAt: new Date(),
          },
        });

      const readinessScore = await recalculateStudentReadiness(dbUser.id);
      const [updatedProfile] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, dbUser.id))
        .limit(1);

      res.json({ profile: { ...updatedProfile, readinessScore } });
    } catch (error) {
      console.error('Update student profile error:', error);
      res.status(500).json({ error: 'Unable to save student profile.' });
    }
  },
);

app.get(
  '/api/student/dashboard',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      await ensureCatalogSeeded();
      const dbUser = req.dbUser!;

      const [profileRow] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, dbUser.id))
        .limit(1);

      const profile = profileRow ?? {
        college: '',
        degree: '',
        branch: '',
        graduationYear: 2027,
        cgpa: 0,
        skills: [],
        interests: [],
        resumeUrl: '',
        resumeText: '',
        bio: '',
        targetRole: '',
        readinessScore: 0,
      };

      const listingRows = await db
        .select({
          id: internships.id,
          companyId: internships.companyId,
          companyName: companies.name,
          companyIndustry: companies.industry,
          title: internships.title,
          department: internships.department,
          location: internships.location,
          workMode: internships.workMode,
          stipendMonthly: internships.stipendMonthly,
          durationMonths: internships.durationMonths,
          seats: internships.seats,
          requiredSkills: internships.requiredSkills,
          preferredSkills: internships.preferredSkills,
          description: internships.description,
          deadline: internships.deadline,
          status: internships.status,
        })
        .from(internships)
        .innerJoin(companies, eq(internships.companyId, companies.id))
        .where(eq(internships.status, 'open'));

      const studentApps = await db
        .select()
        .from(applications)
        .where(eq(applications.studentUserId, dbUser.id));
      const appByInternship = new Map(studentApps.map((a) => [a.internshipId, a.status]));

      const enriched = listingRows
        .map((row) => {
          const match = computeMatch(
            profile.skills,
            row.requiredSkills,
            row.preferredSkills,
            profile.interests,
            row.department,
          );
          return {
            ...row,
            ...match,
            applicationStatus: appByInternship.get(row.id) ?? null,
          };
        })
        .sort((a, b) => b.matchScore - a.matchScore);

      // Aggregate missing skills frequency across top 5 internships
      const gapCounts = new Map<string, number>();
      for (const role of enriched.slice(0, 6)) {
        for (const miss of role.missingSkills) {
          gapCounts.set(miss, (gapCounts.get(miss) ?? 0) + 1);
        }
      }
      const topSkillGaps = Array.from(gapCounts.entries())
        .map(([skill, demandCount]) => ({ skill, demandCount }))
        .sort((a, b) => b.demandCount - a.demandCount)
        .slice(0, 6);

      const progressRows = await db
        .select()
        .from(studentTrainingProgress)
        .where(eq(studentTrainingProgress.studentUserId, dbUser.id));
      const completedModules = progressRows.filter((p) => p.status === 'completed').length;
      const [{ totalModules }] = await db
        .select({ totalModules: sql<number>`count(*)::int` })
        .from(trainingModules);

      const interviews = await db
        .select()
        .from(interviewSessions)
        .where(eq(interviewSessions.studentUserId, dbUser.id))
        .orderBy(desc(interviewSessions.createdAt))
        .limit(8);

      const completedInterviews = interviews.filter(
        (i) => i.status === 'completed' && typeof i.overallScore === 'number',
      );
      const avgInterviewScore = completedInterviews.length
        ? Math.round(
            completedInterviews.reduce((s, i) => s + (i.overallScore ?? 0), 0) /
              completedInterviews.length,
          )
        : null;

      const readinessScore = await recalculateStudentReadiness(dbUser.id);

      // Skill profile chart comparing current level vs target benchmark
      const skillBenchmarkMap = new Map<string, { skill: string; current: number; required: number }>();
      for (const sk of profile.skills.slice(0, 6)) {
        skillBenchmarkMap.set(sk.name.toLowerCase(), {
          skill: sk.name,
          current: sk.level,
          required: 4,
        });
      }
      for (const gap of topSkillGaps.slice(0, 6)) {
        if (!skillBenchmarkMap.has(gap.skill.toLowerCase())) {
          skillBenchmarkMap.set(gap.skill.toLowerCase(), {
            skill: gap.skill,
            current: 0,
            required: 4,
          });
        }
      }

      res.json({
        profile: { ...profile, readinessScore },
        kpis: {
          readinessScore,
          topMatchScore: enriched[0]?.matchScore ?? 0,
          activeApplications: studentApps.length,
          completedModules,
          totalModules,
          avgInterviewScore,
        },
        recommendedInternships: enriched.slice(0, 4),
        topSkillGaps,
        skillChartData: Array.from(skillBenchmarkMap.values()).slice(0, 7),
        interviewTrend: completedInterviews
          .slice()
          .reverse()
          .map((item, idx) => ({
            session: `#${idx + 1}`,
            role: item.roleTitle,
            score: item.overallScore ?? 0,
          })),
      });
    } catch (error) {
      console.error('Student dashboard error:', error);
      res.status(500).json({ error: 'Unable to load student dashboard.' });
    }
  },
);

app.get(
  '/api/internships',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      await ensureCatalogSeeded();
      const dbUser = req.dbUser!;

      const [profile] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, dbUser.id))
        .limit(1);

      const studentSkills = profile?.skills ?? [];
      const interests = profile?.interests ?? [];

      const rows = await db
        .select({
          id: internships.id,
          companyId: internships.companyId,
          companyName: companies.name,
          companyIndustry: companies.industry,
          title: internships.title,
          department: internships.department,
          location: internships.location,
          workMode: internships.workMode,
          stipendMonthly: internships.stipendMonthly,
          durationMonths: internships.durationMonths,
          seats: internships.seats,
          requiredSkills: internships.requiredSkills,
          preferredSkills: internships.preferredSkills,
          description: internships.description,
          deadline: internships.deadline,
          status: internships.status,
        })
        .from(internships)
        .innerJoin(companies, eq(internships.companyId, companies.id))
        .where(eq(internships.status, 'open'));

      const studentApps = await db
        .select()
        .from(applications)
        .where(eq(applications.studentUserId, dbUser.id));
      const appByInternship = new Map(studentApps.map((a) => [a.internshipId, a.status]));

      const enriched = rows
        .map((row) => {
          const match = computeMatch(
            studentSkills,
            row.requiredSkills,
            row.preferredSkills,
            interests,
            row.department,
          );
          return {
            ...row,
            ...match,
            applicationStatus: appByInternship.get(row.id) ?? null,
          };
        })
        .sort((a, b) => b.matchScore - a.matchScore);

      res.json({ internships: enriched });
    } catch (error) {
      console.error('List internships error:', error);
      res.status(500).json({ error: 'Unable to load internships.' });
    }
  },
);

const applySchema = z.object({
  coverNote: z.string().trim().max(1500).optional().default(''),
});

app.post(
  '/api/internships/:id/apply',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const internshipId = parseId(req.params.id);
      if (!internshipId) {
        res.status(400).json({ error: 'Invalid internship ID.' });
        return;
      }

      const parsed = applySchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid application note.' });
        return;
      }

      const [role] = await db
        .select()
        .from(internships)
        .where(eq(internships.id, internshipId))
        .limit(1);

      if (!role || role.status !== 'open') {
        res.status(404).json({ error: 'Internship is no longer open for applications.' });
        return;
      }

      const dbUser = req.dbUser!;
      const [profile] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, dbUser.id))
        .limit(1);

      const match = computeMatch(
        profile?.skills ?? [],
        role.requiredSkills,
        role.preferredSkills,
        profile?.interests ?? [],
        role.department,
      );

      const [existing] = await db
        .select()
        .from(applications)
        .where(
          and(
            eq(applications.studentUserId, dbUser.id),
            eq(applications.internshipId, internshipId),
          ),
        )
        .limit(1);

      if (existing) {
        res.status(409).json({ error: 'You have already applied for this internship.' });
        return;
      }

      const [created] = await db
        .insert(applications)
        .values({
          internshipId,
          studentUserId: dbUser.id,
          matchScore: match.matchScore,
          matchedSkills: match.matchedSkills,
          missingSkills: match.missingSkills,
          status: 'applied',
          coverNote: parsed.data.coverNote,
        })
        .returning();

      res.status(201).json({ application: created });
    } catch (error) {
      console.error('Apply internship error:', error);
      res.status(500).json({ error: 'Unable to submit application.' });
    }
  },
);

app.get(
  '/api/student/applications',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const dbUser = req.dbUser!;
      const rows = await db
        .select({
          id: applications.id,
          internshipId: applications.internshipId,
          internshipTitle: internships.title,
          companyName: companies.name,
          location: internships.location,
          workMode: internships.workMode,
          matchScore: applications.matchScore,
          matchedSkills: applications.matchedSkills,
          missingSkills: applications.missingSkills,
          status: applications.status,
          coverNote: applications.coverNote,
          recruiterNotes: applications.recruiterNotes,
          appliedAt: applications.appliedAt,
        })
        .from(applications)
        .innerJoin(internships, eq(applications.internshipId, internships.id))
        .innerJoin(companies, eq(internships.companyId, companies.id))
        .where(eq(applications.studentUserId, dbUser.id))
        .orderBy(desc(applications.appliedAt));

      res.json({ applications: rows });
    } catch (error) {
      console.error('Student applications error:', error);
      res.status(500).json({ error: 'Unable to load applications.' });
    }
  },
);

// ---------- AI MATCH ANALYSIS ----------

app.get(
  '/api/ai/match-analysis/:internshipId',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const internshipId = parseId(req.params.internshipId);
      if (!internshipId) {
        res.status(400).json({ error: 'Invalid internship ID.' });
        return;
      }
      const [cached] = await db
        .select()
        .from(aiMatchAnalyses)
        .where(
          and(
            eq(aiMatchAnalyses.studentUserId, req.dbUser!.id),
            eq(aiMatchAnalyses.internshipId, internshipId),
          ),
        )
        .limit(1);

      res.json({ analysis: cached ?? null });
    } catch (error) {
      console.error('Fetch AI analysis error:', error);
      res.status(500).json({ error: 'Unable to load saved analysis.' });
    }
  },
);

app.post(
  '/api/ai/match-analysis/:internshipId',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const internshipId = parseId(req.params.internshipId);
      if (!internshipId) {
        res.status(400).json({ error: 'Invalid internship ID.' });
        return;
      }

      const [role] = await db
        .select({
          id: internships.id,
          title: internships.title,
          department: internships.department,
          requiredSkills: internships.requiredSkills,
          preferredSkills: internships.preferredSkills,
          companyName: companies.name,
        })
        .from(internships)
        .innerJoin(companies, eq(internships.companyId, companies.id))
        .where(eq(internships.id, internshipId))
        .limit(1);

      if (!role) {
        res.status(404).json({ error: 'Internship not found.' });
        return;
      }

      const dbUser = req.dbUser!;
      const [profile] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, dbUser.id))
        .limit(1);

      const skills = profile?.skills ?? [];
      const interests = profile?.interests ?? [];
      const match = computeMatch(
        skills,
        role.requiredSkills,
        role.preferredSkills,
        interests,
        role.department,
      );

      const eduText = profile
        ? [profile.degree, profile.branch, profile.college].filter(Boolean).join(' · ')
        : 'Undergraduate student';

      const result = await generateMatchGapAnalysis({
        studentSkills: skills,
        studentEducation: eduText,
        studentInterests: interests,
        internshipTitle: role.title,
        companyName: role.companyName,
        requiredSkills: role.requiredSkills,
        preferredSkills: role.preferredSkills,
        matchedSkills: match.matchedSkills,
        missingSkills: match.missingSkills,
        matchScore: match.matchScore,
      });

      const [saved] = await db
        .insert(aiMatchAnalyses)
        .values({
          studentUserId: dbUser.id,
          internshipId,
          matchSummary: result.matchSummary,
          gapPriorities: result.gapPriorities,
          interviewTips: result.interviewTips,
          createdAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [aiMatchAnalyses.studentUserId, aiMatchAnalyses.internshipId],
          set: {
            matchSummary: result.matchSummary,
            gapPriorities: result.gapPriorities,
            interviewTips: result.interviewTips,
            createdAt: new Date(),
          },
        })
        .returning();

      res.json({ analysis: saved });
    } catch (error) {
      console.error('AI match analysis error:', error);
      const message =
        error instanceof Error && error.message.includes('API key')
          ? 'AI analysis requires a configured Gemini API key.'
          : 'Unable to generate AI analysis right now. Please try again.';
      res.status(502).json({ error: message });
    }
  },
);

// ---------- TRAINING MODULES & PROGRESS ----------

app.get(
  '/api/training/modules',
  requireAuth,
  async (req: AuthRequest, res) => {
    try {
      await ensureCatalogSeeded();
      const dbUser = req.dbUser!;

      const modules = await db
        .select()
        .from(trainingModules)
        .orderBy(trainingModules.category, trainingModules.title);

      const progressRows = await db
        .select()
        .from(studentTrainingProgress)
        .where(eq(studentTrainingProgress.studentUserId, dbUser.id));
      const progMap = new Map(progressRows.map((p) => [p.moduleId, p]));

      // Determine recommended modules matching missing skills from open internships
      const [profile] = await db
        .select()
        .from(studentProfiles)
        .where(eq(studentProfiles.userId, dbUser.id))
        .limit(1);
      const studentSkillNames = new Set(
        (profile?.skills ?? []).map((s) => s.name.trim().toLowerCase()),
      );

      const result = modules.map((m) => {
        const prog = progMap.get(m.id);
        const tagLower = m.skillTag.trim().toLowerCase();
        const hasSkill = Array.from(studentSkillNames).some(
          (sn) => sn === tagLower || sn.includes(tagLower) || tagLower.includes(sn),
        );
        return {
          ...m,
          status: prog?.status ?? 'not_started',
          progressPercent: prog?.progressPercent ?? 0,
          recommendedForGap: !hasSkill,
        };
      });

      res.json({ modules: result });
    } catch (error) {
      console.error('Training modules error:', error);
      res.status(500).json({ error: 'Unable to load training modules.' });
    }
  },
);

const progressSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed']),
  progressPercent: z.number().int().min(0).max(100),
});

app.put(
  '/api/training/modules/:moduleId/progress',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const moduleId = parseId(req.params.moduleId);
      if (!moduleId) {
        res.status(400).json({ error: 'Invalid module ID.' });
        return;
      }

      const parsed = progressSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid progress update.' });
        return;
      }

      const [mod] = await db
        .select()
        .from(trainingModules)
        .where(eq(trainingModules.id, moduleId))
        .limit(1);
      if (!mod) {
        res.status(404).json({ error: 'Training module not found.' });
        return;
      }

      const pct =
        parsed.data.status === 'completed'
          ? 100
          : parsed.data.status === 'not_started'
            ? 0
            : Math.max(5, Math.min(99, parsed.data.progressPercent));

      await db
        .insert(studentTrainingProgress)
        .values({
          studentUserId: req.dbUser!.id,
          moduleId,
          status: parsed.data.status,
          progressPercent: pct,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [
            studentTrainingProgress.studentUserId,
            studentTrainingProgress.moduleId,
          ],
          set: {
            status: parsed.data.status,
            progressPercent: pct,
            updatedAt: new Date(),
          },
        });

      const readinessScore = await recalculateStudentReadiness(req.dbUser!.id);
      res.json({ status: parsed.data.status, progressPercent: pct, readinessScore });
    } catch (error) {
      console.error('Update progress error:', error);
      res.status(500).json({ error: 'Unable to update module progress.' });
    }
  },
);

// ---------- MOCK INTERVIEWS ----------

app.get(
  '/api/interviews',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const sessions = await db
        .select()
        .from(interviewSessions)
        .where(eq(interviewSessions.studentUserId, req.dbUser!.id))
        .orderBy(desc(interviewSessions.createdAt));

      res.json({ sessions });
    } catch (error) {
      console.error('List interviews error:', error);
      res.status(500).json({ error: 'Unable to load interview sessions.' });
    }
  },
);

const createInterviewSchema = z.object({
  internshipId: z.number().int().positive().nullable().optional(),
  roleTitle: z.string().trim().min(2).max(120),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
});

app.post(
  '/api/interviews',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const parsed = createInterviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please specify a target role and difficulty.' });
        return;
      }

      const dbUser = req.dbUser!;
      let targetSkills: string[] = [];
      let missingSkills: string[] = [];

      if (parsed.data.internshipId) {
        const [role] = await db
          .select()
          .from(internships)
          .where(eq(internships.id, parsed.data.internshipId))
          .limit(1);
        if (role) {
          targetSkills = role.requiredSkills;
          const [profile] = await db
            .select()
            .from(studentProfiles)
            .where(eq(studentProfiles.userId, dbUser.id))
            .limit(1);
          const match = computeMatch(
            profile?.skills ?? [],
            role.requiredSkills,
            role.preferredSkills,
          );
          missingSkills = match.missingSkills;
        }
      }

      const questions = await generateInterviewQuestions({
        roleTitle: parsed.data.roleTitle,
        difficulty: parsed.data.difficulty,
        targetSkills,
        missingSkills,
      });

      const [session] = await db
        .insert(interviewSessions)
        .values({
          studentUserId: dbUser.id,
          internshipId: parsed.data.internshipId ?? null,
          roleTitle: parsed.data.roleTitle,
          difficulty: parsed.data.difficulty,
          questions,
          status: 'in_progress',
        })
        .returning();

      res.status(201).json({ session });
    } catch (error) {
      console.error('Create interview error:', error);
      res.status(502).json({ error: 'Unable to generate interview questions right now.' });
    }
  },
);

const evaluateInterviewSchema = z.object({
  answers: z.array(z.string().max(4000)).min(1),
});

app.post(
  '/api/interviews/:id/evaluate',
  requireAuth,
  requireRole('student', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const sessionId = parseId(req.params.id);
      if (!sessionId) {
        res.status(400).json({ error: 'Invalid interview session ID.' });
        return;
      }

      const parsed = evaluateInterviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please submit your answers before evaluation.' });
        return;
      }

      const [session] = await db
        .select()
        .from(interviewSessions)
        .where(
          and(
            eq(interviewSessions.id, sessionId),
            eq(interviewSessions.studentUserId, req.dbUser!.id),
          ),
        )
        .limit(1);

      if (!session) {
        res.status(404).json({ error: 'Interview session not found.' });
        return;
      }

      const withAnswers = session.questions.map((q, idx) => ({
        question: q.question,
        skill: q.skill,
        type: q.type,
        answer: (parsed.data.answers[idx] ?? '').trim(),
      }));

      const evaluation = await evaluateInterviewAnswers({
        roleTitle: session.roleTitle,
        questions: withAnswers,
      });

      const mergedQuestions = session.questions.map((q, idx) => ({
        ...q,
        answer: withAnswers[idx]?.answer ?? '',
        score: Math.max(0, Math.min(100, evaluation.evaluations[idx]?.score ?? 0)),
        feedback: evaluation.evaluations[idx]?.feedback ?? 'Reviewed.',
      }));

      const overallScore = Math.max(0, Math.min(100, evaluation.overallScore));

      const [updated] = await db
        .update(interviewSessions)
        .set({
          questions: mergedQuestions,
          overallScore,
          summaryFeedback: evaluation.summaryFeedback,
          status: 'completed',
          completedAt: new Date(),
        })
        .where(eq(interviewSessions.id, sessionId))
        .returning();

      const readinessScore = await recalculateStudentReadiness(req.dbUser!.id);
      res.json({ session: updated, readinessScore });
    } catch (error) {
      console.error('Evaluate interview error:', error);
      res.status(502).json({ error: 'Unable to evaluate answers right now.' });
    }
  },
);

// ---------- RECRUITER ROUTES ----------

const companySchema = z.object({
  name: z.string().trim().min(2).max(120),
  industry: z.string().trim().max(80),
  website: z.string().trim().max(300).optional().default(''),
  location: z.string().trim().max(120),
  description: z.string().trim().max(1000).optional().default(''),
});

app.put(
  '/api/recruiter/company',
  requireAuth,
  requireRole('recruiter', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const parsed = companySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid company details.' });
        return;
      }

      const safeWebsite = parsed.data.website ? sanitizeHttpUrl(parsed.data.website) : '';
      if (parsed.data.website && !safeWebsite) {
        res.status(400).json({ error: 'Website URL must start with http:// or https://' });
        return;
      }

      const dbUser = req.dbUser!;
      const [existing] = await db
        .select()
        .from(companies)
        .where(eq(companies.ownerUserId, dbUser.id))
        .limit(1);

      let companyRow;
      if (existing) {
        const [updated] = await db
          .update(companies)
          .set({
            name: parsed.data.name,
            industry: parsed.data.industry,
            website: safeWebsite,
            location: parsed.data.location,
            description: parsed.data.description,
          })
          .where(eq(companies.id, existing.id))
          .returning();
        companyRow = updated;
      } else {
        const [inserted] = await db
          .insert(companies)
          .values({
            ownerUserId: dbUser.id,
            name: parsed.data.name,
            industry: parsed.data.industry,
            website: safeWebsite,
            location: parsed.data.location,
            description: parsed.data.description,
          })
          .returning();
        companyRow = inserted;
      }

      res.json({ company: companyRow });
    } catch (error) {
      console.error('Update company error:', error);
      res.status(500).json({ error: 'Unable to save company profile.' });
    }
  },
);

app.get(
  '/api/recruiter/dashboard',
  requireAuth,
  requireRole('recruiter', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      await ensureCatalogSeeded();
      const dbUser = req.dbUser!;

      const [ownedCompany] = await db
        .select()
        .from(companies)
        .where(eq(companies.ownerUserId, dbUser.id))
        .limit(1);

      let companyRow = ownedCompany ?? null;
      if (!companyRow && dbUser.role === 'recruiter') {
        const [created] = await db
          .insert(companies)
          .values({
            ownerUserId: dbUser.id,
            name: `${dbUser.fullName || 'Partner'} Hiring Team`,
            industry: 'Technology',
            location: 'Bengaluru',
            description: '',
          })
          .returning();
        companyRow = created;
      }

      const listingRows =
        dbUser.role === 'admin'
          ? await db
              .select({
                id: internships.id,
                companyId: internships.companyId,
                companyName: companies.name,
                companyIndustry: companies.industry,
                title: internships.title,
                department: internships.department,
                location: internships.location,
                workMode: internships.workMode,
                stipendMonthly: internships.stipendMonthly,
                durationMonths: internships.durationMonths,
                seats: internships.seats,
                requiredSkills: internships.requiredSkills,
                preferredSkills: internships.preferredSkills,
                description: internships.description,
                deadline: internships.deadline,
                status: internships.status,
              })
              .from(internships)
              .innerJoin(companies, eq(internships.companyId, companies.id))
              .orderBy(desc(internships.createdAt))
          : await db
              .select({
                id: internships.id,
                companyId: internships.companyId,
                companyName: companies.name,
                companyIndustry: companies.industry,
                title: internships.title,
                department: internships.department,
                location: internships.location,
                workMode: internships.workMode,
                stipendMonthly: internships.stipendMonthly,
                durationMonths: internships.durationMonths,
                seats: internships.seats,
                requiredSkills: internships.requiredSkills,
                preferredSkills: internships.preferredSkills,
                description: internships.description,
                deadline: internships.deadline,
                status: internships.status,
              })
              .from(internships)
              .innerJoin(companies, eq(internships.companyId, companies.id))
              .where(eq(internships.companyId, companyRow!.id))
              .orderBy(desc(internships.createdAt));

      const listingIds = listingRows.map((l) => l.id);
      const appRows = listingIds.length
        ? await db
            .select()
            .from(applications)
            .where(inArray(applications.internshipId, listingIds))
        : [];

      const countByListing = new Map<number, number>();
      const stageCounts = new Map<string, number>([
        ['applied', 0],
        ['shortlisted', 0],
        ['interview', 0],
        ['offered', 0],
        ['rejected', 0],
      ]);

      for (const a of appRows) {
        countByListing.set(a.internshipId, (countByListing.get(a.internshipId) ?? 0) + 1);
        stageCounts.set(a.status, (stageCounts.get(a.status) ?? 0) + 1);
      }

      const avgMatch = appRows.length
        ? Math.round(appRows.reduce((s, a) => s + a.matchScore, 0) / appRows.length)
        : 0;

      res.json({
        company: companyRow,
        listings: listingRows.map((l) => ({
          ...l,
          applicantCount: countByListing.get(l.id) ?? 0,
        })),
        kpis: {
          openRoles: listingRows.filter((l) => l.status === 'open').length,
          totalApplicants: appRows.length,
          shortlistedCount:
            (stageCounts.get('shortlisted') ?? 0) + (stageCounts.get('interview') ?? 0),
          avgMatchScore: avgMatch,
        },
        pipeline: Array.from(stageCounts.entries()).map(([stage, count]) => ({
          stage: stage.charAt(0).toUpperCase() + stage.slice(1),
          count,
        })),
      });
    } catch (error) {
      console.error('Recruiter dashboard error:', error);
      res.status(500).json({ error: 'Unable to load recruiter dashboard.' });
    }
  },
);

const internshipInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  department: z.string().trim().min(2).max(80),
  location: z.string().trim().min(2).max(100),
  workMode: z.enum(['Onsite', 'Hybrid', 'Remote']),
  stipendMonthly: z.number().int().min(0).max(500000),
  durationMonths: z.number().int().min(1).max(24),
  seats: z.number().int().min(1).max(200),
  requiredSkills: z.array(z.string().trim().min(1).max(60)).min(1).max(20),
  preferredSkills: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  description: z.string().trim().min(10).max(3000),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: z.enum(['open', 'closed']).optional().default('open'),
});

app.post(
  '/api/recruiter/internships',
  requireAuth,
  requireRole('recruiter', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const parsed = internshipInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please complete all required internship fields.' });
        return;
      }

      const dbUser = req.dbUser!;
      let [company] = await db
        .select()
        .from(companies)
        .where(eq(companies.ownerUserId, dbUser.id))
        .limit(1);

      if (!company) {
        const [fallback] = await db.select().from(companies).limit(1);
        if (dbUser.role === 'admin' && fallback) {
          company = fallback;
        } else {
          const [created] = await db
            .insert(companies)
            .values({
              ownerUserId: dbUser.id,
              name: `${dbUser.fullName || 'Partner'} Hiring Team`,
              industry: 'Technology',
              location: parsed.data.location,
            })
            .returning();
          company = created;
        }
      }

      const [created] = await db
        .insert(internships)
        .values({
          companyId: company.id,
          title: parsed.data.title,
          department: parsed.data.department,
          location: parsed.data.location,
          workMode: parsed.data.workMode,
          stipendMonthly: parsed.data.stipendMonthly,
          durationMonths: parsed.data.durationMonths,
          seats: parsed.data.seats,
          requiredSkills: parsed.data.requiredSkills,
          preferredSkills: parsed.data.preferredSkills,
          description: parsed.data.description,
          deadline: parsed.data.deadline,
          status: parsed.data.status,
        })
        .returning();

      res.status(201).json({ internship: created });
    } catch (error) {
      console.error('Create internship error:', error);
      res.status(500).json({ error: 'Unable to publish internship listing.' });
    }
  },
);

app.put(
  '/api/recruiter/internships/:id',
  requireAuth,
  requireRole('recruiter', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid internship ID.' });
        return;
      }

      const parsed = internshipInputSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid internship update payload.' });
        return;
      }

      const [existing] = await db
        .select({ id: internships.id, companyId: internships.companyId, ownerUserId: companies.ownerUserId })
        .from(internships)
        .innerJoin(companies, eq(internships.companyId, companies.id))
        .where(eq(internships.id, id))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Internship not found.' });
        return;
      }

      if (req.dbUser!.role !== 'admin' && existing.ownerUserId !== req.dbUser!.id) {
        res.status(403).json({ error: 'You cannot edit another company listing.' });
        return;
      }

      const [updated] = await db
        .update(internships)
        .set(parsed.data)
        .where(eq(internships.id, id))
        .returning();

      res.json({ internship: updated });
    } catch (error) {
      console.error('Update internship error:', error);
      res.status(500).json({ error: 'Unable to update internship.' });
    }
  },
);

app.get(
  '/api/recruiter/applicants',
  requireAuth,
  requireRole('recruiter', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const dbUser = req.dbUser!;
      const rows = await db
        .select({
          id: applications.id,
          internshipId: applications.internshipId,
          internshipTitle: internships.title,
          companyName: companies.name,
          companyOwnerId: companies.ownerUserId,
          location: internships.location,
          workMode: internships.workMode,
          matchScore: applications.matchScore,
          matchedSkills: applications.matchedSkills,
          missingSkills: applications.missingSkills,
          status: applications.status,
          coverNote: applications.coverNote,
          recruiterNotes: applications.recruiterNotes,
          appliedAt: applications.appliedAt,
          studentName: users.fullName,
          studentEmail: users.email,
          college: studentProfiles.college,
          degree: studentProfiles.degree,
          cgpa: studentProfiles.cgpa,
        })
        .from(applications)
        .innerJoin(internships, eq(applications.internshipId, internships.id))
        .innerJoin(companies, eq(internships.companyId, companies.id))
        .innerJoin(users, eq(applications.studentUserId, users.id))
        .leftJoin(studentProfiles, eq(users.id, studentProfiles.userId))
        .orderBy(desc(applications.matchScore), desc(applications.appliedAt));

      const filtered =
        dbUser.role === 'admin'
          ? rows
          : rows.filter((r) => r.companyOwnerId === dbUser.id);

      res.json({
        applicants: filtered.map(({ companyOwnerId: _owner, ...rest }) => rest),
      });
    } catch (error) {
      console.error('Recruiter applicants error:', error);
      res.status(500).json({ error: 'Unable to load applicants.' });
    }
  },
);

const updateAppSchema = z.object({
  status: z.enum(['applied', 'shortlisted', 'interview', 'offered', 'rejected']),
  recruiterNotes: z.string().trim().max(1500).optional(),
});

app.put(
  '/api/recruiter/applications/:id',
  requireAuth,
  requireRole('recruiter', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const appId = parseId(req.params.id);
      if (!appId) {
        res.status(400).json({ error: 'Invalid application ID.' });
        return;
      }

      const parsed = updateAppSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid status update.' });
        return;
      }

      const [existing] = await db
        .select({
          id: applications.id,
          ownerUserId: companies.ownerUserId,
        })
        .from(applications)
        .innerJoin(internships, eq(applications.internshipId, internships.id))
        .innerJoin(companies, eq(internships.companyId, companies.id))
        .where(eq(applications.id, appId))
        .limit(1);

      if (!existing) {
        res.status(404).json({ error: 'Application not found.' });
        return;
      }

      if (req.dbUser!.role !== 'admin' && existing.ownerUserId !== req.dbUser!.id) {
        res.status(403).json({ error: 'You cannot modify applications for another company.' });
        return;
      }

      const [updated] = await db
        .update(applications)
        .set({
          status: parsed.data.status,
          ...(parsed.data.recruiterNotes !== undefined
            ? { recruiterNotes: parsed.data.recruiterNotes }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(applications.id, appId))
        .returning();

      res.json({ application: updated });
    } catch (error) {
      console.error('Update application error:', error);
      res.status(500).json({ error: 'Unable to update application status.' });
    }
  },
);

// ---------- ADMIN / PLACEMENT OFFICER ROUTES ----------

app.get(
  '/api/admin/overview',
  requireAuth,
  requireRole('admin'),
  async (_req, res) => {
    try {
      await ensureCatalogSeeded();

      const allUsers = await db
        .select({
          id: users.id,
          uid: users.uid,
          email: users.email,
          fullName: users.fullName,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt));

      const allProfiles = await db.select().from(studentProfiles);
      const allInternships = await db
        .select({
          id: internships.id,
          title: internships.title,
          companyName: companies.name,
          location: internships.location,
          workMode: internships.workMode,
          status: internships.status,
          requiredSkills: internships.requiredSkills,
          deadline: internships.deadline,
        })
        .from(internships)
        .innerJoin(companies, eq(internships.companyId, companies.id))
        .orderBy(desc(internships.createdAt));

      const allApps = await db.select().from(applications);
      const allModules = await db
        .select()
        .from(trainingModules)
        .orderBy(trainingModules.category, trainingModules.title);

      // Compute top missing skill gaps across applications + open roles
      const skillDemand = new Map<string, number>();
      for (const role of allInternships) {
        if (role.status === 'open') {
          for (const s of role.requiredSkills) {
            skillDemand.set(s, (skillDemand.get(s) ?? 0) + 1);
          }
        }
      }
      const studentCoverage = new Map<string, number>();
      for (const p of allProfiles) {
        const names = new Set(p.skills.map((sk) => sk.name.trim().toLowerCase()));
        for (const s of skillDemand.keys()) {
          if (names.has(s.toLowerCase())) {
            studentCoverage.set(s, (studentCoverage.get(s) ?? 0) + 1);
          }
        }
      }

      const skillGapChart = Array.from(skillDemand.entries())
        .map(([skill, demand]) => ({
          skill,
          demand,
          covered: studentCoverage.get(skill) ?? 0,
        }))
        .sort((a, b) => b.demand - a.demand)
        .slice(0, 8);

      const readinessBuckets = [
        { range: '0-39%', count: 0 },
        { range: '40-59%', count: 0 },
        { range: '60-79%', count: 0 },
        { range: '80-100%', count: 0 },
      ];
      for (const p of allProfiles) {
        if (p.readinessScore >= 80) readinessBuckets[3].count++;
        else if (p.readinessScore >= 60) readinessBuckets[2].count++;
        else if (p.readinessScore >= 40) readinessBuckets[1].count++;
        else readinessBuckets[0].count++;
      }

      const stageCounts = new Map<string, number>([
        ['Applied', 0],
        ['Shortlisted', 0],
        ['Interview', 0],
        ['Offered', 0],
        ['Rejected', 0],
      ]);
      for (const a of allApps) {
        const key = a.status.charAt(0).toUpperCase() + a.status.slice(1);
        stageCounts.set(key, (stageCounts.get(key) ?? 0) + 1);
      }

      res.json({
        kpis: {
          totalStudents: allUsers.filter((u) => u.role === 'student').length,
          totalRecruiters: allUsers.filter((u) => u.role === 'recruiter').length,
          openInternships: allInternships.filter((i) => i.status === 'open').length,
          totalApplications: allApps.length,
          avgReadiness: allProfiles.length
            ? Math.round(
                allProfiles.reduce((s, p) => s + p.readinessScore, 0) /
                  allProfiles.length,
              )
            : 0,
          trainingModuleCount: allModules.length,
        },
        users: allUsers,
        internships: allInternships,
        trainingModules: allModules,
        skillGapChart,
        readinessBuckets,
        applicationFunnel: Array.from(stageCounts.entries()).map(([stage, count]) => ({
          stage,
          count,
        })),
      });
    } catch (error) {
      console.error('Admin overview error:', error);
      res.status(500).json({ error: 'Unable to load placement overview.' });
    }
  },
);

app.put(
  '/api/admin/users/:id/role',
  requireAuth,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const userId = parseId(req.params.id);
      if (!userId) {
        res.status(400).json({ error: 'Invalid user ID.' });
        return;
      }

      const parsed = z
        .object({ role: z.enum(['student', 'recruiter', 'admin']) })
        .safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid role selected.' });
        return;
      }

      const [updated] = await db
        .update(users)
        .set({ role: parsed.data.role, updatedAt: new Date() })
        .where(eq(users.id, userId))
        .returning({
          id: users.id,
          uid: users.uid,
          email: users.email,
          fullName: users.fullName,
          role: users.role,
        });

      if (!updated) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      res.json({ user: updated });
    } catch (error) {
      console.error('Admin role update error:', error);
      res.status(500).json({ error: 'Unable to update user role.' });
    }
  },
);

const trainingModuleSchema = z.object({
  title: z.string().trim().min(3).max(160),
  skillTag: z.string().trim().min(1).max(60),
  category: z.enum(['Technical', 'Data & AI', 'System Design', 'Interview Prep', 'Soft Skills']),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
  durationHours: z.number().int().min(1).max(200),
  provider: z.string().trim().min(2).max(100),
  resourceUrl: z.string().trim().max(500).optional().default(''),
  summary: z.string().trim().min(5).max(800),
});

app.post(
  '/api/admin/training',
  requireAuth,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const parsed = trainingModuleSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Please complete all training module fields.' });
        return;
      }

      const safeUrl = parsed.data.resourceUrl
        ? sanitizeHttpUrl(parsed.data.resourceUrl)
        : '';
      if (parsed.data.resourceUrl && !safeUrl) {
        res.status(400).json({ error: 'Resource URL must start with http:// or https://' });
        return;
      }

      const [created] = await db
        .insert(trainingModules)
        .values({
          ...parsed.data,
          resourceUrl: safeUrl,
          createdByUserId: req.dbUser!.id,
        })
        .returning();

      res.status(201).json({ module: created });
    } catch (error) {
      console.error('Create training module error:', error);
      res.status(500).json({ error: 'Unable to add training module.' });
    }
  },
);

app.delete(
  '/api/admin/training/:id',
  requireAuth,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const moduleId = parseId(req.params.id);
      if (!moduleId) {
        res.status(400).json({ error: 'Invalid module ID.' });
        return;
      }

      await db.delete(trainingModules).where(eq(trainingModules.id, moduleId));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete training module error:', error);
      res.status(500).json({ error: 'Unable to delete training module.' });
    }
  },
);

app.delete(
  '/api/admin/internships/:id',
  requireAuth,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = parseId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Invalid internship ID.' });
        return;
      }
      await db.delete(internships).where(eq(internships.id, id));
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete internship error:', error);
      res.status(500).json({ error: 'Unable to delete internship listing.' });
    }
  },
);

// ---------- VITE DEV / STATIC SERVE ----------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SkillBridge AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
