import type { OutreachDraft } from '../types';
import { callGeminiApi } from './geminiClient';
import { sanitizeAiText } from './deAiAuditor';

export function generateColdOutreach(params: {
  candidateName: string;
  candidateTitle: string;
  candidateExperienceSummary: string;
  targetCompany: string;
  targetRole: string;
  recipientName: string;
  recipientDesignation: string;
  keyMetricOrAchievement: string;
  framework: 'Direct Value Hook' | 'Problem-Solving / Telematics' | 'Concise InMail (<300 Chars)' | 'WhatsApp Quick Note' | 'Follow-up Reminder';
}): OutreachDraft {
  const {
    candidateName,
    candidateTitle,
    candidateExperienceSummary,
    targetCompany,
    targetRole,
    recipientName,
    recipientDesignation,
    keyMetricOrAchievement,
    framework
  } = params;

  const cleanRecipient = recipientName?.trim() || 'Hiring Lead';

  if (framework === 'Concise InMail (<300 Chars)') {
    // LinkedIn connection invite note max is 300 chars. Ensure complete sentences under 295 chars.
    const trimmedMetric = keyMetricOrAchievement.length > 50 ? keyMetricOrAchievement.slice(0, 47) + '...' : keyMetricOrAchievement;
    let body = `Hi ${cleanRecipient}, saw ${targetCompany}'s ${targetRole} role. I build full-stack web apps and automation pipelines (${trimmedMetric}). Open to connecting if reviewing profiles? Thanks! - ${candidateName}`;
    
    if (body.length > 295) {
      body = `Hi ${cleanRecipient}, saw ${targetCompany}'s ${targetRole} role. I build full-stack web apps & automation pipelines. Open to connecting if reviewing profiles? Thanks! - ${candidateName}`;
    }
    if (body.length > 295) {
      body = `Hi ${cleanRecipient}, saw ${targetCompany}'s ${targetRole} opening. I build Python/SQL pipelines. Would love to connect and share my resume. - ${candidateName}`;
    }

    return {
      id: Math.random().toString(36).substring(2, 9),
      type: 'LinkedIn Note',
      subject: `Connecting regarding ${targetRole}`,
      body,
      targetCompany,
      targetRole,
      recipientName: cleanRecipient,
      recipientDesignation,
      charCount: body.length,
      framework
    };
  }

  if (framework === 'WhatsApp Quick Note') {
    const body = `Hello ${cleanRecipient} sir/ma'am, I am ${candidateName}, working as ${candidateTitle}. I saw your recruitment post for the ${targetRole} opening at ${targetCompany}. I specialize in ${candidateExperienceSummary} and recently ${keyMetricOrAchievement}. Could you please share the direct email or assessment link to share my resume? Thank you, ${candidateName}.`;
    return {
      id: Math.random().toString(36).substring(2, 9),
      type: 'WhatsApp DM',
      subject: undefined,
      body,
      targetCompany,
      targetRole,
      recipientName: cleanRecipient,
      recipientDesignation,
      charCount: body.length,
      framework,
      source: 'local'
    };
  }

  if (framework === 'Follow-up Reminder') {
    const body = `Hi ${cleanRecipient}, following up briefly on my note regarding the ${targetRole} opening at ${targetCompany}. I work on ${candidateExperienceSummary} (${keyMetricOrAchievement}). Happy to share my single-column resume whenever convenient. Thanks, ${candidateName}.`;
    return {
      id: Math.random().toString(36).substring(2, 9),
      type: 'Follow-up Reminder',
      subject: `Following up: ${targetRole} at ${targetCompany} - ${candidateName}`,
      body,
      targetCompany,
      targetRole,
      recipientName: cleanRecipient,
      recipientDesignation,
      charCount: body.length,
      framework,
      source: 'local'
    };
  }

  if (framework === 'Problem-Solving / Telematics') {
    const subject = `${candidateTitle} for ${targetCompany} - ${targetRole}`;
    const body = `Hi ${cleanRecipient},

I noticed ${targetCompany} is expanding its technical team for ${targetRole}. 

In my current work as ${candidateTitle}, I focus on ${candidateExperienceSummary}. Recently, I engineered automated pipelines that ${keyMetricOrAchievement}.

Given ${targetCompany}'s technical focus, I wanted to reach out directly rather than letting a generic portal application get buried. 

I have attached my single-column ATS resume. Are you available for a brief 10-minute introductory conversation this week?

Best regards,
${candidateName}
Phone: 
LinkedIn: linkedin.com/in/mohit-kumar-353b03405/`;

    return {
      id: Math.random().toString(36).substring(2, 9),
      type: 'Cold Email',
      subject,
      body,
      targetCompany,
      targetRole,
      recipientName: cleanRecipient,
      recipientDesignation,
      charCount: body.length,
      framework
    };
  }

  // Default: Direct Value Hook
  const subject = `Application / Inquiry: ${targetRole} - ${candidateName}`;
  const body = `Dear ${cleanRecipient},

I recently reviewed the ${targetRole} vacancy at ${targetCompany} and wanted to reach out directly.

I am an engineer with hands-on production experience in ${candidateExperienceSummary}. A snapshot of what I bring:
• Technical Execution: Built and deployed data systems with direct API integrations.
• Real Impact: ${keyMetricOrAchievement}.
• Operational Readiness: Comfortable with immediate notice and production ownership.

I would welcome the opportunity to discuss how my background aligns with your team's immediate milestones. Please find my portfolio and resume linked below.

Thank you for your time and consideration.

Sincerely,
${candidateName}
Email: mohithardu0001@gmail.com
Phone: `;

  return {
    id: Math.random().toString(36).substring(2, 9),
    type: 'Cold Email',
    subject,
    body,
    targetCompany,
    targetRole,
    recipientName: cleanRecipient,
    recipientDesignation,
    charCount: body.length,
    framework,
    source: 'local'
  };
}

