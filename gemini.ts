import { GoogleGenAI } from '@google/genai';
import type { GapPriority, InterviewQuestionItem, StudentSkill } from '../db/schema.ts';

let client: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('Gemini API key is not configured on the server.');
  }
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return client;
}

export async function generateMatchGapAnalysis(params: {
  studentSkills: StudentSkill[];
  studentEducation: string;
  studentInterests: string[];
  internshipTitle: string;
  companyName: string;
  requiredSkills: string[];
  preferredSkills: string[];
  matchedSkills: string[];
  missingSkills: string[];
  matchScore: number;
}): Promise<{
  matchSummary: string;
  gapPriorities: GapPriority[];
  interviewTips: string[];
}> {
  const ai = getGeminiClient();

  const prompt = `Analyze this student's fit for an internship role and produce a focused, practical skill-gap action plan.

Student background: ${params.studentEducation || 'Undergraduate student'}
Student skills (1-5 proficiency): ${params.studentSkills.map((s) => `${s.name} (${s.level}/5)`).join(', ') || 'None listed yet'}
Student interests: ${params.studentInterests.join(', ') || 'General technology'}

Target Internship: ${params.internshipTitle} at ${params.companyName}
Current Match Score: ${params.matchScore}%
Matched Required Skills: ${params.matchedSkills.join(', ') || 'None yet'}
Missing Required Skills: ${params.missingSkills.join(', ') || 'None'}
Preferred Skills: ${params.preferredSkills.join(', ') || 'None'}

Provide:
1. A crisp 2-3 sentence summary explaining their current competitiveness and highest-leverage improvement.
2. Up to 4 prioritized skill gaps with concrete learning/project action plans and realistic study hours.
3. 3 specific interview preparation tips tailored to this role.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are an experienced university placement advisor and senior engineering mentor. Keep advice concrete, concise, and free of filler.',
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          matchSummary: { type: 'string' },
          gapPriorities: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                skill: { type: 'string' },
                priority: { type: 'string', enum: ['High', 'Medium', 'Low'] },
                actionPlan: { type: 'string' },
                estimatedHours: { type: 'integer' },
              },
              required: ['skill', 'priority', 'actionPlan', 'estimatedHours'],
            },
          },
          interviewTips: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: ['matchSummary', 'gapPriorities', 'interviewTips'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI service returned an empty analysis.');
  }
  const parsed = JSON.parse(text) as {
    matchSummary: string;
    gapPriorities: GapPriority[];
    interviewTips: string[];
  };
  return {
    matchSummary: parsed.matchSummary,
    gapPriorities: (parsed.gapPriorities || []).slice(0, 5),
    interviewTips: (parsed.interviewTips || []).slice(0, 4),
  };
}

export async function generateInterviewQuestions(params: {
  roleTitle: string;
  difficulty: string;
  targetSkills: string[];
  missingSkills: string[];
}): Promise<InterviewQuestionItem[]> {
  const ai = getGeminiClient();

  const prompt = `Create 4 realistic placement interview questions for a ${params.difficulty}-level candidate applying for: ${params.roleTitle}.
Key skills to probe: ${params.targetSkills.join(', ') || 'Core computer science and problem solving'}.
Focus areas / skill gaps: ${params.missingSkills.join(', ') || 'Applied system thinking'}.

Mix Technical (2), Scenario (1), and Behavioral (1). Keep each question clear, direct, and answerable in 3-5 sentences.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are a technical hiring manager running a structured internship screening interview.',
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                skill: { type: 'string' },
                type: { type: 'string', enum: ['Technical', 'Scenario', 'Behavioral'] },
              },
              required: ['question', 'skill', 'type'],
            },
          },
        },
        required: ['questions'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI service returned no interview questions.');
  }
  const parsed = JSON.parse(text) as { questions: InterviewQuestionItem[] };
  return (parsed.questions || []).slice(0, 5);
}

export async function evaluateInterviewAnswers(params: {
  roleTitle: string;
  questions: Array<{ question: string; skill: string; type: string; answer: string }>;
}): Promise<{
  evaluations: Array<{ score: number; feedback: string }>;
  overallScore: number;
  summaryFeedback: string;
}> {
  const ai = getGeminiClient();

  const transcript = params.questions
    .map(
      (q, i) =>
        `Q${i + 1} [${q.type} - ${q.skill}]: ${q.question}\nCandidate Answer: ${q.answer || '(No answer provided)'}`,
    )
    .join('\n\n');

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction:
      'You are an objective technical interviewer grading internship screening answers on a 0-100 rubric. Be constructive, specific, and honest.',
    input: `Evaluate this mock interview transcript for the role "${params.roleTitle}":\n\n${transcript}\n\nReturn one evaluation entry per question in exact order, an overallScore (0-100), and a concise 2-sentence summaryFeedback.`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          evaluations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                score: { type: 'integer' },
                feedback: { type: 'string' },
              },
              required: ['score', 'feedback'],
            },
          },
          overallScore: { type: 'integer' },
          summaryFeedback: { type: 'string' },
        },
        required: ['evaluations', 'overallScore', 'summaryFeedback'],
      },
    },
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error('The AI service returned an empty evaluation.');
  }
  const parsed = JSON.parse(text) as {
    evaluations: Array<{ score: number; feedback: string }>;
    overallScore: number;
    summaryFeedback: string;
  };
  return parsed;
}
