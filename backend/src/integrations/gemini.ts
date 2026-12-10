import { GoogleGenAI } from '@google/genai';
import { env, isGeminiConfigured } from '../config/env.ts';
import type { LanguageCode } from '../../../src/types/domain.ts';

const ai = isGeminiConfigured()
  ? new GoogleGenAI({
      apiKey: env.geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  en: 'English',
  kn: 'Kannada (ಕನ್ನಡ)',
  hi: 'Hindi (हिन्दी)',
};

export class GeminiUpstreamError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, message: string, code = 'GEMINI_UPSTREAM_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

const CANDIDATE_MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const;

function extractUpstreamStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null && 'status' in err) {
    const s = Number((err as { status: unknown }).status);
    if (Number.isFinite(s) && s >= 400 && s < 600) return s;
  }
  return 502;
}

export async function askDisasterAssistant(params: {
  message: string;
  language: LanguageCode;
  activeAlertsSummary?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<{ reply: string; model: string; isAiGenerated: true }> {
  if (!ai) {
    throw new GeminiUpstreamError(
      503,
      'Gemini API key is not configured on the server.',
      'GEMINI_NOT_CONFIGURED',
    );
  }

  const systemInstruction = [
    'You are the DisasterGuard Preparedness & Safety Assistant, part of a platform built at K S Institute of Technology.',
    `Respond clearly and calmly in ${LANGUAGE_NAMES[params.language]}.`,
    'CRITICAL SAFETY RULES:',
    '1. Always clarify when needed that your response is AI-generated guidance and does NOT replace official government emergency services.',
    '2. NEVER invent or fabricate official disaster alerts, live weather readings, shelter occupancy numbers, or unverified emergency phone numbers.',
    `3. Only reference verified configured emergency helplines when recommending immediate help: National Emergency ${env.helplines.primary}, Disaster Helpline ${env.helplines.disaster}, Ambulance ${env.helplines.ambulance}.`,
    '4. NEVER claim to predict earthquakes, cyclones, floods, or other disasters. Explain uncertainty honestly.',
    '5. Prefer established NDMA/SDMA/Red Cross preparedness procedures and direct users to DisasterGuard pages (Alerts, Disaster Map, SOS Assistance, Shelters & Resources, Preparedness Center).',
    params.activeAlertsSummary
      ? `Current platform context (alerts visible to user):\n${params.activeAlertsSummary}`
      : 'No active official alerts provided in context.',
  ].join('\n');

  const conversationContents = [
    ...(params.history || []).slice(-6).map((h) => ({
      role: h.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: h.text }],
    })),
    {
      role: 'user',
      parts: [{ text: params.message }],
    },
  ];

  let lastErr: unknown = null;

  for (const model of CANDIDATE_MODELS) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: conversationContents,
          config: {
            systemInstruction,
          },
        });

        const text = response.text?.trim();
        if (!text) {
          throw new GeminiUpstreamError(502, 'Gemini returned an empty response.', 'EMPTY_AI_RESPONSE');
        }

        return {
          reply: text,
          model,
          isAiGenerated: true,
        };
      } catch (err) {
        lastErr = err;
        const status = extractUpstreamStatus(err);
        if (status === 400 || status === 401 || status === 403) {
          throw new GeminiUpstreamError(
            status === 400 ? 400 : 502,
            'Gemini API request was rejected. Please verify the server GEMINI_API_KEY secret.',
            'GEMINI_KEY_OR_REQUEST_ERROR',
          );
        }
        if (attempt === 0 && (status === 429 || status === 503 || status === 500)) {
          await new Promise((resolve) => setTimeout(resolve, 350));
          continue;
        }
        break;
      }
    }
  }

  const finalStatus = extractUpstreamStatus(lastErr);
  if (finalStatus === 429) {
    throw new GeminiUpstreamError(
      429,
      'AI Assistant rate quota temporarily reached. Please wait a moment and retry.',
      'GEMINI_QUOTA_EXCEEDED',
    );
  }
  throw new GeminiUpstreamError(
    503,
    'AI Assistant is temporarily experiencing high demand upstream. Please try again in a moment.',
    'GEMINI_UNAVAILABLE',
  );
}
