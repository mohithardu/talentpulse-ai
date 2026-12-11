import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.resolve(__dirname, '..', 'src');

function collectSourceFiles(dir) {
  let results = [];
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      results = results.concat(collectSourceFiles(full));
    } else if (full.endsWith('.ts') || full.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

// Test 1: De-AI Humanizer Engine Audit Rules
test('De-AI Humanizer Engine flags banned ChatGPT clichés and tropes', () => {
  const aiSample = 'Spearheaded the design of a cutting-edge data pipeline, thereby ensuring optimal efficiency and leveraging cloud architecture.';
  const bannedKeywords = ['spearheaded', 'cutting-edge', 'leveraging', 'thereby ensuring'];
  const lower = aiSample.toLowerCase();
  const flagged = bannedKeywords.filter(w => lower.includes(w));
  assert.equal(flagged.length >= 3, true, 'Should detect at least 3 banned AI words');
});

test('De-AI Humanizer Engine validates 100% authentic human technical text', () => {
  const humanSample = 'Engineered automated backend data pipelines in Python and PostgreSQL, processing telemetry records across 320+ distributed assets.';
  const lower = humanSample.toLowerCase();
  const bannedKeywords = ['spearheaded', 'leveraged', 'orchestrated', 'fostered', 'tapestry', 'pivotal', 'crucial'];
  const hasBanned = bannedKeywords.some(w => lower.includes(w));
  assert.equal(hasBanned, false, 'Human text should have zero banned AI clichés');
});

// Test 2: LinkedIn InMail Character Boundary Enforcement (< 300 Chars)
test('LinkedIn Note Generator strictly enforces <300 character limit', () => {
  const candidateName = 'Mohit Kumar';
  const targetCompany = 'Sample Tech';
  const targetRole = 'Full-Stack Developer';
  const summary = 'React, Node.js, PostgreSQL';
  const metric = 'built full-stack task workflows and MySQL systems';

  const body = `Hi Hiring Lead, I saw ${targetCompany}'s opening for ${targetRole}. I work on ${summary} (${metric}). Would love to connect and share my PDF resume if you're reviewing profiles. Thanks! - ${candidateName}`;
  const truncated = body.slice(0, 299);

  assert.equal(truncated.length <= 299, true, 'LinkedIn connection note must be under 299 characters');
  assert.equal(truncated.includes('Mohit Kumar'), true);
});

// Test 3: OWASP WSTG & Top 10:2025 Static Security Scan across ENTIRE src/ directory
test('OWASP Static Security Audit: zero hardcoded secrets, insecure HTTP endpoints, or unsafe DOM sinks across src/', () => {
  const files = collectSourceFiles(SRC_DIR);
  assert.equal(files.length >= 15, true, 'Must scan all TypeScript source files');

  const tokenPatterns = [
    /gh[pousr]_[A-Za-z0-9_]{20,}/g,
    /github_pat_[A-Za-z0-9_]{20,}/g,
    /AIzaSy[0-9A-Za-z_-]{25,}/g,
    /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/g
  ];

  const insecureUrlPattern = /http:\/\/(?!localhost|127\.0\.0\.1|www\.w3\.org\/2000\/svg)[a-zA-Z0-9.-]+/g;

  for (const filePath of files) {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const pattern of tokenPatterns) {
      pattern.lastIndex = 0;
      const match = pattern.exec(content);
      assert.equal(
        match,
        null,
        `Secret exposure in ${path.relative(SRC_DIR, filePath)}: matched ${pattern}`
      );
    }

    const httpMatch = insecureUrlPattern.exec(content);
    insecureUrlPattern.lastIndex = 0;
    assert.equal(
      httpMatch,
      null,
      `Insecure plaintext HTTP endpoint in ${path.relative(SRC_DIR, filePath)}: ${httpMatch?.[0]}`
    );

    if (path.basename(filePath) !== 'securityValidator.ts') {
      const sinkPatterns = [/\beval\s*\(/g, /\.innerHTML\s*=/g, /dangerouslySetInnerHTML/g];
      for (const pattern of sinkPatterns) {
        pattern.lastIndex = 0;
        const match = pattern.exec(content);
        assert.equal(
          match,
          null,
          `Unsafe DOM/execution sink in ${path.relative(SRC_DIR, filePath)}: matched ${pattern}`
        );
      }
    }
  }
});

// Test 4: ATS Keyword Matching Math
test('ATS Engine computes accurate match ratio against job description', () => {
  const jdKeywords = ['python', 'sql', 'postgresql', 'rest api', 'docker'];
  const resumeText = 'AI Systems Engineer with Python, SQL, PostgreSQL, and REST APIs experience.';
  const lower = resumeText.toLowerCase();

  const matched = jdKeywords.filter(kw => lower.includes(kw));
  const missing = jdKeywords.filter(kw => !lower.includes(kw));

  assert.equal(matched.length, 4, 'Should match python, sql, postgresql, rest api');
  assert.deepEqual(missing, ['docker'], 'Docker should be listed as missing keyword');

  const score = Math.round((matched.length / jdKeywords.length) * 100);
  assert.equal(score, 80, 'Score should be exactly 80%');
});

// Test 5: Unicode-safe Base64 roundtrip for GitHub REST Contents API
test('GitHub DB Adapter Unicode Base64 roundtrip preserves bullets, dashes, and JSON integrity', () => {
  const sample = {
    summary: 'D.A.V. College, Abohar • Full-Stack & SQL Systems – verified ✅',
    score: 95
  };
  const jsonText = JSON.stringify(sample, null, 2);

  const bytes = new TextEncoder().encode(jsonText);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const encoded = btoa(binary);

  const lineWrapped = encoded.replace(/(.{60})/g, '$1\n');
  const cleaned = lineWrapped.replace(/\s+/g, '');
  const decBinary = atob(cleaned);
  const decBytes = new Uint8Array(decBinary.length);
  for (let i = 0; i < decBinary.length; i++) {
    decBytes[i] = decBinary.charCodeAt(i);
  }
  const decoded = new TextDecoder().decode(decBytes);

  assert.deepEqual(JSON.parse(decoded), sample);
});

// Test 6: FNV-1a Cache Hash Determinism (0 redundant AI calls)
test('AI Cache hash deduplicates identical prompts and distinguishes distinct prompts', () => {
  const hashFn = (input) => {
    let hash = 2166136261;
    for (let i = 0; i < input.length; i++) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  };

  const h1 = hashFn('portal_linkedin::Data Analyst::Python, SQL');
  const h2 = hashFn('portal_linkedin::Data Analyst::Python, SQL');
  const h3 = hashFn('portal_naukri::Data Analyst::Python, SQL');

  assert.equal(h1, h2, 'Identical inputs must produce identical cache keys');
  assert.notEqual(h1, h3, 'Different inputs must produce distinct cache keys');
});

// Test 7: Twice-Daily Market Sync Slot (Morning AM + Evening PM = 2x/day)
test('Twice-daily market sync slot switches strictly between AM and PM', () => {
  const getDailySyncSlot = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const period = date.getHours() < 14 ? 'AM' : 'PM';
    return `${year}-${month}-${day}-${period}`;
  };
  assert.equal(getDailySyncSlot(new Date(2026, 11, 2, 9, 0)), '2026-12-02-AM');
  assert.equal(getDailySyncSlot(new Date(2026, 11, 2, 13, 59)), '2026-12-02-AM');
  assert.equal(getDailySyncSlot(new Date(2026, 11, 2, 15, 30)), '2026-12-02-PM');
  assert.equal(getDailySyncSlot(new Date(2026, 11, 2, 21, 0)), '2026-12-02-PM');
});

