import type { CandidateProfile, JobTarget, CandidateApplication } from '../types';

export interface GitHubDbConfig {
  owner: string;
  repo: string;
  branch: string;
  autoSync: boolean;
}

export interface GitHubRepoVerification {
  ok: boolean;
  fullName?: string;
  isPrivate?: boolean;
  defaultBranch?: string;
  canPush?: boolean;
  latencyMs: number;
  error?: string;
}

export interface GitHubCollectionWriteResult {
  path: string;
  ok: boolean;
  commitSha?: string;
  fileSha?: string;
  error?: string;
}

export interface GitHubSyncReceipt {
  ok: boolean;
  timestamp: string;
  latencyMs: number;
  results: GitHubCollectionWriteResult[];
  error?: string;
}

export interface GitHubDatabaseBundle {
  profile: CandidateProfile;
  jobs: JobTarget[];
  applications: CandidateApplication[];
  metadata?: {
    schemaVersion: string;
    lastSyncedAt: string;
    source: string;
  };
}

export const DEFAULT_GITHUB_DB_CONFIG: GitHubDbConfig = {
  owner: 'mohithardu',
  repo: 'talentpulse-db',
  branch: 'main',
  autoSync: false
};

/**
 * UTF-8 safe Base64 encoding for GitHub REST Contents API
 */
export function toBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * UTF-8 safe Base64 decoding for GitHub REST Contents API (strips newlines first)
 */
