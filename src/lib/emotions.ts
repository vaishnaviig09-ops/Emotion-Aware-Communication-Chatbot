import type { EmotionLabel, ResponseStyle, SupportedLanguage } from '../types/emosense';

export interface EmotionMeta {
  label: EmotionLabel;
  color: string;
  softBg: string;
  border: string;
  text: string;
  adaptationSummary: string;
  valence: number; // -2 (very negative) to +2 (very positive) for trend charting
}

export const EMOTION_META: Record<EmotionLabel, EmotionMeta> = {
  Happiness: {
    label: 'Happiness',
    color: '#D97706',
    softBg: '#FFFBEB',
    border: '#FDE68A',
    text: '#92400E',
    adaptationSummary: 'Enthusiastic, warm, and celebratory tone',
    valence: 2,
  },
  Neutral: {
    label: 'Neutral',
    color: '#64748B',
    softBg: '#F8FAFC',
    border: '#CBD5E1',
    text: '#334155',
    adaptationSummary: 'Clear, balanced, and informative tone',
    valence: 0,
  },
  Confusion: {
    label: 'Confusion',
    color: '#7C3AED',
    softBg: '#F5F3FF',
    border: '#DDD6FE',
    text: '#5B21B6',
    adaptationSummary: 'Simpler language, analogies, and quick check-ins',
    valence: -0.5,
  },
  Stress: {
    label: 'Stress',
    color: '#0891B2',
    softBg: '#ECFEFF',
    border: '#A5F3FC',
    text: '#155E75',
    adaptationSummary: 'Short, organized, and manageable next steps',
    valence: -1,
  },
  Frustration: {
    label: 'Frustration',
    color: '#EA580C',
    softBg: '#FFF7ED',
    border: '#FED7AA',
    text: '#9A3412',
    adaptationSummary: 'Calm tone with small, direct troubleshooting steps',
    valence: -1.4,
  },
  Sadness: {
    label: 'Sadness',
    color: '#2563EB',
    softBg: '#EFF6FF',
    border: '#BFDBFE',
    text: '#1E40AF',
    adaptationSummary: 'Gentle, non-judgmental, supportive guidance',
    valence: -1.6,
  },
  Fear: {
    label: 'Fear',
    color: '#4F46E5',
    softBg: '#EEF2FF',
    border: '#C7D2FE',
    text: '#3730A3',
    adaptationSummary: 'Reassuring, steady, and grounding perspective',
    valence: -1.7,
  },
  Anger: {
    label: 'Anger',
    color: '#DC2626',
    softBg: '#FEF2F2',
    border: '#FECACA',
    text: '#991B1B',
    adaptationSummary: 'Respectful, calm, and de-escalating response',
    valence: -2,
  },
};

export const LANGUAGE_LABELS: Record<
  SupportedLanguage,
  { name: string; nativeName: string; speechCode: string; short: string }
> = {
  en: { name: 'English', nativeName: 'English', speechCode: 'en-US', short: 'EN' },
  te: { name: 'Telugu', nativeName: 'తెలుగు', speechCode: 'te-IN', short: 'TE' },
  hi: { name: 'Hindi', nativeName: 'हिन्दी', speechCode: 'hi-IN', short: 'HI' },
};

export const RESPONSE_STYLE_OPTIONS: Array<{
  value: ResponseStyle;
  label: string;
  description: string;
}> = [
  {
    value: 'adaptive',
    label: 'Adaptive (Recommended)',
    description: 'Automatically adjusts tone based on detected emotional cues.',
  },
  {
    value: 'calm-step-by-step',
    label: 'Calm & Step-by-Step',
    description: 'Prioritizes steady wording and numbered actions.',
  },
  {
    value: 'warm-supportive',
    label: 'Warm & Supportive',
    description: 'Leans toward gentle encouragement and reassurance.',
  },
  {
    value: 'concise-direct',
    label: 'Concise & Direct',
    description: 'Keeps answers compact, clear, and focused on next steps.',
  },
  {
    value: 'encouraging-friendly',
    label: 'Encouraging & Friendly',
    description: 'Maintains an upbeat, conversational communication style.',
  },
];

export function getEffectiveEmotion(analysis?: {
  emotion: EmotionLabel;
  userCorrectedEmotion?: EmotionLabel | null;
}): EmotionLabel {
  if (!analysis) return 'Neutral';
  return analysis.userCorrectedEmotion ?? analysis.emotion;
}
