import type {
  CandidateProfile,
  JobTarget,
  CandidateApplication,
  SavedScreeningAnswer,
  UploadedResumeFile
} from '../types';
import { DEFAULT_GITHUB_DB_CONFIG, type GitHubDbConfig } from './githubDatabase';

export const INITIAL_CANDIDATE_PROFILE: CandidateProfile = {
  fullName: 'Mohit Kumar',
  headline: 'Software Developer | Full-Stack Web, VB.NET, JavaScript & AI Applications | BCA (D.A.V. College, Abohar)',
  location: 'Abohar, Punjab, India',
  email: 'mohithardu0001@gmail.com',
  phone: '',
  linkedin: 'https://www.linkedin.com/in/mohit-kumar-353b03405/',
  github: 'https://github.com/mohithardu',
  summary:
    'Bachelor of Computer Applications (BCA) student at D.A.V. College, Abohar (Panjab University) building full-stack web applications, desktop database systems, and AI-assisted productivity tools using JavaScript, TypeScript, React, Express, Prisma, PostgreSQL, MySQL, C, and VB.NET.',
  skills: {
    languages: ['JavaScript (ES6+)', 'TypeScript', 'VB.NET', 'C', 'Python', 'SQL', 'HTML5', 'CSS3'],
    frameworks: ['React', 'Next.js', 'Vite', 'Express.js', 'Prisma ORM', 'Tailwind CSS'],
    databases: ['PostgreSQL', 'MySQL', 'SQLite', '3NF Schema Normalization', 'ACID Transactions'],
    tools: ['Visual Studio', 'Git', 'GitHub', 'Postman', 'Swagger UI', 'RESTful APIs'],
    cloud: ['Node.js', 'GitHub Pages', 'JWT Auth', 'Express Middleware']
  },
  experience: [
    {
      id: 'exp-1',
      role: 'Academic & Full-Stack Project Developer',
      company: 'D.A.V. College, Abohar (BCA Academic Projects)',
      location: 'Abohar, Punjab, India',
      startDate: '2025',
      endDate: 'Present',
      current: true,
      bullets: [
        'Developed a 3-tier Gas Agency Management System in VB.NET (WinForms) backed by MySQL with customer, cylinder inventory, booking, billing, and reporting modules.',
        'Built full-stack Smart Task & Reminder Systems using React, Vite, Express.js, Prisma ORM, PostgreSQL, JWT authentication, and automated reminder scheduling.',
        'Designed and shipped local-first TypeScript/React productivity and ATS optimization applications with static security checks and automated testing.'
      ]
    }
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'Bachelor of Computer Applications (BCA)',
      institution: 'D.A.V. College, Abohar (Panjab University)',
      location: 'Abohar, Punjab, India',
      graduationDate: 'Session 2025 – 2026'
    }
  ],
  certifications: [],
  projects: [
    {
      id: 'proj-1',
      name: 'Smart Task & Reminder System',
      description: 'Full-stack task workflow manager and priority scoring workspace built with React, Vite, Express.js, Prisma ORM, and PostgreSQL.',
      technologies: ['JavaScript', 'React', 'Express.js', 'Prisma ORM', 'PostgreSQL', 'JWT'],
      link: 'https://github.com/mohithardu/smart-task-system'
    },
    {
      id: 'proj-2',
      name: 'Smart Task AI Workspace',
      description: 'AI-powered productivity workspace with Express REST API, Swagger UI documentation, Prisma PostgreSQL migrations, and Gemini/OpenAI integration.',
      technologies: ['TypeScript', 'JavaScript', 'React', 'Prisma ORM', 'PostgreSQL', 'Swagger'],
      link: 'https://github.com/mohithardu/smart-task-ai-workspace'
    },
    {
      id: 'proj-3',
      name: 'Gas Agency Management System (VB.NET)',
      description: '3-tier Windows Forms desktop Gas Agency Management System built in VB.NET and MySQL for customer, cylinder stock, booking, and billing workflows.',
      technologies: ['VB.NET', 'WinForms', 'MySQL', 'Visual Studio'],
      link: 'https://github.com/mohithardu/GasAgencyManagement'
    },
    {
      id: 'proj-4',
      name: 'Gas Agency Management System (C / Web / Android)',
      description: 'Multi-platform LPG agency suite with C console core, PWA web dashboard, Node.js/MySQL backend, and Android wrapper.',
      technologies: ['C', 'JavaScript', 'Node.js', 'MySQL', 'Android'],
      link: 'https://github.com/mohithardu/gas-agency-management-system'
    },
    {
      id: 'proj-5',
      name: 'TalentPulse AI Career Platform',
      description: 'Local-first single-column ATS resume architect, 26-rule De-AI humanizer auditor, and recruiter outreach workspace.',
      technologies: ['TypeScript', 'React', 'Vite', 'Tailwind CSS'],
      link: 'https://github.com/mohithardu/talentpulse-ai'
    }
  ]
};

