import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Globe,
  Info,
  Mic,
  MicOff,
  PanelLeft,
  Plus,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import {
  ALL_EMOTIONS,
  TEST_PROMPTS,
  type AcousticFeatures,
  type ChatMessage,
  type Conversation,
  type EmotionLabel,
  type InputMode,
  type SupportedLanguage,
  type UserSettings,
} from '../types/emosense';
import { EMOTION_META, getEffectiveEmotion, LANGUAGE_LABELS } from '../lib/emotions';
import { attachSpeechRate, startAcousticCapture } from '../lib/voiceAnalyzer';
import { ConfirmModal } from './ConfirmModal';
import { EmotionIcon } from './EmotionIcon';
import { FormattedMessage } from './FormattedMessage';
import { SignalInspector } from './SignalInspector';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ChatViewProps {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  settings: UserSettings;
  isSending: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onClearActiveChat: () => void;
  onSendMessage: (
    text: string,
    inputMode: InputMode,
    acousticFeatures?: AcousticFeatures | null
  ) => Promise<void>;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onCorrectEmotion: (messageId: string, corrected: EmotionLabel) => void;
  onFeedback: (
    assistantMessageId: string,
    update: { helpful?: 'helpful' | 'not-helpful'; emotionAccuracy?: 'correct' | 'incorrect' }
  ) => void;
}

