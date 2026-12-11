import React, { useState } from 'react';
import {
  Home,
  FileText,
  User,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Briefcase,
  PenLine,
  Send,
  Headphones,
  Mail,
  Settings,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  openSecurityModal: () => void;
  gettingStartedPercent: number;
}

export const NextHireLogoMark: React.FC = () => (
  <div className="flex items-center gap-2.5 select-none">
    <svg className="w-7 h-5 shrink-0" viewBox="0 0 82 50" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="6" y="2" width="52" height="9" rx="2.5" fill="#0a3b42" />
      <rect x="24" y="14" width="52" height="9" rx="2.5" fill="#0a3b42" opacity="0.88" />
      <rect x="2" y="26" width="54" height="9" rx="2.5" fill="#0a3b42" opacity="0.92" />
      <rect x="22" y="38" width="54" height="9" rx="2.5" fill="#0a3b42" />
    </svg>
    <span className="text-[18px] font-serif font-semibold tracking-[0.04em] text-[#0a3b42]">
      TALENTPULSE
    </span>
  </div>
);

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  openSecurityModal,
  gettingStartedPercent
}) => {
  const [optimizerOpen, setOptimizerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const navBtnClass = (isActive: boolean) =>
    `w-full flex items-center justify-between px-3.5 py-2.5 rounded-full text-[13.5px] font-medium transition-all ${
      isActive
        ? 'bg-[#eaeded] text-[#0a1217]'
        : 'text-[#3c4d52] hover:text-[#0a1217] hover:bg-[#f4f6f6]'
    }`;

  return (
    <aside
      className={`${
        collapsed ? 'w-[76px]' : 'w-[250px]'
      } bg-white border-r border-[#e3e7e7] flex flex-col shrink-0 no-print transition-all duration-200 h-full`}
    >
      {/* Brand Header */}
      <div className="px-4 py-4 flex items-center justify-between shrink-0">
        {!collapsed && <NextHireLogoMark />}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? 'Open sidebar' : 'Close sidebar'}
          aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
          className="p-1.5 rounded-lg text-[#5b6b70] hover:text-[#0a1217] hover:bg-[#f4f6f6] transition-colors"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* Scrollable Navigation */}
      <nav className="px-3 space-y-0.5 flex-1 min-h-0 overflow-y-auto pb-4">
        <button type="button" onClick={() => setActiveTab('home')} className={navBtnClass(activeTab === 'home')}>
          <span className="flex items-center gap-3">
            <Home className="w-4 h-4 shrink-0 text-[#5b6b70]" />
            {!collapsed && <span>Home</span>}
          </span>
        </button>

        <button type="button" onClick={() => setActiveTab('resume')} className={navBtnClass(activeTab === 'resume')}>
          <span className="flex items-center gap-2.5">
            <FileText className="w-4 h-4 shrink-0 text-[#5b6b70]" />
            {!collapsed && <span>Resume Builder</span>}
            {!collapsed && (
              <span className="text-[11px] font-medium text-[#0a1217] bg-[#f4f6f6] border border-[#e3e7e7] px-1.5 py-0.5 rounded-md">
                Free
              </span>
            )}
          </span>
        </button>

        <button type="button" onClick={() => setActiveTab('profile')} className={navBtnClass(activeTab === 'profile')}>
          <span className="flex items-center gap-3">
            <User className="w-4 h-4 shrink-0 text-[#5b6b70]" />
            {!collapsed && <span>Profile</span>}
          </span>
        </button>

        {/* Job Portal Optimizer Group */}
        <div className="pt-0.5">
          <button
            type="button"
            onClick={() => (collapsed ? setActiveTab('linkedin') : setOptimizerOpen(!optimizerOpen))}
            className={navBtnClass(activeTab === 'naukri' || activeTab === 'linkedin')}
          >
            <span className="flex items-center gap-3">
              <Sparkles className="w-4 h-4 shrink-0 text-[#5b6b70]" />
              {!collapsed && <span>Job Portal Optimizer</span>}
            </span>
            {!collapsed && (
              optimizerOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#5b6b70]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#5b6b70]" />
              )
            )}
          </button>

          {!collapsed && optimizerOpen && (
            <div className="pl-5 mt-0.5 space-y-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('naukri')}
                className={navBtnClass(activeTab === 'naukri')}
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#0f766e]" />
                  <span>Naukri Suggestions</span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('linkedin')}
                className={navBtnClass(activeTab === 'linkedin')}
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#1e4f8a]" />
                  <span>LinkedIn Suggestions</span>
                </span>
              </button>
            </div>
          )}
        </div>

        <button type="button" onClick={() => setActiveTab('tracker')} className={navBtnClass(activeTab === 'tracker')}>
          <span className="flex items-center gap-3">
            <Briefcase className="w-4 h-4 shrink-0 text-[#5b6b70]" />
            {!collapsed && <span>Job Tracker</span>}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('cover-letter')}
          className={navBtnClass(activeTab === 'cover-letter')}
        >
          <span className="flex items-center gap-3">
            <PenLine className="w-4 h-4 shrink-0 text-[#5b6b70]" />
            {!collapsed && <span>Cover Letter</span>}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('auto-apply')}
          className={navBtnClass(activeTab === 'auto-apply')}
        >
          <span className="flex items-center gap-3">
            <Send className="w-4 h-4 shrink-0 text-[#5b6b70]" />
            {!collapsed && <span>Auto Apply</span>}
          </span>
        </button>

        {!collapsed && (
          <div className="px-3.5 pt-3 pb-1 text-[11px] font-medium text-[#5b6b70]">
            Pro Plan
          </div>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('ai-interview-coach')}
          className={navBtnClass(activeTab === 'ai-interview-coach')}
        >
          <span className="flex items-center gap-3">
            <Headphones className="w-4 h-4 shrink-0 text-[#5b6b70]" />
            {!collapsed && <span>AI Interview Coach</span>}
          </span>
        </button>

        {!collapsed && (
          <div className="px-3.5 pt-3 pb-1 text-[11px] font-medium text-[#5b6b70]">
            Max Plan
          </div>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('ai-outreach')}
          className={navBtnClass(activeTab === 'ai-outreach')}
        >
          <span className="flex items-center gap-3">
            <Mail className="w-4 h-4 shrink-0 text-[#5b6b70]" />
            {!collapsed && <span>Recruiter Email Agent</span>}
          </span>
        </button>
      </nav>

      {/* Bottom Getting Started Card + Settings */}
      <div className="p-3 border-t border-[#eef1f1] space-y-2 shrink-0 bg-white">
        {!collapsed && (
          <div className="nh-getting-started-gradient rounded-[20px] p-3.5 border border-[#e3e7e7]/80 space-y-2.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="font-medium text-[#0a1217]">Getting Started</span>
              <span className="text-[#5b6b70] font-medium">{gettingStartedPercent}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1a3338] transition-all duration-300"
                style={{ width: `${gettingStartedPercent}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="w-full py-2 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-[12.5px] font-medium transition-colors"
            >
              {gettingStartedPercent >= 100 ? 'All Systems Active' : 'Connect AI & GitHub DB'}
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex-1 flex items-center justify-between px-3 py-2 rounded-full text-[13px] font-medium transition-colors ${
              activeTab === 'settings'
                ? 'bg-[#eaeded] text-[#0a1217]'
                : 'text-[#3c4d52] hover:bg-[#f4f6f6] hover:text-[#0a1217]'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Settings className="w-4 h-4 text-[#5b6b70]" />
              {!collapsed && <span>Settings</span>}
            </span>
            {!collapsed && <span className="text-[#5b6b70]">...</span>}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={openSecurityModal}
              title="OWASP Security Audit"
              aria-label="OWASP Security Audit"
              className="p-2 rounded-full text-[#047857] hover:bg-[#e3f6ec] transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