export async function generateOutreachWithAi(params: {
  candidateName: string;
  candidateTitle: string;
  candidateExperienceSummary: string;
  targetCompany: string;
  targetRole: string;
  recipientName: string;
  recipientDesignation: string;
  keyMetricOrAchievement: string;
  framework: 'Direct Value Hook' | 'Problem-Solving / Telematics' | 'Concise InMail (<300 Chars)' | 'WhatsApp Quick Note' | 'Follow-up Reminder';
  geminiKey?: string;
  forceRegenerate?: boolean;
}): Promise<OutreachDraft> {
  const baseline = generateColdOutreach(params);
  if (!params.geminiKey?.trim()) {
    return baseline;
  }

  const maxCharsRule =
    params.framework === 'Concise InMail (<300 Chars)'
      ? 'STRICT LIMIT: Body must be under 285 characters total (complete sentences).'
      : params.framework === 'WhatsApp Quick Note'
      ? 'Keep it concise (under 450 characters), respectful Indian plain English.'
      : 'Keep under 150 words, direct factual sentences, zero filler.';

  const prompt = [
    `Write a ${params.framework} message for ${params.candidateName} (${params.candidateTitle}) to ${params.recipientName} (${params.recipientDesignation}) at ${params.targetCompany} for role "${params.targetRole}".`,
    `Verified facts only: ${params.candidateExperienceSummary}. Key achievement: ${params.keyMetricOrAchievement}.`,
    `STRICT /no_ai_writing (WP:AISIGNS) RULES: Plain Indian professional English. Short direct sentences. ZERO banned words (no spearheaded, leveraged, orchestrated, fostered, delve, pivotal, crucial, tapestry, testament to, cutting-edge, seamless, results-driven, passionate about, "not only... but also", or em-dashes).`,
    maxCharsRule,
    params.framework !== 'WhatsApp Quick Note'
      ? 'Return valid JSON with {"subject": string, "body": string}.'
      : 'Return valid JSON with {"body": string}.'
  ].join('\n');

  const res = await callGeminiApi(prompt, {
    namespace: 'recruiter_outreach',
    apiKey: params.geminiKey,
    forceRegenerate: params.forceRegenerate,
    jsonMode: true,
    temperature: 0.25
  });

  if (res.isLiveAi && res.text) {
    try {
      const parsed = JSON.parse(res.text) as { subject?: string; body?: string };
      if (parsed.body) {
        const sanitizedBody = sanitizeAiText(parsed.body);
        const sanitizedSubject = sanitizeAiText(parsed.subject || baseline.subject || '');
        const finalBody =
          params.framework === 'Concise InMail (<300 Chars)'
            ? sanitizedBody.slice(0, 295)
            : sanitizedBody;
        return {
          ...baseline,
          subject: sanitizedSubject || baseline.subject,
          body: finalBody,
          charCount: finalBody.length,
          source: res.fromCache ? 'cache' : 'gemini'
        };
      }
    } catch {
      // keep deterministic baseline if JSON parse fails
    }
  }

  return {
    ...baseline,
    subject: baseline.subject ? sanitizeAiText(baseline.subject) : baseline.subject,
    body: sanitizeAiText(baseline.body)
  };
}
