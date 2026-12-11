import React, { useState } from 'react';
import { Briefcase, Plus, Trash2, ExternalLink } from 'lucide-react';
import type { JobTarget } from '../../types';

interface ApplicationCrmProps {
  jobs: JobTarget[];
  setJobs: React.Dispatch<React.SetStateAction<JobTarget[]>>;
}

const KANBAN_COLUMNS: Array<{
  title: string;
  statuses: JobTarget['status'][];
  badgeBg: string;
  badgeText: string;
}> = [
  { title: 'Bookmarked', statuses: ['Identified', 'Tailored'], badgeBg: 'bg-[#eef1f1]', badgeText: 'text-[#3c4d52]' },
  { title: 'Applied', statuses: ['Applied', 'Outreach Sent'], badgeBg: 'bg-[#dce8fb]', badgeText: 'text-[#1e4f8a]' },
  { title: 'Interviewing', statuses: ['Interviewing'], badgeBg: 'bg-[#fde8b8]', badgeText: 'text-[#6b4309]' },
  { title: 'Accepted / Offered', statuses: ['Offered'], badgeBg: 'bg-[#d3f3df]', badgeText: 'text-[#14532d]' }
];

export const ApplicationCrm: React.FC<ApplicationCrmProps> = ({ jobs, setJobs }) => {
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newLocation, setNewLocation] = useState('Remote, India');
  const [newChannel, setNewChannel] = useState<JobTarget['channel']>('LinkedIn Easy Apply');
  const [newContactName, setNewContactName] = useState('');

  const handleAddJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newCompany.trim()) return;

    const job: JobTarget = {
      id: `job-${Date.now()}`,
      title: newTitle.trim(),
      company: newCompany.trim(),
      location: newLocation.trim() || 'India',
      description: '',
      channel: newChannel,
      contactName: newContactName.trim() || undefined,
      status: 'Identified',
      dateAdded: new Date().toISOString().split('T')[0],
      dateUpdated: new Date().toISOString().split('T')[0]
    };

    setJobs((prev) => [job, ...prev]);
    setNewTitle('');
    setNewCompany('');
    setNewContactName('');
    setIsAdding(false);
  };

  const handleUpdateStatus = (id: string, status: JobTarget['status']) => {
    setJobs((prev) =>
      prev.map((j) => (j.id === id ? { ...j, status, dateUpdated: new Date().toISOString().split('T')[0] } : j))
    );
  };

  const handleDelete = (id: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* NextHire /tracker Header */}
      <section className="nh-hero-gradient rounded-[28px] p-6 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#e3e7e7]/60">
        <div className="space-y-1.5">
          <h1 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.03em] text-[#1a3338]">
            Every application, in one place
          </h1>
          <p className="text-[14px] text-[#5b6b70]">
            Bookmark the jobs you like, move each one along as you apply and interview, and sync straight to your Private GitHub DB.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-xs font-medium shrink-0 self-start sm:self-center transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Opportunity</span>
        </button>
      </section>

      {isAdding && (
        <form onSubmit={handleAddJob} className="bg-white rounded-2xl border border-[#e3e7e7] p-5 space-y-4 shadow-sm">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Target Role</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Data Analyst"
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              />
            </div>
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Company</label>
              <input
                type="text"
                required
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                placeholder="Razorpay / Stripe"
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              />
            </div>
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Location</label>
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              />
            </div>
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Recruiter Contact</label>
              <input
                type="text"
                value={newContactName}
                onChange={(e) => setNewContactName(e.target.value)}
                placeholder="HR Name (optional)"
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              />
            </div>
            <div>
              <label className="text-[#5b6b70] font-medium block mb-1">Channel</label>
              <select
                value={newChannel}
                onChange={(e) => setNewChannel(e.target.value as JobTarget['channel'])}
                className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-3 py-2 text-[#0a1217]"
              >
                <option value="LinkedIn Easy Apply">LinkedIn Easy Apply</option>
                <option value="Naukri">Naukri</option>
                <option value="Company Portal">Company Portal</option>
                <option value="Email Outreach">Email Outreach</option>
                <option value="WhatsApp Recruiter">WhatsApp Recruiter</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 text-xs">
            <button
              type="button"
              onClick={() => setIsAdding(false)}
              className="px-4 py-1.5 rounded-full border border-[#e3e7e7] text-[#5b6b70] hover:bg-[#f4f6f6]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-1.5 rounded-full bg-[#1a3338] text-white font-medium hover:bg-[#244148]"
            >
              Save Target
            </button>
          </div>
        </form>
      )}

      {/* NextHire 4-Column Board: See where every job stands */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-semibold text-[#1a3338]">See where every job stands</h2>
          <span className="text-xs text-[#5b6b70]">Total tracked: {jobs.length}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {KANBAN_COLUMNS.map((col) => {
            const colJobs = jobs.filter((j) => col.statuses.includes(j.status));
            return (
              <div
                key={col.title}
                className="rounded-2xl bg-[#f4f6f6] border border-[#e3e7e7] p-3.5 space-y-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-[13px] font-semibold text-[#1a3338]">{col.title}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-semibold ${col.badgeBg} ${col.badgeText}`}>
                    {colJobs.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colJobs.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#e3e7e7] bg-white/50 p-4 text-center text-xs text-[#8a979b]">
                      No items in {col.title}
                    </div>
                  ) : (
                    colJobs.map((job) => (
                      <div
                        key={job.id}
                        className="bg-white rounded-xl border border-[#e3e7e7] p-3.5 space-y-2 shadow-sm hover:border-[#1a3338]/30 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-7 h-7 rounded-lg bg-[#f4f6f6] border border-[#e3e7e7] flex items-center justify-center font-semibold text-xs text-[#1a3338] shrink-0">
                              {job.company.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <div className="text-[13px] font-semibold text-[#1a3338] truncate">{job.title}</div>
                              <div className="text-[11.5px] text-[#5b6b70] truncate">{job.company}</div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDelete(job.id)}
                            aria-label="Delete target"
                            className="text-[#8a979b] hover:text-[#b42318] p-0.5 shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="text-[11px] text-[#5b6b70] flex flex-wrap gap-1.5 items-center">
                          <span className="px-2 py-0.5 rounded-full bg-[#f4f6f6] text-[#3c4d52]">{job.channel}</span>
                          {job.contactName && <span>· HR: {job.contactName}</span>}
                          {job.url && (
                            <a
                              href={job.url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#0f766e] hover:underline inline-flex items-center gap-0.5"
                            >
                              Link <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>

                        {job.notes && (
                          <p className="text-[11px] text-[#5b6b70] line-clamp-2">{job.notes}</p>
                        )}

                        <select
                          aria-label={`Status for ${job.title}`}
                          value={job.status}
                          onChange={(e) => handleUpdateStatus(job.id, e.target.value as JobTarget['status'])}
                          className="w-full rounded-lg border border-[#e3e7e7] bg-[#f4f6f6]/50 px-2 py-1 text-[11.5px] font-medium text-[#1a3338] focus:outline-none"
                        >
                          <option value="Identified">Bookmarked (Identified)</option>
                          <option value="Tailored">Bookmarked (Tailored)</option>
                          <option value="Applied">Applied</option>
                          <option value="Outreach Sent">Outreach Sent</option>
                          <option value="Interviewing">Interviewing</option>
                          <option value="Offered">Accepted / Offered</option>
                          <option value="Archived">Archived</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
