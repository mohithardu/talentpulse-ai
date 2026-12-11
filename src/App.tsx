import React, { useState, useEffect, useRef } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { HomePage } from './components/home/HomePage';
import { ResumePreview } from './components/resume/ResumePreview';
import { ResumeBuilder } from './components/resume/ResumeBuilder';
import { AtsScoreCard } from './components/resume/AtsScoreCard';
import { DeAiAuditor } from './components/resume/DeAiAuditor';
import { ProfilePage } from './components/profile/ProfilePage';
import { PortalOptimizerPage } from './components/optimizer/PortalOptimizerPage';
import { ApplicationCrm } from './components/tracker/ApplicationCrm';
import { CoverLetterPage } from './components/coverletter/CoverLetterPage';
import { AutoApplyPage } from './components/autoapply/AutoApplyPage';
import { MockInterviewCoach } from './components/interview/MockInterviewCoach';
import { ColdEmailGenerator } from './components/outreach/ColdEmailGenerator';
import { SettingsPanel } from './components/settings/SettingsPanel';
import { SecurityAuditModal } from './components/security/SecurityAuditModal';

import {
  loadProfile,
  saveProfile,
  loadJobs,
  saveJobs,
  loadApplications,
  saveApplications,
  loadApiKey,
  saveApiKey,
  loadGitHubDbConfig,
  saveGitHubDbConfig,
  loadGitHubPat,
  saveGitHubPat,
  loadSavedAnswers,
  saveSavedAnswers,
  loadUploadedResume,
  saveUploadedResume
} from './lib/storage';
import { calculateAtsScore } from './lib/atsEngine';
import { GitHubDatabaseAdapter, type GitHubDbConfig } from './lib/githubDatabase';
import { getCacheStats } from './lib/aiCache';
import {
  loadGmailClientId,
  saveGmailClientId,
  loadGmailSession,
  saveGmailSession,
  type GmailSession
} from './lib/gmailSync';
import type {
  CandidateProfile,
  JobTarget,
  CandidateApplication,
  SavedScreeningAnswer,
  ResumeTemplateId,
  UploadedResumeFile
} from './types';

