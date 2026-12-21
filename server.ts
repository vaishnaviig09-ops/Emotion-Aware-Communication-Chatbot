import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const MODEL_NAME = 'gemini-helium';

const EMOTIONS = [
  'Happiness',
  'Sadness',
  'Anger',
  'Frustration',
  'Confusion',
  'Stress',
  'Fear',
  'Neutral',
] as const;

const LANGUAGES: Record<'en' | 'te' | 'hi', string> = {
  en: 'English',
  te: 'Telugu (తెలుగు)',
  hi: 'Hindi (हिन्दी)',
};

const AcousticFeaturesSchema = z
  .object({
    durationSec: z.number().min(0).max(300),
    estimatedPitchHz: z.number().min(40).max(800).nullable(),
    pitchVariation: z.enum(['low', 'moderate', 'high', 'unavailable']),
    speechRateWpm: z.number().min(0).max(400).nullable(),
    pauseCount: z.number().int().min(0).max(200),
    averageEnergy: z.number().min(0).max(1),
    signalSummary: z.string().max(400),
  })
  .nullable()
  .optional();

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  language: z.enum(['en', 'te', 'hi']).default('en'),
  inputMode: z.enum(['text', 'voice']).default('text'),
  acousticFeatures: AcousticFeaturesSchema,
  responseStyle: z
    .enum([
      'adaptive',
      'calm-step-by-step',
      'warm-supportive',
      'concise-direct',
      'encouraging-friendly',
    ])
    .default('adaptive'),
  responseLength: z.enum(['adaptive', 'brief', 'detailed']).default('adaptive'),
  autoAdaptiveExplanation: z.boolean().default(true),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
        emotion: z.enum(EMOTIONS).optional(),
      })
    )
    .max(16)
    .default([]),
  previousEmotion: z.enum(EMOTIONS).nullable().optional(),
  consecutiveConfusionCount: z.number().int().min(0).max(20).default(0),
});

const InsightsRequestSchema = z.object({
  totalMessages: z.number().int().min(1).max(100000),
  dominantEmotion: z.enum(EMOTIONS),
  distribution: z.array(
    z.object({
      emotion: z.enum(EMOTIONS),
      count: z.number().int().min(0),
    })
  ),
  transitionsCount: z.number().int().min(0),
  adaptiveTriggersCount: z.number().int().min(0),
  helpfulCount: z.number().int().min(0),
  notHelpfulCount: z.number().int().min(0),
  emotionCorrectCount: z.number().int().min(0),
  emotionIncorrectCount: z.number().int().min(0),
  avgSupportiveScore: z.number().min(0).max(100),
  language: z.enum(['en', 'te', 'hi']).default('en'),
});

const CHAT_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    detectedEmotion: { type: 'string', enum: [...EMOTIONS] },
    confidence: { type: 'number' },
    emotionScores: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          emotion: { type: 'string', enum: [...EMOTIONS] },
          score: { type: 'number' },
        },
        required: ['emotion', 'score'],
      },
    },
    contextInfluence: { type: 'string' },
    signalCues: {
      type: 'array',
      items: { type: 'string' },
    },
    transitionNote: { type: 'string' },
    adaptiveExplanationTriggered: { type: 'boolean' },
    repeatedConfusionDetected: { type: 'boolean' },
    toneApplied: { type: 'string' },
    lengthApplied: { type: 'string', enum: ['brief', 'balanced', 'detailed'] },
    explanationMode: {
      type: 'string',
      enum: ['standard', 'simplified-step-by-step', 'analogy-guided'],
    },
    supportiveScore: { type: 'number' },
    supportiveRationale: { type: 'string' },
    reply: { type: 'string' },
    suggestedPrompts: {
      type: 'array',
      items: { type: 'string' },
    },
    suggestedTitle: { type: 'string' },
  },
  required: [
    'detectedEmotion',
    'confidence',
    'emotionScores',
    'contextInfluence',
    'signalCues',
    'adaptiveExplanationTriggered',
    'repeatedConfusionDetected',
    'toneApplied',
    'lengthApplied',
    'explanationMode',
    'supportiveScore',
    'supportiveRationale',
    'reply',
    'suggestedPrompts',
  ],
};