export const INITIAL_JOB_TARGETS: JobTarget[] = [
  {
    id: 'job-1',
    title: 'Junior Full-Stack Developer (React / Node.js)',
    company: 'Sample Tech Co.',
    location: 'Remote, India',
    description: 'Looking for a Junior Full-Stack Developer proficient in JavaScript, TypeScript, React, Express.js, and PostgreSQL/MySQL.',
    channel: 'LinkedIn Easy Apply',
    status: 'Identified',
    dateAdded: '2026-12-01',
    dateUpdated: '2026-12-01',
    notes: 'Sample target role — replace or add your own target applications.'
  }
];

export const INITIAL_APPLICATIONS: CandidateApplication[] = [
  {
    id: 'app-1',
    candidateName: 'Mohit Kumar',
    targetRole: 'Junior Full-Stack Developer',
    atsScore: 90,
    submissionDate: '2026-12-01',
    email: 'mohithardu0001@gmail.com',
    status: 'New',
    skillsMatched: ['JavaScript', 'TypeScript', 'React', 'PostgreSQL', 'MySQL'],
    resumeText: 'BCA student at D.A.V. College, Abohar building full-stack React/Node.js/PostgreSQL and VB.NET/MySQL applications.'
  }
];

const PROFILE_KEY = 'talentpulse_profile';
const JOBS_KEY = 'talentpulse_jobs';
const APPS_KEY = 'talentpulse_applications';
const API_KEY_STORAGE = 'talentpulse_gemini_key';
const GITHUB_DB_CONFIG_KEY = 'talentpulse_github_db_config';
const GITHUB_DB_PAT_KEY = 'talentpulse_github_db_pat';

export function migrateProfileData(parsed: CandidateProfile): {
  profile: CandidateProfile;
  changed: boolean;
} {
  let changed = false;
  let next: CandidateProfile = { ...parsed };

  if (!next.experience || next.experience.length === 0) {
    next.experience = INITIAL_CANDIDATE_PROFILE.experience;
    changed = true;
  }

  if (!next.education || next.education.length === 0) {
    next.education = INITIAL_CANDIDATE_PROFILE.education;
    changed = true;
  }

  const existingProjectNames = new Set(
    (next.projects || []).map((p) => p.name.toLowerCase())
  );
  const missingProjects = INITIAL_CANDIDATE_PROFILE.projects.filter(
    (p) => !existingProjectNames.has(p.name.toLowerCase())
  );
  if (missingProjects.length > 0) {
    next.projects = [...(next.projects || []), ...missingProjects];
    changed = true;
  }

  return { profile: next, changed };
}

export function loadProfile(): CandidateProfile {
  if (typeof window === 'undefined') return INITIAL_CANDIDATE_PROFILE;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return INITIAL_CANDIDATE_PROFILE;
    const parsed = JSON.parse(raw) as CandidateProfile;
    const { profile, changed } = migrateProfileData(parsed);
    if (changed) {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    }
    return profile;
  } catch {
    return INITIAL_CANDIDATE_PROFILE;
  }
}

export function saveProfile(profile: CandidateProfile): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch (err) {
    console.error('Error saving profile to localStorage', err);
  }
}

export function loadJobs(): JobTarget[] {
  if (typeof window === 'undefined') return INITIAL_JOB_TARGETS;
  try {
    const raw = localStorage.getItem(JOBS_KEY);
    return raw ? JSON.parse(raw) : INITIAL_JOB_TARGETS;
  } catch {
    return INITIAL_JOB_TARGETS;
  }
}

export function saveJobs(jobs: JobTarget[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(JOBS_KEY, JSON.stringify(jobs));
  } catch (err) {
    console.error('Error saving jobs to localStorage', err);
  }
}

export function loadApplications(): CandidateApplication[] {
  if (typeof window === 'undefined') return INITIAL_APPLICATIONS;
  try {
    const raw = localStorage.getItem(APPS_KEY);
    return raw ? JSON.parse(raw) : INITIAL_APPLICATIONS;
  } catch {
    return INITIAL_APPLICATIONS;
  }
}

export function saveApplications(apps: CandidateApplication[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(APPS_KEY, JSON.stringify(apps));
  } catch (err) {
    console.error('Error saving applications to localStorage', err);
  }
}

export function loadApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(API_KEY_STORAGE) || '';
  } catch {
    return '';
  }
}

export function saveApiKey(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(API_KEY_STORAGE, key);
  } catch (err) {
    console.error('Error saving API key', err);
  }
}

export function loadGitHubDbConfig(): GitHubDbConfig {
  if (typeof window === 'undefined') return DEFAULT_GITHUB_DB_CONFIG;
  try {
    const raw = localStorage.getItem(GITHUB_DB_CONFIG_KEY);
    return raw ? { ...DEFAULT_GITHUB_DB_CONFIG, ...JSON.parse(raw) } : DEFAULT_GITHUB_DB_CONFIG;
  } catch {
    return DEFAULT_GITHUB_DB_CONFIG;
  }
}

export function saveGitHubDbConfig(config: GitHubDbConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GITHUB_DB_CONFIG_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('Error saving GitHub DB config', err);
  }
}

