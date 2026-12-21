import {
  ALL_EMOTIONS,
  type ChatMessage,
  type Conversation,
  type EmotionLabel,
  type InputMode,
  type SupportedLanguage,
} from '../types/emosense';
import { EMOTION_META, getEffectiveEmotion } from './emotions';

export interface HistoryRow {
  messageId: string;
  conversationId: string;
  conversationTitle: string;
  timestamp: string;
  text: string;
  emotion: EmotionLabel;
  originalEmotion: EmotionLabel;
  wasCorrected: boolean;
  confidence: number;
  inputMode: InputMode;
  language: SupportedLanguage;
  adaptiveTriggered: boolean;
  supportiveScore: number | null;
  helpful?: 'helpful' | 'not-helpful';
  emotionAccuracy?: 'correct' | 'incorrect';
}

export interface DashboardMetrics {
  totalMessages: number;
  totalConversations: number;
  voiceMessages: number;
  dominantEmotion: EmotionLabel | null;
  distribution: Array<{
    emotion: EmotionLabel;
    count: number;
    percent: number;
    color: string;
  }>;
  trendPoints: Array<{
    index: number;
    label: string;
    timestamp: string;
    emotion: EmotionLabel;
    valence: number;
    confidence: number;
    supportiveScore: number;
  }>;
  transitionsCount: number;
  adaptiveTriggersCount: number;
  repeatedConfusionCount: number;
  correctionsCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
  emotionCorrectCount: number;
  emotionIncorrectCount: number;
  avgSupportiveScore: number;
  historyRows: HistoryRow[];
}

export function computeDashboardMetrics(conversations: Conversation[]): DashboardMetrics {
  const counts = new Map<EmotionLabel, number>();
  for (const em of ALL_EMOTIONS) counts.set(em, 0);

  let totalMessages = 0;
  let voiceMessages = 0;
  let transitionsCount = 0;
  let adaptiveTriggersCount = 0;
  let repeatedConfusionCount = 0;
  let correctionsCount = 0;
  let helpfulCount = 0;
  let notHelpfulCount = 0;
  let emotionCorrectCount = 0;
  let emotionIncorrectCount = 0;
  let supportiveSum = 0;
  let supportiveCount = 0;

  const historyRows: HistoryRow[] = [];
  const allUserTurns: Array<{
    msg: ChatMessage;
    assistant?: ChatMessage;
    conversation: Conversation;
  }> = [];

  for (const conv of conversations) {
    for (let i = 0; i < conv.messages.length; i++) {
      const msg = conv.messages[i];
      if (msg.role === 'user' && msg.emotionAnalysis) {
        const nextMsg =
          i + 1 < conv.messages.length && conv.messages[i + 1].role === 'assistant'
            ? conv.messages[i + 1]
            : undefined;
        allUserTurns.push({ msg, assistant: nextMsg, conversation: conv });
      }
    }
  }

  allUserTurns.sort(
    (a, b) => new Date(a.msg.timestamp).getTime() - new Date(b.msg.timestamp).getTime()
  );

  const trendPoints: DashboardMetrics['trendPoints'] = [];

  allUserTurns.forEach(({ msg, assistant, conversation }, idx) => {
    const analysis = msg.emotionAnalysis!;
    const effective = getEffectiveEmotion(analysis);
    totalMessages += 1;
    counts.set(effective, (counts.get(effective) ?? 0) + 1);

    if (msg.inputMode === 'voice') voiceMessages += 1;
    if (analysis.transitionFrom) transitionsCount += 1;
    if (analysis.adaptiveExplanationTriggered) adaptiveTriggersCount += 1;
    if (analysis.repeatedConfusionDetected) repeatedConfusionCount += 1;
    if (analysis.userCorrectedEmotion && analysis.userCorrectedEmotion !== analysis.emotion) {
      correctionsCount += 1;
    }

    const fb = assistant?.feedback;
    if (fb?.helpful === 'helpful') helpfulCount += 1;
    if (fb?.helpful === 'not-helpful') notHelpfulCount += 1;
    if (fb?.emotionAccuracy === 'correct') emotionCorrectCount += 1;
    if (fb?.emotionAccuracy === 'incorrect') emotionIncorrectCount += 1;

    const supportiveScore = assistant?.adaptationMeta?.supportiveScore ?? null;
    if (typeof supportiveScore === 'number') {
      supportiveSum += supportiveScore;
      supportiveCount += 1;
    }

    const date = new Date(msg.timestamp);
    trendPoints.push({
      index: idx + 1,
      label: `#${idx + 1}`,
      timestamp: date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      emotion: effective,
      valence: EMOTION_META[effective].valence,
      confidence: Math.round(analysis.confidence * 100),
      supportiveScore: supportiveScore ?? 0,
    });

    historyRows.push({
      messageId: msg.id,
      conversationId: conversation.id,
      conversationTitle: conversation.title,
      timestamp: msg.timestamp,
      text: msg.content,
      emotion: effective,
      originalEmotion: analysis.emotion,
      wasCorrected: Boolean(
        analysis.userCorrectedEmotion && analysis.userCorrectedEmotion !== analysis.emotion
      ),
      confidence: Math.round(analysis.confidence * 100),
      inputMode: msg.inputMode ?? 'text',
      language: msg.language,
      adaptiveTriggered: analysis.adaptiveExplanationTriggered,
      supportiveScore,
      helpful: fb?.helpful,
      emotionAccuracy: fb?.emotionAccuracy,
    });
  });

  const distribution = ALL_EMOTIONS.map((emotion) => {
    const count = counts.get(emotion) ?? 0;
    return {
      emotion,
      count,
      percent: totalMessages > 0 ? Math.round((count / totalMessages) * 100) : 0,
      color: EMOTION_META[emotion].color,
    };
  }).sort((a, b) => b.count - a.count);

  const dominantEmotion =
    totalMessages > 0 && distribution[0].count > 0 ? distribution[0].emotion : null;

  return {
    totalMessages,
    totalConversations: conversations.length,
    voiceMessages,
    dominantEmotion,
    distribution,
    trendPoints: trendPoints.slice(-24),
    transitionsCount,
    adaptiveTriggersCount,
    repeatedConfusionCount,
    correctionsCount,
    helpfulCount,
    notHelpfulCount,
    emotionCorrectCount,
    emotionIncorrectCount,
    avgSupportiveScore: supportiveCount > 0 ? Math.round(supportiveSum / supportiveCount) : 0,
    historyRows: historyRows.reverse(),
  };
}
