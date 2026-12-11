import React from 'react';
import { Printer, Database, Sparkles, Zap, RefreshCw } from 'lucide-react';
import type { CandidateProfile } from '../../types';

interface HeaderProps {
  profile: CandidateProfile;
  activeTab: string;
  onPrintResume?: () => void;
  dbStatus: 'local' | 'github-connected' | 'syncing';
  geminiReady: boolean;
  cacheSavedCalls: number;
  onNavigate: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  profile,
  activeTab,
  onPrintResume,
  dbStatus,
  geminiReady,
  cacheSavedCalls,
  onNavigate
}) => {
  return (
    <header className="h-16 bg-white border-b border-[#eef1f1] px-6 flex items-center justify-end gap-2.5 shrink-0 no-print">
      {activeTab === 'resume' && onPrintResume && (
        <button
          type="button"
          onClick={onPrintResume}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#e3f6ec] text-[#14532d] hover:bg-[#d3f3df] text-xs font-medium transition-colors"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Download ATS PDF</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => onNavigate('settings')}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f4f6f6] border border-[#e3e7e7] text-[#3c4d52] hover:bg-[#eaeded] text-xs font-medium transition-colors"
        title="AI Response Cache Savings"
      >
        <Zap className="w-3.5 h-3.5 text-[#0f766e]" />
        <span>Cache: {cacheSavedCalls} saved</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('settings')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-medium transition-colors ${
          dbStatus === 'github-connected'
            ? 'bg-[#e3f6ec] border-[#157a47]/20 text-[#14532d]'
            : dbStatus === 'syncing'
            ? 'bg-[#fde8b8] border-[#6b4309]/20 text-[#6b4309]'
            : 'bg-white border-[#e3e7e7] text-[#3c4d52] hover:bg-[#f4f6f6]'
        }`}
      >
        {dbStatus === 'syncing' ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Database className="w-3.5 h-3.5" />
        )}
        <span>
          {dbStatus === 'github-connected'
            ? 'GitHub Private DB'
            : dbStatus === 'syncing'
            ? 'Syncing DB...'
            : 'Local DB'}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('settings')}
        className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-colors ${
          geminiReady
            ? 'bg-[#dce8fb] border-[#1e4f8a]/20 text-[#1e4f8a]'
            : 'bg-white border-[#e3e7e7] text-[#1a3338] hover:bg-[#f4f6f6]'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5" />
        <span>{geminiReady ? 'Gemini AI Active' : 'Connect Gemini AI'}</span>
      </button>

      <button
        type="button"
        onClick={() => onNavigate('profile')}
        className="flex items-center gap-2 pl-2 pr-3.5 py-1 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-xs font-medium transition-colors"
      >
        <span className="w-6 h-6 rounded-full bg-[#0fddcc] text-[#0b2a2e] flex items-center justify-center font-bold text-[11px]">
          {profile.fullName.charAt(0)}
        </span>
        <span>{profile.fullName}</span>
      </button>
    </header>
  );
};
