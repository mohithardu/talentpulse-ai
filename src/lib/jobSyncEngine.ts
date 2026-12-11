import type { SyncedJobListing } from '../types';
import { getCachedResult, setCachedResult } from './aiCache';

const JOB_SYNC_CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12h window: Morning (AM) + Evening (PM) = 2x/day

/**
 * Deterministic twice-daily sync slot key (Morning before 14:00 local, Evening 14:00+).
 * Guarantees at most 2 automatic market API syncs per day unless manually forced.
 */
export function getDailySyncSlot(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const period = date.getHours() < 14 ? 'AM' : 'PM';
  return `${year}-${month}-${day}-${period}`;
}

export interface JobSearchFilters {
  query: string;
  location: string;
  jobType: string;
  workplace: string;
  level: string;
  jobSite: string;
  exclude: string;
}

const IGNORED_EMAIL_DOMAINS = ['example.com', 'sentry.io', 'wixpress.com', 'schema.org', 'w3.org'];

export function extractContactEmail(text?: string): string | undefined {
  if (!text) return undefined;
  const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  return matches.find((email) => {
    const domain = email.split('@')[1]?.toLowerCase() || '';
    return !IGNORED_EMAIL_DOMAINS.some((d) => domain.includes(d));
  });
}

export const INITIAL_VERIFIED_JOBS_FEED: SyncedJobListing[] = [
  {
    id: 'nh-seed-1',
    title: 'Data Analyst / Python Automation',
    company: 'Daice Labs',
    location: 'Remote, India',
    jobType: 'Full-time',
    workplace: 'Remote',
    level: 'Entry / Fresher',
    postedAt: 'Today',
    source: 'LinkedIn',
    url: 'https://www.linkedin.com/jobs/',
    skills: ['Python', 'SQL', 'PostgreSQL', 'Data Pipelines', 'REST APIs'],
    salary: '₹5–8 LPA',
    experienceYears: '0–2 yrs',
    description: 'Junior Data Analyst proficient in Python, SQL, and REST API data pipelines to automate analytics reporting.'
  },
  {
    id: 'nh-seed-2',
    title: 'Senior Reporting Analyst',
    company: 'Korn Ferry',
    location: 'Bengaluru, India',
    jobType: 'Full-time',
    workplace: 'Hybrid',
    level: 'Mid-Level',
    postedAt: '1d ago',
    source: 'LinkedIn',
    url: 'https://www.linkedin.com/jobs/view/4466838119/',
    skills: ['SQL', 'Power BI', 'Python', 'Excel', 'Reporting'],
    salary: '₹8–12 LPA',
    experienceYears: '1–3 yrs',
    description: 'Reporting Analyst building automated BI dashboards, SQL views, and executive talent metrics pipelines.'
  },
  {
    id: 'nh-seed-3',
    title: 'Data Analyst (SQL / Python)',
    company: 'TerraTern',
    location: 'Remote, India',
    jobType: 'Full-time',
    workplace: 'Remote',
    level: 'Entry / Fresher',
    postedAt: '1d ago',
    source: 'Naukri',
    url: 'https://www.naukri.com/',
    skills: ['Python', 'SQL', 'Pandas', 'ETL', 'PostgreSQL'],
    salary: '₹4.5–7 LPA',
    experienceYears: '0–2 yrs',
    description: 'Analyze operational datasets using Python, Pandas, and PostgreSQL queries for high-growth SaaS workflows.'
  },
  {
    id: 'nh-seed-4',
    title: 'Backend Automation Engineer (Python / Cloud)',
    company: 'Sample Tech Partner Network',
    location: 'Gurugram, Haryana, India',
    jobType: 'Full-time',
    workplace: 'On-site',
    level: 'Entry / Fresher',
    postedAt: '2d ago',
    source: 'IIMJobs',
    url: 'https://www.iimjobs.com/',
    skills: ['Python', 'PostgreSQL', 'REST APIs', 'Cloudflare Workers', 'Docker'],
    salary: '₹6–9 LPA',
    experienceYears: '0–2 yrs',
    description: 'Build microservice webhooks, billing reconciliation automation, and IoT telemetry ingestion handlers.'
  },
  {
    id: 'nh-seed-5',
    title: 'Junior Software Developer (Next.js / Supabase)',
    company: 'Sample Cloud Labs',
    location: 'Remote / Delhi NCR',
    jobType: 'Full-time',
    workplace: 'Hybrid',
    level: 'Entry / Fresher',
    postedAt: '3d ago',
    source: 'Company Portal',
    url: 'https://github.com/mohithardu',
    skills: ['TypeScript', 'Next.js', 'React', 'Supabase', 'SQL'],
    salary: '₹5–7.5 LPA',
    experienceYears: '0–1 yrs',
    description: 'Develop responsive dashboards and serverless edge workers with TypeScript, PostgreSQL, and clean REST integrations.'
  }
];

