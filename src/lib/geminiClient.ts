/**
 * Official Google Gemini API Client (@google/genai SDK >= 2.29.1)
 * Implements Interactions API + models.generateContent fallback,
 * deterministic response caching (aiCache), and active model cascade
 * (gemini-3.8-flash, gemini-3.5-flash-lite, gemini-3.1-flash-lite).
 */

import { GoogleGenAI } from '@google/genai';
import { auditTextForAiTells } from './deAiAuditor';
import { getCachedResult, setCachedResult } from './aiCache';

export const GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.1-flash-lite'
] as const;

export interface GeminiCallOptions {
  namespace: string;
  cacheKey?: string;
  forceRegenerate?: boolean;
  apiKey?: string;
  model?: string;
  systemInstruction?: string;
  temperature?: number;
  jsonMode?: boolean;
}

export interface GeminiResponse {
  text: string;
  fromCache: boolean;
  isLiveAi: boolean;
  modelUsed: string;
  latencyMs: number;
  error?: string;
}

const DEFAULT_HUMAN_SYSTEM_RULE = [
  'You are an experienced technical career advisor writing clear, factual, human English.',
  'STRICT HONESTY: Use ONLY facts, metrics, companies, and skills explicitly provided in the user prompt. Never invent credentials, metrics, or employment history.',
  'STRICT DE-AI STYLE: Never use generic AI clichés like spearheaded, leveraged, orchestrated, fostered, pivotal, crucial, tapestry, delve, testament, seamless, game-changing, or trailing "-ing" fluff clauses.'
].join(' ');

export async function callGeminiApi(
  prompt: string,
  options: GeminiCallOptions
): Promise<GeminiResponse> {
  const start = performance.now();
  const namespace = options.namespace || 'general';
  const fingerprint =
    options.cacheKey ||
    `${options.model || 'auto'}::${options.systemInstruction || ''}::${prompt}`;

  // 1. Check Response Cache first unless forceRegenerate is explicitly requested
  if (!options.forceRegenerate) {
    const cached = getCachedResult<{ text: string; modelUsed: string; isLiveAi: boolean }>(
      namespace,
      fingerprint
    );
    if (cached) {
      return {
        text: cached.text,
        fromCache: true,
        isLiveAi: cached.isLiveAi,
        modelUsed: cached.modelUsed,
        latencyMs: Math.round(performance.now() - start)
      };
    }
  }

  const activeKey =
    options.apiKey?.trim() ||
    (typeof process !== 'undefined' ? process.env?.GEMINI_API_KEY?.trim() : '');

  const systemText = options.systemInstruction
    ? `${DEFAULT_HUMAN_SYSTEM_RULE}\n\n${options.systemInstruction}`
    : DEFAULT_HUMAN_SYSTEM_RULE;

  // 2. Call Live Gemini API via official @google/genai SDK
  if (activeKey) {
    const ai = new GoogleGenAI({ apiKey: activeKey });
    const candidateModels = options.model
      ? [options.model, ...GEMINI_MODELS.filter((m) => m !== options.model)]
      : [...GEMINI_MODELS];

    let lastError = '';

    for (const modelId of candidateModels) {
      // Primary: Official Interactions API (gemini-api-dev/SKILL.md)
      if (!options.jsonMode) {
        try {
          const interaction = await ai.interactions.create({
            model: modelId,
            input: `${systemText}\n\n${prompt}`
          });
          const outText = (interaction as { output_text?: string | null })?.output_text?.trim();
          if (outText) {
            setCachedResult(namespace, fingerprint, {
              text: outText,
              modelUsed: `${modelId} (interactions)`,
              isLiveAi: true
            });
            return {
              text: outText,
              fromCache: false,
              isLiveAi: true,
              modelUsed: `${modelId} (interactions)`,
              latencyMs: Math.round(performance.now() - start)
            };
          }
        } catch (interErr) {
          lastError = interErr instanceof Error ? interErr.message : String(interErr);
          if (
            lastError.includes('503') ||
            lastError.includes('high demand') ||
            lastError.includes('service_unavailable')
          ) {
            continue;
          }
        }
      }

      // Structured / JSON & resilient generateContent via official @google/genai SDK
      try {
        const res = await ai.models.generateContent({
          model: modelId,
          contents: prompt,
          config: {
            systemInstruction: systemText,
            temperature: options.temperature ?? 0.25,
            maxOutputTokens: 2048,
            ...(options.jsonMode ? { responseMimeType: 'application/json' } : {})
          }
        });

        const outputText = res.text?.trim();
        if (outputText) {
          setCachedResult(namespace, fingerprint, {
            text: outputText,
            modelUsed: modelId,
            isLiveAi: true
          });
          return {
            text: outputText,
            fromCache: false,
            isLiveAi: true,
            modelUsed: modelId,
            latencyMs: Math.round(performance.now() - start)
          };
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gemini SDK call failed';
        lastError = msg;
        if (msg.includes('API_KEY_INVALID') || msg.includes('401') || msg.includes('403')) {
          break;
        }
      }
    }

    return {
      text: '',
      fromCache: false,
      isLiveAi: false,
      modelUsed: 'error-fallback',
      latencyMs: Math.round(performance.now() - start),
      error: lastError || 'Gemini API request failed.'
    };
  }

  // 3. No API Key: Honest deterministic local engine
  const deAiCheck = auditTextForAiTells(prompt);
  const localSummary = `Local Deterministic Engine (No Gemini API key configured): Human score ${deAiCheck.score}%. ${
    deAiCheck.flags.length === 0
      ? 'Zero AI cliches detected.'
      : `Flagged ${deAiCheck.flags.length} phrasing issues.`
  }`;

  return {
    text: localSummary,
    fromCache: false,
    isLiveAi: false,
    modelUsed: 'deterministic-local',
    latencyMs: Math.round(performance.now() - start)
  };
}

export async function testGeminiConnection(
  apiKey: string,
  preferredModel: string = GEMINI_MODELS[0]
): Promise<{ ok: boolean; modelUsed: string; latencyMs: number; message: string }> {
  const start = performance.now();
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return {
      ok: false,
      modelUsed: preferredModel,
      latencyMs: 0,
      message: 'Please paste a Google Gemini API key from Google AI Studio.'
    };
  }

  const res = await callGeminiApi('Reply with exactly two words: GEMINI READY', {
    namespace: 'health_check',
    forceRegenerate: true,
    apiKey: cleanKey,
    model: preferredModel,
    temperature: 0
  });

  return {
    ok: res.isLiveAi && res.text.length > 0,
    modelUsed: res.modelUsed,
    latencyMs: Math.round(performance.now() - start),
    message: res.isLiveAi
      ? `Connected via @google/genai (${res.modelUsed}, ${res.latencyMs}ms): "${res.text}"`
      : res.error || 'Could not reach Gemini API.'
  };
}