const INSIGHTS_RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    insights: {
      type: 'array',
      items: { type: 'string' },
    },
    recommendations: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['insights', 'recommendations'],
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured in environment secrets.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

function safeParseJson<T>(raw: string | undefined): T {
  if (!raw || !raw.trim()) {
    throw new Error('Model returned an empty response.');
  }
  const trimmed = raw.trim();
  const stripped = trimmed.startsWith('```')
    ? trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    : trimmed;
  return JSON.parse(stripped) as T;
}

function clamp(num: number, min: number, max: number): number {
  if (!Number.isFinite(num)) return min;
  return Math.max(min, Math.min(max, num));
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected server error.';
  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message:
        'The AI service key is not configured yet. Please check your key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('403')) {
    return {
      status: 403,
      message:
        'The AI API key could not be verified. Please check your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message:
        'The AI service rate limit or quota was reached. Please wait a moment and try again.',
    };
  }
  if (rawMessage.includes('NOT_FOUND') || rawMessage.includes('404')) {
    return {
      status: 502,
      message: 'The requested AI model endpoint was not found. Please retry shortly.',
    };
  }
  return {
    status: 500,
    message: 'Unable to complete emotion analysis and reply generation right now. Please try again.',
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'emosense-api',
    modelConfigured: Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY.trim() !== '' &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    ),
  });
});