export function fromBase64Utf8(base64: string): string {
  const cleaned = base64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Adapter that uses a dedicated Private GitHub Repository as a zero-cost JSON document database.
 * Uses only standard GitHub REST API v3 endpoints with runtime user-supplied PAT.
 */
export class GitHubDatabaseAdapter {
  private config: GitHubDbConfig;
  private token: string;
  private fetchImpl: typeof fetch;
  private shaCache = new Map<string, string>();

  constructor(
    config: GitHubDbConfig,
    token: string,
    fetchImpl: typeof fetch = globalThis.fetch.bind(globalThis)
  ) {
    this.config = {
      owner: config.owner.trim(),
      repo: config.repo.trim(),
      branch: config.branch.trim() || 'main',
      autoSync: Boolean(config.autoSync)
    };
    this.token = token.trim();
    this.fetchImpl = fetchImpl;
  }

  private getHeaders(withJsonBody = false): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${this.token}`
    };
    if (withJsonBody) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  }

  private getRepoApiUrl(path = ''): string {
    const owner = encodeURIComponent(this.config.owner);
    const repo = encodeURIComponent(this.config.repo);
    const suffix = path ? `/${path.replace(/^\/+/, '')}` : '';
    return `https://api.github.com/repos/${owner}/${repo}${suffix}`;
  }

  public isConfigured(): boolean {
    return Boolean(this.config.owner && this.config.repo && this.token);
  }

  public async verifyConnection(): Promise<GitHubRepoVerification> {
    const start = performance.now();
    if (!this.isConfigured()) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error: 'GitHub owner, private DB repo name, and token are required.'
      };
    }

    try {
      const response = await this.fetchImpl(this.getRepoApiUrl(), {
        method: 'GET',
        headers: this.getHeaders(),
        cache: 'no-store'
      });

      const latencyMs = Math.round(performance.now() - start);

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        return {
          ok: false,
          latencyMs,
          error: (errBody as { message?: string }).message || `HTTP ${response.status} verifying repository`
        };
      }

      const repoData = (await response.json()) as {
        full_name: string;
        private: boolean;
        default_branch: string;
        permissions?: { push?: boolean };
      };

      return {
        ok: true,
        fullName: repoData.full_name,
        isPrivate: Boolean(repoData.private),
        defaultBranch: repoData.default_branch,
        canPush: repoData.permissions?.push ?? true,
        latencyMs
      };
    } catch (err) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error: err instanceof Error ? err.message : 'Network error connecting to GitHub API'
      };
    }
  }

  public async readCollection<T>(filePath: string): Promise<{ ok: boolean; data?: T; sha?: string; error?: string }> {
    if (!this.isConfigured()) {
      return { ok: false, error: 'GitHub database credentials not configured.' };
    }

    try {
      const ref = encodeURIComponent(this.config.branch);
      const url = `${this.getRepoApiUrl(`contents/${filePath}`)}?ref=${ref}&_ts=${Date.now()}`;
      const response = await this.fetchImpl(url, {
        method: 'GET',
        headers: this.getHeaders(),
        cache: 'no-store'
      });

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        return {
          ok: false,
          error: (errBody as { message?: string }).message || `HTTP ${response.status} reading ${filePath}`
        };
      }

      const payload = (await response.json()) as { content?: string; sha: string; encoding?: string };
      if (payload.sha) {
        this.shaCache.set(filePath, payload.sha);
      }

      if (!payload.content) {
        return { ok: false, error: `Empty content in ${filePath}` };
      }

      const rawJson = fromBase64Utf8(payload.content);
      const parsed = JSON.parse(rawJson) as T;
      return { ok: true, data: parsed, sha: payload.sha };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : `Failed to read ${filePath}`
      };
    }
  }

  private async fetchCurrentSha(filePath: string): Promise<string | undefined> {
    const ref = encodeURIComponent(this.config.branch);
    const url = `${this.getRepoApiUrl(`contents/${filePath}`)}?ref=${ref}&_ts=${Date.now()}`;
    const res = await this.fetchImpl(url, {
      method: 'GET',
      headers: this.getHeaders(),
      cache: 'no-store'
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { sha?: string };
    if (data.sha) {
      this.shaCache.set(filePath, data.sha);
    }
    return data.sha;
  }

  public async writeCollection<T>(
    filePath: string,
    data: T,
    commitMessage: string
  ): Promise<GitHubCollectionWriteResult> {
    if (!this.isConfigured()) {
      return { path: filePath, ok: false, error: 'GitHub database credentials not configured.' };
    }

    const encodedContent = toBase64Utf8(JSON.stringify(data, null, 2) + '\n');

    const attemptWrite = async (sha?: string) => {
      const body: Record<string, string> = {
        message: commitMessage,
        content: encodedContent,
        branch: this.config.branch
      };
      if (sha) body.sha = sha;

      return this.fetchImpl(this.getRepoApiUrl(`contents/${filePath}`), {
        method: 'PUT',
        headers: this.getHeaders(true),
        body: JSON.stringify(body)
      });
    };

    try {
      let existingSha = this.shaCache.get(filePath);
      if (!existingSha) {
        existingSha = await this.fetchCurrentSha(filePath);
      }

      let response = await attemptWrite(existingSha);

      // Optimistic locking recovery on 409 SHA conflict
      if (response.status === 409 || response.status === 422) {
        const refreshedSha = await this.fetchCurrentSha(filePath);
        if (refreshedSha && refreshedSha !== existingSha) {
          response = await attemptWrite(refreshedSha);
        }
      }

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        return {
          path: filePath,
          ok: false,
          error: (errBody as { message?: string }).message || `HTTP ${response.status} writing ${filePath}`
        };
      }

      const result = (await response.json()) as {
        commit?: { sha?: string };
        content?: { sha?: string };
      };
      if (result.content?.sha) {
        this.shaCache.set(filePath, result.content.sha);
      }

      return {
        path: filePath,
        ok: true,
        commitSha: result.commit?.sha,
        fileSha: result.content?.sha
      };
    } catch (err) {
      return {
        path: filePath,
        ok: false,
        error: err instanceof Error ? err.message : `Failed to write ${filePath}`
      };
    }
  }

  public async pushFullSnapshot(bundle: GitHubDatabaseBundle): Promise<GitHubSyncReceipt> {
    const start = performance.now();
    const now = new Date().toISOString();
    const metadata = {
      schemaVersion: '1.0.0',
      lastSyncedAt: now,
      source: 'TalentPulse AI Client',
      counts: {
        experiences: bundle.profile.experience.length,
        jobs: bundle.jobs.length,
        applications: bundle.applications.length
      }
    };

    // Sequential commits on same branch avoid GitHub ref lock 409 race conditions
    const results: GitHubCollectionWriteResult[] = [];
    results.push(await this.writeCollection('data/profile.json', bundle.profile, `sync(profile): update candidate profile [${now}]`));
    results.push(await this.writeCollection('data/jobs.json', bundle.jobs, `sync(jobs): update ${bundle.jobs.length} job targets [${now}]`));
    results.push(await this.writeCollection('data/applications.json', bundle.applications, `sync(applications): update ${bundle.applications.length} applications [${now}]`));
    results.push(await this.writeCollection('data/metadata.json', metadata, `sync(metadata): update DB index [${now}]`));

    const allOk = results.every(r => r.ok);
    const firstError = results.find(r => !r.ok)?.error;

    return {
      ok: allOk,
      timestamp: now,
      latencyMs: Math.round(performance.now() - start),
      results,
      error: firstError
    };
  }

  public async pullFullSnapshot(): Promise<{
    ok: boolean;
    bundle?: GitHubDatabaseBundle;
    latencyMs: number;
    error?: string;
  }> {
    const start = performance.now();
    if (!this.isConfigured()) {
      return {
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        error: 'GitHub database credentials not configured.'
      };
    }

    const [profileRes, jobsRes, appsRes, metaRes] = await Promise.all([
      this.readCollection<CandidateProfile>('data/profile.json'),
      this.readCollection<JobTarget[]>('data/jobs.json'),
      this.readCollection<CandidateApplication[]>('data/applications.json'),
      this.readCollection<GitHubDatabaseBundle['metadata']>('data/metadata.json')
    ]);

    const latencyMs = Math.round(performance.now() - start);

    if (!profileRes.ok || !profileRes.data || !jobsRes.ok || !Array.isArray(jobsRes.data) || !appsRes.ok || !Array.isArray(appsRes.data)) {
      const error = profileRes.error || jobsRes.error || appsRes.error || 'Missing collections in private GitHub DB repository.';
      return { ok: false, latencyMs, error };
    }

    return {
      ok: true,
      latencyMs,
      bundle: {
        profile: profileRes.data,
        jobs: jobsRes.data,
        applications: appsRes.data,
        metadata: metaRes.data
      }
    };
  }
}
