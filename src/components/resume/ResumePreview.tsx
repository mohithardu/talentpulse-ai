import React from 'react';
import type { CandidateProfile, ResumeTemplateId } from '../../types';

interface ResumePreviewProps {
  profile: CandidateProfile;
  templateId?: ResumeTemplateId;
}

export const ResumePreview: React.FC<ResumePreviewProps> = ({
  profile,
  templateId = 'classic-ats'
}) => {
  const isExecutive = templateId === 'executive-corporate';
  const isModernGrad = templateId === 'modern-grad';
  const isCompact = templateId === 'compact-pro';

  const sectionTitleClass = isExecutive
    ? 'text-xs font-bold uppercase tracking-wider text-[#1a3338] border-b-2 border-double border-[#1a3338] pb-0.5 mb-2 font-serif'
    : isModernGrad
    ? 'text-xs font-bold uppercase tracking-wider text-[#0f766e] border-b border-[#0fddcc] pb-0.5 mb-2 font-mono'
    : 'text-xs font-bold uppercase tracking-wider text-black border-b border-gray-400 pb-0.5 mb-2 font-mono';

  return (
    <div
      className={`ats-resume-document bg-white text-black ${
        isCompact ? 'p-6 sm:p-8' : 'p-8 sm:p-11'
      } shadow-sm border border-[#e3e7e7] rounded-2xl max-w-[850px] mx-auto text-left font-sans leading-relaxed`}
    >
      {/* Header: Clean Single-Column (matches NextHire export-safe templates) */}
      <header
        className={`${
          isModernGrad
            ? 'border-l-4 border-[#059669] pl-4 pb-3 mb-4'
            : isExecutive
            ? 'border-b-2 border-double border-[#1a3338] pb-4 mb-5 text-center'
            : 'border-b border-black/80 pb-4 mb-5'
        }`}
      >
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight uppercase text-black mb-1">
          {profile.fullName}
        </h1>
        <div className="text-[13px] text-gray-800 font-medium mb-2">{profile.headline}</div>
        <div
          className={`text-[12px] text-gray-700 font-mono flex flex-wrap items-center gap-x-2 gap-y-1 ${
            isExecutive ? 'justify-center' : ''
          }`}
        >
          <span>{profile.location}</span>
          <span>•</span>
          <a href={`mailto:${profile.email}`} className="text-black hover:underline">
            {profile.email}
          </a>
          <span>•</span>
          <span>{profile.phone}</span>
          <span>•</span>
          <a href={profile.linkedin} target="_blank" rel="noreferrer" className="text-black hover:underline">
            LinkedIn
          </a>
          <span>•</span>
          <a href={profile.github} target="_blank" rel="noreferrer" className="text-black hover:underline">
            GitHub
          </a>
        </div>
      </header>

      {/* Summary */}
      {profile.summary && (
        <section className={isCompact ? 'mb-3.5' : 'mb-5'}>
          <h2 className={sectionTitleClass}>Professional Summary</h2>
          <p className="text-[12.5px] text-gray-900 leading-normal">{profile.summary}</p>
        </section>
      )}

      {/* Technical Skills */}
      <section className={isCompact ? 'mb-3.5' : 'mb-5'}>
        <h2 className={sectionTitleClass}>Technical Skills</h2>
        <div className="text-[12.5px] text-gray-900 space-y-1">
          <div><strong className="text-black font-semibold">Languages:</strong> {profile.skills.languages.join(', ')}</div>
          <div><strong className="text-black font-semibold">Frameworks & Libraries:</strong> {profile.skills.frameworks.join(', ')}</div>
          <div><strong className="text-black font-semibold">Databases & Caching:</strong> {profile.skills.databases.join(', ')}</div>
          <div><strong className="text-black font-semibold">Cloud & Protocols:</strong> {profile.skills.cloud.join(', ')}</div>
          <div><strong className="text-black font-semibold">Tools & DevOps:</strong> {profile.skills.tools.join(', ')}</div>
        </div>
      </section>

      {/* Work Experience */}
      <section className={isCompact ? 'mb-3.5' : 'mb-5'}>
        <h2 className={sectionTitleClass}>Professional Experience</h2>
        <div className="space-y-3.5">
          {profile.experience.map((exp) => (
            <div key={exp.id} className="text-[12.5px]">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between mb-0.5">
                <span className="font-bold text-black text-[13px]">{exp.role}</span>
                <span className="text-gray-700 font-mono text-[11.5px]">
                  {exp.startDate} – {exp.current ? 'Present' : exp.endDate}
                </span>
              </div>
              <div className="text-gray-800 italic text-[12px] mb-1">
                {exp.company} • {exp.location}
              </div>
              <ul className="list-disc ml-5 space-y-1 text-gray-900 text-[12.5px]">
                {exp.bullets.map((b, i) => (
                  <li key={i} className="leading-snug">{b}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Key Projects */}
      {profile.projects && profile.projects.length > 0 && (
        <section className={isCompact ? 'mb-3.5' : 'mb-5'}>
          <h2 className={sectionTitleClass}>Key Engineering Projects</h2>
          <div className="space-y-2.5">
            {profile.projects.map((proj) => (
              <div key={proj.id} className="text-[12.5px]">
                <div className="flex items-baseline justify-between mb-0.5">
                  <span className="font-bold text-black">{proj.name}</span>
                  {proj.link && (
                    <a href={proj.link} target="_blank" rel="noreferrer" className="text-gray-600 text-[11px] font-mono hover:underline">
                      {proj.link.replace(/^https?:\/\//, '')}
                    </a>
                  )}
                </div>
                <p className="text-gray-800 mb-1">{proj.description}</p>
                <div className="text-[11.5px] text-gray-700">
                  <strong className="text-black">Tech Stack:</strong> {proj.technologies.join(', ')}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Education */}
      <section className={isCompact ? 'mb-3.5' : 'mb-5'}>
        <h2 className={sectionTitleClass}>Education</h2>
        <div className="space-y-1.5 text-[12.5px]">
          {profile.education.map((edu) => (
            <div key={edu.id} className="flex flex-col sm:flex-row sm:items-baseline justify-between">
              <div>
                <span className="font-bold text-black">{edu.degree}</span>
                <span className="text-gray-800"> — {edu.institution}</span>
              </div>
              <span className="text-gray-700 font-mono text-[11.5px]">Batch: {edu.graduationDate}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Certifications */}
      {profile.certifications && profile.certifications.length > 0 && (
        <section>
          <h2 className={sectionTitleClass}>Certifications & Verification IDs</h2>
          <ul className="list-disc ml-5 space-y-0.5 text-[12px] text-gray-800">
            {profile.certifications.map((cert, i) => (
              <li key={i}>{cert}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