app.post('/api/chat', async (req: Request, res: Response) => {
  const parsed = ChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid chat request payload.',
      details: parsed.error.issues.slice(0, 4).map((i) => i.message),
    });
    return;
  }

  const {
    message,
    language,
    inputMode,
    acousticFeatures,
    responseStyle,
    responseLength,
    autoAdaptiveExplanation,
    history,
    previousEmotion,
    consecutiveConfusionCount,
  } = parsed.data;

  const targetLanguage = LANGUAGES[language];

  const systemInstruction = `You are EmoSense, an emotion-aware communication chatbot.
Your job is to:
1. Estimate the most likely emotional signal in the user's latest message using BOTH the linguistic content AND the recent conversation context (and optional voice acoustic cues when provided).
2. Classify into one of these 8 categories: Happiness, Sadness, Anger, Frustration, Confusion, Stress, Fear, Neutral.
3. Provide calibrated probabilities for all 8 emotions in "emotionScores" summing to roughly 1.0, and set "confidence" to the top score (0 to 1).
4. Detect emotional transitions compared with previousEmotion (${previousEmotion ?? 'none'}). If the predicted signal changed meaningfully, write a brief, neutral "transitionNote" (e.g., "Signal shifted from Confusion to Happiness"). Otherwise leave it empty string "".
5. IMPORTANT: Never claim certainty about internal feelings, never provide medical or psychological diagnosis, and if voice cues are provided, explicitly treat them only as supplementary communication estimates.
6. Check for Adaptive Explanation Mode: If autoAdaptiveExplanation is true (${autoAdaptiveExplanation}) and the user expresses confusion, asks to explain simply, says they don't understand, shows frustration with a concept, OR consecutiveConfusionCount >= 1 (${consecutiveConfusionCount}), set adaptiveExplanationTriggered=true.
   - If consecutiveConfusionCount >= 1, set repeatedConfusionDetected=true and explanationMode="analogy-guided" (use a totally different teaching method with a relatable everyday analogy, numbered tiny steps, and a short check-in question).
   - Otherwise for first-time confusion/simplification requests, set explanationMode="simplified-step-by-step" (plain words, short numbered steps, concrete example, and end by asking if it makes sense).
7. Adapt your response wording, tone, length, and structure to the detected emotion AND the user's preferred style (${responseStyle}) and length preference (${responseLength}):
   - Frustration: calm, respectful, zero jargon, break into small clear steps.
   - Confusion: simple language, concrete example, end with a gentle comprehension check.
   - Sadness: gentle, supportive, non-judgmental, offer small practical next steps (no clinical claims).
   - Happiness: enthusiastic, warm, friendly, match positive energy.
   - Stress: short, structured, organized, manageable priorities.
   - Anger: never argue or lecture, stay calm, respectful, and solution-oriented.
   - Fear: steady, reassuring, grounded, break unknowns into manageable points.
   - Neutral: balanced, clear, informative.
8. Generate the "reply" and "suggestedPrompts" (3 concise natural follow-up prompts) STRICTLY in ${targetLanguage}. If ${targetLanguage} is Telugu or Hindi, write natural, idiomatic Telugu or Hindi script (keep technical terms clear if helpful). Keep "detectedEmotion", "emotionScores.emotion", "lengthApplied", and "explanationMode" in English schema values.
9. Write concise English analytical metadata for "contextInfluence", "signalCues" (2-4 short observed wording/acoustic cues, no quotes of PII), "toneApplied", "supportiveRationale", and "transitionNote".
10. Evaluate "supportiveScore" (0-100): an estimate of how supportive, clear, respectful, and relevant YOUR drafted reply is (NOT a claim of genuine human empathy).
11. If history is empty, provide a clean 3-5 word "suggestedTitle" for this conversation in ${targetLanguage} (otherwise omit or leave brief).
12. Formatting inside "reply": use clean plain text with short paragraphs and numbered steps ("1. ...", "2. ...") or simple bullet points ("- ..."). Do NOT output raw HTML.`;

  const historyLines =
    history.length > 0
      ? history
          .slice(-10)
          .map(
            (m, i) =>
              `${i + 1}. [${m.role}${m.emotion ? ` | est: ${m.emotion}` : ''}]: ${m.content}`
          )
          .join('\n')
      : '(No prior messages in this conversation)';

  const voiceSection =
    inputMode === 'voice' && acousticFeatures
      ? `\nVoice Input Supplementary Acoustic Signals (NOT reliable alone for determining emotions):\n- Duration: ${acousticFeatures.durationSec.toFixed(1)}s\n- Estimated pitch proxy: ${acousticFeatures.estimatedPitchHz ? `${Math.round(acousticFeatures.estimatedPitchHz)} Hz` : 'unavailable'} (variation: ${acousticFeatures.pitchVariation})\n- Speech rate proxy: ${acousticFeatures.speechRateWpm ? `${Math.round(acousticFeatures.speechRateWpm)} WPM` : 'unavailable'}\n- Pauses detected: ${acousticFeatures.pauseCount}\n- Normalized energy: ${acousticFeatures.averageEnergy.toFixed(2)}\n- Summary: ${acousticFeatures.signalSummary}`
      : '';

  const userPrompt = `Recent conversation context:\n${historyLines}\n\nPrevious estimated emotion: ${previousEmotion ?? 'None'}\nConsecutive confusion turns: ${consecutiveConfusionCount}\nInput modality: ${inputMode}${voiceSection}\nPreferred output language: ${targetLanguage}\nPreferred response style: ${responseStyle}\nPreferred response length: ${responseLength}\n\nLatest user message to analyse and respond to:\n${message}`;

  try {
    const ai = getGeminiClient();
    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: systemInstruction,
        input: userPrompt,
        store: false,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CHAT_RESPONSE_JSON_SCHEMA,
        },
      })
    );

    const raw = safeParseJson<{
      detectedEmotion: (typeof EMOTIONS)[number];
      confidence: number;
      emotionScores: Array<{ emotion: (typeof EMOTIONS)[number]; score: number }>;
      contextInfluence: string;
      signalCues: string[];
      transitionNote?: string;
      adaptiveExplanationTriggered: boolean;
      repeatedConfusionDetected: boolean;
      toneApplied: string;
      lengthApplied: 'brief' | 'balanced' | 'detailed';
      explanationMode: 'standard' | 'simplified-step-by-step' | 'analogy-guided';
      supportiveScore: number;
      supportiveRationale: string;
      reply: string;
      suggestedPrompts: string[];
      suggestedTitle?: string;
    }>(interaction.output_text);

    const scoreMap = new Map<(typeof EMOTIONS)[number], number>();
    for (const em of EMOTIONS) {
      scoreMap.set(em, 0);
    }
    for (const entry of raw.emotionScores ?? []) {
      if (EMOTIONS.includes(entry.emotion)) {
        scoreMap.set(entry.emotion, clamp(entry.score, 0, 1));
      }
    }

    const total = Array.from(scoreMap.values()).reduce((acc, v) => acc + v, 0);
    const normalizedScores = EMOTIONS.map((emotion) => ({
      emotion,
      score:
        total > 0
          ? Number(((scoreMap.get(emotion) ?? 0) / total).toFixed(3))
          : emotion === raw.detectedEmotion
            ? 1
            : 0,
    })).sort((a, b) => b.score - a.score);

    const topEmotion = EMOTIONS.includes(raw.detectedEmotion)
      ? raw.detectedEmotion
      : normalizedScores[0].emotion;

    const transitionFrom =
      previousEmotion && previousEmotion !== topEmotion ? previousEmotion : null;

    res.json({
      reply: (raw.reply || '').trim() || 'I hear you. How can I help you work through this step by step?',
      suggestedPrompts: (raw.suggestedPrompts ?? []).slice(0, 3),
      suggestedTitle: raw.suggestedTitle?.trim().slice(0, 60) || undefined,
      emotionAnalysis: {
        emotion: topEmotion,
        confidence: Number(clamp(raw.confidence || normalizedScores[0].score, 0.05, 0.99).toFixed(3)),
        scores: normalizedScores,
        contextInfluence: raw.contextInfluence || 'Assessed from the latest message phrasing.',
        signalCues: (raw.signalCues ?? []).slice(0, 5),
        isEstimateDisclaimer:
          'Estimated from communication signals, not a definitive reading of your actual feelings.',
        transitionFrom,
        transitionNote:
          transitionFrom && raw.transitionNote?.trim()
            ? raw.transitionNote.trim()
            : transitionFrom
              ? `Estimated signal shifted from ${transitionFrom} to ${topEmotion}`
              : null,
        repeatedConfusionDetected: Boolean(raw.repeatedConfusionDetected),
        adaptiveExplanationTriggered: Boolean(raw.adaptiveExplanationTriggered),
      },
      adaptationMeta: {
        toneApplied: raw.toneApplied || 'Balanced and respectful',
        lengthApplied: raw.lengthApplied || 'balanced',
        explanationMode: raw.explanationMode || 'standard',
        supportiveScore: Math.round(clamp(raw.supportiveScore ?? 80, 0, 100)),
        supportiveRationale:
          raw.supportiveRationale ||
          'Evaluated for respectful phrasing, clarity, and alignment with the estimated signal.',
      },
    });
  } catch (err) {
    console.error('[EmoSense /api/chat error]', err instanceof Error ? err.message : err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/insights', async (req: Request, res: Response) => {
  const parsed = InsightsRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid insights request payload.' });
    return;
  }

  const stats = parsed.data;
  const targetLanguage = LANGUAGES[stats.language];

  try {
    const ai = getGeminiClient();
    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: MODEL_NAME,
        system_instruction: `You analyse aggregated conversation statistics from EmoSense, an emotion-aware communication chatbot.
Write 3 concise, grounded observations ("insights") and 2 practical adjustments ("recommendations") strictly based on the provided numbers.
Respond in ${targetLanguage}. Never invent statistics not supplied, and never claim the chatbot detects true internal feelings or diagnoses mental health.`,
        input: JSON.stringify(stats),
        store: false,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: INSIGHTS_RESPONSE_JSON_SCHEMA,
        },
      })
    );

    const data = safeParseJson<{ insights: string[]; recommendations: string[] }>(
      interaction.output_text
    );
    res.json({
      insights: (data.insights ?? []).slice(0, 4),
      recommendations: (data.recommendations ?? []).slice(0, 3),
    });
  } catch (err) {
    console.error('[EmoSense /api/insights error]', err instanceof Error ? err.message : err);
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (IS_PRODUCTION) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(500).send('Application build not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EmoSense server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EmoSense server:', err);
  process.exit(1);
});
