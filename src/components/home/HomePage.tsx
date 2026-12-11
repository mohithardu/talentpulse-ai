import React, { useState } from 'react';
import { ArrowUp, Mail, Send, Headphones, FileText, Sparkles, PenLine, Loader2 } from 'lucide-react';
import type { CandidateProfile } from '../../types';
import { callGeminiApi } from '../../lib/geminiClient';

interface HomePageProps {
  profile: CandidateProfile;
  geminiKey: string;
  onNavigate: (tab: string) => void;
  onSearchJobs: (query: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  profile,
  geminiKey,
  onNavigate,
  onSearchJobs
}) => {
  const [promptInput, setPromptInput] = useState('');
  const [assistantReply, setAssistantReply] = useState<{
    text: string;
    fromCache: boolean;
    modelUsed: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = promptInput.trim();
    if (!q) return;

    const lower = q.toLowerCase();
    // Instant non-AI intent routing for obvious navigation/job queries
    if (lower.includes('naukri')) {
      onNavigate('naukri');
      return;
    }
    if (lower.includes('linkedin')) {
      onNavigate('linkedin');
      return;
    }
    if (lower.includes('cover letter')) {
      onNavigate('cover-letter');
      return;
    }
    if (lower.includes('resume') || lower.includes('cv')) {
      onNavigate('resume');
      return;
    }
    if (lower.includes('job') || lower.includes('analyst') || lower.includes('python') || lower.includes('developer') || lower.includes('engineer')) {
      onSearchJobs(q);
      return;
    }

    setLoading(true);
    const res = await callGeminiApi(
      `Candidate: ${profile.fullName} (${profile.headline}). Question: "${q}". Recommend the exact TalentPulse tool (Resume Builder, Naukri Suggestions, LinkedIn Suggestions, Job Tracker, Cover Letter, Auto Apply, AI Interview Coach, or Recruiter Email Agent) and give 2-3 actionable steps based strictly on their profile.`,
      {
        namespace: 'home_assistant',
        apiKey: geminiKey,
        temperature: 0.2
      }
    );
    setAssistantReply({
      text: res.text,
      fromCache: res.fromCache,
      modelUsed: res.modelUsed
    });
    setLoading(false);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-12">
      {/* Hero Banner matching NextHire /home */}
      <section className="nh-hero-gradient rounded-[28px] px-6 py-12 sm:px-12 sm:py-16 text-center space-y-6 border border-[#e3e7e7]/60">
        <div className="max-w-2xl mx-auto space-y-3">
          <h1 className="text-[32px] sm:text-[44px] font-semibold tracking-[-0.03em] leading-[1.12] text-[#1a3338]">
            What's your biggest job search challenge?
          </h1>
          <p className="text-[14px] sm:text-[15px] text-[#5b6b70] leading-relaxed">
            Type a job title to see openings, or tell me where you're stuck and I'll point you to the right TalentPulse tool.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto relative">
          <div className="bg-white rounded-full border border-[#e3e7e7] shadow-sm pl-6 pr-2 py-2 flex items-center gap-3 focus-within:border-[#1a3338]/40">
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Search jobs, e.g. Data analyst, or ask a question"
              className="flex-1 bg-transparent text-[14px] text-[#0a1217] placeholder:text-[#8a979b] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!promptInput.trim() || loading}
              aria-label="Send"
              className="w-10 h-10 rounded-full bg-[#1a3338] hover:bg-[#244148] disabled:bg-[#8a979b]/40 text-white flex items-center justify-center transition-colors shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowUp className="w-4 h-4" />}
            </button>
          </div>
        </form>

        {assistantReply && (
          <div className="max-w-2xl mx-auto bg-white/95 rounded-2xl border border-[#e3e7e7] p-5 text-left space-y-2 shadow-sm">
            <div className="flex items-center justify-between text-[11px] font-mono text-[#0f766e]">
              <span>{assistantReply.fromCache ? '⚡ Cached Response (0 AI tokens)' : `Model: ${assistantReply.modelUsed}`}</span>
              <button
                type="button"
                onClick={() => onSearchJobs(promptInput)}
                className="underline hover:text-[#1a3338]"
              >
                Search live jobs for this →
              </button>
            </div>
            <p className="text-[13.5px] text-[#0a1217] whitespace-pre-wrap leading-relaxed">
              {assistantReply.text}
            </p>
          </div>
        )}
      </section>

      {/* Or start with a goal */}
      <section className="space-y-5">
        <h2 className="text-[18px] font-semibold text-[#1a3338] tracking-[-0.02em]">
          Or start with a goal
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <button
            type="button"
            onClick={() => onNavigate('ai-outreach')}
            className="text-left rounded-[28px] bg-[#eef3fb] hover:bg-[#e5ecf8] border border-[#dce8fb] p-6 space-y-3 transition-all group"
          >
            <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-[#1e4f8a] shadow-sm">
              <Mail className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1e4f8a]">
                Recruiter Email Agent
              </span>
              <h3 className="text-[17px] font-semibold text-[#1a3338] group-hover:underline">
                Reach recruiters directly
              </h3>
              <p className="text-[13px] text-[#525252] leading-relaxed">
                85% of jobs are filled through networking. Write to recruiters and hiring managers at the companies you want, from your own Gmail or WhatsApp.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('auto-apply')}
            className="text-left rounded-[28px] bg-[#f3effa] hover:bg-[#ebe4fa] border border-[#ebe3fb] p-6 space-y-3 transition-all group"
          >
            <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-[#5b3a99] shadow-sm">
              <Send className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5b3a99]">
                Auto Apply
              </span>
              <h3 className="text-[17px] font-semibold text-[#1a3338] group-hover:underline">
                Apply to jobs automatically
              </h3>
              <p className="text-[13px] text-[#525252] leading-relaxed">
                Jobs synced live from career sites and remote boards. Filter without AI cost, prepare saved screening answers, and track every application.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('ai-interview-coach')}
            className="text-left rounded-[28px] bg-[#e3f6ec] hover:bg-[#d3f3df] border border-[#d3f3df] p-6 space-y-3 transition-all group"
          >
            <div className="w-10 h-10 rounded-2xl bg-white flex items-center justify-center text-[#14532d] shadow-sm">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#14532d]">
                AI Interview Coach
              </span>
              <h3 className="text-[17px] font-semibold text-[#1a3338] group-hover:underline">
                Get help in live interviews
              </h3>
              <p className="text-[13px] text-[#525252] leading-relaxed">
                Practice real technical & behavioral STAR questions with Gemini AI evaluation and browser speech transcription.
              </p>
            </div>
          </button>
        </div>

        {/* More tools */}
        <div className="pt-2 space-y-3">
          <h3 className="text-[15px] font-semibold text-[#1a3338]">More tools</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => onNavigate('resume')}
              className="text-left rounded-2xl bg-white hover:bg-[#f4f6f6] border border-[#e3e7e7] p-5 flex items-start gap-3.5 transition-colors"
            >
              <FileText className="w-5 h-5 text-[#1a3338] shrink-0 mt-0.5" />
              <div>
                <div className="text-[14px] font-semibold text-[#1a3338]">Improve my resume</div>
                <p className="text-[12.5px] text-[#5b6b70] mt-0.5">Build an ATS resume that gets shortlisted.</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('linkedin')}
              className="text-left rounded-2xl bg-white hover:bg-[#f4f6f6] border border-[#e3e7e7] p-5 flex items-start gap-3.5 transition-colors"
            >
              <Sparkles className="w-5 h-5 text-[#0f766e] shrink-0 mt-0.5" />
              <div>
                <div className="text-[14px] font-semibold text-[#1a3338]">Optimise LinkedIn and Naukri</div>
                <p className="text-[12.5px] text-[#5b6b70] mt-0.5">Get found in more recruiter searches.</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('cover-letter')}
              className="text-left rounded-2xl bg-white hover:bg-[#f4f6f6] border border-[#e3e7e7] p-5 flex items-start gap-3.5 transition-colors"
            >
              <PenLine className="w-5 h-5 text-[#1a3338] shrink-0 mt-0.5" />
              <div>
                <div className="text-[14px] font-semibold text-[#1a3338]">Write a cover letter</div>
                <p className="text-[12.5px] text-[#5b6b70] mt-0.5">A letter for the exact job, in seconds.</p>
              </div>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