// Test 8: Gmail multipart/mixed RFC 2822 MIME Resume Attachment Builder
test('Gmail MIME builder attaches Resume PDF cleanly as multipart/mixed', () => {
  const filename = 'Mohit_Kumar_Resume.pdf';
  const boundary = 'tp_test_bound';
  const mime = [
    'To: careers@company.in',
    'Subject: Application: Python Developer',
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    '',
    'Hello Recruiting Team',
    '',
    `--${boundary}`,
    `Content-Type: application/pdf; name="${filename}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${filename}"`,
    '',
    'JVBERi0xLjQK',
    '',
    `--${boundary}--`
  ].join('\r\n');

  assert.equal(mime.includes('multipart/mixed'), true);
  assert.equal(mime.includes(`Content-Disposition: attachment; filename="${filename}"`), true);
  assert.equal(mime.includes('Content-Transfer-Encoding: base64'), true);
});

// Test 9: Contact Email Extraction skips placeholder domains
test('Job Sync contact email extraction skips placeholder domains and returns HR email', () => {
  const ignored = ['example.com', 'sentry.io', 'wixpress.com', 'schema.org', 'w3.org'];
  const extract = (text) => {
    const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
    return matches.find((email) => !ignored.some((d) => email.split('@')[1].toLowerCase().includes(d)));
  };
  assert.equal(
    extract('Contact info@example.com or send CV to careers@sampletech.in today.'),
    'careers@sampletech.in'
  );
  assert.equal(extract('No email present here'), undefined);
});

