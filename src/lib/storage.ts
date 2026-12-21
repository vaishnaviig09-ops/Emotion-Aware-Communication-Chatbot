import type { Conversation, UserSettings } from '../types/emosense';

const CONVERSATIONS_KEY = 'emosense_conversations_v1';
const SETTINGS_KEY = 'emosense_settings_v1';
const ACTIVE_ID_KEY = 'emosense_active_conversation_v1';

export const DEFAULT_SETTINGS: UserSettings = {
  language: 'en',
  responseStyle: 'adaptive',
  responseLength: 'adaptive',
  microphoneConsentGranted: false,
  enableAcousticAnalysis: true,
  autoAdaptiveExplanation: true,
  privacyNoteAcknowledged: false,
};

export function loadConversations(): Conversation[] {
  try {
    const raw = window.localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as Conversation[];
  } catch {
    return [];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    window.localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
  } catch {
    // Storage quota or restricted mode; keep app responsive in memory.
  }
}

export function loadSettings(): UserSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<UserSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: UserSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failures silently.
  }
}

export function loadActiveConversationId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function saveActiveConversationId(id: string | null): void {
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_ID_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_ID_KEY);
    }
  } catch {
    // Ignore storage failures.
  }
}

export function clearAllStoredData(): void {
  try {
    window.localStorage.removeItem(CONVERSATIONS_KEY);
    window.localStorage.removeItem(ACTIVE_ID_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function exportConversationsJson(conversations: Conversation[]): void {
  const payload = {
    application: 'EmoSense',
    exportedAt: new Date().toISOString(),
    disclaimer:
      'Emotion labels are estimated communication signals, not medical or psychological diagnoses. No audio recordings are stored.',
    conversations,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `emosense-history-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
