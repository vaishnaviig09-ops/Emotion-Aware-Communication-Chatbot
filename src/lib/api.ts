import type {
  ChatApiRequest,
  ChatApiResponse,
  DashboardInsightsResponse,
  EmotionLabel,
  SupportedLanguage,
} from '../types/emosense';

export async function sendChatMessage(payload: ChatApiRequest): Promise<ChatApiResponse> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as ChatApiResponse & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || 'Could not process your message right now. Please try again.');
  }
  return data;
}

export interface InsightsPayload {
  totalMessages: number;
  dominantEmotion: EmotionLabel;
  distribution: Array<{ emotion: EmotionLabel; count: number }>;
  transitionsCount: number;
  adaptiveTriggersCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
  emotionCorrectCount: number;
  emotionIncorrectCount: number;
  avgSupportiveScore: number;
  language: SupportedLanguage;
}

export async function fetchDashboardInsights(
  payload: InsightsPayload
): Promise<DashboardInsightsResponse> {
  const response = await fetch('/api/insights', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await response.json().catch(() => ({}))) as DashboardInsightsResponse & {
    error?: string;
  };
  if (!response.ok) {
    throw new Error(data.error || 'Could not generate insights right now.');
  }
  return data;
}
