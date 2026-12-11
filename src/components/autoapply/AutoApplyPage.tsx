import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  BookmarkPlus,
  Zap,
  Copy,
  Check,
  Plus,
  Trash2,
  Send,
  Upload,
  FileText,
  Mail,
  CheckSquare,
  Square,
  Eye,
  EyeOff,
  KeyRound,
  Inbox
} from 'lucide-react';
import type {
  CandidateProfile,
  JobTarget,
  SavedScreeningAnswer,
  SyncedJobListing,
  UploadedResumeFile
} from '../../types';
import {
  syncLiveJobsFeed,
  filterJobsDeterministic,
  INITIAL_VERIFIED_JOBS_FEED,
  type JobSearchFilters
} from '../../lib/jobSyncEngine';
import {
  connectGmailOneClick,
  sendEmailViaGmailApi,
  syncVerificationAndConfirmationEmails,
  type GmailSession
} from '../../lib/gmailSync';
import { generateColdOutreach, generateOutreachWithAi } from '../../lib/outreachTemplates';
import { matchJobSkillsDeterministic } from '../../lib/atsEngine';
import { auditTextForAiTells, sanitizeAiText } from '../../lib/deAiAuditor';
import {
  loadApplicationPassword,
  saveApplicationPassword,
  loadPortalAccounts,
  savePortalAccounts,
  type PortalAccountState
} from '../../lib/storage';

interface AutoApplyPageProps {
  initialQuery?: string;
  profile: CandidateProfile;
  geminiKey: string;
  jobs: JobTarget[];
  setJobs: React.Dispatch<React.SetStateAction<JobTarget[]>>;
  savedAnswers: SavedScreeningAnswer[];
  setSavedAnswers: React.Dispatch<React.SetStateAction<SavedScreeningAnswer[]>>;
  gmailClientId: string;
  setGmailClientId: (id: string) => void;
  gmailSession: GmailSession | null;
  setGmailSession: React.Dispatch<React.SetStateAction<GmailSession | null>>;
  uploadedResume: UploadedResumeFile | null;
  setUploadedResume: React.Dispatch<React.SetStateAction<UploadedResumeFile | null>>;
}

interface BatchQueueItem {
  job: SyncedJobListing;
  hrEmail?: string;
  pitch: string;
  matchedSkills: string[];
  humanScore: number;
  status: 'sent-gmail' | 'queued-portal' | 'applied-portal' | 'error';
  detail: string;
}

interface AgentPipelineState {
  phase: 'idle' | 'syncing' | 'matching' | 'drafting' | 'sending' | 'done' | 'error';
  label: string;
  detail: string;
  currentJob?: string;
  progress?: { done: number; total: number };
}