export function ChatView({
  conversations,
  activeConversation,
  settings,
  isSending,
  errorMessage,
  onDismissError,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onClearActiveChat,
  onSendMessage,
  onUpdateSettings,
  onCorrectEmotion,
  onFeedback,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [lastInputMode, setLastInputMode] = useState<InputMode>('text');
  const [pendingAcoustic, setPendingAcoustic] = useState<AcousticFeatures | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [showMicConsent, setShowMicConsent] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const [showInspectorMobile, setShowInspectorMobile] = useState(false);
  const [selectedUserMsgId, setSelectedUserMsgId] = useState<string | null>(null);
  const [editingEmotionMsgId, setEditingEmotionMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const acousticSessionRef = useRef<ReturnType<typeof startAcousticCapture>>(null);
  const transcriptRef = useRef('');

  const messages = activeConversation?.messages ?? [];

  // Default inspector selection to latest user message
  useEffect(() => {
    const userMsgs = messages.filter((m) => m.role === 'user');
    if (userMsgs.length > 0) {
      setSelectedUserMsgId(userMsgs[userMsgs.length - 1].id);
    } else {
      setSelectedUserMsgId(null);
    }
  }, [activeConversation?.id, messages.length]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  useEffect(() => {
    return () => {
      stopVoiceCapture(false);
    };
  }, []);

  const stopVoiceCapture = (finalize = true) => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped.
      }
      recognitionRef.current = null;
    }

    if (acousticSessionRef.current) {
      const features = acousticSessionRef.current.stop();
      acousticSessionRef.current = null;
      if (finalize) {
        const enriched = attachSpeechRate(features, transcriptRef.current);
        setPendingAcoustic(enriched);
      }
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    setIsListening(false);
  };

  const beginVoiceCapture = async () => {
    setVoiceError(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceError(
        'Speech recognition is not supported in this browser. You can still type your message below, or try Chrome/Edge for voice input.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      if (settings.enableAcousticAnalysis) {
        acousticSessionRef.current = startAcousticCapture(stream);
      }

      const recognition = new SpeechRec();
      recognition.lang = LANGUAGE_LABELS[settings.language].speechCode;
      recognition.continuous = false;
      recognition.interimResults = true;
      transcriptRef.current = '';

      const baseDraft = draft.trim() ? `${draft.trim()} ` : '';

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalText += chunk;
          } else {
            interim += chunk;
          }
        }
        const combined = (finalText || interim).trim();
        if (combined) {
          transcriptRef.current = finalText ? finalText.trim() : combined;
          setDraft(`${baseDraft}${combined}`);
          setLastInputMode('voice');
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed') {
          setVoiceError('Microphone access was denied by your browser settings.');
        } else if (event.error !== 'aborted') {
          setVoiceError('Could not clearly capture speech. Please try again or type your message.');
        }
        stopVoiceCapture(false);
      };

      recognition.onend = () => {
        stopVoiceCapture(true);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setVoiceError(
        'Microphone permission is required for voice input. Audio is processed transiently and never stored.'
      );
      stopVoiceCapture(false);
    }
  };

  const handleMicClick = () => {
    if (isListening) {
      stopVoiceCapture(true);
      return;
    }
    if (!settings.microphoneConsentGranted) {
      setShowMicConsent(true);
      return;
    }
    void beginVoiceCapture();
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
    if (!text || isSending) return;
    if (isListening) stopVoiceCapture(true);

    const mode = lastInputMode;
    const acoustic = mode === 'voice' ? pendingAcoustic : null;

    setDraft('');
    setLastInputMode('text');
    setPendingAcoustic(null);
    await onSendMessage(text, mode, acoustic);
  };

  const handleQuickPrompt = async (prompt: string) => {
    if (isSending) return;
    setDraft('');
    setLastInputMode('text');
    setPendingAcoustic(null);
    await onSendMessage(prompt, 'text', null);
  };

  // Find selected message pair for Signal Inspector
  const selectedUserIdx = messages.findIndex((m) => m.id === selectedUserMsgId);
  const selectedUserMessage =
    selectedUserIdx >= 0 ? messages[selectedUserIdx] : undefined;
  const selectedAssistantMessage =
    selectedUserIdx >= 0 &&
    selectedUserIdx + 1 < messages.length &&
    messages[selectedUserIdx + 1].role === 'assistant'
      ? messages[selectedUserIdx + 1]
      : undefined;

  return (
    <div className="flex h-[calc(100vh-4rem)] w-full overflow-hidden bg-[#F6F8FA]">
      {/* Left Sidebar: Saved Conversations */}
      <aside
        className={`${
          showHistoryMobile
            ? 'fixed inset-y-16 left-0 z-30 flex w-72 shadow-xl'
            : 'hidden'
        } w-64 shrink-0 flex-col border-r border-[#E2E8F0] bg-white lg:static lg:flex lg:shadow-none`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-4">
          <h2 className="font-display text-sm font-semibold text-[#0F172A]">
            Conversations
          </h2>
          <button
            type="button"
            onClick={() => {
              setShowHistoryMobile(false);
              onNewConversation();
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#334155] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
            title="New conversation"
            aria-label="Start new conversation"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5">
          {conversations.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs leading-relaxed text-[#64748B]">
              Your conversations will appear here and stay saved locally in your browser.
            </p>
          ) : (
            <ul className="space-y-1">
              {conversations.map((conv) => {
                const isActive = conv.id === activeConversation?.id;
                const userCount = conv.messages.filter((m) => m.role === 'user').length;
                return (
                  <li key={conv.id} className="group flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowHistoryMobile(false);
                        onSelectConversation(conv.id);
                      }}
                      className={`min-w-0 flex-1 rounded-lg px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? 'bg-[#F0FDFA] text-[#0F766E]'
                          : 'text-[#334155] hover:bg-[#F6F8FA]'
                      }`}
                    >
                      <p className="truncate text-sm font-medium">{conv.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#64748B] tabular-nums">
                        {userCount} msg · {LANGUAGE_LABELS[conv.language].short}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteConversation(conv.id)}
                      className="rounded-md p-1.5 text-[#94A3B8] opacity-100 transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] lg:opacity-0 lg:group-hover:opacity-100"
                      aria-label={`Delete conversation ${conv.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* Center: Main Chat Viewport */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#F6F8FA]">
        {/* Chat Sub-Toolbar */}
        <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white px-4">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistoryMobile((v) => !v)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#334155] lg:hidden"
              aria-label="Toggle conversations list"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <h1 className="truncate font-display text-sm font-semibold text-[#0F172A] sm:text-base">
              {activeConversation?.title || 'New Conversation'}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#334155]">
              <Globe className="h-3.5 w-3.5 text-[#64748B]" aria-hidden="true" />
              <span className="sr-only">Response language</span>
              <select
                value={settings.language}
                onChange={(e) =>
                  onUpdateSettings({ language: e.target.value as SupportedLanguage })
                }
                className="bg-transparent font-medium text-[#0F172A] focus:outline-none"
              >
                <option value="en">English</option>
                <option value="te">తెలుగు (Telugu)</option>
                <option value="hi">हिन्दी (Hindi)</option>
              </select>
            </label>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium text-[#475569] transition-colors hover:border-[#DC2626] hover:text-[#DC2626]"
                aria-label="Clear current chat"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Clear chat</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowInspectorMobile(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#334155] xl:hidden"
              aria-label="Open signal details"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.length === 0 ? (
              <div className="py-8 sm:py-12">
                <div className="text-center">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
                    How are you feeling right now?
                  </h2>
                  <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#475569]">
                    Share a thought, question, or problem by typing or speaking. EmoSense estimates communication signals in context and adapts its tone and clarity accordingly.
                  </p>
                </div>

                <div className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {TEST_PROMPTS.map((item) => (
                    <button
                      key={item.text}
                      type="button"
                      disabled={isSending}
                      onClick={() => void handleQuickPrompt(item.text)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-left text-sm text-[#0F172A] transition-colors hover:border-[#0F766E] hover:bg-[#F0FDFA] disabled:opacity-50"
                    >
                      <span className="truncate">{item.text}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg: ChatMessage) => {
                if (msg.role === 'user') {
                  const analysis = msg.emotionAnalysis;
                  const effective = analysis ? getEffectiveEmotion(analysis) : 'Neutral';
                  const meta = EMOTION_META[effective];
                  const isSelected = selectedUserMsgId === msg.id;

                  return (
                    <div key={msg.id} className="space-y-3">
                      {analysis?.transitionFrom && analysis.transitionNote && (
                        <div className="flex items-center gap-3 py-1 text-xs text-[#64748B]">
                          <span className="h-px flex-1 bg-[#E2E8F0]" aria-hidden="true" />
                          <span className="shrink-0 font-medium text-[#475569]">
                            {analysis.transitionNote}
                          </span>
                          <span className="h-px flex-1 bg-[#E2E8F0]" aria-hidden="true" />
                        </div>
                      )}

                      <div className="flex flex-col items-end">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedUserMsgId(msg.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              setSelectedUserMsgId(msg.id);
                            }
                          }}
                          className={`max-w-[85%] rounded-2xl rounded-tr-sm px-4 py-3 text-[15px] leading-relaxed text-white transition-shadow sm:max-w-[75%] ${
                            isSelected
                              ? 'bg-[#0F766E] ring-2 ring-[#99F6E4] ring-offset-2 ring-offset-[#F6F8FA]'
                              : 'bg-[#0F766E]'
                          }`}
                        >
                          {msg.content}
                        </div>

                        {/* Unboxed emotion metadata below user bubble */}
                        {analysis && (
                          <div className="mt-1.5 flex flex-wrap items-center justify-end gap-x-2 gap-y-1 text-xs text-[#64748B]">
                            <span
                              className="inline-flex items-center gap-1 font-medium"
                              style={{ color: meta.color }}
                            >
                              <EmotionIcon emotion={effective} className="h-3.5 w-3.5" />
                              {effective}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {Math.round(analysis.confidence * 100)}%
                            </span>
                            {msg.inputMode === 'voice' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Voice</span>
                              </>
                            )}
                            {analysis.userCorrectedEmotion && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#0F766E]">Corrected</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            {editingEmotionMsgId === msg.id ? (
                              <select
                                autoFocus
                                aria-label="Correct detected emotion"
                                value={effective}
                                onChange={(e) => {
                                  onCorrectEmotion(msg.id, e.target.value as EmotionLabel);
                                  setEditingEmotionMsgId(null);
                                }}
                                onBlur={() => setEditingEmotionMsgId(null)}
                                className="rounded border border-[#CBD5E1] bg-white px-1.5 py-0.5 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
                              >
                                {ALL_EMOTIONS.map((em) => (
                                  <option key={em} value={em}>
                                    {em}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setEditingEmotionMsgId(msg.id)}
                                className="font-medium text-[#475569] underline-offset-2 hover:text-[#0F766E] hover:underline"
                              >
                                Correct
                              </button>
                            )}
                          </div>
                        )}

                        {analysis?.adaptiveExplanationTriggered && (
                          <p className="mt-1 text-right text-[11px] font-medium text-[#7C3AED]">
                            {analysis.repeatedConfusionDetected
                              ? 'Repeated confusion noted · Switching to analogy-guided steps'
                              : 'Adaptive explanation mode activated'}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                }

                // Assistant message
                const meta = msg.adaptationMeta;
                const fb = msg.feedback;
                return (
                  <div key={msg.id} className="flex flex-col items-start">
                    <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-[#E2E8F0] bg-white px-5 py-4 sm:max-w-[82%]">
                      {meta && (
                        <p className="mb-2.5 text-xs text-[#64748B]">
                          <span className="font-medium text-[#334155]">
                            {meta.toneApplied}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="capitalize">{meta.lengthApplied}</span>
                          <span className="mx-1.5" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums">
                            Supportive wording {meta.supportiveScore}/100
                          </span>
                        </p>
                      )}

                      <FormattedMessage content={msg.content} />

                      {/* Feedback controls */}
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#F1F5F9] pt-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-[#64748B]">Response:</span>
                          <button
                            type="button"
                            onClick={() =>
                              onFeedback(msg.id, { helpful: 'helpful' })
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
                              fb?.helpful === 'helpful'
                                ? 'bg-[#F0FDFA] text-[#0F766E]'
                                : 'text-[#475569] hover:bg-[#F1F5F9]'
                            }`}
                          >
                            <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                            Helpful
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onFeedback(msg.id, { helpful: 'not-helpful' })
                            }
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors ${
                              fb?.helpful === 'not-helpful'
                                ? 'bg-[#FEF2F2] text-[#DC2626]'
                                : 'text-[#475569] hover:bg-[#F1F5F9]'
                            }`}
                          >
                            <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                            Not helpful
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[#64748B]">Emotion estimate:</span>
                          <button
                            type="button"
                            onClick={() =>
                              onFeedback(msg.id, { emotionAccuracy: 'correct' })
                            }
                            className={`rounded-md px-2 py-1 font-medium transition-colors ${
                              fb?.emotionAccuracy === 'correct'
                                ? 'bg-[#F0FDFA] text-[#0F766E]'
                                : 'text-[#475569] hover:bg-[#F1F5F9]'
                            }`}
                          >
                            Accurate
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onFeedback(msg.id, { emotionAccuracy: 'incorrect' })
                            }
                            className={`rounded-md px-2 py-1 font-medium transition-colors ${
                              fb?.emotionAccuracy === 'incorrect'
                                ? 'bg-[#FFF7ED] text-[#C2410C]'
                                : 'text-[#475569] hover:bg-[#F1F5F9]'
                            }`}
                          >
                            Inaccurate
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Follow-up suggestions */}
                    {msg.suggestedPrompts && msg.suggestedPrompts.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {msg.suggestedPrompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            disabled={isSending}
                            onClick={() => void handleQuickPrompt(prompt)}
                            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] disabled:opacity-50"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* Animated Typing Indicator */}
            {isSending && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-tl-sm border border-[#E2E8F0] bg-white px-4 py-3 text-xs text-[#64748B]">
                  <span className="flex items-center gap-1" aria-hidden="true">
                    <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#0F766E]" />
                    <span
                      className="typing-dot h-1.5 w-1.5 rounded-full bg-[#0F766E]"
                      style={{ animationDelay: '0.18s' }}
                    />
                    <span
                      className="typing-dot h-1.5 w-1.5 rounded-full bg-[#0F766E]"
                      style={{ animationDelay: '0.36s' }}
                    />
                  </span>
                  <span>Analysing communication signals and preparing response…</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Composer Area */}
        <div className="shrink-0 border-t border-[#E2E8F0] bg-white px-4 py-3 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-2">
            {errorMessage && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                <span>{errorMessage}</span>
                <button
                  type="button"
                  onClick={onDismissError}
                  className="shrink-0 font-medium underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {voiceError && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#FED7AA] bg-[#FFF7ED] px-3 py-2 text-xs text-[#9A3412]">
                <span>{voiceError}</span>
                <button
                  type="button"
                  onClick={() => setVoiceError(null)}
                  className="shrink-0 font-medium underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {isListening && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-3 py-2 text-xs text-[#0F766E]">
                <span className="font-medium">
                  Listening in {LANGUAGE_LABELS[settings.language].name}… speak naturally, then click stop when done.
                </span>
                <button
                  type="button"
                  onClick={() => stopVoiceCapture(true)}
                  className="shrink-0 font-semibold underline"
                >
                  Stop
                </button>
              </div>
            )}

            {pendingAcoustic && !isListening && (
              <p className="text-[11px] text-[#475569]">
                Voice signals ready (not saved as audio):{' '}
                <span className="font-mono">{pendingAcoustic.signalSummary}</span>
              </p>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="flex items-end gap-2">
              <button
                type="button"
                onClick={handleMicClick}
                disabled={isSending}
                className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                  isListening
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#DC2626]'
                    : 'border-[#CBD5E1] bg-white text-[#334155] hover:border-[#0F766E] hover:text-[#0F766E]'
                } disabled:opacity-50`}
                title={isListening ? 'Stop voice input' : 'Start voice input'}
                aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
              >
                {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </button>

              <div className="flex-1">
                <label htmlFor="chat-input" className="sr-only">
                  Message EmoSense
                </label>
                <textarea
                  id="chat-input"
                  rows={1}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (e.target.value === '') {
                      setLastInputMode('text');
                      setPendingAcoustic(null);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSubmit();
                    }
                  }}
                  placeholder={`Message EmoSense in ${LANGUAGE_LABELS[settings.language].name}…`}
                  className="max-h-32 min-h-[44px] w-full resize-none rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-[15px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0F766E] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </div>

              <button
                type="submit"
                disabled={!draft.trim() || isSending}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-[#0F766E] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0D625C] disabled:cursor-not-allowed disabled:opacity-50"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>

            <p className="text-[11px] text-[#64748B]">
              Emotion labels are communication estimates, not guaranteed feelings or medical advice. Press Enter to send.
            </p>
          </div>
        </div>
      </div>

      {/* Right Sidebar: Signal Inspector */}
      <div className="hidden w-80 shrink-0 xl:block">
        <SignalInspector
          selectedUserMessage={selectedUserMessage}
          selectedAssistantMessage={selectedAssistantMessage}
        />
      </div>

      {showInspectorMobile && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#0F172A]/40 xl:hidden">
          <div className="h-full w-full max-w-xs">
            <SignalInspector
              selectedUserMessage={selectedUserMessage}
              selectedAssistantMessage={selectedAssistantMessage}
              onClose={() => setShowInspectorMobile(false)}
            />
          </div>
        </div>
      )}

      {/* Microphone Permission Modal */}
      <ConfirmModal
        open={showMicConsent}
        title="Allow Microphone Access?"
        description="EmoSense uses your microphone only while you actively speak to convert speech to text and estimate temporary acoustic cues (pitch variation, pace, pauses). Audio recordings are never saved or uploaded. Acoustic features alone do not reliably determine emotions."
        confirmLabel="Allow & Speak"
        onConfirm={() => {
          setShowMicConsent(false);
          onUpdateSettings({ microphoneConsentGranted: true });
          void beginVoiceCapture();
        }}
        onCancel={() => setShowMicConsent(false)}
      />

      {/* Clear Chat Confirmation */}
      <ConfirmModal
        open={showClearConfirm}
        title="Clear this conversation?"
        description="This will remove all messages in the current conversation from your local browser history."
        confirmLabel="Clear Chat"
        destructive
        onConfirm={() => {
          setShowClearConfirm(false);
          onClearActiveChat();
        }}
        onCancel={() => setShowClearConfirm(false)}
      />
    </div>
  );
}
