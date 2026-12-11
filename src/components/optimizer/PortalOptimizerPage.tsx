import React, { useState, useEffect } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  Check,
  RefreshCw,
  Sparkles,
  Zap,
  Upload,
  Chrome
} from 'lucide-react';
import type { CandidateProfile, PortalOptimizationResult } from '../../types';
import { optimizePortalProfile } from '../../lib/portalOptimizer';

interface PortalOptimizerPageProps {
  portal: 'linkedin' | 'naukri';
  profile: CandidateProfile;
  setProfile: React.Dispatch<React.SetStateAction<CandidateProfile>>;
  geminiKey: string;
}

export const PortalOptimizerPage: React.FC<PortalOptimizerPageProps> = ({
  portal,
  profile,
  setProfile,
  geminiKey
}) => {
  const isNaukri = portal === 'naukri';
  const [targetRole, setTargetRole] = useState('Data Analyst / Python Automation Engineer');
  const [currentHeadline, setCurrentHeadline] = useState(
    isNaukri
      ? 'Software Engineer looking for Python & Data roles'
      : profile.headline
  );
  const [currentSummary, setCurrentSummary] = useState(profile.summary);
  const [currentSkillsText, setCurrentSkillsText] = useState(
    [...profile.skills.languages, ...profile.skills.databases].slice(0, 5).join(', ')
  );
  const [pasteImportOpen, setPasteImportOpen] = useState(false);
  const [rawDomPaste, setRawDomPaste] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [result, setResult] = useState<PortalOptimizationResult | null>(null);

  // Listen for Extension / Bookmarklet postMessage bridge (matching NextHire architecture)
  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin) return;
      const payload = ev.data as {
        type?: string;
        portal?: string;
        headline?: string;
        summary?: string;
        skills?: string[];
      };
      if (payload?.type === 'NEXTHIRE_EXT_PROFILE_SYNC' && (!payload.portal || payload.portal === portal)) {
        if (payload.headline) setCurrentHeadline(payload.headline);
        if (payload.summary) setCurrentSummary(payload.summary);
        if (Array.isArray(payload.skills)) setCurrentSkillsText(payload.skills.join(', '));
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [portal]);

  const runOptimization = async (forceRegenerate = false) => {
    setLoading(true);
    const currentSkills = currentSkillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const opt = await optimizePortalProfile({
      portal,
      profile,
      currentHeadline,
      currentSummary,
      currentSkills,
      targetRole,
      geminiKey,
      forceRegenerate
    });
    setResult(opt);
    setLoading(false);
  };

  // Run initial cached deterministic preview on mount/portal switch (0 AI calls)
  useEffect(() => {
    runOptimization(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portal]);

  const handleImportRawProfile = () => {
    const lines = rawDomPaste
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length > 0) {
      setCurrentHeadline(lines[0].slice(0, 200));
      if (lines.length > 1) {
        setCurrentSummary(lines.slice(1).join(' ').slice(0, 900));
      }
    }
    setPasteImportOpen(false);
    setRawDomPaste('');
  };

  const handleCopy = (field: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleApplyToMasterProfile = () => {
    if (!result) return;
    setProfile((prev) => ({
      ...prev,
      headline: result.afterHeadline,
      summary: result.afterSummary,
      skills: {
        ...prev.skills,
        tools: Array.from(new Set([...prev.skills.tools, ...result.afterSkills])).slice(0, 10)
      }
    }));
    setCopiedField('applied');
    setTimeout(() => setCopiedField(null), 2000);
  };

  const portalLabel = isNaukri ? 'Naukri' : 'LinkedIn';

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-12">
      {/* Top Hero Header matching NextHire /profile/linkedin & /profile/naukri */}
      <section className="text-center space-y-4 pt-2">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#f4f6f6] border border-[#e3e7e7] text-xs font-semibold text-[#1a3338]">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isNaukri ? 'bg-[#3b6fe0]' : 'bg-[#0077b5]'
            }`}
          />
          <span>{portalLabel} Optimizer</span>
        </div>

        <h1 className="text-[30px] sm:text-[38px] font-semibold tracking-[-0.03em] text-[#1a3338]">
          Get found by more recruiters on {portalLabel}
        </h1>
        <p className="max-w-2xl mx-auto text-[14.5px] text-[#5b6b70] leading-relaxed">
          Sync your {portalLabel} profile with our extension bridge or paste your current headline & summary.{' '}
          {geminiKey ? 'Gemini AI' : 'Our scorer'} scores it, shows what recruiters see, and rewrites a stronger headline, summary and skills with response caching.
        </p>

        {/* Controls Card */}
        <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-[#e3e7e7] p-5 text-left space-y-4 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Target Role</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217] focus:outline-none focus:border-[#1a3338]"
              />
            </div>
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Current {portalLabel} Headline</label>
              <input
                type="text"
                value={currentHeadline}
                onChange={(e) => setCurrentHeadline(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217] focus:outline-none focus:border-[#1a3338]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Current About / Summary</label>
              <textarea
                rows={2}
                value={currentSummary}
                onChange={(e) => setCurrentSummary(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217] focus:outline-none focus:border-[#1a3338]"
              />
            </div>
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Current Listed Skills (comma separated)</label>
              <textarea
                rows={2}
                value={currentSkillsText}
                onChange={(e) => setCurrentSkillsText(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217] focus:outline-none focus:border-[#1a3338]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPasteImportOpen(!pasteImportOpen)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f4f6f6] hover:bg-[#eaeded] border border-[#e3e7e7] text-xs font-medium text-[#1a3338]"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Paste {portalLabel} DOM / Text</span>
              </button>

              {result && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#eef1f1] text-[11px] font-mono text-[#3c4d52]">
                  {result.source === 'cache' ? (
                    <>
                      <Zap className="w-3 h-3 text-[#0f766e]" /> Cached (0 AI tokens)
                    </>
                  ) : result.source === 'gemini' ? (
                    <>
                      <Sparkles className="w-3 h-3 text-[#1e4f8a]" /> Gemini AI Live
                    </>
                  ) : (
                    'Deterministic Scorer'
                  )}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => runOptimization(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#e3e7e7] bg-white hover:bg-[#f4f6f6] text-xs font-medium text-[#1a3338]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Force Regenerate</span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => runOptimization(false)}
                className="flex items-center gap-2 px-5 py-2 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-xs font-medium transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0fddcc]" />
                <span>Optimize my {portalLabel} profile</span>
              </button>
            </div>
          </div>

          {pasteImportOpen && (
            <div className="p-3 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7] space-y-2 text-xs">
              <div className="flex items-center gap-1.5 font-medium text-[#1a3338]">
                <Chrome className="w-3.5 h-3.5" />
                <span>Paste copied headline (Line 1) & summary (Lines 2+) from your open {portalLabel} tab:</span>
              </div>
              <textarea
                rows={3}
                value={rawDomPaste}
                onChange={(e) => setRawDomPaste(e.target.value)}
                placeholder={`Line 1: Your ${portalLabel} Headline\nLines 2+: Your About / Profile Summary`}
                className="w-full rounded-lg border border-[#e3e7e7] bg-white p-2 text-[#0a1217]"
              />
              <button
                type="button"
                onClick={handleImportRawProfile}
                className="px-3.5 py-1.5 rounded-full bg-[#1a3338] text-white font-medium"
              >
                Apply Imported Profile
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Before / After Recruiter View matching NextHire exact #f3effa container */}
      {result && (
        <section className="space-y-4">
          <div className="text-center space-y-1">
            <h2 className="text-[24px] sm:text-[28px] font-medium tracking-[-0.03em] text-[#1a3338]">
              What a recruiter sees, before and after
            </h2>
            <p className="text-[13.5px] text-[#8a979b]">
              Built from your live {portalLabel} profile against recruiter keyword benchmarks.
            </p>
          </div>

          <div className="rounded-[32px] bg-[#f3effa] p-5 sm:p-8 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-stretch gap-4 sm:gap-6">
            {/* BEFORE Card */}
            <div className="bg-white rounded-[24px] p-6 border border-[#e3e7e7] flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#eef1f1] text-[#5b6b70] font-semibold text-xs flex items-center justify-center">
                      You
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#5b6b70]">Before</div>
                      <div className="text-[11.5px] text-[#8a979b]">{profile.location}</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#fde8b8] text-[#6b4309] text-xs font-semibold font-mono">
                    {result.scoreBefore}% Match
                  </span>
                </div>

                <div className="text-[16px] font-medium text-[#5b6b70] leading-snug">
                  {result.beforeHeadline}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {result.beforeSkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2.5 py-1 rounded-full bg-[#f4f6f6] text-[#5b6b70] text-xs"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#eef1f1] space-y-2 text-xs text-[#8a979b]">
                {result.missingKeywords.length > 0 ? (
                  <div>
                    <span className="font-medium text-[#8a1c13]">Missing keywords: </span>
                    {result.missingKeywords.slice(0, 5).join(', ')}
                  </div>
                ) : (
                  <div>Good baseline keywords</div>
                )}
              </div>
            </div>

            {/* Arrow Divider */}
            <div className="flex items-center justify-center">
              <div className="w-10 h-10 rounded-full bg-white shadow-sm border border-[#e3e7e7] flex items-center justify-center text-[#1a3338]">
                <ArrowRight className="w-4 h-4" />
              </div>
            </div>

            {/* AFTER Card */}
            <div className="bg-white rounded-[24px] p-6 border-2 border-[#0fddcc] shadow-sm flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#1a3338] text-white font-semibold text-xs flex items-center justify-center">
                      You
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[#0f766e]">After</div>
                      <div className="text-[11.5px] text-[#5b6b70]">{profile.location}</div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-[#d3f3df] text-[#14532d] text-xs font-semibold font-mono">
                    {result.scoreAfter}% Match
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#5b6b70] uppercase tracking-wider">Optimized Headline</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('headline', result.afterHeadline)}
                      className="text-[11px] text-[#0f766e] hover:underline flex items-center gap-1"
                    >
                      {copiedField === 'headline' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedField === 'headline' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <div className="text-[15.5px] font-semibold text-[#1a3338] leading-snug">
                    {result.afterHeadline}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[#5b6b70] uppercase tracking-wider">Optimized Summary</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('summary', result.afterSummary)}
                      className="text-[11px] text-[#0f766e] hover:underline flex items-center gap-1"
                    >
                      {copiedField === 'summary' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedField === 'summary' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-xs text-[#404040] leading-relaxed">{result.afterSummary}</p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {result.afterSkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2.5 py-1 rounded-full bg-[#d6f3ef] text-[#0f5c56] text-xs font-medium"
                    >
                      {sk}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[#eef1f1] space-y-2">
                {result.improvements.map((imp) => (
                  <div key={imp} className="flex items-center gap-2 text-xs text-[#0a1217]">
                    <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                    <span>{imp}</span>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleApplyToMasterProfile}
                  className="w-full mt-2 py-2 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-xs font-medium transition-colors"
                >
                  {copiedField === 'applied' ? '✓ Applied to Master Profile!' : 'Sync Optimization to Master Profile'}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