export const AutoApplyPage: React.FC<AutoApplyPageProps> = ({
  initialQuery = '',
  profile,
  geminiKey,
  jobs,
  setJobs,
  savedAnswers,
  setSavedAnswers,
  gmailClientId,
  setGmailClientId,
  gmailSession,
  setGmailSession,
  uploadedResume,
  setUploadedResume
}) => {
  const [viewMode, setViewMode] = useState<'search' | 'accounts' | 'inbox' | 'answers'>('search');
  const [appPassword, setAppPassword] = useState<string>(loadApplicationPassword);
  const [showAppPwd, setShowAppPwd] = useState(false);
  const [pwdSaved, setPwdSaved] = useState(false);
  const [portalAccounts, setPortalAccounts] = useState<PortalAccountState[]>(loadPortalAccounts);
  const [inboxMessages, setInboxMessages] = useState<
    Array<{ id: string; from: string; subject: string; date: string; snippet: string; extractedCode?: string }>
  >([]);
  const [inboxLoading, setInboxLoading] = useState(false);
  const [inboxError, setInboxError] = useState<string | null>(null);
  const [filters, setFilters] = useState<JobSearchFilters>({
    query: initialQuery,
    location: 'All',
    jobType: 'All',
    workplace: 'All',
    level: 'All',
    jobSite: 'All',
    exclude: ''
  });
  const [listings, setListings] = useState<SyncedJobListing[]>(INITIAL_VERIFIED_JOBS_FEED);
  const [syncMeta, setSyncMeta] = useState<{
    fromCache: boolean;
    sourceSummary: string;
    syncedAt: string;
    syncSlot: string;
  } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [applyBanner, setApplyBanner] = useState<string | null>(null);
  const [hrEmails, setHrEmails] = useState<Record<string, string>>({});

  // Resume upload & Gmail setup controls
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [showGmailSetup, setShowGmailSetup] = useState(false);
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailNotice, setGmailNotice] = useState<string | null>(null);

  // Batch Auto Apply Runner & Live Agent Telemetry
  const [batchRunning, setBatchRunning] = useState(false);
  const [batchQueue, setBatchQueue] = useState<BatchQueueItem[]>([]);
  const [agentState, setAgentState] = useState<AgentPipelineState>({
    phase: 'idle',
    label: 'Idle — Agent Ready',
    detail: 'Experience & Education locked. Select jobs or click Auto Apply Selected to run.'
  });

  // New saved answer form
  const [newQ, setNewQ] = useState('');
  const [newA, setNewA] = useState('');

  useEffect(() => {
    if (initialQuery) {
      setFilters((prev) => ({ ...prev, query: initialQuery }));
    }
  }, [initialQuery]);

  const handleSyncJobs = async (forceRefresh = false) => {
    setSyncing(true);
    setAgentState({
      phase: 'syncing',
      label: 'Fetching Market Feeds',
      detail: 'Querying Remotive, Arbeitnow, Jobicy + India catalog...'
    });
    const res = await syncLiveJobsFeed(filters.query || 'python', forceRefresh);
    setListings(res.jobs);
    setSyncMeta({
      fromCache: res.fromCache,
      sourceSummary: res.sourceSummary,
      syncedAt: res.syncedAt,
      syncSlot: res.syncSlot
    });
    setSyncing(false);
    setAgentState({
      phase: 'idle',
      label: 'Idle — Feed Synced',
      detail: `Loaded ${res.jobs.length} roles (${res.sourceSummary}). Ready to match skills & draft De-AI applications.`
    });
  };

  useEffect(() => {
    handleSyncJobs(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredJobs = filterJobsDeterministic(listings, filters);

  const allFilteredSelected =
    filteredJobs.length > 0 && filteredJobs.every((job) => selectedIds.includes(job.id));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredJobs.map((j) => j.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([...selectedIds, ...filteredJobs.map((j) => j.id)]);
      setSelectedIds(Array.from(merged));
    }
  };

  const handleResumeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setResumeError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setResumeError('Keep resume file under 2 MB so it fits browser storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setUploadedResume({
        name: file.name,
        mimeType: file.type || 'application/pdf',
        sizeBytes: file.size,
        base64Data,
        uploadedAt: new Date().toISOString()
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleConnectGmail = async () => {
    if (!gmailClientId.trim()) {
      setShowGmailSetup(true);
      setGmailNotice('Paste your Google OAuth Web Client ID below to link Gmail.');
      return;
    }
    setGmailBusy(true);
    setGmailNotice(null);
    try {
      const session = await connectGmailOneClick(gmailClientId);
      setGmailSession(session);
      setShowGmailSetup(false);
      setGmailNotice(`Linked ${session.emailAddress} for automated Gmail + resume dispatch.`);
    } catch (err) {
      setGmailNotice(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setGmailBusy(false);
    }
  };

  const trackJob = (listing: SyncedJobListing, status: JobTarget['status'], extraNote?: string) => {
    const today = new Date().toISOString().slice(0, 10);
    const rank: Record<JobTarget['status'], number> = {
      Identified: 1,
      Tailored: 2,
      Applied: 3,
      'Outreach Sent': 4,
      Interviewing: 5,
      Offered: 6,
      Archived: 7
    };

    const mappedChannel: JobTarget['channel'] =
      listing.source === 'Naukri'
        ? 'Naukri'
        : listing.source === 'LinkedIn'
        ? 'LinkedIn Easy Apply'
        : 'Company Portal';

    setJobs((prev) => {
      const existingIdx = prev.findIndex(
        (j) =>
          j.title.toLowerCase() === listing.title.toLowerCase() &&
          j.company.toLowerCase() === listing.company.toLowerCase()
      );
      if (existingIdx !== -1) {
        const current = prev[existingIdx];
        if (rank[status] >= rank[current.status]) {
          return prev.map((j, idx) =>
            idx === existingIdx
              ? { ...j, status, dateUpdated: today, notes: extraNote || j.notes }
              : j
          );
        }
        return prev;
      }

      const entry: JobTarget = {
        id: `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: listing.title,
        company: listing.company,
        location: listing.location,
        description: listing.description,
        url: listing.url,
        salary: listing.salary,
        contactEmail: hrEmails[listing.id] || listing.contactEmail,
        channel: mappedChannel,
        status,
        dateAdded: today,
        dateUpdated: today,
        notes: extraNote || `Synced from ${listing.source} (${listing.workplace})`
      };
      return [entry, ...prev];
    });
  };

  const buildTailoredPitchForJob = async (job: SyncedJobListing, useLiveAi = false) => {
    const matchInfo = matchJobSkillsDeterministic(
      profile,
      job.skills,
      `${job.title} ${job.description}`,
      uploadedResume?.name || ''
    );
    const relevantProjects = profile.projects
      .filter((p) =>
        p.technologies.some((t) =>
          matchInfo.matchedSkills.some((m) => m.toLowerCase().includes(t.toLowerCase()))
        )
      )
      .slice(0, 2);
    const projectNote =
      relevantProjects.length > 0
        ? `Relevant GitHub projects: ${relevantProjects.map((p) => `${p.name} (${p.link || p.technologies.join(', ')})`).join('; ')}.`
        : `Verified GitHub work: ${profile.projects.slice(0, 2).map((p) => p.name).join(', ')}.`;

    const summaryContext = `Locked Verified History: ${profile.experience
      .map((e) => `${e.role} at ${e.company} (${e.startDate}-${e.endDate})`)
      .join(' & ')}. Matched Skills: ${matchInfo.matchedSkills.join(', ')}. ${projectNote}`;

    const baseArgs = {
      candidateName: profile.fullName,
      candidateTitle: profile.headline,
      candidateExperienceSummary: summaryContext,
      targetCompany: job.company,
      targetRole: job.title,
      recipientName: 'Hiring Team',
      recipientDesignation: 'Recruiting Team',
      keyMetricOrAchievement:
        'automated Python telemetry pipelines and shipped full-stack React, Node.js, and PostgreSQL applications',
      framework: 'Direct Value Hook' as const
    };

    const outreach =
      useLiveAi && geminiKey.trim()
        ? await generateOutreachWithAi({ ...baseArgs, geminiKey })
        : (() => {
            const draft = generateColdOutreach(baseArgs);
            return {
              ...draft,
              subject: draft.subject ? sanitizeAiText(draft.subject) : draft.subject,
              body: sanitizeAiText(draft.body)
            };
          })();

    const audit = auditTextForAiTells(outreach.body);
    return { outreach, matchInfo, humanScore: audit.score };
  };

  const handleApplyOne = async (listing: SyncedJobListing) => {
    const targetEmail = (hrEmails[listing.id] ?? listing.contactEmail ?? '').trim();

    if (targetEmail && gmailSession) {
      setAgentState({
        phase: 'sending',
        label: `Sending to ${targetEmail}`,
        detail: `Dispatching application email + Resume PDF from ${gmailSession.emailAddress}...`,
        currentJob: `${listing.title} @ ${listing.company}`
      });
      const { outreach, matchInfo, humanScore } = await buildTailoredPitchForJob(listing, Boolean(geminiKey.trim()));
      const res = await sendEmailViaGmailApi(gmailSession.accessToken, {
        to: targetEmail,
        subject: outreach.subject || `Application: ${listing.title} - ${profile.fullName}`,
        body: outreach.body,
        attachment: uploadedResume
          ? {
              filename: uploadedResume.name,
              mimeType: uploadedResume.mimeType,
              base64Data: uploadedResume.base64Data
            }
          : null
      });

      if (res.ok) {
        trackJob(
          listing,
          'Applied',
          `Sent via Gmail API (${gmailSession.emailAddress}) -> ${targetEmail} [msg:${res.messageId || 'ok'}]`
        );
        setBatchQueue((prev) => [
          {
            job: listing,
            hrEmail: targetEmail,
            pitch: outreach.body,
            matchedSkills: matchInfo.matchedSkills,
            humanScore,
            status: 'sent-gmail',
            detail: `Sent via Gmail API (${res.messageId || 'ok'}) · Human ${humanScore}/100`
          },
          ...prev.filter((item) => item.job.id !== listing.id)
        ]);
        setAgentState({
          phase: 'done',
          label: `Email Sent — ${listing.company}`,
          detail: `Sent via Gmail (${targetEmail}) & confirmed Applied.`
        });
        setApplyBanner(`Applied via Gmail API: sent ${listing.title} application to ${targetEmail}.`);
      } else {
        setAgentState({
          phase: 'error',
          label: `Gmail Send Failed — ${listing.company}`,
          detail: res.error || 'Reconnect Gmail and retry.'
        });
        setApplyBanner(`Gmail send failed (${res.error || 'error'}) — NOT marked Applied.`);
      }
      return;
    }

    // External portal or Gmail not linked: prepare pitch instantaneously & open portal WITHOUT falsely claiming Applied
    const { outreach, matchInfo, humanScore } = await buildTailoredPitchForJob(listing, false);
    navigator.clipboard?.writeText(outreach.body).catch(() => {});
    trackJob(
      listing,
      'Tailored',
      `Opened external portal (${matchInfo.matchPercent}% match). Pitch copied — click Confirm Applied after submitting.`
    );
    setBatchQueue((prev) => [
      {
        job: listing,
        hrEmail: targetEmail || undefined,
        pitch: outreach.body,
        matchedSkills: matchInfo.matchedSkills,
        humanScore,
        status: 'queued-portal',
        detail: targetEmail
          ? `Ready for ${targetEmail} (link Gmail above for 1-click auto-send, or Send via Compose)`
          : `Portal opened (${matchInfo.matchPercent}% match) — submit on portal & click Confirm Applied`
      },
      ...prev.filter((item) => item.job.id !== listing.id)
    ]);
    setAgentState({
      phase: 'done',
      label: `Portal Opened — ${listing.company}`,
      detail: `Pitch copied (Human ${humanScore}/100). Submit on portal then click Confirm Applied.`
    });
    setApplyBanner(
      `Opened ${listing.company} portal & copied De-AI pitch — click "Confirm Applied" once submitted.`
    );
    if (listing.url && listing.url.startsWith('http')) {
      window.open(listing.url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleConfirmApplied = (listing: SyncedJobListing) => {
    trackJob(listing, 'Applied', 'Confirmed submitted on external job portal.');
    setBatchQueue((prev) =>
      prev.map((q) =>
        q.job.id === listing.id ? { ...q, status: 'applied-portal', detail: 'Confirmed Applied on portal' } : q
      )
    );
    setApplyBanner(`Confirmed Applied: ${listing.title} (${listing.company})`);
  };

  const handleBatchAutoApply = async () => {
    const picked = listings.filter((l) => selectedIds.includes(l.id));
    if (picked.length === 0) return;

    setBatchRunning(true);
    setApplyBanner(null);
    const useLiveAi = picked.length <= 3 && Boolean(geminiKey.trim());
    setAgentState({
      phase: 'matching',
      label: `Processing ${picked.length} Role${picked.length > 1 ? 's' : ''} in Parallel...`,
      detail: useLiveAi
        ? 'Drafting concurrent Gemini De-AI pitches & dispatching Gmail emails...'
        : 'Fast Mode (<150ms): Matching locked Experience + GitHub projects & dispatching Gmail...',
      progress: { done: 0, total: picked.length }
    });

    const results = await Promise.all(
      picked.map(async (job): Promise<BatchQueueItem> => {
        const targetEmail = (hrEmails[job.id] ?? job.contactEmail ?? '').trim();
        const { outreach, matchInfo, humanScore } = await buildTailoredPitchForJob(job, useLiveAi);

        if (targetEmail && gmailSession) {
          const res = await sendEmailViaGmailApi(gmailSession.accessToken, {
            to: targetEmail,
            subject: outreach.subject || `Application: ${job.title} - ${profile.fullName}`,
            body: outreach.body,
            attachment: uploadedResume
              ? {
                  filename: uploadedResume.name,
                  mimeType: uploadedResume.mimeType,
                  base64Data: uploadedResume.base64Data
                }
              : null
          });

          if (res.ok) {
            trackJob(
              job,
              'Applied',
              `Auto-sent via Gmail (${gmailSession.emailAddress}) to ${targetEmail}${
                uploadedResume ? ` with ${uploadedResume.name}` : ''
              } [msg:${res.messageId || 'ok'}]`
            );
            return {
              job,
              hrEmail: targetEmail,
              pitch: outreach.body,
              matchedSkills: matchInfo.matchedSkills,
              humanScore,
              status: 'sent-gmail',
              detail: `Sent via Gmail API${uploadedResume ? ` + ${uploadedResume.name}` : ''} (Human ${humanScore}/100)`
            };
          }

          return {
            job,
            hrEmail: targetEmail,
            pitch: outreach.body,
            matchedSkills: matchInfo.matchedSkills,
            humanScore,
            status: 'error',
            detail: `Gmail send error: ${res.error || 'failed'}`
          };
        }

        trackJob(
          job,
          'Tailored',
          `Tailored (${matchInfo.matchPercent}% match: ${matchInfo.matchedSkills.join(', ')}) — Ready for portal/email`
        );
        return {
          job,
          hrEmail: targetEmail || undefined,
          pitch: outreach.body,
          matchedSkills: matchInfo.matchedSkills,
          humanScore,
          status: 'queued-portal',
          detail: targetEmail
            ? `Email ready (Human ${humanScore}/100) — link Gmail to auto-send or click Send in Gmail`
            : `Portal pitch ready (${matchInfo.matchPercent}% match, Human ${humanScore}/100)`
        };
      })
    );

    setBatchQueue(results);
    setSelectedIds([]);
    setBatchRunning(false);
    const sentCount = results.filter((r) => r.status === 'sent-gmail').length;
    const queuedCount = results.filter((r) => r.status === 'queued-portal').length;
    setAgentState({
      phase: 'done',
      label: `Completed (${picked.length}/${picked.length})`,
      detail: `${sentCount} actually sent via Gmail API · ${queuedCount} tailored in Queue awaiting portal submit/confirm.`,
      progress: { done: picked.length, total: picked.length }
    });
    setApplyBanner(
      `Finished fast run: ${sentCount} sent via Gmail API, ${queuedCount} tailored in Ready Queue (mark Confirmed once submitted on external portals).`
    );
  };

  const handleSaveAppPwd = (e: React.FormEvent) => {
    e.preventDefault();
    saveApplicationPassword(appPassword.trim());
    setPwdSaved(true);
    setTimeout(() => setPwdSaved(false), 1800);
  };

  const handleUpdatePortalStatus = (board: string, status: PortalAccountState['status']) => {
    const next = portalAccounts.map((item) =>
      item.board === board ? { ...item, status, updatedAt: new Date().toISOString().slice(0, 10) } : item
    );
    setPortalAccounts(next);
    savePortalAccounts(next);
  };

  const handleSyncInboxCodes = async () => {
    if (!gmailSession) {
      await handleConnectGmail();
      return;
    }
    setInboxLoading(true);
    setInboxError(null);
    try {
      const msgs = await syncVerificationAndConfirmationEmails(gmailSession.accessToken, 12);
      setInboxMessages(msgs);
    } catch (err) {
      setInboxError(err instanceof Error ? err.message : 'Failed to read Gmail inbox.');
    } finally {
      setInboxLoading(false);
    }
  };

  const handleOpenFromQueue = (item: BatchQueueItem) => {
    navigator.clipboard?.writeText(item.pitch).catch(() => {});
    if (item.hrEmail) {
      const url = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
        item.hrEmail
      )}&su=${encodeURIComponent(`Application: ${item.job.title} - ${profile.fullName}`)}&body=${encodeURIComponent(
        item.pitch
      )}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    } else if (item.job.url && item.job.url.startsWith('http')) {
      window.open(item.job.url, '_blank', 'noopener,noreferrer');
    }
    setApplyBanner(`Opened ${item.job.company} & copied pitch — click "Confirm Applied" once submitted.`);
  };

  const handleBatchQueueSelected = () => {
    const picked = listings.filter((l) => selectedIds.includes(l.id));
    picked.forEach((l) => trackJob(l, 'Identified'));
    setSelectedIds([]);
    setApplyBanner(`Bookmarked ${picked.length} selected openings into Job Tracker.`);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleAddSavedAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQ.trim() || !newA.trim()) return;
    setSavedAnswers((prev) => [
      {
        id: `sa-${Date.now()}`,
        question: newQ.trim(),
        answer: newA.trim(),
        category: 'Technical'
      },
      ...prev
    ]);
    setNewQ('');
    setNewA('');
  };

  const getTrackedJob = (listing: SyncedJobListing): JobTarget | undefined =>
    jobs.find(
      (j) =>
        j.title.toLowerCase() === listing.title.toLowerCase() &&
        j.company.toLowerCase() === listing.company.toLowerCase()
    );

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Hero Banner matching NextHire /auto-apply/app/search */}
      <section className="nh-hero-gradient rounded-[28px] px-6 py-10 text-center space-y-5 border border-[#e3e7e7]/60">
        <div className="max-w-2xl mx-auto space-y-2">
          <h1 className="text-[30px] sm:text-[40px] font-semibold tracking-[-0.03em] leading-[1.12] text-[#1a3338]">
            Find the job. Auto Apply does the rest.
          </h1>
          <p className="text-[14px] text-[#5b6b70]">
            Sync live openings twice daily (Morning &amp; Evening), attach your Resume PDF, link Gmail for direct email apply, or run your portal queue.
          </p>
        </div>

        {/* Sub-nav Pills matching NextHire /auto-apply/app/* */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {([
            { id: 'search', label: 'Live Job Sync & Search' },
            { id: 'accounts', label: 'Portal Accounts & Password' },
            { id: 'inbox', label: 'Gmail Inbox & Codes' },
            { id: 'answers', label: `Saved Screening Answers (${savedAnswers.length})` }
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                viewMode === tab.id
                  ? 'bg-[#1a3338] text-white'
                  : 'bg-white text-[#3c4d52] border border-[#e3e7e7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {viewMode === 'search' && (
          <div className="max-w-3xl mx-auto space-y-3">
            <div className="bg-white rounded-full border border-[#e3e7e7] shadow-sm pl-5 pr-2 py-2 flex items-center gap-3">
              <Search className="w-4 h-4 text-[#8a979b] shrink-0" />
              <input
                type="text"
                value={filters.query}
                onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                placeholder="Job title, skill or company (e.g. Python, Data Analyst, SQL)"
                className="flex-1 bg-transparent text-sm text-[#0a1217] placeholder:text-[#8a979b] focus:outline-none"
              />
              <button
                type="button"
                disabled={syncing}
                onClick={() => handleSyncJobs(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-xs font-medium transition-colors shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span>{syncing ? 'Syncing...' : 'Sync Jobs'}</span>
              </button>
            </div>

            {/* Compact Resume Upload & Gmail Link Readiness Strip */}
            <div className="bg-white/95 rounded-2xl border border-[#e3e7e7] p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-left">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,.txt"
                  onChange={handleResumeUpload}
                  aria-label="Upload Resume File"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#f4f6f6] hover:bg-[#eaeded] border border-[#e3e7e7] text-[#1a3338] font-medium"
                >
                  <Upload className="w-3.5 h-3.5 text-[#0f766e]" />
                  <span>{uploadedResume ? 'Replace Resume' : 'Upload Resume PDF'}</span>
                </button>
                {uploadedResume ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#e3f6ec] text-[#14532d] font-medium">
                    <FileText className="w-3 h-3" />
                    {uploadedResume.name} ({Math.max(1, Math.round(uploadedResume.sizeBytes / 1024))} KB)
                    <button
                      type="button"
                      onClick={() => setUploadedResume(null)}
                      aria-label="Remove uploaded resume"
                      className="ml-1 text-[#8a1c13] hover:underline"
                    >
                      ×
                    </button>
                  </span>
                ) : (
                  <span className="text-[#8a979b]">No PDF uploaded yet (max 2 MB)</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {gmailSession ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e3f6ec] text-[#14532d] font-medium">
                    <Mail className="w-3.5 h-3.5" />
                    Gmail Linked: {gmailSession.emailAddress}
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={gmailBusy}
                      onClick={handleConnectGmail}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#eef3fb] hover:bg-[#dce8fb] text-[#1e4f8a] font-medium"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>{gmailBusy ? 'Connecting...' : 'Link Gmail (mohithardu0001)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowGmailSetup((v) => !v)}
                      className="px-2.5 py-1.5 rounded-full border border-[#e3e7e7] text-[11px] text-[#5b6b70] hover:bg-[#f4f6f6]"
                      title="View or change Google OAuth Client ID"
                    >
                      OAuth ID
                    </button>
                  </>
                )}
              </div>
            </div>

            {resumeError && (
              <div className="text-xs text-[#8a1c13] bg-[#fcdcd8] rounded-xl px-3 py-2 text-left">
                {resumeError}
              </div>
            )}

            {showGmailSetup && !gmailSession && (
              <div className="bg-white rounded-2xl border border-[#e3e7e7] p-3 text-left text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#1a3338]">
                    Google OAuth Web Client ID (Origin: {typeof window !== 'undefined' ? window.location.origin : ''})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowGmailSetup(false)}
                    className="text-[#8a979b] hover:text-[#1a3338]"
                  >
                    Close
                  </button>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={gmailClientId}
                    onChange={(e) => setGmailClientId(e.target.value)}
                    placeholder="1234567890-abc...apps.googleusercontent.com"
                    className="flex-1 rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-1.5 text-[#0a1217] font-mono"
                  />
                  <button
                    type="button"
                    disabled={gmailBusy}
                    onClick={handleConnectGmail}
                    className="px-4 py-1.5 rounded-full bg-[#1a3338] text-white font-medium shrink-0"
                  >
                    {gmailBusy ? 'Linking...' : 'Connect 1-Click'}
                  </button>
                </div>
                {gmailNotice && <div className="text-[11px] text-[#8a1c13]">{gmailNotice}</div>}
              </div>
            )}

            {/* Filter Pills matching NextHire */}
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <select
                aria-label="Location filter"
                value={filters.location}
                onChange={(e) => setFilters({ ...filters, location: e.target.value })}
                className="rounded-full bg-white border border-[#e3e7e7] px-3 py-1.5 text-[#1a3338] focus:outline-none"
              >
                <option value="All">Location: All</option>
                <option value="India">India</option>
                <option value="Remote">Remote</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Gurugram">Gurugram</option>
              </select>

              <select
                aria-label="Workplace filter"
                value={filters.workplace}
                onChange={(e) => setFilters({ ...filters, workplace: e.target.value })}
                className="rounded-full bg-white border border-[#e3e7e7] px-3 py-1.5 text-[#1a3338] focus:outline-none"
              >
                <option value="All">Workplace: All</option>
                <option value="Remote">Remote</option>
                <option value="Hybrid">Hybrid</option>
                <option value="On-site">On-site</option>
              </select>

              <select
                aria-label="Level filter"
                value={filters.level}
                onChange={(e) => setFilters({ ...filters, level: e.target.value })}
                className="rounded-full bg-white border border-[#e3e7e7] px-3 py-1.5 text-[#1a3338] focus:outline-none"
              >
                <option value="All">Level: All</option>
                <option value="Entry / Fresher">Entry / Fresher</option>
                <option value="Mid-Level">Mid-Level</option>
                <option value="Senior">Senior</option>
              </select>

              <select
                aria-label="Job site filter"
                value={filters.jobSite}
                onChange={(e) => setFilters({ ...filters, jobSite: e.target.value })}
                className="rounded-full bg-white border border-[#e3e7e7] px-3 py-1.5 text-[#1a3338] focus:outline-none"
              >
                <option value="All">Job site: All</option>
                <option value="Remotive">Remotive</option>
                <option value="Arbeitnow">Arbeitnow</option>
                <option value="Jobicy">Jobicy</option>
                <option value="LinkedIn">LinkedIn</option>
                <option value="Naukri">Naukri</option>
                <option value="IIMJobs">IIMJobs</option>
              </select>

              <input
                type="text"
                value={filters.exclude}
                onChange={(e) => setFilters({ ...filters, exclude: e.target.value })}
                placeholder="+ Exclude keywords (comma)"
                className="rounded-full bg-white border border-[#e3e7e7] px-3 py-1.5 text-[#1a3338] placeholder:text-[#8a979b] w-44 focus:outline-none"
              />
            </div>
          </div>
        )}
      </section>

      {viewMode === 'search' ? (
        <section className="space-y-4">
          {/* Top Selection + Batch Auto Apply Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#5b6b70]">
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#e3e7e7] hover:bg-[#f4f6f6] text-[#1a3338] font-medium"
              >
                {allFilteredSelected ? (
                  <CheckSquare className="w-3.5 h-3.5 text-[#0f766e]" />
                ) : (
                  <Square className="w-3.5 h-3.5" />
                )}
                <span>{allFilteredSelected ? 'Deselect All' : `Select All (${filteredJobs.length})`}</span>
              </button>

              <span className="font-semibold text-[#1a3338]">{filteredJobs.length} openings found</span>
              {syncMeta && (
                <>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#eef1f1] text-[#3c4d52] font-mono text-[11px]">
                    <Zap className="w-3 h-3 text-[#0f766e]" />
                    {syncMeta.fromCache ? `Cached (${syncMeta.syncSlot})` : syncMeta.sourceSummary}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#e3f6ec] text-[#14532d] font-mono text-[11px]">
                    Auto Sync: 2x/day (AM/PM)
                  </span>
                </>
              )}
            </div>

            {selectedIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleBatchQueueSelected}
                  className="px-3.5 py-1.5 rounded-full border border-[#e3e7e7] bg-white hover:bg-[#f4f6f6] text-[#1a3338] font-medium"
                >
                  Bookmark ({selectedIds.length})
                </button>
                <button
                  type="button"
                  disabled={batchRunning}
                  onClick={handleBatchAutoApply}
                  className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white font-medium"
                >
                  <Send className="w-3.5 h-3.5 text-[#0fddcc]" />
                  <span>{batchRunning ? 'Running Batch...' : `Auto Apply Selected (${selectedIds.length})`}</span>
                </button>
              </div>
            )}
          </div>

          {/* Live Agent Pipeline State Console */}
          <div
            data-testid="agent-state-console"
            className="rounded-2xl border border-[#e3e7e7] bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
          >
            <div className="flex items-start gap-2.5">
              <span
                className={`mt-1 w-2.5 h-2.5 rounded-full shrink-0 ${
                  agentState.phase === 'idle'
                    ? 'bg-[#8a979b]'
                    : agentState.phase === 'done'
                    ? 'bg-[#0f766e]'
                    : agentState.phase === 'error'
                    ? 'bg-[#b42318]'
                    : 'bg-[#0fddcc] animate-pulse'
                }`}
              />
              <div>
                <div className="font-semibold text-[#1a3338] flex flex-wrap items-center gap-2">
                  <span>Agent State: {agentState.label}</span>
                  {agentState.progress && (
                    <span className="px-2 py-0.5 rounded-full bg-[#edf9f6] text-[#0f766e] font-mono text-[10px]">
                      {agentState.progress.done}/{agentState.progress.total}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#5b6b70]">{agentState.detail}</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
              <span className="px-2 py-0.5 rounded-full bg-[#f4f6f6] text-[#3c4d52] border border-[#e3e7e7]">
                History: Locked
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#edf9f6] text-[#0f766e] border border-[#a7f3d0]">
                WP:AISIGNS Active
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#eef3fb] text-[#1e4f8a] border border-[#d6e4fa]">
                OAuth: Pre-wired
              </span>
            </div>
          </div>

          {applyBanner && (
            <div className="p-3 rounded-xl bg-[#e3f6ec] border border-[#d3f3df] text-xs text-[#14532d] flex items-center justify-between">
              <span className="font-medium">{applyBanner}</span>
              <button type="button" onClick={() => setApplyBanner(null)} className="underline text-[11px]">
                Dismiss
              </button>
            </div>
          )}

          {/* Batch Auto Apply Execution Queue */}
          {batchQueue.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#e3e7e7] p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[#eef1f1] pb-2">
                <span className="font-semibold text-[#1a3338]">
                  Auto Apply Batch Queue ({batchQueue.length} roles prepared)
                </span>
                <button
                  type="button"
                  onClick={() => setBatchQueue([])}
                  className="text-[11px] text-[#8a979b] hover:text-[#1a3338]"
                >
                  Clear Queue
                </button>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {batchQueue.map((item) => (
                  <div
                    key={item.job.id}
                    className="p-3 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-[#1a3338]">
                        {item.job.title} · {item.job.company}
                      </div>
                      <div className="text-[11px] text-[#5b6b70]">{item.detail}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {item.status === 'sent-gmail' || item.status === 'applied-portal' ? (
                        <span className="px-2.5 py-1 rounded-full bg-[#d3f3df] text-[#14532d] font-medium">
                          {item.status === 'sent-gmail' ? 'Sent via Gmail' : 'Applied'}
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenFromQueue(item)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#1a3338] text-white font-medium hover:bg-[#244148]"
                          >
                            <span>{item.hrEmail ? 'Open Gmail Compose' : 'Copy Pitch & Open'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleConfirmApplied(item.job)}
                            className="px-2.5 py-1 rounded-full bg-[#e3f6ec] border border-[#a7f3d0] text-[#14532d] font-medium hover:bg-[#d3f3df]"
                          >
                            Confirm Applied
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-3">
            {filteredJobs.map((job) => {
              const trackedJob = getTrackedJob(job);
              const effectiveEmail = hrEmails[job.id] ?? job.contactEmail ?? '';
              const skillMatch = matchJobSkillsDeterministic(
                profile,
                job.skills,
                `${job.title} ${job.description}`,
                uploadedResume?.name || ''
              );
              const statusLabel =
                trackedJob?.status === 'Identified'
                  ? 'Bookmarked'
                  : trackedJob?.status === 'Tailored'
                  ? 'Pitch Tailored'
                  : trackedJob?.status;
              const statusBadgeClass =
                trackedJob?.status === 'Applied' || trackedJob?.status === 'Outreach Sent' || trackedJob?.status === 'Interviewing'
                  ? 'bg-[#d3f3df] text-[#14532d]'
                  : trackedJob?.status === 'Tailored'
                  ? 'bg-[#fef3c7] text-[#92400e]'
                  : 'bg-[#eef3fb] text-[#1e4f8a]';

              return (
                <div
                  key={job.id}
                  className="bg-white rounded-2xl border border-[#e3e7e7] hover:border-[#1a3338]/30 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors"
                >
                  <div className="flex items-start gap-3.5">
                    <input
                      type="checkbox"
                      aria-label={`Select ${job.title}`}
                      checked={selectedIds.includes(job.id)}
                      onChange={() => toggleSelect(job.id)}
                      className="mt-1 rounded border-[#e3e7e7] text-[#1a3338] focus:ring-0"
                    />
                    <div className="w-10 h-10 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7] flex items-center justify-center font-semibold text-sm text-[#1a3338] shrink-0">
                      {job.company.charAt(0)}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-[#1a3338]">{job.title}</h3>
                        <span className="px-2 py-0.5 rounded-full bg-[#e3f6ec] text-[#0f766e] text-[11px] font-semibold font-mono">
                          {skillMatch.matchPercent}% Match
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#eef3fb] text-[#1e4f8a] text-[11px] font-medium">
                          {job.source}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#f4f6f6] text-[#3c4d52] text-[11px]">
                          {job.workplace}
                        </span>
                      </div>
                      <div className="text-xs text-[#5b6b70]">
                        <span className="font-medium text-[#0a1217]">{job.company}</span> · {job.location} · {job.postedAt} · {job.salary || 'Salary not listed'}
                      </div>
                      <p className="text-xs text-[#5b6b70] line-clamp-2 max-w-2xl">{job.description}</p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {job.skills.map((s) => {
                          const isMatched = skillMatch.matchedSkills.some(
                            (m) => m.toLowerCase() === s.toLowerCase()
                          );
                          return (
                            <span
                              key={s}
                              className={`px-2 py-0.5 rounded-full text-[11px] ${
                                isMatched
                                  ? 'bg-[#edf9f6] border border-[#a7f3d0] text-[#0f766e] font-medium'
                                  : 'bg-[#f4f6f6] text-[#3c4d52]'
                              }`}
                            >
                              {s}
                            </span>
                          );
                        })}
                        <input
                          type="email"
                          aria-label={`Recruiter email for ${job.title}`}
                          value={effectiveEmail}
                          onChange={(e) => setHrEmails((prev) => ({ ...prev, [job.id]: e.target.value }))}
                          placeholder="hr@company.com (optional direct email)"
                          className="ml-1 px-2.5 py-0.5 rounded-full border border-[#e3e7e7] bg-[#f4f6f6]/50 text-[11px] text-[#1a3338] placeholder:text-[#8a979b] w-52 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 pl-7 md:pl-0">
                    {trackedJob ? (
                      <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium ${statusBadgeClass}`}>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {statusLabel}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => trackJob(job, 'Identified')}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#e3e7e7] text-xs font-medium text-[#1a3338] hover:bg-[#f4f6f6]"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5" />
                        <span>Bookmark</span>
                      </button>
                    )}

                    {trackedJob?.status === 'Tailored' && (
                      <button
                        type="button"
                        onClick={() => handleConfirmApplied(job)}
                        className="px-3 py-1.5 rounded-full bg-[#e3f6ec] border border-[#a7f3d0] text-[#14532d] text-xs font-medium hover:bg-[#d3f3df]"
                      >
                        Confirm Applied
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleApplyOne(job)}
                      className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-xs font-medium transition-colors"
                    >
                      <span>{effectiveEmail && gmailSession ? 'Send Email' : 'Apply'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : viewMode === 'accounts' ? (
        <section className="space-y-5">
          {/* Shared Portal Application Password Card (matching NextHire /credentials/application-password) */}
          <form onSubmit={handleSaveAppPwd} className="bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0f766e]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#1a3338]">Shared Application Password</h3>
                  <p className="text-[11px] text-[#5b6b70]">
                    Used across portal signups ({profile.email}) so external boards share one credential locally in your browser.
                  </p>
                </div>
              </div>
              {pwdSaved && (
                <span className="px-2.5 py-1 rounded-full bg-[#e3f6ec] text-[#14532d] font-medium">
                  Saved locally
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="text-[#5b6b70] font-medium block mb-1">Portal Signup Email</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={profile.email}
                    className="flex-1 rounded-lg border border-[#e3e7e7] bg-[#f4f6f6] px-3 py-2 text-[#1a3338] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(profile.email)}
                    className="px-3 py-2 rounded-lg border border-[#e3e7e7] bg-white hover:bg-[#f4f6f6] text-[#1a3338]"
                  >
                    Copy
                  </button>
                </div>
              </div>
              <div>
                <label className="text-[#5b6b70] font-medium block mb-1">Application Password</label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      type={showAppPwd ? 'text' : 'password'}
                      value={appPassword}
                      onChange={(e) => setAppPassword(e.target.value)}
                      placeholder="Set shared password for job boards..."
                      className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 pr-9 text-[#0a1217] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAppPwd((v) => !v)}
                      aria-label={showAppPwd ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-2.5 text-[#8a979b] hover:text-[#1a3338]"
                    >
                      {showAppPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => appPassword && navigator.clipboard.writeText(appPassword)}
                    className="px-3 py-2 rounded-lg border border-[#e3e7e7] bg-white hover:bg-[#f4f6f6] text-[#1a3338]"
                  >
                    Copy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-full bg-[#1a3338] text-white font-medium hover:bg-[#244148]"
                  >
                    Save
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Job Board Account Connections (Wellfound, LinkedIn, Naukri, Indeed, Workday) */}
          <div className="bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1f1] pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-[#1a3338]">Connected Job Portals</h3>
                <p className="text-[11px] text-[#5b6b70]">
                  Static GitHub Pages cannot auto-solve third-party portal captchas silently; open signup here, copy your password, and read OTPs in Gmail Inbox &amp; Codes.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {portalAccounts.map((acc) => (
                <div
                  key={acc.board}
                  className="p-3.5 rounded-xl bg-[#f4f6f6]/60 border border-[#e3e7e7] flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-[#1a3338]">{acc.board}</div>
                    <div className="text-[11px] text-[#5b6b70]">{profile.email}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label={`${acc.board} status`}
                      value={acc.status}
                      onChange={(e) =>
                        handleUpdatePortalStatus(acc.board, e.target.value as PortalAccountState['status'])
                      }
                      className="rounded-full border border-[#e3e7e7] bg-white px-2.5 py-1 text-[11px] text-[#1a3338]"
                    >
                      <option value="not-linked">Not Linked</option>
                      <option value="verifying">Verifying Email</option>
                      <option value="connected">Connected</option>
                    </select>
                    <a
                      href={acc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1a3338] text-white text-[11px] font-medium hover:bg-[#244148]"
                    >
                      Open <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : viewMode === 'inbox' ? (
        <section className="bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eef1f1] pb-3">
            <div className="flex items-center gap-2">
              <Inbox className="w-4 h-4 text-[#0f766e]" />
              <div>
                <h3 className="text-sm font-semibold text-[#1a3338]">Gmail Inbox, Confirmations &amp; OTP Codes</h3>
                <p className="text-[11px] text-[#5b6b70]">
                  Reads verification codes, portal confirmations, and recruiter replies from {gmailSession?.emailAddress || profile.email}.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={inboxLoading}
              onClick={handleSyncInboxCodes}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white font-medium"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${inboxLoading ? 'animate-spin' : ''}`} />
              <span>{gmailSession ? (inboxLoading ? 'Reading Gmail...' : 'Fetch Emails & OTPs') : 'Link Gmail to Read Inbox'}</span>
            </button>
          </div>

          {inboxError && (
            <div className="p-3 rounded-xl bg-[#fcdcd8] text-[#8a1c13] text-xs">{inboxError}</div>
          )}

          {inboxMessages.length === 0 ? (
            <div className="p-6 text-center text-[#5b6b70] bg-[#f4f6f6]/50 rounded-xl border border-[#eef1f1]">
              {gmailSession
                ? 'Click "Fetch Emails & OTPs" above to pull recent confirmation mails and 6-digit verification codes.'
                : 'Link Gmail (mohithardu0001) first. Ensure https://mohithardu.github.io is listed under Authorised JavaScript origins in Google Cloud OAuth Client.'}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {inboxMessages.map((msg) => (
                <div key={msg.id} className="p-3.5 rounded-xl bg-[#f4f6f6]/60 border border-[#e3e7e7] space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[#1a3338]">{msg.subject}</span>
                    {msg.extractedCode && (
                      <button
                        type="button"
                        onClick={() => navigator.clipboard.writeText(msg.extractedCode || '')}
                        className="px-2.5 py-0.5 rounded-full bg-[#e3f6ec] border border-[#a7f3d0] text-[#14532d] font-mono font-semibold"
                      >
                        OTP: {msg.extractedCode} (Copy)
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-[#5b6b70]">{msg.from} · {msg.date}</div>
                  <p className="text-[11px] text-[#3c4d52] line-clamp-2">{msg.snippet}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="space-y-4">
          <form onSubmit={handleAddSavedAnswer} className="bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-[#1a3338]">Add Reusable Screening Answer</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={newQ}
                onChange={(e) => setNewQ(e.target.value)}
                placeholder="Question (e.g. Expected CTC?)"
                className="rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              />
              <input
                type="text"
                required
                value={newA}
                onChange={(e) => setNewA(e.target.value)}
                placeholder="Your reusable factual answer..."
                className="rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1a3338] text-white font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Screening Answer
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedAnswers.map((item) => (
              <div key={item.id} className="bg-white rounded-2xl border border-[#e3e7e7] p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-full bg-[#eef3fb] text-[#1e4f8a] text-[10.5px] font-medium">
                    {item.category}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(item.answer);
                        setCopiedId(item.id);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="text-[#0f766e] hover:underline flex items-center gap-1"
                    >
                      {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedId === item.id ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavedAnswers((prev) => prev.filter((x) => x.id !== item.id))}
                      aria-label="Delete saved answer"
                      className="text-[#8a979b] hover:text-[#b42318]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="font-semibold text-[#1a3338]">{item.question}</div>
                <div className="text-[#5b6b70] break-all">{item.answer}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