/**
 * Deterministic non-AI Job Sync Engine.
 * Fetches live public openings from Remotive & Arbeitnow APIs + caches results cleanly,
 * avoiding any LLM/AI API usage during job discovery or filtering.
 */
export async function syncLiveJobsFeed(
  query = 'python',
  forceRefresh = false
): Promise<{
  jobs: SyncedJobListing[];
  fromCache: boolean;
  liveFetchedCount: number;
  syncedAt: string;
  syncSlot: string;
  sourceSummary: string;
}> {
  const cleanQuery = query.trim().toLowerCase() || 'python';
  const syncSlot = getDailySyncSlot();
  const cacheKey = `v2_jobs_${syncSlot}_${cleanQuery}`;

  if (!forceRefresh) {
    const cached = getCachedResult<{
      jobs: SyncedJobListing[];
      liveFetchedCount: number;
      syncedAt: string;
      syncSlot: string;
      sourceSummary: string;
    }>('job_sync', cacheKey);

    if (cached) {
      return { ...cached, fromCache: true };
    }
  }

  const liveJobs: SyncedJobListing[] = [];
  const sourcesHit: string[] = [];

  // 1. Remotive Public Remote Jobs API (CORS-enabled, 0 auth, 0 AI)
  try {
    const remotiveUrl = `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(cleanQuery)}&limit=15`;
    const res = await fetch(remotiveUrl);
    if (res.ok) {
      const data = (await res.json()) as {
        jobs?: Array<{
          id: number;
          title: string;
          company_name: string;
          candidate_required_location: string;
          job_type: string;
          publication_date: string;
          url: string;
          tags?: string[];
          salary?: string;
          description?: string;
        }>;
      };
      const items = data.jobs || [];
      sourcesHit.push(`Remotive (${items.length})`);
      for (const j of items.slice(0, 15)) {
        liveJobs.push({
          id: `remotive-${j.id}`,
          title: j.title,
          company: j.company_name,
          location: j.candidate_required_location || 'Worldwide Remote',
          jobType: j.job_type?.toLowerCase().includes('contract') ? 'Contract' : 'Full-time',
          workplace: 'Remote',
          level: j.title.toLowerCase().includes('senior') ? 'Senior' : j.title.toLowerCase().includes('junior') || j.title.toLowerCase().includes('intern') ? 'Entry / Fresher' : 'Mid-Level',
          postedAt: j.publication_date ? j.publication_date.slice(0, 10) : 'Recent',
          source: 'Remotive',
          url: j.url,
          contactEmail: extractContactEmail(j.description),
          skills: (j.tags && j.tags.length > 0 ? j.tags : ['Python', 'SQL', 'API']).slice(0, 5),
          salary: j.salary || 'Not disclosed',
          experienceYears: '1–3 yrs',
          description: (j.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260)
        });
      }
    }
  } catch {
    // Non-fatal: continue with next feed
  }

  // 2. Arbeitnow Public Tech Jobs API (CORS-enabled, 0 auth, 0 AI)
  try {
    const arbeitRes = await fetch('https://www.arbeitnow.com/api/job-board-api');
    if (arbeitRes.ok) {
      const data = (await arbeitRes.json()) as {
        data?: Array<{
          slug: string;
          company_name: string;
          title: string;
          description: string;
          remote: boolean;
          url: string;
          tags?: string[];
          location: string;
          created_at: number;
        }>;
      };
      const matched = (data.data || [])
        .filter((j) => {
          const hay = `${j.title} ${j.company_name} ${(j.tags || []).join(' ')}`.toLowerCase();
          return (
            hay.includes(cleanQuery) ||
            hay.includes('python') ||
            hay.includes('data') ||
            hay.includes('developer') ||
            hay.includes('engineer') ||
            hay.includes('analyst')
          );
        })
        .slice(0, 12);
      sourcesHit.push(`Arbeitnow (${matched.length})`);
      for (const j of matched) {
        liveJobs.push({
          id: `arbeit-${j.slug}`,
          title: j.title,
          company: j.company_name,
          location: j.location || 'Remote',
          jobType: 'Full-time',
          workplace: j.remote ? 'Remote' : 'Hybrid',
          level: j.title.toLowerCase().includes('senior') ? 'Senior' : 'Entry / Fresher',
          postedAt: j.created_at ? new Date(j.created_at * 1000).toISOString().slice(0, 10) : 'Recent',
          source: 'Arbeitnow',
          url: j.url,
          contactEmail: extractContactEmail(j.description),
          skills: (j.tags && j.tags.length > 0 ? j.tags : ['Engineering', 'Software']).slice(0, 5),
          salary: 'Not listed',
          experienceYears: '0–3 yrs',
          description: (j.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260)
        });
      }
    }
  } catch {
    // Non-fatal: continue with next feed
  }

  // 3. Jobicy Public Remote Tech Feed (CORS-enabled, 0 auth, 0 AI)
  try {
    const jobicyRes = await fetch('https://jobicy.com/api/v2/remote-jobs?count=20');
    if (jobicyRes.ok) {
      const data = (await jobicyRes.json()) as {
        jobs?: Array<{
          id: number;
          url: string;
          jobTitle: string;
          companyName: string;
          jobGeo?: string;
          jobLevel?: string;
          jobExcerpt?: string;
          jobIndustry?: string[];
          pubDate?: string;
          salaryMin?: number;
          salaryMax?: number;
          salaryCurrency?: string;
        }>;
      };
      const items = (data.jobs || []).slice(0, 15);
      sourcesHit.push(`Jobicy (${items.length})`);
      for (const j of items) {
        const salary =
          j.salaryMin && j.salaryMax
            ? `${j.salaryMin}-${j.salaryMax} ${j.salaryCurrency || 'USD'}`
            : 'Remote Market';
        liveJobs.push({
          id: `jobicy-${j.id}`,
          title: j.jobTitle,
          company: j.companyName,
          location: j.jobGeo || 'Worldwide Remote',
          jobType: 'Full-time',
          workplace: 'Remote',
          level: (j.jobLevel || '').toLowerCase().includes('senior')
            ? 'Senior'
            : (j.jobLevel || '').toLowerCase().includes('junior')
            ? 'Entry / Fresher'
            : 'Mid-Level',
          postedAt: j.pubDate ? j.pubDate.slice(0, 10) : 'Recent',
          source: 'Jobicy',
          url: j.url,
          contactEmail: extractContactEmail(j.jobExcerpt),
          skills: (j.jobIndustry && j.jobIndustry.length > 0 ? j.jobIndustry : ['Remote', 'Tech']).slice(0, 5),
          salary,
          experienceYears: '0–3 yrs',
          description: (j.jobExcerpt || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 260)
        });
      }
    }
  } catch {
    // Non-fatal: fall back cleanly
  }

  const seen = new Set<string>();
  const merged = [...liveJobs, ...INITIAL_VERIFIED_JOBS_FEED].filter((item) => {
    const key = `${item.title.toLowerCase()}::${item.company.toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const payload = {
    jobs: merged,
    liveFetchedCount: liveJobs.length,
    syncedAt: new Date().toISOString(),
    syncSlot,
    sourceSummary: sourcesHit.length > 0 ? `${sourcesHit.join(' + ')} + India Seed` : 'Local Verified Catalog (Offline)'
  };

  setCachedResult('job_sync', cacheKey, payload, JOB_SYNC_CACHE_TTL_MS);
  return { ...payload, fromCache: false };
}

export function filterJobsDeterministic(
  jobs: SyncedJobListing[],
  filters: JobSearchFilters
): SyncedJobListing[] {
  const q = filters.query.trim().toLowerCase();
  const loc = filters.location.trim().toLowerCase();
  const excludeTerms = filters.exclude
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return jobs.filter((job) => {
    const haystack = `${job.title} ${job.company} ${job.skills.join(' ')} ${job.description}`.toLowerCase();
    if (q && !haystack.includes(q)) return false;
    if (loc && loc !== 'all' && !job.location.toLowerCase().includes(loc)) return false;
    if (filters.jobType && filters.jobType !== 'All' && job.jobType !== filters.jobType) return false;
    if (filters.workplace && filters.workplace !== 'All' && job.workplace !== filters.workplace) return false;
    if (filters.level && filters.level !== 'All' && job.level !== filters.level) return false;
    if (filters.jobSite && filters.jobSite !== 'All' && job.source !== filters.jobSite) return false;
    if (excludeTerms.some((term) => haystack.includes(term))) return false;
    return true;
  });
}