export function loadGitHubPat(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(GITHUB_DB_PAT_KEY) || '';
  } catch {
    return '';
  }
}

export function saveGitHubPat(pat: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (!pat) {
      localStorage.removeItem(GITHUB_DB_PAT_KEY);
    } else {
      localStorage.setItem(GITHUB_DB_PAT_KEY, pat);
    }
  } catch (err) {
    console.error('Error saving GitHub PAT', err);
  }
}

export const INITIAL_SAVED_ANSWERS: SavedScreeningAnswer[] = [
  {
    id: 'sa-1',
    category: 'Notice Period',
    question: 'What is your notice period / availability to join?',
    answer: 'Immediate / 15 days (Currently pursuing final year BCA 2026 & working at Full-Stack & AI Systems)'
  },
  {
    id: 'sa-2',
    category: 'Links',
    question: 'LinkedIn Profile URL',
    answer: 'https://www.linkedin.com/in/mohit-kumar-353b03405/'
  },
  {
    id: 'sa-3',
    category: 'Links',
    question: 'GitHub Portfolio URL',
    answer: 'https://github.com/mohithardu'
  },
  {
    id: 'sa-4',
    category: 'Work Authorization',
    question: 'Are you comfortable working in Gurugram / Delhi NCR / Hybrid / Remote?',
    answer: 'Yes — open to Gurugram, Delhi NCR, Bengaluru, Hyderabad, Hybrid, and Remote roles across India.'
  }
];

const SAVED_ANSWERS_KEY = 'talentpulse_saved_answers';

export function loadSavedAnswers(): SavedScreeningAnswer[] {
  if (typeof window === 'undefined') return INITIAL_SAVED_ANSWERS;
  try {
    const raw = localStorage.getItem(SAVED_ANSWERS_KEY);
    return raw ? JSON.parse(raw) : INITIAL_SAVED_ANSWERS;
  } catch {
    return INITIAL_SAVED_ANSWERS;
  }
}

export function saveSavedAnswers(items: SavedScreeningAnswer[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SAVED_ANSWERS_KEY, JSON.stringify(items));
  } catch (err) {
    console.error('Error saving screening answers', err);
  }
}

const UPLOADED_RESUME_KEY = 'talentpulse_uploaded_resume';

export function loadUploadedResume(): UploadedResumeFile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(UPLOADED_RESUME_KEY);
    return raw ? (JSON.parse(raw) as UploadedResumeFile) : null;
  } catch {
    return null;
  }
}

export function saveUploadedResume(file: UploadedResumeFile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!file) {
      localStorage.removeItem(UPLOADED_RESUME_KEY);
    } else {
      localStorage.setItem(UPLOADED_RESUME_KEY, JSON.stringify(file));
    }
  } catch (err) {
    console.error('Error saving uploaded resume', err);
  }
}

const APP_PASSWORD_KEY = 'talentpulse_portal_app_password';
const PORTAL_ACCOUNTS_KEY = 'talentpulse_portal_accounts';

export interface PortalAccountState {
  board: string;
  url: string;
  email: string;
  status: 'not-linked' | 'verifying' | 'connected';
  updatedAt?: string;
}

export const INITIAL_PORTAL_ACCOUNTS: PortalAccountState[] = [
  { board: 'Wellfound', url: 'https://wellfound.com/jobs', email: 'mohithardu0001@gmail.com', status: 'not-linked' },
  { board: 'LinkedIn', url: 'https://www.linkedin.com/jobs/', email: 'mohithardu0001@gmail.com', status: 'not-linked' },
  { board: 'Naukri', url: 'https://www.naukri.com/mnjuser/homepage', email: 'mohithardu0001@gmail.com', status: 'not-linked' },
  { board: 'Indeed', url: 'https://in.indeed.com/', email: 'mohithardu0001@gmail.com', status: 'not-linked' },
  { board: 'Workday / Greenhouse', url: 'https://boards.greenhouse.io/', email: 'mohithardu0001@gmail.com', status: 'not-linked' }
];

export function loadApplicationPassword(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(APP_PASSWORD_KEY) || '';
  } catch {
    return '';
  }
}

export function saveApplicationPassword(pwd: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (!pwd) {
      localStorage.removeItem(APP_PASSWORD_KEY);
    } else {
      localStorage.setItem(APP_PASSWORD_KEY, pwd);
    }
  } catch (err) {
    console.error('Error saving application password', err);
  }
}

export function loadPortalAccounts(): PortalAccountState[] {
  if (typeof window === 'undefined') return INITIAL_PORTAL_ACCOUNTS;
  try {
    const raw = localStorage.getItem(PORTAL_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as PortalAccountState[]) : INITIAL_PORTAL_ACCOUNTS;
  } catch {
    return INITIAL_PORTAL_ACCOUNTS;
  }
}

export function savePortalAccounts(accounts: PortalAccountState[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PORTAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch (err) {
    console.error('Error saving portal accounts', err);
  }
}
