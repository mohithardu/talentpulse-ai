/**
 * NextHire Deterministic Response Cache Engine
 * Replicates NextHire's React Query (staleTime / gcTime) + forceRegenerate architecture:
 * Repeated requests with identical inputs serve immediately from cache with 0 AI API calls.
 */

const CACHE_PREFIX = 'nh_ai_cache_v1_';
const CACHE_STATS_KEY = 'nh_ai_cache_stats';

export interface CacheEntry<T> {
  key: string;
  namespace: string;
  value: T;
  createdAt: number;
  expiresAt: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  savedApiCalls: number;
  entryCount: number;
}

/**
 * Deterministic 32-bit FNV-1a hash for prompt/payload deduplication
 */
export function hashCacheInput(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function getStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function bumpStat(field: 'hits' | 'misses' | 'savedApiCalls'): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const raw = storage.getItem(CACHE_STATS_KEY);
    const current = raw ? (JSON.parse(raw) as Partial<CacheStats>) : {};
    const updated = {
      hits: (current.hits || 0) + (field === 'hits' ? 1 : 0),
      misses: (current.misses || 0) + (field === 'misses' ? 1 : 0),
      savedApiCalls: (current.savedApiCalls || 0) + (field === 'savedApiCalls' ? 1 : 0)
    };
    storage.setItem(CACHE_STATS_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedResult<T>(namespace: string, fingerprint: string): T | null {
  const storage = getStorage();
  if (!storage) return null;

  const fullKey = `${CACHE_PREFIX}${namespace}_${hashCacheInput(fingerprint)}`;
  try {
    const raw = storage.getItem(fullKey);
    if (!raw) {
      bumpStat('misses');
      return null;
    }
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    if (Date.now() > parsed.expiresAt) {
      storage.removeItem(fullKey);
      bumpStat('misses');
      return null;
    }
    bumpStat('hits');
    bumpStat('savedApiCalls');
    return parsed.value;
  } catch {
    return null;
  }
}

export function setCachedResult<T>(
  namespace: string,
  fingerprint: string,
  value: T,
  ttlMs: number = 24 * 60 * 60 * 1000
): void {
  const storage = getStorage();
  if (!storage) return;

  const fullKey = `${CACHE_PREFIX}${namespace}_${hashCacheInput(fingerprint)}`;
  const entry: CacheEntry<T> = {
    key: fullKey,
    namespace,
    value,
    createdAt: Date.now(),
    expiresAt: Date.now() + ttlMs
  };
  try {
    storage.setItem(fullKey, JSON.stringify(entry));
  } catch {
    // Prune oldest cache entries if localStorage is full
    clearAllAiCache();
  }
}

export function getCacheStats(): CacheStats {
  const storage = getStorage();
  if (!storage) return { hits: 0, misses: 0, savedApiCalls: 0, entryCount: 0 };

  let entryCount = 0;
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(CACHE_PREFIX)) entryCount++;
  }

  try {
    const raw = storage.getItem(CACHE_STATS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<CacheStats>) : {};
    return {
      hits: parsed.hits || 0,
      misses: parsed.misses || 0,
      savedApiCalls: parsed.savedApiCalls || 0,
      entryCount
    };
  } catch {
    return { hits: 0, misses: 0, savedApiCalls: 0, entryCount };
  }
}

export function clearAllAiCache(): number {
  const storage = getStorage();
  if (!storage) return 0;
  const toDelete: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && (k.startsWith(CACHE_PREFIX) || k === CACHE_STATS_KEY)) {
      toDelete.push(k);
    }
  }
  toDelete.forEach((k) => storage.removeItem(k));
  return toDelete.length;
}
