import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import type { AtsScoreBreakdown } from '../../types';

interface AtsScoreCardProps {
  score: AtsScoreBreakdown;
}

export const AtsScoreCard: React.FC<AtsScoreCardProps> = ({ score }) => {
  const getBand = (val: number) => {
    if (val >= 90) return { label: 'Excellent', ring: '#047857', bg: 'bg-[#e3f6ec]', text: 'text-[#14532d]' };
    if (val >= 80) return { label: 'Strong', ring: '#047857', bg: 'bg-[#e3f6ec]', text: 'text-[#14532d]' };
    if (val >= 60) return { label: 'Needs work', ring: '#d97706', bg: 'bg-[#fde8b8]', text: 'text-[#6b4309]' };
    return { label: 'Weak', ring: '#b42318', bg: 'bg-[#fcdcd8]', text: 'text-[#8a1c13]' };
  };

  const overallBand = getBand(score.overallScore);
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.min(100, Math.max(0, score.overallScore)) / 100) * circumference;

  return (
    <div className="bg-white border border-[#e3e7e7] rounded-2xl p-6 space-y-5 shadow-sm">
      {/* Top Score Ring Banner matching NextHire ScoreRing */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#eef1f1]">
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
            <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
              <circle cx="40" cy="40" r={radius} stroke="#eef1f1" strokeWidth="7" fill="none" />
              <circle
                cx="40"
                cy="40"
                r={radius}
                stroke={overallBand.ring}
                strokeWidth="7"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <span className="absolute text-lg font-bold font-mono text-[#1a3338]">{score.overallScore}%</span>
          </div>

          <div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#5b6b70]">
              Deterministic ATS Parsing Score (0 AI Tokens)
            </span>
            <div className="flex items-center gap-2 mt-1">
              <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${overallBand.bg} ${overallBand.text}`}>
                {overallBand.label}
              </span>
              <span className="text-xs text-[#5b6b70]">
                {score.overallScore >= 85 ? 'Recruiter Ready & Pre-Qualified' : 'Apply deductions below'}
              </span>
            </div>
          </div>
        </div>

        {score.deAiScore >= 90 && (
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#e3f6ec] text-[#14532d] text-xs font-medium self-start sm:self-center">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>0% AI Slop Detected</span>
          </div>
        )}
      </div>

      {/* Sub-Metric Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'JD Keywords', val: score.keywordScore },
          { label: 'XYZ Metrics', val: score.quantificationScore },
          { label: 'De-AI Human Voice', val: score.deAiScore },
          { label: 'Single-Column ATS', val: score.formattingScore }
        ].map((m) => {
          const band = getBand(m.val);
          return (
            <div key={m.label} className="p-3.5 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7]">
              <div className="text-[11px] text-[#5b6b70] mb-0.5">{m.label}</div>
              <div className={`text-xl font-bold font-mono ${band.text}`}>{m.val}%</div>
            </div>
          );
        })}
      </div>

      {/* Tier 1 Keywords */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-semibold text-[#1a3338]">
          <span>Tier 1 JD Keyword Alignment</span>
          <span className="font-mono text-[#047857]">
            {score.tier1Matched.length}/{score.tier1Matched.length + score.tier1Missing.length} Matched
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {score.tier1Matched.map((kw, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#d3f3df] text-[#14532d]"
            >
              <CheckCircle2 className="w-3 h-3" />
              {kw}
            </span>
          ))}
          {score.tier1Missing.map((kw, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-[#fcdcd8] text-[#8a1c13]"
            >
              <XCircle className="w-3 h-3" />
              {kw} (Missing)
            </span>
          ))}
        </div>
      </div>

      {/* Strengths & Recommendations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#eef1f1]">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#14532d] flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Observed Strengths</span>
          </div>
          <ul className="text-xs text-[#404040] space-y-1 list-disc ml-4">
            {score.strengths.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#6b4309] flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Recommended Actions</span>
          </div>
          <ul className="text-xs text-[#404040] space-y-1 list-disc ml-4">
            {score.recommendations.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
