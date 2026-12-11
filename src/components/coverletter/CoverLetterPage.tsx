import React, { useState } from 'react';
import { PenLine, Copy, Check, RefreshCw, Sparkles, Download, Zap } from 'lucide-react';
import type { CandidateProfile } from '../../types';
import { callGeminiApi } from '../../lib/geminiClient';
import { auditTextForAiTells, sanitizeAiText } from '../../lib/deAiAuditor';

interface CoverLetterPageProps {
  profile: CandidateProfile;
  geminiKey: string;
}

export const CoverLetterPage: React.FC<CoverLetterPageProps> = ({ profile, geminiKey }) => {
  const [company, setCompany] = useState('Daice Labs');
  const [role, setRole] = useState('Data Analyst / Python Automation');
  const [jdText, setJdText] = useState('');
  const [letterText, setLetterText] = useState('');
  const [meta, setMeta] = useState<{ fromCache: boolean; modelUsed: string; humanScore: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const buildDeterministicLetter = () => {
    const firstExp = profile.experience[0];
    const metricBullet = firstExp?.bullets[0] || 'Built full-stack task management and billing systems with PostgreSQL and MySQL.';
    const secondBullet = firstExp?.bullets[1] || 'Integrated microservice REST APIs to automate operational reporting.';

    return `Dear Hiring Team at ${company || 'Hiring Team'},

I am writing to apply for the ${role || 'Engineering'} position. Over my tenure at ${firstExp?.company || 'Your Organization'}, I have focused on building reliable Python data pipelines, SQL database workflows, and production REST integrations.

Two examples directly relevant to your team:
- ${metricBullet}
- ${secondBullet}

I also bring verified training through ${profile.certifications[0] || 'BCA Computer Applications Projects'} and hands-on experience shipping TypeScript/Next.js and PostgreSQL applications. I am available to join promptly and would welcome a brief conversation regarding how I can contribute to ${company || 'your engineering team'}.

Sincerely,
${profile.fullName}
${profile.email} | ${profile.phone}
${profile.linkedin}`;
  };

  const generateLetter = async (forceRegenerate = false) => {
    if (!jdText.trim() && !role.trim()) return;
    setLoading(true);

    if (geminiKey.trim()) {
      const prompt = [
        `Write a concise, plain-English cover letter (170-220 words) for ${profile.fullName} applying for "${role}" at "${company}".`,
        `JOB DESCRIPTION: ${jdText || role}`,
        `LOCKED VERIFIED FACTS ONLY (do not alter companies, roles, or dates): Headline=${profile.headline}. Experience=${profile.experience.map((e) => `${e.role} at ${e.company} (${e.startDate}-${e.endDate}): ${e.bullets.join('; ')}`).join(' | ')}. Education=${profile.education.map((ed) => `${ed.degree} - ${ed.institution}`).join('; ')}. Projects=${profile.projects.slice(0, 4).map((p) => `${p.name} (${p.technologies.join(', ')})`).join('; ')}. Certs=${profile.certifications.join('; ')}. Contact=${profile.email}, ${profile.phone}.`,
        `Rules: Enforce /no_ai_writing (WP:AISIGNS). Plain human Indian professional English. Highlight ONLY skills and GitHub projects relevant to the Job Description. Zero AI buzzwords (no spearheaded, leveraged, orchestrated, fostered, delve, pivotal, crucial, tapestry, seamless, results-driven, passionate about, em-dashes). Return ONLY the cover letter text.`
      ].join('\n\n');

      const res = await callGeminiApi(prompt, {
        namespace: 'cover_letter',
        apiKey: geminiKey,
        forceRegenerate,
        temperature: 0.25
      });

      if (res.isLiveAi && res.text) {
        const cleaned = sanitizeAiText(res.text);
        const audit = auditTextForAiTells(cleaned);
        setLetterText(cleaned);
        setMeta({ fromCache: res.fromCache, modelUsed: res.modelUsed, humanScore: audit.score });
        setLoading(false);
        return;
      }
    }

    const fallback = sanitizeAiText(buildDeterministicLetter());
    const audit = auditTextForAiTells(fallback);
    setLetterText(fallback);
    setMeta({ fromCache: false, modelUsed: 'deterministic-local', humanScore: audit.score });
    setLoading(false);
  };

  const handleCopy = () => {
    if (!letterText) return;
    navigator.clipboard.writeText(letterText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTxt = () => {
    if (!letterText) return;
    const blob = new Blob([letterText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Cover_Letter_${company.replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-12">
      {/* Top Hero Header matching NextHire /cover-letter */}
      <section className="nh-hero-gradient rounded-[28px] p-6 sm:p-10 space-y-6 border border-[#e3e7e7]/60">
        <div className="max-w-2xl mx-auto text-center space-y-2.5">
          <h1 className="text-[30px] sm:text-[38px] font-semibold tracking-[-0.03em] text-[#1a3338]">
            A cover letter for this exact job
          </h1>
          <p className="text-[14.5px] text-[#5b6b70]">
            Paste the job description. We match it with your verified resume metrics and write a direct, zero-fluff letter in seconds.
          </p>
        </div>

        <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-4 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Company Name</label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217] focus:outline-none focus:border-[#1a3338]"
              />
            </div>
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Role Title</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217] focus:outline-none focus:border-[#1a3338]"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="text-[#5b6b70] font-medium block mb-1">Job description</label>
            <textarea
              rows={4}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full job description here..."
              className="w-full rounded-xl border border-[#e3e7e7] bg-[#f4f6f6]/40 p-3 text-[#0a1217] placeholder:text-[#8a979b] focus:outline-none focus:border-[#1a3338]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[#5b6b70]">
              {geminiKey ? 'Powered by Gemini AI + Response Cache + WP:AISIGNS' : 'Local Verified Template Mode (Add Gemini key in Settings for AI customization)'}
            </span>

            <div className="flex items-center gap-2">
              {letterText && geminiKey && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => generateLetter(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#e3e7e7] text-xs font-medium text-[#1a3338] hover:bg-[#f4f6f6]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  <span>Regenerate</span>
                </button>
              )}

              <button
                type="button"
                disabled={loading || (!jdText.trim() && !role.trim())}
                onClick={() => generateLetter(false)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1a3338] hover:bg-[#244148] disabled:bg-[#8a979b]/40 text-white text-xs font-medium transition-colors"
              >
                <PenLine className="w-3.5 h-3.5" />
                <span>{loading ? 'Writing...' : 'Write my cover letter'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Output Editor when generated */}
      {letterText && (
        <section className="bg-white rounded-2xl border border-[#e3e7e7] p-6 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#eef1f1]">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#1a3338]">Generated Cover Letter</span>
              {meta && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#e3f6ec] text-[#14532d] text-[11px] font-mono">
                  {meta.fromCache ? <Zap className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                  {meta.fromCache ? 'Cached (0 tokens)' : meta.modelUsed} · {meta.humanScore}% Human
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#e3e7e7] text-xs font-medium text-[#1a3338] hover:bg-[#f4f6f6]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .txt</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#1a3338] text-white text-xs font-medium hover:bg-[#244148]"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#0fddcc]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy letter'}</span>
              </button>
            </div>
          </div>

          <textarea
            rows={12}
            value={letterText}
            onChange={(e) => setLetterText(e.target.value)}
            className="w-full rounded-xl border border-[#e3e7e7] bg-[#f4f6f6]/30 p-4 text-[13.5px] text-[#0a1217] leading-relaxed focus:outline-none focus:border-[#1a3338]"
          />
        </section>
      )}

      {/* How it works (3 steps matching NextHire) */}
      <section className="space-y-4">
        <h2 className="text-center text-[22px] font-semibold text-[#1a3338]">How it works</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { step: 'Step 1', title: 'Add your resume', desc: 'Your verified work experience, skills, and metrics are loaded automatically from Profile.' },
            { step: 'Step 2', title: 'Paste the job', desc: 'The full description so your letter speaks directly to the requirements without generic hype.' },
            { step: 'Step 3', title: 'Get your letter', desc: 'Written in seconds, audited against WP:AISIGNS anti-AI rules, cached locally for free reuse.' }
          ].map((card) => (
            <div key={card.step} className="rounded-2xl bg-[#f4f6f6] border border-[#e3e7e7] p-5 space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0f766e]">{card.step}</span>
              <h3 className="text-[15px] font-semibold text-[#1a3338]">{card.title}</h3>
              <p className="text-[13px] text-[#5b6b70] leading-relaxed">{card.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
