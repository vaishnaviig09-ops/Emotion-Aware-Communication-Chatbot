/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AcousticFeatures,
  ChatMessage,
  Conversation,
  EmotionLabel,
  InputMode,
  UserSettings,
} from './types/emosense';
import { sendChatMessage } from './lib/api';
import { computeDashboardMetrics } from './lib/analytics';
import { getEffectiveEmotion } from './lib/emotions';
import {
  clearAllStoredData,
  loadActiveConversationId,
  loadConversations,
  loadSettings,
  saveActiveConversationId,
  saveConversations,
  saveSettings,
} from './lib/storage';
import { ChatView } from './components/ChatView';
import { DashboardView } from './components/DashboardView';
import { HomeView } from './components/HomeView';
import { Navbar, type AppView } from './components/Navbar';
import { SettingsView } from './components/SettingsView';

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(() => {
    const saved = loadActiveConversationId();
    const list = loadConversations();
    if (saved && list.some((c) => c.id === saved)) return saved;
    return list[0]?.id ?? null;
  });
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const conversationsRef = useRef(conversations);

  useEffect(() => {
    conversationsRef.current = conversations;
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveActiveConversationId(activeConversationId);
  }, [activeConversationId]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId]
  );

  const totalMessagesAnalysed = useMemo(
    () => computeDashboardMetrics(conversations).totalMessages,
    [conversations]
  );

  const handleUpdateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleNewConversation = useCallback(() => {
    setChatError(null);
    setActiveConversationId(null);
    setActiveView('chat');
  }, []);

  const handleSelectConversation = useCallback((id: string) => {
    setChatError(null);
    setActiveConversationId(id);
    setActiveView('chat');
  }, []);

  const handleDeleteConversation = useCallback((id: string) => {
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== id);
      setActiveConversationId((curr) => (curr === id ? (next[0]?.id ?? null) : curr));
      return next;
    });
  }, []);

  const handleClearActiveChat = useCallback(() => {
    if (!activeConversationId) return;
    handleDeleteConversation(activeConversationId);
  }, [activeConversationId, handleDeleteConversation]);

  const handleDeleteAllHistory = useCallback(() => {
    clearAllStoredData();
    setConversations([]);
    setActiveConversationId(null);
    setChatError(null);
  }, []);

  const handleSendMessage = useCallback(
    async (
      rawText: string,
      inputMode: InputMode,
      acousticFeatures?: AcousticFeatures | null,
      forceNewConversation = false
    ) => {
      const text = rawText.trim();
      if (!text || isSending) return;

      setChatError(null);
      setIsSending(true);

      const nowIso = new Date().toISOString();
      const targetConv = forceNewConversation
        ? null
        : conversationsRef.current.find((c) => c.id === activeConversationId) ?? null;

      const convId = targetConv ? targetConv.id : createId('conv');
      const existingMessages = targetConv?.messages ?? [];

      const historyPayload = existingMessages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
        emotion: m.emotionAnalysis ? getEffectiveEmotion(m.emotionAnalysis) : undefined,
      }));

      const priorUserMessages = existingMessages.filter((m) => m.role === 'user');
      const previousEmotion =
        priorUserMessages.length > 0 && priorUserMessages[priorUserMessages.length - 1].emotionAnalysis
          ? getEffectiveEmotion(
              priorUserMessages[priorUserMessages.length - 1].emotionAnalysis
            )
          : null;

      let consecutiveConfusionCount = 0;
      for (let i = priorUserMessages.length - 1; i >= 0; i--) {
        const em = priorUserMessages[i].emotionAnalysis
          ? getEffectiveEmotion(priorUserMessages[i].emotionAnalysis)
          : 'Neutral';
        if (em === 'Confusion' || em === 'Frustration') {
          consecutiveConfusionCount += 1;
        } else {
          break;
        }
      }

      const userMsgId = createId('msg');
      const optimisticUserMsg: ChatMessage = {
        id: userMsgId,
        role: 'user',
        content: text,
        timestamp: nowIso,
        inputMode,
        language: settings.language,
        acousticFeatures: acousticFeatures ?? null,
      };

      const initialTitle =
        text.length > 40 ? `${text.slice(0, 38).trim()}…` : text;

      setActiveConversationId(convId);
      setConversations((prev) => {
        if (targetConv) {
          return prev.map((c) =>
            c.id === convId
              ? {
                  ...c,
                  updatedAt: nowIso,
                  language: settings.language,
                  messages: [...c.messages, optimisticUserMsg],
                }
              : c
          );
        }
        const created: Conversation = {
          id: convId,
          title: initialTitle,
          createdAt: nowIso,
          updatedAt: nowIso,
          language: settings.language,
          messages: [optimisticUserMsg],
        };
        return [created, ...prev];
      });

      try {
        const data = await sendChatMessage({
          message: text,
          language: settings.language,
          inputMode,
          acousticFeatures: acousticFeatures ?? null,
          responseStyle: settings.responseStyle,
          responseLength: settings.responseLength,
          autoAdaptiveExplanation: settings.autoAdaptiveExplanation,
          history: historyPayload,
          previousEmotion,
          consecutiveConfusionCount,
        });

        const assistantMsg: ChatMessage = {
          id: createId('msg'),
          role: 'assistant',
          content: data.reply,
          timestamp: new Date().toISOString(),
          language: settings.language,
          adaptationMeta: data.adaptationMeta,
          suggestedPrompts: data.suggestedPrompts,
        };

        setConversations((prev) =>
          prev.map((c) => {
            if (c.id !== convId) return c;
            const updatedMessages = c.messages.map((m) =>
              m.id === userMsgId
                ? { ...m, emotionAnalysis: data.emotionAnalysis }
                : m
            );
            return {
              ...c,
              title:
                !targetConv && data.suggestedTitle ? data.suggestedTitle : c.title,
              updatedAt: assistantMsg.timestamp,
              messages: [...updatedMessages, assistantMsg],
            };
          })
        );
      } catch (err) {
        setChatError(
          err instanceof Error
            ? err.message
            : 'Unable to reach EmoSense right now. Please try again.'
        );
        // Remove the unanswered optimistic user message so the conversation stays clean
        setConversations((prev) => {
          return prev
            .map((c) =>
              c.id === convId
                ? { ...c, messages: c.messages.filter((m) => m.id !== userMsgId) }
                : c
            )
            .filter((c) => c.messages.length > 0);
        });
      } finally {
        setIsSending(false);
      }
    },
    [activeConversationId, isSending, settings]
  );

  const handleRunPrompt = useCallback(
    (prompt: string) => {
      setActiveView('chat');
      void handleSendMessage(prompt, 'text', null, true);
    },
    [handleSendMessage]
  );

  const handleCorrectEmotion = useCallback(
    (messageId: string, corrected: EmotionLabel) => {
      if (!activeConversationId) return;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeConversationId) return c;
          return {
            ...c,
            messages: c.messages.map((m) => {
              if (m.id !== messageId || !m.emotionAnalysis) return m;
              return {
                ...m,
                emotionAnalysis: {
                  ...m.emotionAnalysis,
                  userCorrectedEmotion:
                    corrected === m.emotionAnalysis.emotion ? null : corrected,
                },
              };
            }),
          };
        })
      );
    },
    [activeConversationId]
  );

  const handleFeedback = useCallback(
    (
      assistantMessageId: string,
      update: { helpful?: 'helpful' | 'not-helpful'; emotionAccuracy?: 'correct' | 'incorrect' }
    ) => {
      if (!activeConversationId) return;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeConversationId) return c;
          return {
            ...c,
            messages: c.messages.map((m) => {
              if (m.id !== assistantMessageId) return m;
              return {
                ...m,
                feedback: {
                  ...m.feedback,
                  ...update,
                  updatedAt: new Date().toISOString(),
                },
              };
            }),
          };
        })
      );
    },
    [activeConversationId]
  );

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F172A]">
      <Navbar
        activeView={activeView}
        onNavigate={setActiveView}
        onStartNewChat={handleNewConversation}
      />

      <main>
        {activeView === 'home' && (
          <HomeView
            onNavigate={setActiveView}
            onRunPrompt={handleRunPrompt}
            totalMessagesAnalysed={totalMessagesAnalysed}
          />
        )}

        {activeView === 'chat' && (
          <ChatView
            conversations={conversations}
            activeConversation={activeConversation}
            settings={settings}
            isSending={isSending}
            errorMessage={chatError}
            onDismissError={() => setChatError(null)}
            onSelectConversation={handleSelectConversation}
            onNewConversation={handleNewConversation}
            onDeleteConversation={handleDeleteConversation}
            onClearActiveChat={handleClearActiveChat}
            onSendMessage={(text, mode, acoustic) =>
              handleSendMessage(text, mode, acoustic, false)
            }
            onUpdateSettings={handleUpdateSettings}
            onCorrectEmotion={handleCorrectEmotion}
            onFeedback={handleFeedback}
          />
        )}

        {activeView === 'dashboard' && (
          <DashboardView
            conversations={conversations}
            settings={settings}
            onOpenConversation={handleSelectConversation}
            onDeleteConversation={handleDeleteConversation}
            onRunPrompt={handleRunPrompt}
            onStartChat={() => setActiveView('chat')}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            settings={settings}
            conversations={conversations}
            onUpdateSettings={handleUpdateSettings}
            onDeleteAllHistory={handleDeleteAllHistory}
          />
        )}
      </main>
    </div>
  );
}
