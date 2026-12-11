import React from 'react';
import { ShieldCheck, AlertCircle, Wand2, Check } from 'lucide-react';
import type { AtsScoreBreakdown } from '../../types';

interface DeAiAuditorProps {
  score: AtsScoreBreakdown;
  onAutoFix?: (phrase: string, replacement: string) => void;
}

export const DeAiAuditor: React.FC<DeAiAuditorProps> = ({ score, onAutoFix }) => {
  return (
    <div className="bg-white border border-[#e3e7e7] rounded-2xl p-5 space-y-4 shadow-sm">
      <div className="flex items-center justify-between pb-3 border-b border-[#eef1f1]">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#047857]" />
          <div>
            <h3 className="text-sm font-semibold text-[#1a3338]">
              De-AI Humanizer Audit (`WP:AISIGNS`)
            </h3>
            <p className="text-xs text-[#5b6b70]">
              Scans resume locally (0 AI tokens) for 26 prohibited AI writing cliches and trailing gerunds.
            </p>
          </div>
        </div>

        <span
          className={`text-xs font-mono px-2.5 py-0.5 rounded-full font-semibold ${
            score.deAiScore >= 95
              ? 'bg-[#d3f3df] text-[#14532d]'
              : 'bg-[#fde8b8] text-[#6b4309]'
          }`}
        >
          Score: {score.deAiScore}% Human
        </span>
      </div>

      {score.deAiFlaggedPhrases.length === 0 ? (
        <div className="p-3.5 rounded-xl bg-[#e3f6ec] border border-[#d3f3df] flex items-center gap-3">
          <Check className="w-4 h-4 text-[#14532d] shrink-0" />
          <div className="text-xs text-[#14532d]">
            <strong className="block font-semibold">100% Verified Authentic Human Voice</strong>
            No generic ChatGPT tropes (*pivotal, crucial, spearheaded, tapestry, leveraged*) detected.
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-[#8a1c13] flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Detected Flagged Phrases ({score.deAiFlaggedPhrases.length})</span>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {score.deAiFlaggedPhrases.map((flag, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
              >
                <div>
                  <span className="font-mono text-[#8a1c13] font-semibold bg-[#fcdcd8] px-1.5 py-0.5 rounded">
                    "{flag.phrase}"
                  </span>
                  <span className="text-[#5b6b70] mx-2">→ Replace with:</span>
                  <span className="font-mono text-[#14532d] font-medium">
                    {flag.suggestion}
                  </span>
                  <div className="text-[11px] text-[#5b6b70] mt-1">{flag.rule}</div>
                </div>

                {onAutoFix && (
                  <button
                    type="button"
                    onClick={() => onAutoFix(flag.phrase, flag.suggestion.split('/')[0].trim())}
                    className="shrink-0 flex items-center gap-1 px-3 py-1 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white font-medium text-[11px] transition-colors"
                  >
                    <Wand2 className="w-3 h-3 text-[#0fddcc]" />
                    <span>Auto-Replace</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
