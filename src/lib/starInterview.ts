import type { StarInterviewQuestion } from '../types';

export const DEFAULT_INTERVIEW_QUESTIONS: StarInterviewQuestion[] = [
  {
    id: 'q1',
    category: 'Behavioral',
    question: 'Describe a situation where a critical database query or data pipeline failed in production. How did you diagnose and resolve it?',
    idealSituation: 'A high-concurrency billing or tracking pipeline experienced degraded throughput or locked transactions during peak operational hours.',
    idealTask: 'Isolate root cause, prevent data loss, restore normal query latency under 100ms, and maintain SLA compliance.',
    idealAction: 'Analyzed query execution plans, identified missing composite indexes and unclosed connection pool handles, implemented batch chunking and indexed foreign keys.',
    idealResult: 'Restored API response times from 3.2s to 65ms and maintained 99.9% uptime with zero corrupted records.',
    keySkillsEvaluated: ['Database Indexing', 'Incident Response', 'Root Cause Analysis', 'SQL Profiling'],
    commonPitfalls: 'Saying "we restarted the server" without identifying the underlying slow query or architectural leak.'
  },
  {
    id: 'q2',
    category: 'Technical',
    question: 'How do you design a scalable REST API integration that handles third-party rate limits and intermittent connection timeouts?',
    idealSituation: 'Integrating with an external telematics or CRM microservice (e.g. Fieldy FSM with 199+ endpoints) that enforces strict rate limits.',
    idealTask: 'Ensure guaranteed delivery of event data without exceeding API quotas or blocking the main application thread.',
    idealAction: 'Implemented exponential backoff with jitter in Python, utilized Redis queues for asynchronous dispatch, and cached static reference payloads.',
    idealResult: 'Eliminated 429 Too Many Requests errors and achieved 100% data reconciliation across 320+ distributed assets.',
    keySkillsEvaluated: ['REST APIs', 'Rate Limiting', 'Backoff Strategies', 'Queue Processing', 'Resilience'],
    commonPitfalls: 'Hardcoding immediate retry loops that trigger cascading server bans.'
  },
  {
    id: 'q3',
    category: 'System Design',
    question: 'Walk me through how you would structure an automated reporting system that pulls data from multiple disparate sources and exports clean dashboards.',
    idealSituation: 'Business stakeholders required automated daily executive summaries combining telematics GPS records, billing invoices, and team activity logs.',
    idealTask: 'Build an end-to-end automated ETL pipeline eliminating 4+ hours of daily manual spreadsheet assembly.',
    idealAction: 'Wrote modular Python scripts with pandas/SQL, scheduled automated cron triggers, validated schema types, and rendered clean Power BI / HTML views.',
    idealResult: 'Reduced reporting cycle from 4 hours to 90 seconds with automated discrepancy detection.',
    keySkillsEvaluated: ['ETL Pipelines', 'Data Cleansing', 'Pandas/SQL', 'Process Automation'],
    commonPitfalls: 'Relying on manual CSV copy-pasting or failing to validate data types during ingestion.'
  },
  {
    id: 'q4',
    category: 'Leadership',
    question: 'Tell me about a time you had to deliver a critical project under a tight deadline with changing requirements.',
    idealSituation: 'Corporate headquarters mandated a complete intranet portal rollout (KIN OneHub) within a 3-week operational window.',
    idealTask: 'Decompose the monolithic scope into daily testable increments and ship an MVP without compromising auth security.',
    idealAction: 'Prioritized RBAC and single sign-on first, held daily async check-ins, and automated testing to catch regressions early.',
    idealResult: 'Shipped on schedule to 50+ internal stakeholders with positive executive feedback and zero security defects.',
    keySkillsEvaluated: ['Prioritization', 'Agile Delivery', 'Communication', 'Technical Ownership'],
    commonPitfalls: 'Over-engineering bells and whistles while missing core delivery deadlines.'
  }
];

export function generateMockQuestionsForRole(roleTitle: string, techKeywords: string[]): StarInterviewQuestion[] {
  const roleLower = roleTitle.toLowerCase();
  
  if (roleLower.includes('data') || roleLower.includes('analyst') || roleLower.includes('bi')) {
    return [
      DEFAULT_INTERVIEW_QUESTIONS[0],
      DEFAULT_INTERVIEW_QUESTIONS[2],
      {
        id: 'q-data-1',
        category: 'Technical',
        question: `In your work with ${techKeywords[0] || 'SQL'} and data pipelines, how do you handle data drift and inconsistent schemas across input sources?`,
        idealSituation: 'Incoming raw transaction tables contain missing keys, unexpected nulls, or changing datetime formats.',
        idealTask: 'Create an automated data validation gate that halts pipeline execution before corrupting downstream analytics.',
        idealAction: 'Implemented schema validation assertions, logged dirty records to an audit quarantine table, and alerted the engineering team.',
        idealResult: 'Maintained 100% data integrity in production dashboards with zero silent data corruption.',
        keySkillsEvaluated: ['Data Quality', 'Schema Enforcement', 'Data Cleansing'],
        commonPitfalls: 'Silently discarding errors or letting null values crash downstream BI dashboards.'
      },
      DEFAULT_INTERVIEW_QUESTIONS[3]
    ];
  }

  return DEFAULT_INTERVIEW_QUESTIONS;
}