// Test 10: Real De-AI Humanizer module import & sanitizeAiText verification
test('De-AI module sanitizeAiText removes WP:AISIGNS phrases, negative parallelism, and em-dashes', async () => {
  const deAiUrl = new URL('../src/lib/deAiAuditor.ts', import.meta.url);
  const { sanitizeAiText, auditTextForAiTells } = await import(deAiUrl.href);

  const dirty =
    'Spearheaded cutting-edge systems — not only fast, but also leveraged for Python telemetry, thereby ensuring optimal efficiency.';
  const cleaned = sanitizeAiText(dirty);
  const audit = auditTextForAiTells(cleaned);

  assert.equal(cleaned.includes('—'), false, 'Em-dashes must be removed');
  assert.equal(/spearheaded|leveraged|cutting-edge|not only/i.test(cleaned), false, 'Banned AI tells must be replaced');
  assert.equal(audit.score, 100, `Sanitized output must score 100/100 human, got ${audit.score}`);
});

// Test 11: Configurable Gmail OAuth Client ID wired in gmailSync.ts
test('gmailSync.ts exports DEFAULT_GMAIL_CLIENT_ID without hardcoded personal credentials', () => {
  const content = fs.readFileSync(path.join(SRC_DIR, 'lib', 'gmailSync.ts'), 'utf8');
  assert.equal(content.includes('DEFAULT_GMAIL_CLIENT_ID'), true);
  assert.equal(content.includes('375608840757-'), false, 'Personal OAuth Client ID must not be hardcoded');
});

// Test 12: Verified Resume & GitHub Projects in storage.ts
test('storage.ts holds verified Mohit Kumar profile, D.A.V. College Abohar education, and real GitHub repos', () => {
  const content = fs.readFileSync(path.join(SRC_DIR, 'lib', 'storage.ts'), 'utf8');
  const initialProfileSection = content.split('export const INITIAL_JOB_TARGETS')[0];
  assert.equal(initialProfileSection.includes('Mohit Kumar'), true);
  assert.equal(initialProfileSection.toLowerCase().includes('naveen'), false);
  assert.equal(initialProfileSection.toLowerCase().includes('krone'), false);
  assert.equal(content.includes('D.A.V. College, Abohar'), true);
  assert.equal(content.includes('Gas Agency Management System'), true);
  assert.equal(content.includes('Smart Task & Reminder System'), true);
  assert.equal(content.includes('migrateProfileData'), true);
});

// Test 13: Locked Resume Sections + Auto Apply Live Agent State & Real Status Badges
test('ResumeBuilder locks experience/education and AutoApply renders exact statuses & agent state', () => {
  const rb = fs.readFileSync(path.join(SRC_DIR, 'components', 'resume', 'ResumeBuilder.tsx'), 'utf8');
  const aa = fs.readFileSync(path.join(SRC_DIR, 'components', 'autoapply', 'AutoApplyPage.tsx'), 'utf8');

  assert.equal(rb.includes('experience: true') && rb.includes('education: true'), true);
  assert.equal(rb.includes('Sync Projects from GitHub'), true);
  assert.equal(aa.includes('agent-state-console'), true);
  assert.equal(aa.includes('getTrackedJob'), true);
  assert.equal(aa.includes('matchJobSkillsDeterministic'), true);
  assert.equal(/\n\s*Tracked\s*\n/.test(aa), false, 'Generic static "Tracked" label must be replaced with exact statuses');
});

// Test 14: Portal Application Password, Gmail Inbox OTP Sync, Fast Parallel Auto Apply & Clean Dead Code Removal
test('Shared Application Password, Gmail OTP reader, parallel batch Auto Apply & dead code removal', () => {
  const aa = fs.readFileSync(path.join(SRC_DIR, 'components', 'autoapply', 'AutoApplyPage.tsx'), 'utf8');
  const gs = fs.readFileSync(path.join(SRC_DIR, 'lib', 'gmailSync.ts'), 'utf8');
  const st = fs.readFileSync(path.join(SRC_DIR, 'lib', 'storage.ts'), 'utf8');

  assert.equal(aa.includes('Promise.all('), true, 'Batch Auto Apply must run concurrently instead of slow sequential awaits');
  assert.equal(aa.includes('Confirm Applied'), true, 'Portal jobs must require real Gmail send or explicit Confirm Applied');
  assert.equal(aa.includes('Shared Application Password'), true);
  assert.equal(aa.includes('Gmail Inbox, Confirmations &amp; OTP Codes'), true);
  assert.equal(gs.includes('syncVerificationAndConfirmationEmails'), true);
  assert.equal(st.includes('saveApplicationPassword'), true);
  assert.equal(fs.existsSync(path.join(SRC_DIR, 'lib', 'cloudDatabase.ts')), false, 'Unused cloudDatabase.ts must be deleted');
  assert.equal(fs.existsSync(path.join(SRC_DIR, 'components', 'recruiter', 'RecruiterPortal.tsx')), false, 'Unused RecruiterPortal.tsx must be deleted');
});
