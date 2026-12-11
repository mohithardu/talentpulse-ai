import React, { useState } from 'react';
import { generateOutreachWithAi } from '../../lib/outreachTemplates';
import {
  connectGmailOneClick,
  syncRecruiterEmails,
  sendEmailViaGmailApi,
  type GmailSession,
  type GmailSyncedMessage
} from '../../lib/gmailSync';
import type { CandidateProfile, OutreachDraft, UploadedResumeFile } from '../../types';
import {
  Mail,
  Send,
  Copy,
  Check,
  RefreshCw,
  Sparkles,
  Zap,
  ExternalLink,
  MessageSquare,
  Inbox
} from 'lucide-react';

interface ColdEmailGeneratorProps {
  profile: CandidateProfile;
  geminiKey: string;
  gmailClientId: string;
  gmailSession: GmailSession | null;
  setGmailSession: React.Dispatch<React.SetStateAction<GmailSession | null>>;
  uploadedResume?: UploadedResumeFile | null;
  onOpenSettings: () => void;
}

export const ColdEmailGenerator: React.FC<ColdEmailGeneratorProps> = ({
  profile,
  geminiKey,
  gmailClientId,
  gmailSession,
  setGmailSession,
  uploadedResume,
  onOpenSettings
}) => {
  const [targetCompany, setTargetCompany] = useState('Razorpay');
  const [targetRole, setTargetRole] = useState('Data Analyst / Python Automation');
  const [recipientName, setRecipientName] = useState('Hiring Manager');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientDesignation, setRecipientDesignation] = useState('Talent Acquisition Lead');
  const [metric, setMetric] = useState(
    'built full-stack React/Express/Prisma task workflows and MySQL-backed management systems'
  );
  const [framework, setFramework] = useState<
    | 'Direct Value Hook'
    | 'Problem-Solving / Telematics'
    | 'Concise InMail (<300 Chars)'
    | 'WhatsApp Quick Note'
    | 'Follow-up Reminder'
  >('Direct Value Hook');
  const [draft, setDraft] = useState<OutreachDraft | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [syncedEmails, setSyncedEmails] = useState<GmailSyncedMessage[]>([]);
  const [mailBusy, setMailBusy] = useState(false);
  const [mailNotice, setMailNotice] = useState<string | null>(null);

  const handleGenerate = async (forceRegenerate = false) => {
    setLoading(true);
    const out = await generateOutreachWithAi({
      candidateName: profile.fullName,
      candidateTitle: 'Full-Stack Software Developer',
      candidateExperienceSummary: 'Python automation, SQL pipelines, and telematics APIs at Full-Stack & AI Systems',
      targetCompany,
      targetRole,
      recipientName,
      recipientDesignation,
      keyMetricOrAchievement: metric,
      framework,
      geminiKey,
      forceRegenerate
    });
    setDraft(out);
    setLoading(false);
  };

  const handleCopy = () => {
    if (!draft) return;
    const textToCopy = draft.subject ? `Subject: ${draft.subject}\n\n${draft.body}` : draft.body;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleOneClickGmailConnectAndSync = async () => {
    if (!gmailClientId.trim()) {
      onOpenSettings();
      return;
    }
    setMailBusy(true);
    setMailNotice(null);
    try {
      let session = gmailSession;
      if (!session) {
        session = await connectGmailOneClick(gmailClientId);
        setGmailSession(session);
      }
      const msgs = await syncRecruiterEmails(session.accessToken, 8);
      setSyncedEmails(msgs);
      setMailNotice(`Synced ${msgs.length} recruiter threads from ${session.emailAddress}.`);
    } catch (err) {
      setMailNotice(err instanceof Error ? err.message : 'Gmail sync failed.');
    } finally {
      setMailBusy(false);
    }
  };

  const handleSendDirectViaGmail = async () => {
    if (!gmailSession || !draft || !recipientEmail.trim()) return;
    setMailBusy(true);
    setMailNotice(null);
    const res = await sendEmailViaGmailApi(gmailSession.accessToken, {
      to: recipientEmail.trim(),
      subject: draft.subject || `Application: ${targetRole} - ${profile.fullName}`,
      body: draft.body,
      attachment: uploadedResume
        ? {
            filename: uploadedResume.name,
            mimeType: uploadedResume.mimeType,
            base64Data: uploadedResume.base64Data
          }
        : null
    });
    setMailBusy(false);
    setMailNotice(
      res.ok
        ? `Sent directly via Gmail API (Message ID: ${res.messageId})`
        : `Send error: ${res.error}`
    );
  };

  const gmailComposeUrl = draft
    ? `https://mail.google.com/mail/?view=cm&fs=1${
        recipientEmail ? `&to=${encodeURIComponent(recipientEmail)}` : ''
      }&su=${encodeURIComponent(draft.subject || `Application: ${targetRole}`)}&body=${encodeURIComponent(draft.body)}`
    : '#';

  const whatsappUrl = draft ? `https://wa.me/?text=${encodeURIComponent(draft.body)}` : '#';
  const quickCompanies = ['Google', 'Razorpay', 'Swiggy', 'Zomato'];

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      {/* Top Hero Header matching exact clean layout */}
      <section className="nh-hero-gradient rounded-[28px] p-6 sm:p-10 text-center space-y-5 border border-[#e3e7e7]/60">
        <div className="max-w-2xl mx-auto space-y-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#1e4f8a]">Max Plan</span>
          <h1 className="text-[30px] sm:text-[38px] font-semibold tracking-[-0.03em] text-[#1a3338]">
            Reach out to recruiters directly
          </h1>
          <p className="text-[14px] text-[#5b6b70]">
            85% of jobs are filled through networking. Target hiring managers directly from your own Gmail, LinkedIn Note (&lt;300 chars), or WhatsApp DM.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-2 text-xs">
          {quickCompanies.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setTargetCompany(c)}
              className={`px-3.5 py-1.5 rounded-full border transition-colors ${
                targetCompany === c
                  ? 'bg-[#1a3338] text-white border-[#1a3338]'
                  : 'bg-white text-[#3c4d52] border-[#e3e7e7] hover:bg-[#f4f6f6]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {/* Compact Synced Threads (shown only after syncing) */}
      {syncedEmails.length > 0 && (
        <section className="bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <h3 className="text-sm font-semibold text-[#1a3338] flex items-center gap-2">
              <Inbox className="w-4 h-4 text-[#047857]" />
              Synced Recruiter Gmail Threads ({syncedEmails.length})
            </h3>
            <span className="text-[#047857] font-mono">{gmailSession?.emailAddress}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {syncedEmails.map((m) => (
              <div key={m.id} className="p-3 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7] space-y-1">
                <div className="font-semibold text-[#1a3338] truncate">{m.subject}</div>
                <div className="text-[11px] text-[#5b6b70] truncate">{m.from}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Parameters Panel */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#1a3338] flex items-center gap-2 pb-2 border-b border-[#eef1f1]">
            <Mail className="w-4 h-4 text-[#1e4f8a]" />
            <span>Outreach Parameters</span>
          </h3>

          <div className="space-y-3 text-xs">
            <div>
              <label className="text-[#5b6b70] mb-1.5 block font-medium">Channel & Framework</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { label: 'Value Email', value: 'Direct Value Hook' },
                    { label: 'LinkedIn Note', value: 'Concise InMail (<300 Chars)' },
                    { label: 'WhatsApp DM', value: 'WhatsApp Quick Note' },
                    { label: 'Follow-up Note', value: 'Follow-up Reminder' },
                    { label: 'Tech Pitch', value: 'Problem-Solving / Telematics' }
                  ] as const
                ).map((item) => (
                  <button
                    type="button"
                    key={item.value}
                    onClick={() => setFramework(item.value)}
                    className={`p-2 rounded-xl border text-left font-medium transition-colors ${
                      framework === item.value
                        ? 'bg-[#1a3338] border-[#1a3338] text-white'
                        : 'bg-[#f4f6f6] border-[#e3e7e7] text-[#3c4d52] hover:text-[#0a1217]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[#5b6b70] mb-1 block font-medium">Target Company</label>
                <input
                  type="text"
                  value={targetCompany}
                  onChange={(e) => setTargetCompany(e.target.value)}
                  className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
                />
              </div>
              <div>
                <label className="text-[#5b6b70] mb-1 block font-medium">Target Role</label>
                <input
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[#5b6b70] mb-1 block font-medium">Recipient Name</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
                />
              </div>
              <div>
                <label className="text-[#5b6b70] mb-1 block font-medium">Recipient Email</label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="hr@company.com"
                  className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
                />
              </div>
            </div>

            <div>
              <label className="text-[#5b6b70] mb-1 block font-medium">Designation</label>
              <input
                type="text"
                value={recipientDesignation}
                onChange={(e) => setRecipientDesignation(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              />
            </div>

            <div>
              <label className="text-[#5b6b70] mb-1 block font-medium">Verified Achievement Metric</label>
              <textarea
                rows={2}
                value={metric}
                onChange={(e) => setMetric(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => handleGenerate(false)}
                className="flex-1 py-2.5 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="w-3.5 h-3.5 text-[#0fddcc]" />
                <span>{loading ? 'Writing...' : 'Generate Outreach'}</span>
              </button>

              <button
                type="button"
                disabled={mailBusy}
                onClick={handleOneClickGmailConnectAndSync}
                title={gmailSession ? `Sync Gmail (${gmailSession.emailAddress})` : '1-Click Gmail Connect & Sync'}
                className="px-3.5 py-2.5 rounded-full border border-[#e3e7e7] bg-[#f4f6f6] hover:bg-[#eaeded] text-[#1a3338] flex items-center gap-1.5 font-medium"
              >
                <Inbox className="w-3.5 h-3.5 text-[#0f766e]" />
                <span>{mailBusy ? 'Syncing...' : 'Sync Mail'}</span>
              </button>

              {geminiKey && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleGenerate(true)}
                  title="Force Regenerate with Gemini AI"
                  className="px-3.5 py-2.5 rounded-full border border-[#e3e7e7] bg-white hover:bg-[#f4f6f6] text-[#1a3338]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                </button>
              )}
            </div>
            {mailNotice && (
              <p className="text-[11px] text-[#0f766e]">{mailNotice}</p>
            )}
          </div>
        </div>

        {/* Draft Output Preview */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#e3e7e7] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#eef1f1]">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#0f766e]" />
              <span className="text-sm font-semibold text-[#1a3338]">Outreach Draft Preview</span>
              {draft && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono ${
                    draft.type === 'LinkedIn Note' && draft.charCount > 300
                      ? 'bg-[#fcdcd8] text-[#8a1c13]'
                      : 'bg-[#e3f6ec] text-[#14532d]'
                  }`}
                >
                  {draft.charCount} chars
                </span>
              )}
              {draft?.source && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#f4f6f6] text-[#3c4d52] text-[10.5px] font-mono">
                  {draft.source === 'cache' ? (
                    <Zap className="w-3 h-3 text-[#0f766e]" />
                  ) : (
                    <Sparkles className="w-3 h-3 text-[#1e4f8a]" />
                  )}
                  {draft.source === 'cache' ? 'Cached' : draft.source === 'gemini' ? 'Gemini AI' : 'Template'}
                </span>
              )}
            </div>

            {draft && (
              <div className="flex flex-wrap items-center gap-2">
                {gmailSession && recipientEmail.trim() && (
                  <button
                    type="button"
                    disabled={mailBusy}
                    onClick={handleSendDirectViaGmail}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#14532d] text-white text-xs font-medium hover:opacity-90"
                  >
                    <Send className="w-3 h-3" /> Send API Now
                  </button>
                )}
                <a
                  href={gmailComposeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#eef3fb] text-[#1e4f8a] text-xs font-medium hover:bg-[#dce8fb]"
                >
                  Gmail Compose <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#e3f6ec] text-[#14532d] text-xs font-medium hover:bg-[#d3f3df]"
                >
                  WhatsApp <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1a3338] text-white text-xs font-medium hover:bg-[#244148]"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#0fddcc]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}
          </div>

          {!draft ? (
            <div className="py-16 text-center text-xs text-[#8a979b]">
              Choose a channel and click <strong>Generate Outreach</strong> to build a factual, plain-English recruiter message.
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {draft.subject && (
                <div className="p-3 rounded-xl bg-[#f4f6f6] border border-[#e3e7e7]">
                  <span className="text-[#5b6b70] font-medium">Subject: </span>
                  <span className="text-[#0a1217] font-semibold">{draft.subject}</span>
                </div>
              )}
              <textarea
                rows={12}
                value={draft.body}
                onChange={(e) => setDraft({ ...draft, body: e.target.value, charCount: e.target.value.length })}
                className="w-full rounded-xl border border-[#e3e7e7] bg-[#f4f6f6]/40 p-4 text-[13px] text-[#0a1217] leading-relaxed focus:outline-none focus:border-[#1a3338]"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
