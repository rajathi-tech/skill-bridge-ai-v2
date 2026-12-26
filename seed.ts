import { sql } from 'drizzle-orm';
import { db } from './index.ts';
import { companies, internships, trainingModules } from './schema.ts';

let seedPromise: Promise<void> | null = null;

async function runSeedIfEmpty(): Promise<void> {
  const [{ companyCount }] = await db
    .select({ companyCount: sql<number>`count(*)::int` })
    .from(companies);

  if (companyCount === 0) {
    const insertedCompanies = await db
      .insert(companies)
      .values([
        {
          name: 'Kestrel Cloud Systems',
          industry: 'Cloud Infrastructure',
          website: 'https://kestrelcloud.example',
          location: 'Bengaluru',
          description:
            'Builds distributed observability pipelines and managed Kubernetes tooling for enterprise engineering teams.',
        },
        {
          name: 'Meridian Data Labs',
          industry: 'Applied AI & Analytics',
          website: 'https://meridiandata.example',
          location: 'Hyderabad',
          description:
            'Develops forecasting models, semantic search platforms, and data quality infrastructure.',
        },
        {
          name: 'Northstar FinTech',
          industry: 'Financial Technology',
          website: 'https://northstarfintech.example',
          location: 'Mumbai',
          description:
            'Modern payment orchestration, ledger reliability, and real-time fraud monitoring systems.',
        },
        {
          name: 'Helios Robotics',
          industry: 'Industrial Automation',
          website: 'https://heliosrobotics.example',
          location: 'Pune',
          description:
            'Autonomous warehouse navigation software, telemetry dashboards, and edge computer vision.',
        },
        {
          name: 'Veridian Health Tech',
          industry: 'Digital Healthcare',
          website: 'https://veridianhealth.example',
          location: 'Chennai',
          description:
            'Clinician scheduling software, FHIR data integrations, and patient care workflows.',
        },
      ])
      .returning();

    const byName = new Map(insertedCompanies.map((c) => [c.name, c.id]));

    await db.insert(internships).values([
      {
        companyId: byName.get('Kestrel Cloud Systems')!,
        title: 'Full-Stack Software Engineering Intern',
        department: 'Platform Engineering',
        location: 'Bengaluru',
        workMode: 'Hybrid',
        stipendMonthly: 42000,
        durationMonths: 6,
        seats: 4,
        requiredSkills: ['React', 'TypeScript', 'Node.js', 'SQL', 'REST APIs'],
        preferredSkills: ['Docker', 'PostgreSQL', 'Git'],
        description:
          'Design and ship customer-facing telemetry workflows, build typed REST APIs, and optimize slow dashboard queries alongside senior platform engineers.',
        deadline: '2027-02-28',
        status: 'open',
      },
      {
        companyId: byName.get('Kestrel Cloud Systems')!,
        title: 'Cloud & DevOps Intern',
        department: 'Infrastructure',
        location: 'Bengaluru',
        workMode: 'Remote',
        stipendMonthly: 38000,
        durationMonths: 4,
        seats: 2,
        requiredSkills: ['Docker', 'Linux', 'Git', 'CI/CD', 'Python'],
        preferredSkills: ['Kubernetes', 'Cloud Architecture', 'Terraform'],
        description:
          'Automate build pipelines, containerize microservices, and help harden staging deployments across cloud regions.',
        deadline: '2027-03-15',
        status: 'open',
      },
      {
        companyId: byName.get('Meridian Data Labs')!,
        title: 'Machine Learning Intern',
        department: 'Applied AI',
        location: 'Hyderabad',
        workMode: 'Hybrid',
        stipendMonthly: 48000,
        durationMonths: 6,
        seats: 3,
        requiredSkills: ['Python', 'Machine Learning', 'SQL', 'Statistics', 'Data Analysis'],
        preferredSkills: ['PyTorch', 'NLP', 'FastAPI'],
        description:
          'Train and benchmark tabular forecasting models, build evaluation notebooks, and package inference endpoints for product testing.',
        deadline: '2027-02-20',
        status: 'open',
      },
      {
        companyId: byName.get('Meridian Data Labs')!,
        title: 'Data Engineering Intern',
        department: 'Data Platform',
        location: 'Hyderabad',
        workMode: 'Onsite',
        stipendMonthly: 36000,
        durationMonths: 4,
        seats: 2,
        requiredSkills: ['SQL', 'Python', 'PostgreSQL', 'ETL', 'Data Structures'],
        preferredSkills: ['Docker', 'Airflow', 'Cloud Architecture'],
        description:
          'Maintain reliable batch ingestion jobs, write schema validation checks, and improve query latency on analytical warehouses.',
        deadline: '2027-03-05',
        status: 'open',
      },
      {
        companyId: byName.get('Northstar FinTech')!,
        title: 'Backend Systems Intern',
        department: 'Payments Core',
        location: 'Mumbai',
        workMode: 'Hybrid',
        stipendMonthly: 45000,
        durationMonths: 6,
        seats: 3,
        requiredSkills: ['Node.js', 'SQL', 'REST APIs', 'Data Structures', 'System Design'],
        preferredSkills: ['TypeScript', 'PostgreSQL', 'Redis'],
        description:
          'Contribute to idempotent settlement services, audit logging, and high-throughput API integrations used by merchant partners.',
        deadline: '2027-03-10',
        status: 'open',
      },
      {
        companyId: byName.get('Northstar FinTech')!,
        title: 'Product Analytics Intern',
        department: 'Growth & Risk',
        location: 'Mumbai',
        workMode: 'Remote',
        stipendMonthly: 30000,
        durationMonths: 3,
        seats: 2,
        requiredSkills: ['SQL', 'Data Analysis', 'Statistics', 'Communication'],
        preferredSkills: ['Python', 'Tableau', 'A/B Testing'],
        description:
          'Partner with product managers to measure onboarding funnels, evaluate conversion experiments, and communicate weekly cohort insights.',
        deadline: '2027-02-25',
        status: 'open',
      },
      {
        companyId: byName.get('Helios Robotics')!,
        title: 'Frontend & Visualization Intern',
        department: 'Operator Interfaces',
        location: 'Pune',
        workMode: 'Hybrid',
        stipendMonthly: 34000,
        durationMonths: 4,
        seats: 2,
        requiredSkills: ['React', 'JavaScript', 'TypeScript', 'CSS', 'Git'],
        preferredSkills: ['Data Visualization', 'WebSockets', 'Testing'],
        description:
          'Build real-time fleet health views, interactive floor maps, and accessible operator controls for warehouse teams.',
        deadline: '2027-03-22',
        status: 'open',
      },
      {
        companyId: byName.get('Veridian Health Tech')!,
        title: 'Software Quality & Security Intern',
        department: 'Trust & Reliability',
        location: 'Chennai',
        workMode: 'Hybrid',
        stipendMonthly: 32000,
        durationMonths: 4,
        seats: 2,
        requiredSkills: ['JavaScript', 'REST APIs', 'Testing', 'Git', 'Security Fundamentals'],
        preferredSkills: ['Playwright', 'CI/CD', 'SQL'],
        description:
          'Write automated end-to-end integration tests, verify API access controls, and assist release sign-off for clinician portals.',
        deadline: '2027-03-30',
        status: 'open',
      },
    ]);
  }

  const [{ moduleCount }] = await db
    .select({ moduleCount: sql<number>`count(*)::int` })
    .from(trainingModules);

  if (moduleCount === 0) {
    await db.insert(trainingModules).values([
      {
        title: 'SQL Querying & Relational Indexing',
        skillTag: 'SQL',
        category: 'Technical',
        difficulty: 'Beginner',
        durationHours: 6,
        provider: 'SkillBridge Academy',
        resourceUrl: 'https://www.postgresql.org/docs/current/tutorial.html',
        summary: 'Master joins, aggregations, window functions, and B-tree indexing strategies for production queries.',
      },
      {
        title: 'TypeScript for React Applications',
        skillTag: 'TypeScript',
        category: 'Technical',
        difficulty: 'Intermediate',
        durationHours: 5,
        provider: 'SkillBridge Academy',
        resourceUrl: 'https://www.typescriptlang.org/docs/',
        summary: 'Strong component typing, discriminated unions, generics, and API contract safety across full-stack codebases.',
      },
      {
        title: 'Modern React State & Performance',
        skillTag: 'React',
        category: 'Technical',
        difficulty: 'Intermediate',
        durationHours: 6,
        provider: 'SkillBridge Academy',
        resourceUrl: 'https://react.dev/learn',
        summary: 'Build accessible interfaces with hooks, data-fetching lifecycles, optimistic updates, and render profiling.',
      },
      {
        title: 'REST API Design & Node.js Services',
        skillTag: 'Node.js',
        category: 'Technical',
        difficulty: 'Intermediate',
        durationHours: 7,
        provider: 'SkillBridge Academy',
        resourceUrl: 'https://nodejs.org/en/learn',
        summary: 'Structured Express routing, input validation, pagination, error handling, and authentication middleware.',
      },
      {
        title: 'Data Structures & Problem Solving Lab',
        skillTag: 'Data Structures',
        category: 'Interview Prep',
        difficulty: 'Intermediate',
        durationHours: 12,
        provider: 'Placement Cell Track',
        resourceUrl: 'https://neetcode.io/',
        summary: 'Patterns for arrays, hash maps, trees, graphs, and dynamic programming commonly asked in technical screenings.',
      },
      {
        title: 'System Design Foundations for Interns',
        skillTag: 'System Design',
        category: 'System Design',
        difficulty: 'Advanced',
        durationHours: 8,
        provider: 'Placement Cell Track',
        resourceUrl: 'https://github.com/donnemartin/system-design-primer',
        summary: 'Caching, load balancing, database sharding, idempotency, and trade-off communication during design rounds.',
      },
      {
        title: 'Containers & Local Orchestration with Docker',
        skillTag: 'Docker',
        category: 'Technical',
        difficulty: 'Beginner',
        durationHours: 4,
        provider: 'SkillBridge Academy',
        resourceUrl: 'https://docs.docker.com/get-started/',
        summary: 'Write clean multi-stage Dockerfiles, manage environment variables safely, and compose multi-service stacks.',
      },
      {
        title: 'Applied Machine Learning Workflows',
        skillTag: 'Machine Learning',
        category: 'Data & AI',
        difficulty: 'Intermediate',
        durationHours: 10,
        provider: 'Meridian Open Track',
        resourceUrl: 'https://scikit-learn.org/stable/user_guide.html',
        summary: 'Feature engineering, cross-validation, model evaluation metrics, and preventing data leakage.',
      },
      {
        title: 'Python for Data Analysis',
        skillTag: 'Python',
        category: 'Data & AI',
        difficulty: 'Beginner',
        durationHours: 6,
        provider: 'SkillBridge Academy',
        resourceUrl: 'https://docs.python.org/3/tutorial/',
        summary: 'Clean scripting, pandas transformations, exploratory visualizations, and automated data validation.',
      },
      {
        title: 'CI/CD Pipelines & Git Collaboration',
        skillTag: 'CI/CD',
        category: 'Technical',
        difficulty: 'Beginner',
        durationHours: 4,
        provider: 'SkillBridge Academy',
        resourceUrl: 'https://docs.github.com/en/actions',
        summary: 'Branch protection, pull request workflows, automated lint/test gates, and release rollback habits.',
      },
      {
        title: 'Web Security & OWASP Essentials',
        skillTag: 'Security Fundamentals',
        category: 'Technical',
        difficulty: 'Intermediate',
        durationHours: 5,
        provider: 'Placement Cell Track',
        resourceUrl: 'https://owasp.org/www-project-top-ten/',
        summary: 'Understand parameterized queries, authorization checks, XSS prevention, and secure credential handling.',
      },
      {
        title: 'Behavioral Interviews & STAR Method',
        skillTag: 'Communication',
        category: 'Interview Prep',
        difficulty: 'Beginner',
        durationHours: 3,
        provider: 'Career Readiness Office',
        resourceUrl: 'https://www.themuse.com/advice/star-interview-method',
        summary: 'Structure crisp project stories highlighting technical decisions, trade-offs, conflict resolution, and measurable outcomes.',
      },
    ]);
  }
}

export function ensureCatalogSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      console.error('Catalog seed error:', err);
      throw err;
    });
  }
  return seedPromise;
}
