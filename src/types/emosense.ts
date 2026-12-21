export type EmotionLabel =
  | 'Happiness'
  | 'Sadness'
  | 'Anger'
  | 'Frustration'
  | 'Confusion'
  | 'Stress'
  | 'Fear'
  | 'Neutral';

export type SupportedLanguage = 'en' | 'te' | 'hi';

export type ResponseStyle =
  | 'adaptive'
  | 'calm-step-by-step'
  | 'warm-supportive'
  | 'concise-direct'
  | 'encouraging-friendly';

export type ResponseLengthPref = 'adaptive' | 'brief' | 'detailed';

export type InputMode = 'text' | 'voice';

export interface AcousticFeatures {
  durationSec: number;
  estimatedPitchHz: number | null;
  pitchVariation: 'low' | 'moderate' | 'high' | 'unavailable';
  speechRateWpm: number | null;
  pauseCount: number;
  averageEnergy: number; // 0 to 1 normalized RMS proxy
  signalSummary: string;
}

export interface EmotionProbability {
  emotion: EmotionLabel;
  score: number; // 0 to 1
}

export interface EmotionAnalysis {
  emotion: EmotionLabel;
  confidence: number; // 0 to 1
  scores: EmotionProbability[];
  contextInfluence: string;
  signalCues: string[];
  isEstimateDisclaimer: string;
  transitionFrom?: EmotionLabel | null;
  transitionNote?: string | null;
  repeatedConfusionDetected: boolean;
  adaptiveExplanationTriggered: boolean;
  userCorrectedEmotion?: EmotionLabel | null;
}

export interface ResponseAdaptationMeta {
  toneApplied: string;
  lengthApplied: 'brief' | 'balanced' | 'detailed';
  explanationMode: 'standard' | 'simplified-step-by-step' | 'analogy-guided';
  supportiveScore: number; // 0 to 100 estimate of supportive wording and relevance
  supportiveRationale: string;
}

export interface MessageFeedback {
  helpful?: 'helpful' | 'not-helpful';
  emotionAccuracy?: 'correct' | 'incorrect';
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  inputMode?: InputMode;
  language: SupportedLanguage;
  acousticFeatures?: AcousticFeatures | null;
  emotionAnalysis?: EmotionAnalysis;
  adaptationMeta?: ResponseAdaptationMeta;
  feedback?: MessageFeedback;
  suggestedPrompts?: string[];
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  language: SupportedLanguage;
  messages: ChatMessage[];
}

export interface UserSettings {
  language: SupportedLanguage;
  responseStyle: ResponseStyle;
  responseLength: ResponseLengthPref;
  microphoneConsentGranted: boolean;
  enableAcousticAnalysis: boolean;
  autoAdaptiveExplanation: boolean;
  privacyNoteAcknowledged: boolean;
}

export interface ChatApiRequest {
  message: string;
  language: SupportedLanguage;
  inputMode: InputMode;
  acousticFeatures?: AcousticFeatures | null;
  responseStyle: ResponseStyle;
  responseLength: ResponseLengthPref;
  autoAdaptiveExplanation: boolean;
  history: Array<{
    role: 'user' | 'assistant';
    content: string;
    emotion?: EmotionLabel;
  }>;
  previousEmotion?: EmotionLabel | null;
  consecutiveConfusionCount: number;
}

export interface ChatApiResponse {
  reply: string;
  emotionAnalysis: EmotionAnalysis;
  adaptationMeta: ResponseAdaptationMeta;
  suggestedPrompts: string[];
  suggestedTitle?: string;
}

export interface DashboardInsightsResponse {
  insights: string[];
  recommendations: string[];
}

export const ALL_EMOTIONS: EmotionLabel[] = [
  'Happiness',
  'Sadness',
  'Anger',
  'Frustration',
  'Confusion',
  'Stress',
  'Fear',
  'Neutral',
];

export const TEST_PROMPTS: Array<{ text: string; hint: string }> = [
  { text: "I'm really happy today!", hint: 'Happiness test' },
  { text: "I don't understand this topic.", hint: 'Confusion & simplify' },
  { text: "I'm frustrated because nothing is working.", hint: 'Frustration & calm steps' },
  { text: 'I feel stressed about my exams.', hint: 'Stress & organized plan' },
  { text: 'Can you explain this in simple words?', hint: 'Adaptive explanation' },
  { text: 'Everything is going great!', hint: 'Positive tone match' },
];
