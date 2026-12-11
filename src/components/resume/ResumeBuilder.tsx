import React, { useState } from 'react';
import { Plus, Trash2, Sparkles, Loader2, Lock, Unlock, RefreshCw, GraduationCap, ExternalLink } from 'lucide-react';
import type { CandidateProfile, ProjectItem } from '../../types';
import { callGeminiApi } from '../../lib/geminiClient';
import { sanitizeAiText } from '../../lib/deAiAuditor';

interface ResumeBuilderProps {
  profile: CandidateProfile;
  setProfile: React.Dispatch<React.SetStateAction<CandidateProfile>>;
  targetJd?: string;
  geminiKey?: string;
}

export const ResumeBuilder: React.FC<ResumeBuilderProps> = ({
  profile,
  setProfile,
  targetJd = '',
  geminiKey = ''
}) => {
  const [activeSection, setActiveSection] = useState<'experience' | 'education' | 'skills' | 'projects' | 'profile'>('experience');
  const [tailoringId, setTailoringId] = useState<string | null>(null);
  const [syncingGithub, setSyncingGithub] = useState(false);
  const [githubSyncMsg, setGithubSyncMsg] = useState('');
  const [tailoringSkills, setTailoringSkills] = useState(false);
  const [lockedSections, setLockedSections] = useState<{ experience: boolean; education: boolean }>({
    experience: true,
    education: true
  });

  const toggleLock = (sec: 'experience' | 'education') => {
    setLockedSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };

  const updateProfileField = (field: keyof CandidateProfile, value: unknown) => {
    setProfile((prev) => ({ ...prev, [field]: value }));
  };

  const addExperienceBullet = (expId: string) => {
    setProfile((prev) => ({
      ...prev,
      experience: prev.experience.map((e) =>
        e.id === expId
          ? { ...e, bullets: [...e.bullets, 'Engineered automated Python workflow reducing manual reconciliation by 30%.'] }
          : e
      )
    }));
  };

  const updateBullet = (expId: string, bulletIdx: number, newText: string) => {
    setProfile((prev) => ({
      ...prev,
      experience: prev.experience.map((e) => {
        if (e.id !== expId) return e;
        const newBullets = [...e.bullets];
        newBullets[bulletIdx] = newText;
        return { ...e, bullets: newBullets };
      })
    }));
  };

  const removeBullet = (expId: string, bulletIdx: number) => {
    setProfile((prev) => ({
      ...prev,
      experience: prev.experience.map((e) =>
        e.id === expId ? { ...e, bullets: e.bullets.filter((_, i) => i !== bulletIdx) } : e
      )
    }));
  };

  const handleAiTailorExperience = async (expId: string) => {
    if (!geminiKey.trim()) return;
    const exp = profile.experience.find((e) => e.id === expId);
    if (!exp) return;

    setTailoringId(expId);
    const prompt = [
      `Refine these resume bullets to align with the Target JD while preserving 100% of original facts, numbers, and technologies.`,
      `ROLE: ${exp.role} at ${exp.company}`,
      `TARGET JD: ${targetJd}`,
      `CURRENT BULLETS:\n${exp.bullets.map((b, i) => `${i + 1}. ${b}`).join('\n')}`,
      `Return valid JSON: {"bullets": string[]} with exact same bullet count, stronger XYZ action verbs (no AI buzzwords).`
    ].join('\n\n');

    const res = await callGeminiApi(prompt, {
      namespace: 'resume_tailor_bullets',
      apiKey: geminiKey,
      jsonMode: true,
      temperature: 0.2
    });

    if (res.isLiveAi && res.text) {
      try {
        const parsed = JSON.parse(res.text) as { bullets?: string[] };
        if (Array.isArray(parsed.bullets) && parsed.bullets.length > 0) {
          const cleanBullets = parsed.bullets.map((b) => sanitizeAiText(b));
          setProfile((prev) => ({
            ...prev,
            experience: prev.experience.map((e) =>
              e.id === expId ? { ...e, bullets: cleanBullets } : e
            )
          }));
        }
      } catch {
        // leave bullets unchanged on parse failure
      }
    }
    setTailoringId(null);
  };

  const handleSyncGithubProjects = async () => {
    setSyncingGithub(true);
    setGithubSyncMsg('');
    try {
      const handleMatch = profile.github.match(/github\.com\/([^/]+)/i);
      const username = handleMatch?.[1] || 'mohithardu';
      const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=10`);
      if (!res.ok) throw new Error(`GitHub API ${res.status}`);
      const repos = (await res.json()) as Array<{
        id: number;
        name: string;
        description: string | null;
        language: string | null;
        homepage: string | null;
        html_url: string;
        fork: boolean;
      }>;

      const synced: ProjectItem[] = repos
        .filter((r) => !r.fork && r.name !== 'talentpulse-db' && r.name !== `${username}.github.io`)
        .slice(0, 6)
        .map((r) => ({
          id: `gh-${r.id}`,
          name: r.name
            .replace(/[-_]+/g, ' ')
            .replace(/\b\w/g, (ch) => ch.toUpperCase()),
          description: sanitizeAiText(
            r.description || `Production ${r.language || 'Software'} project hosted on github.com/${username}/${r.name}.`
          ),
          technologies: Array.from(new Set([r.language || 'TypeScript', 'Git', 'GitHub'])),
          link: r.homepage?.trim() || r.html_url
        }));

      if (synced.length > 0) {
        setProfile((prev) => {
          const existingByName = new Map(prev.projects.map((p) => [p.name.toLowerCase(), p]));
          for (const item of synced) {
            if (!existingByName.has(item.name.toLowerCase())) {
              existingByName.set(item.name.toLowerCase(), item);
            }
          }
          return { ...prev, projects: Array.from(existingByName.values()) };
        });
        setGithubSyncMsg(`Synced ${synced.length} public repositories from github.com/${username}`);
      } else {
        setGithubSyncMsg('No new public repositories found.');
      }
    } catch (err) {
      setGithubSyncMsg(err instanceof Error ? err.message : 'GitHub sync failed.');
    } finally {
      setSyncingGithub(false);
    }
  };

  const handleTailorSkillsToJd = async () => {
    setTailoringSkills(true);
    const jdLower = (targetJd || 'Python SQL PostgreSQL FastAPI React TypeScript REST API').toLowerCase();

    // Deterministically move JD-matching skills to the front of each bucket
    setProfile((prev) => {
      const reorder = (list: string[]) => {
        const matched = list.filter((s) => jdLower.includes(s.toLowerCase().split(' ')[0]));
        const rest = list.filter((s) => !matched.includes(s));
        return [...matched, ...rest];
      };
      return {
        ...prev,
        skills: {
          languages: reorder(prev.skills.languages),
          frameworks: reorder(prev.skills.frameworks),
          databases: reorder(prev.skills.databases),
          cloud: reorder(prev.skills.cloud),
          tools: reorder(prev.skills.tools)
        }
      };
    });

    if (geminiKey.trim() && targetJd.trim()) {
      const prompt = [
        `Rewrite the 2-sentence Professional Summary for ${profile.fullName} aligning ONLY relevant verified skills and GitHub projects to this JD.`,
        `DO NOT change companies, roles, or degrees. Experience stays locked.`,
        `JD: ${targetJd.slice(0, 700)}`,
        `Verified facts: ${profile.experience[0]?.company}, ${profile.projects.map((p) => p.name).join(', ')}. Skills: ${Object.values(profile.skills).flat().join(', ')}.`,
        `Enforce /no_ai_writing (WP:AISIGNS): plain Indian professional English, zero buzzwords or em-dashes. Return plain text only.`
      ].join('\n');

      const res = await callGeminiApi(prompt, {
        namespace: 'skills_summary_tailor',
        apiKey: geminiKey,
        temperature: 0.2
      });
      if (res.isLiveAi && res.text) {
        const cleanSummary = sanitizeAiText(res.text);
        if (cleanSummary.length > 40) {
          updateProfileField('summary', cleanSummary);
        }
      }
    }
    setTailoringSkills(false);
  };

  return (
    <div className="bg-white border border-[#e3e7e7] rounded-2xl p-5 space-y-5 shadow-sm">
      {/* Tab Navigation */}
      <div className="flex border-b border-[#eef1f1] gap-2 pb-3 overflow-x-auto">
        {([
          { id: 'experience', label: 'Experience', locked: lockedSections.experience },
          { id: 'education', label: 'Education', locked: lockedSections.education },
          { id: 'skills', label: 'Skills', locked: false },
          { id: 'projects', label: 'GitHub Projects', locked: false },
          { id: 'profile', label: 'Profile', locked: false }
        ] as const).map((sec) => (
          <button
            type="button"
            key={sec.id}
            onClick={() => setActiveSection(sec.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
              activeSection === sec.id
                ? 'bg-[#1a3338] text-white'
                : 'bg-[#f4f6f6] text-[#3c4d52] hover:bg-[#eaeded]'
            }`}
          >
            {sec.locked && <Lock className="w-3 h-3 text-[#0fddcc]" />}
            <span>{sec.label}</span>
          </button>
        ))}
      </div>

      {/* Experience Editor */}
      {activeSection === 'experience' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-[#1a3338] block">Work Experience (Verified Resume History)</span>
              <span className="text-[11px] text-[#5b6b70]">Locked sections stay unchanged during AI tailoring</span>
            </div>
            <button
              type="button"
              onClick={() => toggleLock('experience')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border ${
                lockedSections.experience
                  ? 'bg-[#edf9f6] border-[#a7f3d0] text-[#0f766e]'
                  : 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
              }`}
            >
              {lockedSections.experience ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{lockedSections.experience ? 'Locked (Verified)' : 'Unlocked (Editable)'}</span>
            </button>
          </div>

          {profile.experience.map((exp) => (
            <div key={exp.id} className="p-4 rounded-xl bg-[#f4f6f6]/70 border border-[#e3e7e7] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#0f766e] uppercase tracking-wider">
                  {exp.company} · {exp.startDate} – {exp.endDate}
                </span>
                {geminiKey.trim() && !lockedSections.experience && (
                  <button
                    type="button"
                    disabled={tailoringId === exp.id}
                    onClick={() => handleAiTailorExperience(exp.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-[11px] font-medium"
                  >
                    {tailoringId === exp.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3 text-[#0fddcc]" />
                    )}
                    <span>Tailor with Gemini</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#5b6b70] mb-1 block">Role Title</label>
                  <input
                    type="text"
                    readOnly={lockedSections.experience}
                    value={exp.role}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProfile((prev) => ({
                        ...prev,
                        experience: prev.experience.map((item) => (item.id === exp.id ? { ...item, role: val } : item))
                      }));
                    }}
                    className={`w-full border border-[#e3e7e7] rounded-lg px-3 py-1.5 text-xs text-[#0a1217] focus:outline-none ${
                      lockedSections.experience ? 'bg-[#f4f6f6] text-[#3c4d52] cursor-not-allowed' : 'bg-white focus:border-[#1a3338]'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#5b6b70] mb-1 block">Company</label>
                  <input
                    type="text"
                    readOnly={lockedSections.experience}
                    value={exp.company}
                    onChange={(e) => {
                      const val = e.target.value;
                      setProfile((prev) => ({
                        ...prev,
                        experience: prev.experience.map((item) => (item.id === exp.id ? { ...item, company: val } : item))
                      }));
                    }}
                    className={`w-full border border-[#e3e7e7] rounded-lg px-3 py-1.5 text-xs text-[#0a1217] focus:outline-none ${
                      lockedSections.experience ? 'bg-[#f4f6f6] text-[#3c4d52] cursor-not-allowed' : 'bg-white focus:border-[#1a3338]'
                    }`}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="text-[11px] text-[#5b6b70] block font-medium">Impact Bullets (XYZ Formula)</label>
                {exp.bullets.map((b, bIdx) => (
                  <div key={bIdx} className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly={lockedSections.experience}
                      value={b}
                      onChange={(e) => updateBullet(exp.id, bIdx, e.target.value)}
                      className={`flex-1 border border-[#e3e7e7] rounded-lg px-3 py-1.5 text-xs text-[#0a1217] focus:outline-none ${
                        lockedSections.experience ? 'bg-[#f4f6f6] text-[#3c4d52] cursor-not-allowed' : 'bg-white focus:border-[#1a3338]'
                      }`}
                    />
                    {!lockedSections.experience && (
                      <button
                        type="button"
                        onClick={() => removeBullet(exp.id, bIdx)}
                        className="p-1.5 text-[#8a979b] hover:text-[#b42318] transition-colors"
                        title="Remove bullet"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}

                {!lockedSections.experience && (
                  <button
                    type="button"
                    onClick={() => addExperienceBullet(exp.id)}
                    className="flex items-center gap-1.5 text-xs text-[#0f766e] hover:text-[#047857] font-medium pt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Action Bullet</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Education Editor (Locked by default) */}
      {activeSection === 'education' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-[#1a3338] flex items-center gap-1.5">
                <GraduationCap className="w-4 h-4 text-[#0f766e]" />
                <span>Verified Studies & Education</span>
              </span>
              <span className="text-[11px] text-[#5b6b70]">Protected from AI mutation while locked</span>
            </div>
            <button
              type="button"
              onClick={() => toggleLock('education')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border ${
                lockedSections.education
                  ? 'bg-[#edf9f6] border-[#a7f3d0] text-[#0f766e]'
                  : 'bg-[#fffbeb] border-[#fde68a] text-[#92400e]'
              }`}
            >
              {lockedSections.education ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              <span>{lockedSections.education ? 'Locked (Verified)' : 'Unlocked (Editable)'}</span>
            </button>
          </div>

          {profile.education.map((edu, idx) => (
            <div key={edu.id} className="p-4 rounded-xl bg-[#f4f6f6]/70 border border-[#e3e7e7] space-y-2.5 text-xs">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#0f766e]">
                <span>{edu.institution}</span>
                <span>{edu.graduationDate}</span>
              </div>
              <input
                type="text"
                readOnly={lockedSections.education}
                value={edu.degree}
                onChange={(e) => {
                  const val = e.target.value;
                  setProfile((prev) => ({
                    ...prev,
                    education: prev.education.map((item, i) => (i === idx ? { ...item, degree: val } : item))
                  }));
                }}
                className={`w-full border border-[#e3e7e7] rounded-lg px-3 py-1.5 text-[#0a1217] ${
                  lockedSections.education ? 'bg-[#f4f6f6] cursor-not-allowed' : 'bg-white'
                }`}
              />
            </div>
          ))}
        </div>
      )}

      {/* Skills Editor */}
      {activeSection === 'skills' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-[#eef1f1]">
            <span className="text-[#5b6b70]">Prioritize skills matching your Target JD while keeping Experience locked.</span>
            <button
              type="button"
              disabled={tailoringSkills}
              onClick={handleTailorSkillsToJd}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-[11px] font-medium"
            >
              {tailoringSkills ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3 text-[#0fddcc]" />}
              <span>Tailor Relevant Skills to JD</span>
            </button>
          </div>
          {[
            { key: 'languages' as const, label: 'Languages' },
            { key: 'frameworks' as const, label: 'Frameworks & Libraries' },
            { key: 'databases' as const, label: 'Databases & Caching' },
            { key: 'cloud' as const, label: 'Cloud & Protocols' },
            { key: 'tools' as const, label: 'Tools & DevOps' }
          ].map((field) => (
            <div key={field.key}>
              <label className="text-[#5b6b70] font-medium mb-1 block">{field.label} (comma-separated)</label>
              <input
                type="text"
                value={profile.skills[field.key].join(', ')}
                onChange={(e) => {
                  const arr = e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  setProfile((prev) => ({ ...prev, skills: { ...prev.skills, [field.key]: arr } }));
                }}
                className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217] font-mono focus:outline-none focus:border-[#1a3338]"
              />
            </div>
          ))}
        </div>
      )}

      {/* Profile & Summary Editor */}
      {activeSection === 'profile' && (
        <div className="space-y-4 text-xs">
          <div>
            <label className="text-[#5b6b70] font-medium mb-1 block">Full Name</label>
            <input
              type="text"
              value={profile.fullName}
              onChange={(e) => updateProfileField('fullName', e.target.value)}
              className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217]"
            />
          </div>
          <div>
            <label className="text-[#5b6b70] font-medium mb-1 block">Headline</label>
            <input
              type="text"
              value={profile.headline}
              onChange={(e) => updateProfileField('headline', e.target.value)}
              className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg px-3 py-2 text-[#0a1217]"
            />
          </div>
          <div>
            <label className="text-[#5b6b70] font-medium mb-1 block">Professional Summary</label>
            <textarea
              rows={4}
              value={profile.summary}
              onChange={(e) => updateProfileField('summary', e.target.value)}
              className="w-full bg-[#f4f6f6]/50 border border-[#e3e7e7] rounded-lg p-3 text-[#0a1217] leading-relaxed"
            />
          </div>
        </div>
      )}

      {/* Projects Editor */}
      {activeSection === 'projects' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#5b6b70]">Public repositories synced from {profile.github}</span>
            <button
              type="button"
              disabled={syncingGithub}
              onClick={handleSyncGithubProjects}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1a3338] hover:bg-[#244148] text-white text-[11px] font-medium"
            >
              <RefreshCw className={`w-3 h-3 ${syncingGithub ? 'animate-spin' : ''}`} />
              <span>{syncingGithub ? 'Syncing...' : 'Sync Projects from GitHub'}</span>
            </button>
          </div>
          {githubSyncMsg && (
            <div className="text-[11px] px-3 py-1.5 rounded-lg bg-[#edf9f6] border border-[#a7f3d0] text-[#0f766e]">
              {githubSyncMsg}
            </div>
          )}
          {profile.projects.map((proj, pIdx) => (
            <div key={proj.id} className="p-3 bg-[#f4f6f6]/60 border border-[#e3e7e7] rounded-xl space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={proj.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    setProfile((prev) => ({
                      ...prev,
                      projects: prev.projects.map((p, i) => (i === pIdx ? { ...p, name: val } : p))
                    }));
                  }}
                  className="flex-1 bg-white border border-[#e3e7e7] rounded-lg px-2.5 py-1.5 text-[#1a3338] font-semibold"
                />
                {proj.link && (
                  <a
                    href={proj.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg bg-white border border-[#e3e7e7] text-[#0f766e] hover:bg-[#edf9f6]"
                    title="Open GitHub / Live Link"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              <textarea
                rows={2}
                value={proj.description}
                onChange={(e) => {
                  const val = e.target.value;
                  setProfile((prev) => ({
                    ...prev,
                    projects: prev.projects.map((p, i) => (i === pIdx ? { ...p, description: val } : p))
                  }));
                }}
                className="w-full bg-white border border-[#e3e7e7] rounded-lg p-2 text-[#404040]"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