function bootstrapCredentialsFromHash(): boolean {
  if (typeof window === 'undefined' || !window.location.hash) return false;
  const raw = window.location.hash.replace(/^#/, '');
  if (!raw.includes('=')) return false;
  const params = new URLSearchParams(raw);
  const gemini = params.get('gemini')?.trim();
  const ghpat = params.get('ghpat')?.trim();
  const gmailclient = params.get('gmailclient')?.trim();
  let updated = false;
  if (gemini) {
    saveApiKey(gemini);
    updated = true;
  }
  if (ghpat) {
    saveGitHubPat(ghpat);
    const cfg = loadGitHubDbConfig();
    saveGitHubDbConfig({ ...cfg, autoSync: true });
    updated = true;
  }
  if (gmailclient) {
    saveGmailClientId(gmailclient);
    updated = true;
  }
  if (updated) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  return updated;
}

bootstrapCredentialsFromHash();

export default function App() {
  const [profile, setProfile] = useState<CandidateProfile>(loadProfile);
  const [jobs, setJobs] = useState<JobTarget[]>(loadJobs);
  const [applications, setApplications] = useState<CandidateApplication[]>(loadApplications);
  const [savedAnswers, setSavedAnswers] = useState<SavedScreeningAnswer[]>(loadSavedAnswers);

  const [activeTab, setActiveTab] = useState<string>('home');
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [autoApplySearchQuery, setAutoApplySearchQuery] = useState('');

  // Resume Builder Template Selector & Target JD
  const [templateCategory, setTemplateCategory] = useState<'All' | 'Student' | 'Professional' | 'Executive'>('All');
  const [selectedTemplate, setSelectedTemplate] = useState<ResumeTemplateId>('classic-ats');
  const [targetJd, setTargetJd] = useState<string>(
    'Seeking Data Analyst / Python Automation Engineer. Requires hands-on experience with Python, SQL (PostgreSQL), REST APIs, telematics data pipelines, and analytics reporting.'
  );

  const [geminiKey, setGeminiKey] = useState<string>(loadApiKey);
  const [keySaved, setKeySaved] = useState(false);

  const [githubConfig, setGithubConfig] = useState<GitHubDbConfig>(loadGitHubDbConfig);
  const [githubPat, setGithubPat] = useState<string>(loadGitHubPat);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isAutoSyncing, setIsAutoSyncing] = useState(false);
  const [cacheSavedCalls, setCacheSavedCalls] = useState<number>(() => getCacheStats().savedApiCalls);
  const [gmailClientId, setGmailClientId] = useState<string>(loadGmailClientId);
  const [gmailSession, setGmailSession] = useState<GmailSession | null>(loadGmailSession);
  const [uploadedResume, setUploadedResume] = useState<UploadedResumeFile | null>(loadUploadedResume);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const handleHashConnect = () => {
      if (bootstrapCredentialsFromHash()) {
        setGeminiKey(loadApiKey());
        setGithubPat(loadGitHubPat());
        setGithubConfig(loadGitHubDbConfig());
        setGmailClientId(loadGmailClientId());
      }
    };
    window.addEventListener('hashchange', handleHashConnect);
    return () => window.removeEventListener('hashchange', handleHashConnect);
  }, []);

  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    saveJobs(jobs);
  }, [jobs]);

  useEffect(() => {
    saveApplications(applications);
  }, [applications]);

  useEffect(() => {
    saveSavedAnswers(savedAnswers);
  }, [savedAnswers]);

  useEffect(() => {
    saveGitHubDbConfig(githubConfig);
  }, [githubConfig]);

  useEffect(() => {
    saveGitHubPat(githubPat);
  }, [githubPat]);

  useEffect(() => {
    saveApiKey(geminiKey);
  }, [geminiKey]);

  useEffect(() => {
    saveGmailClientId(gmailClientId);
  }, [gmailClientId]);

  useEffect(() => {
    saveGmailSession(gmailSession);
  }, [gmailSession]);

  useEffect(() => {
    saveUploadedResume(uploadedResume);
  }, [uploadedResume]);

  // Periodically refresh cache telemetry indicator when switching tabs
  useEffect(() => {
    setCacheSavedCalls(getCacheStats().savedApiCalls);
  }, [activeTab]);

  // Debounced auto-sync to Private GitHub Repo when enabled
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (!githubConfig.autoSync || !githubPat || !githubConfig.owner || !githubConfig.repo) {
      return;
    }

    const timer = setTimeout(async () => {
      setIsAutoSyncing(true);
      const adapter = new GitHubDatabaseAdapter(githubConfig, githubPat);
      const receipt = await adapter.pushFullSnapshot({ profile, jobs, applications });
      if (receipt.ok) {
        setLastSyncedAt(receipt.timestamp);
      }
      setIsAutoSyncing(false);
    }, 1500);

    return () => clearTimeout(timer);
  }, [profile, jobs, applications, githubConfig, githubPat]);

  const atsScore = calculateAtsScore(profile, targetJd);

  const handleAutoFixDeAi = (phrase: string, replacement: string) => {
    const regex = new RegExp(`\\b${phrase}\\b`, 'gi');
    setProfile((prev) => ({
      ...prev,
      summary: prev.summary.replace(regex, replacement),
      experience: prev.experience.map((e) => ({
        ...e,
        bullets: e.bullets.map((b) => b.replace(regex, replacement))
      }))
    }));
  };

  const handleSaveApiKey = () => {
    const clean = geminiKey.trim();
    if (clean !== geminiKey) setGeminiKey(clean);
    saveApiKey(clean);
    setKeySaved(true);
    setTimeout(() => setKeySaved(false), 2000);
  };

  const handleHydrateFromDb = (bundle: {
    profile: CandidateProfile;
    jobs: JobTarget[];
    applications: CandidateApplication[];
  }) => {
    setProfile(bundle.profile);
    setJobs(bundle.jobs);
    setApplications(bundle.applications);
  };

  const dbStatus = isAutoSyncing
    ? 'syncing'
    : githubPat && githubConfig.owner && githubConfig.repo
    ? 'github-connected'
    : 'local';

  // Calculate dynamic Getting Started percentage (4 milestones = 100%)
  const gettingStartedChecks = [
    Boolean(profile.fullName && profile.experience.length > 0),
    jobs.length > 0,
    Boolean(geminiKey.trim()),
    Boolean(githubPat.trim())
  ];
  const gettingStartedPercent = Math.round(
    (gettingStartedChecks.filter(Boolean).length / gettingStartedChecks.length) * 100
  );

  const resumeTemplates: Array<{
    id: ResumeTemplateId;
    name: string;
    category: 'Student' | 'Professional' | 'Executive';
    desc: string;
  }> = [
    { id: 'classic-ats', name: 'Classic Single-Column ATS', category: 'Professional', desc: 'Clean single-column parser-safe layout' },
    { id: 'compact-pro', name: 'Professional Compact', category: 'Professional', desc: 'Compact single-column with dense spacing' },
    { id: 'modern-grad', name: 'Student Fresher', category: 'Student', desc: 'Single-column with emerald accent bar' },
    { id: 'executive-corporate', name: 'Executive Corporate', category: 'Executive', desc: 'Double-rule dividers for leadership roles' }
  ];

  const visibleTemplates =
    templateCategory === 'All'
      ? resumeTemplates
      : resumeTemplates.filter((t) => t.category === templateCategory);

  return (
    <div className="flex h-screen overflow-hidden bg-white text-[#404040] font-sans">
      {/* NextHire Left Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        openSecurityModal={() => setIsSecurityModalOpen(true)}
        gettingStartedPercent={gettingStartedPercent}
      />

      {/* Right Main Surface */}
      <div className="flex-1 flex flex-col h-full overflow-hidden bg-white">
        <Header
          profile={profile}
          activeTab={activeTab}
          onPrintResume={() => window.print()}
          dbStatus={dbStatus}
          geminiReady={Boolean(geminiKey.trim())}
          cacheSavedCalls={cacheSavedCalls}
          onNavigate={setActiveTab}
        />

        <main className="flex-1 overflow-y-auto px-6 py-6 bg-white">
          {/* 1. HOME */}
          {activeTab === 'home' && (
            <HomePage
              profile={profile}
              geminiKey={geminiKey}
              onNavigate={setActiveTab}
              onSearchJobs={(query) => {
                setAutoApplySearchQuery(query);
                setActiveTab('auto-apply');
              }}
            />
          )}

          {/* 2. RESUME BUILDER */}
          {activeTab === 'resume' && (
            <div className="max-w-7xl mx-auto space-y-6 pb-12">
              {/* NextHire /resume/builder Hero */}
              <section className="nh-hero-gradient rounded-[28px] p-6 sm:p-10 text-center space-y-4 border border-[#e3e7e7]/60 no-print">
                <h1 className="text-[30px] sm:text-[40px] font-semibold tracking-[-0.03em] text-[#1a3338]">
                  A resume that gets read
                </h1>
                <p className="text-[14.5px] text-[#5b6b70] max-w-xl mx-auto">
                  Pick a template, tailor bullets with Gemini AI, check your deterministic score ring, and download a clean ATS PDF. Free to use.
                </p>

                {/* Template Category Tabs matching NextHire */}
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {(['All', 'Student', 'Professional', 'Executive'] as const).map((cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => setTemplateCategory(cat)}
                      className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        templateCategory === cat
                          ? 'bg-[#1a3338] text-white'
                          : 'bg-white border border-[#e3e7e7] text-[#3c4d52] hover:bg-[#f4f6f6]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                {/* Template Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-left max-w-4xl mx-auto">
                  {visibleTemplates.map((tpl) => (
                    <button
                      type="button"
                      key={tpl.id}
                      onClick={() => setSelectedTemplate(tpl.id)}
                      className={`p-3.5 rounded-2xl border transition-all ${
                        selectedTemplate === tpl.id
                          ? 'bg-white border-2 border-[#059669] shadow-sm'
                          : 'bg-white/80 border-[#e3e7e7] hover:bg-white'
                      }`}
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0f766e]">
                        {tpl.category}
                      </span>
                      <div className="text-xs font-semibold text-[#1a3338] mt-0.5">{tpl.name}</div>
                      <div className="text-[11px] text-[#5b6b70] mt-0.5">{tpl.desc}</div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Target JD Box + ATS Score */}
              <div className="no-print space-y-5">
                <div className="bg-white border border-[#e3e7e7] rounded-2xl p-4 space-y-2 shadow-sm">
                  <label htmlFor="target-jd-box" className="text-xs font-semibold text-[#1a3338] block">
                    Target Job Description (Live Keyword Matching)
                  </label>
                  <textarea
                    id="target-jd-box"
                    rows={2}
                    value={targetJd}
                    onChange={(e) => setTargetJd(e.target.value)}
                    placeholder="Paste Target Job Description here..."
                    className="w-full rounded-xl border border-[#e3e7e7] bg-[#f4f6f6]/40 p-2.5 text-xs text-[#0a1217] focus:outline-none focus:border-[#1a3338]"
                  />
                </div>
                <AtsScoreCard score={atsScore} />
              </div>

              {/* Editor + Live Document Preview */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-5 no-print space-y-6">
                  <ResumeBuilder
                    profile={profile}
                    setProfile={setProfile}
                    targetJd={targetJd}
                    geminiKey={geminiKey}
                  />
                  <DeAiAuditor score={atsScore} onAutoFix={handleAutoFixDeAi} />
                </div>

                <div className="xl:col-span-7">
                  <div className="flex items-center justify-between mb-3 no-print">
                    <span className="text-xs font-semibold text-[#1a3338]">Live ATS Single-Column Document</span>
                    <span className="text-[11px] font-mono text-[#14532d] bg-[#e3f6ec] px-2.5 py-0.5 rounded-full">
                      Export-Safe Layout
                    </span>
                  </div>
                  <ResumePreview profile={profile} templateId={selectedTemplate} />
                </div>
              </div>
            </div>
          )}

          {/* 3. PROFILE */}
          {activeTab === 'profile' && (
            <ProfilePage
              profile={profile}
              setProfile={setProfile}
              onNavigate={setActiveTab}
              uploadedResume={uploadedResume}
              setUploadedResume={setUploadedResume}
            />
          )}

          {/* 4. NAUKRI SUGGESTIONS */}
          {activeTab === 'naukri' && (
            <PortalOptimizerPage
              portal="naukri"
              profile={profile}
              setProfile={setProfile}
              geminiKey={geminiKey}
            />
          )}

          {/* 5. LINKEDIN SUGGESTIONS */}
          {activeTab === 'linkedin' && (
            <PortalOptimizerPage
              portal="linkedin"
              profile={profile}
              setProfile={setProfile}
              geminiKey={geminiKey}
            />
          )}

          {/* 6. JOB TRACKER */}
          {activeTab === 'tracker' && <ApplicationCrm jobs={jobs} setJobs={setJobs} />}

          {/* 7. COVER LETTER */}
          {activeTab === 'cover-letter' && (
            <CoverLetterPage profile={profile} geminiKey={geminiKey} />
          )}

          {/* 8. AUTO APPLY */}
          {activeTab === 'auto-apply' && (
            <AutoApplyPage
              initialQuery={autoApplySearchQuery}
              profile={profile}
              geminiKey={geminiKey}
              jobs={jobs}
              setJobs={setJobs}
              savedAnswers={savedAnswers}
              setSavedAnswers={setSavedAnswers}
              gmailClientId={gmailClientId}
              setGmailClientId={setGmailClientId}
              gmailSession={gmailSession}
              setGmailSession={setGmailSession}
              uploadedResume={uploadedResume}
              setUploadedResume={setUploadedResume}
            />
          )}

          {/* 9. AI INTERVIEW COACH */}
          {activeTab === 'ai-interview-coach' && (
            <MockInterviewCoach geminiKey={geminiKey} />
          )}

          {/* 10. RECRUITER EMAIL AGENT */}
          {activeTab === 'ai-outreach' && (
            <ColdEmailGenerator
              profile={profile}
              geminiKey={geminiKey}
              gmailClientId={gmailClientId}
              gmailSession={gmailSession}
              setGmailSession={setGmailSession}
              uploadedResume={uploadedResume}
              onOpenSettings={() => setActiveTab('settings')}
            />
          )}

          {/* 11. SETTINGS */}
          {activeTab === 'settings' && (
            <SettingsPanel
              geminiKey={geminiKey}
              setGeminiKey={setGeminiKey}
              onSaveApiKey={handleSaveApiKey}
              keySaved={keySaved}
              githubConfig={githubConfig}
              setGithubConfig={setGithubConfig}
              githubPat={githubPat}
              setGithubPat={setGithubPat}
              profile={profile}
              jobs={jobs}
              applications={applications}
              onHydrateFromDb={handleHydrateFromDb}
              lastSyncedAt={lastSyncedAt}
              setLastSyncedAt={setLastSyncedAt}
              gmailClientId={gmailClientId}
              setGmailClientId={setGmailClientId}
              gmailSession={gmailSession}
              setGmailSession={setGmailSession}
              openSecurityModal={() => setIsSecurityModalOpen(true)}
              onCacheCleared={() => setCacheSavedCalls(0)}
            />
          )}
        </main>
      </div>

      {/* Security Audit Modal */}
      <SecurityAuditModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
      />
    </div>
  );
}
