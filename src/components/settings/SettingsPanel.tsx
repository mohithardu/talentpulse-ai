import React, { useState } from 'react';
import {
  Key,
  Sliders,
  CheckCircle2,
  Database,
  Lock,
  UploadCloud,
  DownloadCloud,
  RefreshCw,
  AlertTriangle,
  Trash2,
  ShieldCheck,
  Zap,
  Sparkles,
  Mail,
  ClipboardPaste,
  ExternalLink,
  Inbox
} from 'lucide-react';
import type { CandidateProfile, JobTarget, CandidateApplication } from '../../types';
import {
  GitHubDatabaseAdapter,
  type GitHubDbConfig,
  type GitHubRepoVerification,
  type GitHubSyncReceipt
} from '../../lib/githubDatabase';
import { testGeminiConnection, GEMINI_MODELS } from '../../lib/geminiClient';
import { getCacheStats, clearAllAiCache, type CacheStats } from '../../lib/aiCache';
import {
  connectGmailOneClick,
  syncRecruiterEmails,
  type GmailSession,
  type GmailSyncedMessage
} from '../../lib/gmailSync';

interface SettingsPanelProps {
  geminiKey: string;
  setGeminiKey: (key: string) => void;
  onSaveApiKey: () => void;
  keySaved: boolean;
  githubConfig: GitHubDbConfig;
  setGithubConfig: (cfg: GitHubDbConfig) => void;
  githubPat: string;
  setGithubPat: (pat: string) => void;
  profile: CandidateProfile;
  jobs: JobTarget[];
  applications: CandidateApplication[];
  onHydrateFromDb: (bundle: {
    profile: CandidateProfile;
    jobs: JobTarget[];
    applications: CandidateApplication[];
  }) => void;
  lastSyncedAt: string | null;
  setLastSyncedAt: (ts: string | null) => void;
  gmailClientId: string;
  setGmailClientId: (id: string) => void;
  gmailSession: GmailSession | null;
  setGmailSession: React.Dispatch<React.SetStateAction<GmailSession | null>>;
  openSecurityModal: () => void;
  onCacheCleared?: () => void;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  geminiKey,
  setGeminiKey,
  onSaveApiKey,
  keySaved,
  githubConfig,
  setGithubConfig,
  githubPat,
  setGithubPat,
  profile,
  jobs,
  applications,
  onHydrateFromDb,
  lastSyncedAt,
  setLastSyncedAt,
  gmailClientId,
  setGmailClientId,
  gmailSession,
  setGmailSession,
  openSecurityModal,
  onCacheCleared
}) => {
  const [busyAction, setBusyAction] = useState<
    'verify' | 'push' | 'pull' | 'gemini' | 'gmail-connect' | 'gmail-sync' | null
  >(null);
  const [verification, setVerification] = useState<GitHubRepoVerification | null>(null);
  const [syncReceipt, setSyncReceipt] = useState<GitHubSyncReceipt | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [geminiStatus, setGeminiStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [gmailStatus, setGmailStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [gmailThreads, setGmailThreads] = useState<GmailSyncedMessage[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>(GEMINI_MODELS[0]);
  const [cacheStats, setCacheStats] = useState<CacheStats>(() => getCacheStats());
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const createAdapter = (patOverride?: string) =>
    new GitHubDatabaseAdapter(githubConfig, patOverride ?? githubPat);

  const focusField = (id: string) => {
    document.getElementById(id)?.focus();
  };

  const handleTestConnection = async () => {
    if (!githubPat.trim()) {
      focusField('github-pat-input');
      setStatusMessage({ type: 'error', text: 'Enter your GitHub Personal Access Token above or click Paste PAT first.' });
      return;
    }
    setBusyAction('verify');
    setStatusMessage(null);
    try {
      const adapter = createAdapter();
      const res = await adapter.verifyConnection();
      setVerification(res);
      if (res.ok) {
        setStatusMessage({
          type: 'success',
          text: `Connected to ${res.fullName} (${res.isPrivate ? 'PRIVATE REPO' : 'PUBLIC REPO'}) in ${res.latencyMs}ms.`
        });
      } else {
        setStatusMessage({ type: 'error', text: res.error || 'Connection failed.' });
      }
    } catch (err) {
      setStatusMessage({ type: 'error', text: err instanceof Error ? err.message : 'GitHub check failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleOneClickPasteGitHubAndSync = async () => {
    try {
      const clipText = (await navigator.clipboard.readText()).trim();
      if (!clipText) {
        setStatusMessage({ type: 'error', text: 'Clipboard is empty. Copy your GitHub PAT first.' });
        return;
      }
      setGithubPat(clipText);
      setBusyAction('pull');
      const adapter = createAdapter(clipText);
      const v = await adapter.verifyConnection();
      setVerification(v);
      if (!v.ok) {
        setBusyAction(null);
        setStatusMessage({ type: 'error', text: v.error || 'Token invalid.' });
        return;
      }
      const res = await adapter.pullFullSnapshot();
      setBusyAction(null);
      if (res.ok && res.bundle) {
        onHydrateFromDb({
          profile: res.bundle.profile,
          jobs: res.bundle.jobs,
          applications: res.bundle.applications
        });
        setLastSyncedAt(res.bundle.metadata?.lastSyncedAt || new Date().toISOString());
        setStatusMessage({
          type: 'success',
          text: `1-Click Connected to ${v.fullName} (${v.isPrivate ? 'PRIVATE' : 'PUBLIC'}) & synced ${res.bundle.jobs.length} jobs!`
        });
      } else {
        setStatusMessage({ type: 'success', text: `Connected to ${v.fullName}. Click Push State to initialize.` });
      }
    } catch {
      setStatusMessage({ type: 'error', text: 'Clipboard permission blocked — paste token directly in the box below.' });
    }
  };

  const handlePushToGitHubDb = async () => {
    if (!githubPat.trim()) {
      focusField('github-pat-input');
      setStatusMessage({ type: 'error', text: 'Enter your GitHub Personal Access Token above before pushing to Private DB.' });
      return;
    }
    setBusyAction('push');
    setStatusMessage(null);
    try {
      const adapter = createAdapter();
      const receipt = await adapter.pushFullSnapshot({
        profile,
        jobs,
        applications
      });
      setSyncReceipt(receipt);
      if (receipt.ok) {
        setLastSyncedAt(receipt.timestamp);
        setStatusMessage({
          type: 'success',
          text: `Pushed 4 JSON collections (profile, ${jobs.length} jobs, ${applications.length} apps, metadata) to ${githubConfig.owner}/${githubConfig.repo} in ${receipt.latencyMs}ms.`
        });
      } else {
        setStatusMessage({ type: 'error', text: receipt.error || 'Failed to push database snapshot.' });
      }
    } catch (err) {
      setStatusMessage({ type: 'error', text: err instanceof Error ? err.message : 'Push failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullFromGitHubDb = async () => {
    if (!githubPat.trim()) {
      focusField('github-pat-input');
      setStatusMessage({ type: 'error', text: 'Enter your GitHub Personal Access Token above before pulling from Private DB.' });
      return;
    }
    setBusyAction('pull');
    setStatusMessage(null);
    try {
      const adapter = createAdapter();
      const res = await adapter.pullFullSnapshot();
      if (res.ok && res.bundle) {
        onHydrateFromDb({
          profile: res.bundle.profile,
          jobs: res.bundle.jobs,
          applications: res.bundle.applications
        });
        const synced = res.bundle.metadata?.lastSyncedAt || new Date().toISOString();
        setLastSyncedAt(synced);
        setStatusMessage({
          type: 'success',
          text: `Pulled live data from ${githubConfig.owner}/${githubConfig.repo} (${res.bundle.jobs.length} jobs, ${res.bundle.applications.length} apps) in ${res.latencyMs}ms.`
        });
      } else {
        setStatusMessage({ type: 'error', text: res.error || 'Failed to pull from GitHub DB.' });
      }
    } catch (err) {
      setStatusMessage({ type: 'error', text: err instanceof Error ? err.message : 'Pull failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopySyncLink = async () => {
    const params = new URLSearchParams();
    if (geminiKey.trim()) params.set('gemini', geminiKey.trim());
    if (githubPat.trim()) params.set('ghpat', githubPat.trim());
    if (gmailClientId.trim()) params.set('gmailclient', gmailClientId.trim());
    const url = `${window.location.origin}${window.location.pathname}#${params.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      setStatusMessage({ type: 'error', text: 'Clipboard blocked — copy current settings manually.' });
    }
  };

  const handleDisconnectPat = () => {
    setGithubPat('');
    setVerification(null);
    setSyncReceipt(null);
    setStatusMessage({ type: 'success', text: 'Cleared GitHub PAT from local browser vault.' });
  };

  const handleTestGemini = async (keyOverride?: string) => {
    const candidate = (keyOverride ?? geminiKey).trim();
    if (!candidate) {
      focusField('gemini-key-input');
      setGeminiStatus({ ok: false, message: 'Paste your Google Gemini API key above or click Paste Key first.' });
      return;
    }
    setBusyAction('gemini');
    setGeminiStatus(null);
    try {
      const res = await testGeminiConnection(candidate, selectedModel);
      setGeminiStatus({ ok: res.ok, message: res.message });
    } catch (err) {
      setGeminiStatus({ ok: false, message: err instanceof Error ? err.message : 'Gemini test failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveGeminiClick = () => {
    if (!geminiKey.trim()) {
      focusField('gemini-key-input');
      setGeminiStatus({ ok: false, message: 'Enter or paste a Google Gemini API key before saving.' });
      return;
    }
    onSaveApiKey();
    setGeminiStatus({ ok: true, message: 'Gemini API key saved to browser vault.' });
  };

  const handleOneClickPasteGemini = async () => {
    try {
      const clip = (await navigator.clipboard.readText()).trim();
      if (!clip) {
        setGeminiStatus({ ok: false, message: 'Clipboard is empty. Copy your Gemini API key first.' });
        return;
      }
      setGeminiKey(clip);
      await handleTestGemini(clip);
    } catch {
      focusField('gemini-key-input');
      setGeminiStatus({ ok: false, message: 'Clipboard permission blocked — paste your API key into the input box above.' });
    }
  };

  const handleConnectGmailOneClick = async () => {
    if (!gmailClientId.trim()) {
      focusField('gmail-client-id');
      setGmailStatus({
        ok: false,
        message: 'Paste your Google OAuth Web Client ID above first (create one in Google Cloud Credentials with this origin).'
      });
      return;
    }
    setBusyAction('gmail-connect');
    setGmailStatus(null);
    try {
      const session = await connectGmailOneClick(gmailClientId);
      setGmailSession(session);
      setGmailStatus({
        ok: true,
        message: `Connected ${session.emailAddress} via Google OAuth2 in 1 click!`
      });
    } catch (err) {
      setGmailStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Google OAuth sign-in failed.'
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncGmailNow = async () => {
    if (!gmailSession) return;
    setBusyAction('gmail-sync');
    setGmailStatus(null);
    try {
      const msgs = await syncRecruiterEmails(gmailSession.accessToken, 8);
      setGmailThreads(msgs);
      setGmailStatus({
        ok: true,
        message: `Synced ${msgs.length} recent job & recruiter threads from ${gmailSession.emailAddress}.`
      });
    } catch (err) {
      setGmailStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to sync Gmail messages.'
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearCache = () => {
    const prevCount = cacheStats.entryCount;
    clearAllAiCache();
    setCacheStats(getCacheStats());
    setCacheNotice(prevCount > 0 ? `Cleared ${prevCount} cached entries.` : 'Cache is already empty.');
    setTimeout(() => setCacheNotice(null), 2500);
    onCacheCleared?.();
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      {/* 1. Private GitHub Repository Database Card */}
      <div className="bg-white border border-[#e3e7e7] rounded-2xl p-6 space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#eef1f1]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e3f6ec] flex items-center justify-center">
              <Database className="w-5 h-5 text-[#047857]" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1a3338] flex items-center gap-2">
                <span>Private GitHub Repository Database</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#d3f3df] text-[#14532d]">
                  ZERO COST
                </span>
              </h3>
              <p className="text-xs text-[#5b6b70]">
                Persist your resume profile, job targets, and applications directly in {githubConfig.owner}/{githubConfig.repo}.
              </p>
            </div>
          </div>

          {lastSyncedAt && (
            <div className="text-right font-mono text-[10px] text-[#047857]">
              <div>LAST SYNCED</div>
              <div className="text-[#5b6b70]">{new Date(lastSyncedAt).toLocaleTimeString()}</div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="text-[#5b6b70] mb-1 block font-medium">GitHub Owner</label>
            <input
              type="text"
              value={githubConfig.owner}
              onChange={(e) => setGithubConfig({ ...githubConfig, owner: e.target.value })}
              placeholder="mohithardu"
              className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217] font-mono focus:outline-none focus:border-[#1a3338]"
            />
          </div>

          <div>
            <label className="text-[#5b6b70] mb-1 block font-medium">Private DB Repository</label>
            <input
              type="text"
              value={githubConfig.repo}
              onChange={(e) => setGithubConfig({ ...githubConfig, repo: e.target.value })}
              placeholder="talentpulse-db"
              className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217] font-mono focus:outline-none focus:border-[#1a3338]"
            />
          </div>

          <div>
            <label className="text-[#5b6b70] mb-1 block font-medium">Branch</label>
            <input
              type="text"
              value={githubConfig.branch}
              onChange={(e) => setGithubConfig({ ...githubConfig, branch: e.target.value })}
              placeholder="main"
              className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217] font-mono focus:outline-none focus:border-[#1a3338]"
            />
          </div>
        </div>

        <div className="text-xs space-y-2">
          <div className="text-[#5b6b70] flex flex-wrap items-center justify-between gap-2 font-medium">
            <label htmlFor="github-pat-input" className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#047857]" />
              GitHub Personal Access Token (Browser-only storage)
            </label>
            <div className="flex items-center gap-3">
              <a
                href="https://github.com/settings/tokens/new?scopes=repo&description=TalentPulse-Private-DB"
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-[#0f766e] hover:underline inline-flex items-center gap-1"
              >
                Create Token (`repo`) <ExternalLink className="w-3 h-3" />
              </a>
              {githubPat && (
                <button
                  type="button"
                  onClick={handleDisconnectPat}
                  className="text-[11px] text-[#b42318] hover:underline flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear Token
                </button>
              )}
            </div>
          </div>
          <input
            id="github-pat-input"
            type="password"
            autoComplete="off"
            value={githubPat}
            onChange={(e) => setGithubPat(e.target.value)}
            placeholder="github_pat_... or gho_... (repo scope)"
            className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217] font-mono focus:outline-none focus:border-[#1a3338]"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-xs text-[#3c4d52] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={githubConfig.autoSync}
              onChange={(e) => setGithubConfig({ ...githubConfig, autoSync: e.target.checked })}
              className="rounded border-[#e3e7e7] text-[#1a3338] focus:ring-0"
            />
            <span>Auto-push updates to private GitHub DB on CRM edits</span>
          </label>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            disabled={busyAction === 'verify'}
            onClick={handleTestConnection}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#f4f6f6] hover:bg-[#eaeded] border border-[#e3e7e7] text-[#1a3338] text-xs font-medium transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'verify' ? 'animate-spin' : ''}`} />
            <span>{busyAction === 'verify' ? 'Testing...' : 'Test Connection'}</span>
          </button>

          <button
            type="button"
            disabled={busyAction === 'push'}
            onClick={handlePushToGitHubDb}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-xs font-medium transition-colors disabled:opacity-60"
          >
            <UploadCloud className="w-3.5 h-3.5 text-[#0fddcc]" />
            <span>{busyAction === 'push' ? 'Pushing...' : 'Push State'}</span>
          </button>

          <button
            type="button"
            disabled={busyAction === 'pull'}
            onClick={handlePullFromGitHubDb}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#e3f6ec] hover:bg-[#d3f3df] text-[#14532d] text-xs font-medium transition-colors disabled:opacity-60"
          >
            <DownloadCloud className="w-3.5 h-3.5" />
            <span>{busyAction === 'pull' ? 'Pulling...' : 'Pull State'}</span>
          </button>

          <button
            type="button"
            disabled={busyAction === 'pull'}
            onClick={handleOneClickPasteGitHubAndSync}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#f4f6f6] border border-[#e3e7e7] text-[#3c4d52] text-xs font-medium transition-colors"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Paste PAT</span>
          </button>

          {(githubPat.trim() || geminiKey.trim()) && (
            <button
              type="button"
              onClick={handleCopySyncLink}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#f4f6f6] border border-[#e3e7e7] text-[#0f766e] text-xs font-medium transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{linkCopied ? 'Sync Link Copied!' : 'Copy Browser Sync Link'}</span>
            </button>
          )}
        </div>

        {statusMessage && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
              statusMessage.type === 'success'
                ? 'bg-[#e3f6ec] border-[#d3f3df] text-[#14532d]'
                : 'bg-[#fcdcd8] border-[#fcdcd8] text-[#8a1c13]'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {verification?.ok && (
          <div className="p-3.5 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7] text-[11px] font-mono text-[#3c4d52] grid grid-cols-2 md:grid-cols-4 gap-2">
            <div>
              <span className="text-[#8a979b] block">REPO</span>
              <span className="text-[#0a1217]">{verification.fullName}</span>
            </div>
            <div>
              <span className="text-[#8a979b] block">VISIBILITY</span>
              <span className={verification.isPrivate ? 'text-[#14532d] font-bold' : 'text-[#6b4309] font-bold'}>
                {verification.isPrivate ? 'PRIVATE' : 'PUBLIC'}
              </span>
            </div>
            <div>
              <span className="text-[#8a979b] block">WRITE ACCESS</span>
              <span className="text-[#14532d] font-bold">{verification.canPush ? 'GRANTED' : 'READ-ONLY'}</span>
            </div>
            <div>
              <span className="text-[#8a979b] block">LATENCY</span>
              <span className="text-[#0a1217]">{verification.latencyMs}ms</span>
            </div>
          </div>
        )}

        {syncReceipt && syncReceipt.ok && (
          <div className="p-3.5 rounded-xl bg-[#f4f6f6] border border-[#d3f3df] text-[11px] font-mono space-y-1">
            <div className="text-[#14532d] font-semibold">GITHUB COMMIT RECEIPTS</div>
            {syncReceipt.results.map((r) => (
              <div key={r.path} className="flex items-center justify-between text-[#3c4d52]">
                <span>{r.path}</span>
                <span className="text-[#8a979b]">sha:{r.commitSha?.slice(0, 7) || 'ok'}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. Google Gemini API Settings Card (@google/genai SDK) */}
      <div className="bg-white border border-[#e3e7e7] rounded-2xl p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#eef1f1]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#dce8fb] flex items-center justify-center">
              <Sliders className="w-5 h-5 text-[#1e4f8a]" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1a3338]">Google Gemini API (`@google/genai`)</h3>
              <p className="text-xs text-[#5b6b70]">
                Active Gemini 3.8 / 3.5 Flash SDK with response caching for LinkedIn/Naukri rewrites, Cover Letters &amp; Outreach.
              </p>
            </div>
          </div>

          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#eef3fb] text-[#1e4f8a] text-xs font-medium hover:bg-[#dce8fb]"
          >
            Get Free Key <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="md:col-span-2">
            <label htmlFor="gemini-key-input" className="text-[#5b6b70] mb-1.5 block font-medium">
              Google Gemini API Key
            </label>
            <div className="relative">
              <Key className="w-4 h-4 text-[#8a979b] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="gemini-key-input"
                type="password"
                autoComplete="off"
                placeholder="AIzaSy..."
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg pl-9 pr-3 py-2 text-[#0a1217] font-mono focus:outline-none focus:border-[#1a3338]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="gemini-model-select" className="text-[#5b6b70] mb-1.5 block font-medium">
              Active Model
            </label>
            <select
              id="gemini-model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217] font-mono"
            >
              {GEMINI_MODELS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleSaveGeminiClick}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-xs font-medium transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-[#0fddcc]" />
            <span>{keySaved ? 'Saved to Local Vault!' : 'Save Key'}</span>
          </button>

          <button
            type="button"
            disabled={busyAction === 'gemini'}
            onClick={() => handleTestGemini()}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#eef3fb] hover:bg-[#dce8fb] text-[#1e4f8a] text-xs font-medium transition-colors disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{busyAction === 'gemini' ? 'Testing Gemini...' : 'Test Gemini Connection'}</span>
          </button>

          <button
            type="button"
            disabled={busyAction === 'gemini'}
            onClick={handleOneClickPasteGemini}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-[#f4f6f6] border border-[#e3e7e7] text-[#3c4d52] text-xs font-medium transition-colors"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Paste Key</span>
          </button>
        </div>

        {geminiStatus && (
          <div
            className={`p-3 rounded-xl text-xs ${
              geminiStatus.ok ? 'bg-[#e3f6ec] text-[#14532d]' : 'bg-[#fcdcd8] text-[#8a1c13]'
            }`}
          >
            {geminiStatus.message}
          </div>
        )}
      </div>

      {/* 3. 1-Click Gmail Connect & Mail Sync Card */}
      <div className="bg-white border border-[#e3e7e7] rounded-2xl p-6 space-y-4 shadow-sm text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#eef1f1]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#f3effa] flex items-center justify-center">
              <Mail className="w-5 h-5 text-[#5b3a99]" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1a3338]">1-Click Gmail OAuth &amp; Recruiter Mail Sync</h3>
              <p className="text-[#5b6b70]">
                Connect Gmail via Google Identity Services (`gmail.readonly` + `gmail.send`) using your OAuth Web Client ID.
              </p>
            </div>
          </div>

          {gmailSession && (
            <span className="px-2.5 py-1 rounded-full bg-[#d3f3df] text-[#14532d] font-mono text-[11px] font-semibold">
              {gmailSession.emailAddress}
            </span>
          )}
        </div>

        <div>
          <label htmlFor="gmail-client-id" className="text-[#5b6b70] mb-1 block font-medium">
            Google OAuth Web Client ID (Origin: {typeof window !== 'undefined' ? window.location.origin : 'https://mohithardu.github.io'})
          </label>
          <input
            id="gmail-client-id"
            type="text"
            value={gmailClientId}
            onChange={(e) => setGmailClientId(e.target.value)}
            placeholder="1234567890-abc...apps.googleusercontent.com"
            className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217] font-mono focus:outline-none focus:border-[#1a3338]"
          />
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={busyAction === 'gmail-connect'}
            onClick={handleConnectGmailOneClick}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white font-medium disabled:opacity-60"
          >
            <Mail className="w-3.5 h-3.5 text-[#0fddcc]" />
            <span>{busyAction === 'gmail-connect' ? 'Opening Google...' : 'Connect Gmail in 1 Click'}</span>
          </button>

          {gmailSession && (
            <>
              <button
                type="button"
                disabled={busyAction === 'gmail-sync'}
                onClick={handleSyncGmailNow}
                className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#e3f6ec] hover:bg-[#d3f3df] text-[#14532d] font-medium"
              >
                <Inbox className="w-3.5 h-3.5" />
                <span>{busyAction === 'gmail-sync' ? 'Syncing...' : 'Sync Recruiter Emails Now'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGmailSession(null);
                  setGmailThreads([]);
                  setGmailStatus({ ok: true, message: 'Disconnected Gmail session.' });
                }}
                className="px-3 py-2 rounded-full text-[#8a1c13] hover:bg-[#fcdcd8]"
              >
                Disconnect
              </button>
            </>
          )}
        </div>

        {gmailStatus && (
          <div className={`p-3 rounded-xl ${gmailStatus.ok ? 'bg-[#e3f6ec] text-[#14532d]' : 'bg-[#fcdcd8] text-[#8a1c13]'}`}>
            {gmailStatus.message}
          </div>
        )}

        {gmailThreads.length > 0 && (
          <div className="space-y-2 pt-1">
            {gmailThreads.map((t) => (
              <div key={t.id} className="p-2.5 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7]">
                <div className="font-semibold text-[#1a3338]">{t.subject}</div>
                <div className="text-[11px] text-[#5b6b70]">{t.from}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Response Cache & Security Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white border border-[#e3e7e7] rounded-2xl p-5 space-y-3 shadow-sm text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#1a3338] flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#0f766e]" />
              Response Cache Metrics
            </h3>
            <button
              type="button"
              onClick={handleClearCache}
              className="text-[11px] text-[#8a1c13] hover:underline"
            >
              Clear Cache
            </button>
          </div>
          <p className="text-[#5b6b70]">
            Repeated prompts &amp; job syncs hit deterministic cache first so AI tokens are never wasted.
          </p>
          <div className="grid grid-cols-3 gap-2 pt-1 font-mono text-center">
            <div className="p-2.5 rounded-xl bg-[#f4f6f6]">
              <div className="text-[#8a979b] text-[10px]">CACHED</div>
              <div className="text-sm font-bold text-[#1a3338]">{cacheStats.entryCount}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#e3f6ec]">
              <div className="text-[#14532d] text-[10px]">HITS</div>
              <div className="text-sm font-bold text-[#14532d]">{cacheStats.hits}</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#eef3fb]">
              <div className="text-[#1e4f8a] text-[10px]">SAVED CALLS</div>
              <div className="text-sm font-bold text-[#1e4f8a]">{cacheStats.savedApiCalls}</div>
            </div>
          </div>
          {cacheNotice && (
            <div className="text-[11px] font-medium text-[#0f766e]">{cacheNotice}</div>
          )}
        </div>

        <div className="bg-white border border-[#e3e7e7] rounded-2xl p-5 space-y-3 shadow-sm text-xs flex flex-col justify-between">
          <div className="space-y-1.5">
            <h3 className="text-sm font-bold text-[#1a3338] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#047857]" />
              OWASP Security Testing Gate
            </h3>
            <p className="text-[#5b6b70]">
              Audited against OWASP WSTG v4 &amp; Top 10:2025: zero hardcoded tokens, zero raw innerHTML/XSS sinks, zero unconsented tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={openSecurityModal}
            className="w-full py-2 rounded-full bg-[#e3f6ec] hover:bg-[#d3f3df] text-[#14532d] font-semibold transition-colors"
          >
            Inspect Live OWASP Security Report
          </button>
        </div>
      </div>
    </div>
  );
};
