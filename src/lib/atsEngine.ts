import { auditTextForAiTells } from './deAiAuditor';
import type { CandidateProfile, AtsScoreBreakdown } from '../types';

export const COMMON_TIER1_TECH_KEYWORDS = [
  'python', 'sql', 'postgresql', 'mysql', 'javascript', 'typescript', 'react', 'next.js',
  'node.js', 'docker', 'aws', 'gcp', 'azure', 'git', 'rest api', 'graphql', 'power bi',
  'tableau', 'pandas', 'numpy', 'kafka', 'redis', 'linux', 'ci/cd', 'agile'
];

export function extractKeywords(text: string): string[] {
  if (!text) return [];
  const normalized = text.toLowerCase()
    .replace(/[^\w\s.#+-]/g, ' ')
    .split(/\s+/)
    .filter(word => word.length > 2);
  
  return Array.from(new Set(normalized));
}

export function parseJobDescription(jdText: string): {
  tier1: string[];
  tier2: string[];
} {
  const words = extractKeywords(jdText);
  const fullLower = jdText.toLowerCase();

  const tier1: string[] = [];
  const tier2: string[] = [];

  for (const kw of COMMON_TIER1_TECH_KEYWORDS) {
    if (fullLower.includes(kw)) {
      tier1.push(kw);
    }
  }

  // Find other common technical/methodology terms
  const methodologyWords = [
    'etl', 'data pipeline', 'telematics', 'data warehousing', 'analytics', 'dashboard',
    'automation', 'microservices', 'unit testing', 'system design', 'monitoring', 'uptime'
  ];

  for (const mw of methodologyWords) {
    if (fullLower.includes(mw)) {
      tier2.push(mw);
    }
  }

  return {
    tier1: tier1.length > 0 ? tier1 : ['python', 'sql', 'rest api', 'git'],
    tier2: tier2.length > 0 ? tier2 : ['automation', 'data pipeline', 'analytics']
  };
}

export function calculateAtsScore(
  profile: CandidateProfile,
  jobDescription: string
): AtsScoreBreakdown {
  const { tier1, tier2 } = parseJobDescription(jobDescription);
  
  // Combine all candidate text for analysis
  const resumeFullText = [
    profile.fullName,
    profile.headline,
    profile.summary,
    Object.values(profile.skills).flat().join(' '),
    profile.experience.map(e => `${e.role} ${e.company} ${e.bullets.join(' ')}`).join(' '),
    profile.education.map(ed => `${ed.degree} ${ed.institution}`).join(' '),
    profile.projects.map(p => `${p.name} ${p.description} ${p.technologies.join(' ')}`).join(' '),
    profile.certifications.join(' ')
  ].join('\n').toLowerCase();

  // 1. Keyword Matching (Tier 1 & Tier 2)
  const tier1Matched = tier1.filter(kw => resumeFullText.includes(kw));
  const tier1Missing = tier1.filter(kw => !resumeFullText.includes(kw));
  const tier2Matched = tier2.filter(kw => resumeFullText.includes(kw));
  const tier2Missing = tier2.filter(kw => !resumeFullText.includes(kw));

  const keywordRatio = tier1.length > 0 ? (tier1Matched.length / tier1.length) : 1;
  const keywordScore = Math.round(keywordRatio * 85 + (tier2Matched.length / Math.max(1, tier2.length)) * 15);

  // 2. Formatting Score (Single column compliance, standard headers, contact info)
  let formattingScore = 70;
  if (profile.email && profile.email.includes('@')) formattingScore += 10;
  if (profile.phone && profile.phone.length >= 10) formattingScore += 10;
  if (profile.location) formattingScore += 5;
  if (profile.experience.length >= 1) formattingScore += 5;
  formattingScore = Math.min(100, formattingScore);

  // 3. Quantification & Metrics Score (XYZ Formula: Numbers, %, currency, scale)
  const allBullets = profile.experience.flatMap(e => e.bullets);
  const metricBullets = allBullets.filter(b => /\d+%|\$\d+|\b\d+\b/g.test(b));
  const quantificationRatio = allBullets.length > 0 ? (metricBullets.length / allBullets.length) : 0;
  const quantificationScore = Math.min(100, Math.round(quantificationRatio * 100 + 20));

  // 4. Readability & Structure Score
  let readabilityScore = 80;
  if (profile.summary && profile.summary.length >= 80 && profile.summary.length <= 400) readabilityScore += 10;
  if (allBullets.length >= 4) readabilityScore += 10;

  // 5. De-AI Score (Anti-AI Writing Audit)
  const deAiAudit = auditTextForAiTells(resumeFullText);
  const deAiScore = deAiAudit.score;

  // Composite Weighted Overall ATS Score
  const overallScore = Math.round(
    keywordScore * 0.40 +
    quantificationScore * 0.20 +
    deAiScore * 0.20 +
    formattingScore * 0.10 +
    readabilityScore * 0.10
  );

  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const recommendations: string[] = [];

  if (tier1Matched.length >= 3) {
    strengths.push(`Strong core keyword alignment with ${tier1Matched.slice(0, 4).join(', ')}.`);
  }
  if (quantificationScore >= 75) {
    strengths.push('Excellent metric quantification across work experience bullets.');
  }
  if (deAiScore >= 85) {
    strengths.push('Clean human voice with minimal generic AI phrases.');
  }

  if (tier1Missing.length > 0) {
    weaknesses.push(`Missing high-priority keywords from Job Description: ${tier1Missing.slice(0, 4).join(', ')}.`);
    recommendations.push(`Embed missing keywords (${tier1Missing.slice(0, 3).join(', ')}) naturally into your technical skills and experience bullets.`);
  }
  if (quantificationScore < 65) {
    weaknesses.push('Several experience bullets lack concrete metrics or measurable business outcomes.');
    recommendations.push('Apply Google\'s XYZ formula: Accomplished [X], as measured by [Y], by doing [Z].');
  }
  if (deAiScore < 80) {
    weaknesses.push(`Detected ${deAiAudit.flags.length} generic AI clichés that flag ATS/recruiter filters.`);
    recommendations.push(`Replace flagged words like "${deAiAudit.flags[0]?.phrase || 'spearheaded'}" with direct human action verbs.`);
  }

  return {
    overallScore,
    formattingScore,
    keywordScore,
    quantificationScore,
    readabilityScore,
    deAiScore,
    tier1Matched,
    tier1Missing,
    tier2Matched,
    tier2Missing,
    deAiFlaggedPhrases: deAiAudit.flags,
    strengths,
    weaknesses,
    recommendations
  };
}

export function matchJobSkillsDeterministic(
  profile: CandidateProfile,
  jobSkills: string[],
  jobText = '',
  uploadedResumeText = ''
): { matchPercent: number; matchedSkills: string[]; missingSkills: string[] } {
  const candidateCorpus = [
    profile.headline,
    profile.summary,
    ...Object.values(profile.skills).flat(),
    ...profile.experience.flatMap((e) => [e.role, e.company, ...e.bullets]),
    ...profile.projects.flatMap((p) => [p.name, p.description, ...p.technologies]),
    uploadedResumeText
  ]
    .join(' ')
    .toLowerCase();

  const normalizedTargets = Array.from(
    new Set(
      [
        ...jobSkills,
        ...COMMON_TIER1_TECH_KEYWORDS.filter((kw) => jobText.toLowerCase().includes(kw))
      ]
        .map((s) => s.trim())
        .filter((s) => s.length > 1)
    )
  );

  if (normalizedTargets.length === 0) {
    return { matchPercent: 78, matchedSkills: ['Python', 'SQL', 'REST APIs'], missingSkills: [] };
  }

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const skill of normalizedTargets) {
    const token = skill.toLowerCase();
    if (candidateCorpus.includes(token)) {
      matchedSkills.push(skill);
    } else {
      missingSkills.push(skill);
    }
  }

  const ratio = matchedSkills.length / normalizedTargets.length;
  const matchPercent = Math.min(98, Math.max(35, Math.round(45 + ratio * 53)));

  return { matchPercent, matchedSkills, missingSkills };
}
