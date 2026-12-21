import { useState } from 'react';
import { Download, RotateCcw, Trash2 } from 'lucide-react';
import type {
  Conversation,
  ResponseLengthPref,
  SupportedLanguage,
  UserSettings,
} from '../types/emosense';
import { LANGUAGE_LABELS, RESPONSE_STYLE_OPTIONS } from '../lib/emotions';
import { DEFAULT_SETTINGS, exportConversationsJson } from '../lib/storage';
import { ConfirmModal } from './ConfirmModal';

interface SettingsViewProps {
  settings: UserSettings;
  conversations: Conversation[];
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onDeleteAllHistory: () => void;
}

export function SettingsView({
  settings,
  conversations,
  onUpdateSettings,
  onDeleteAllHistory,
}: SettingsViewProps) {
  const [showDeleteAll, setShowDeleteAll] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const totalMessages = conversations.reduce(
    (sum, c) => sum + c.messages.filter((m) => m.role === 'user').length,
    0
  );

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="border-b border-[#E2E8F0] pb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">
          Settings &amp; Privacy
        </h1>
        <p className="mt-1 text-sm text-[#475569]">
          Configure language, preferred communication style, voice permissions, and local data controls.
        </p>
      </div>

      {notice && (
        <div className="rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-4 py-2.5 text-sm font-medium text-[#0F766E]">
          {notice}
        </div>
      )}

      {/* Language & Communication Style */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-6">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Language &amp; Communication Preferences
          </h2>
          <p className="mt-1 text-xs text-[#64748B]">
            These preferences apply immediately to new messages and voice recognition.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-language"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Preferred language
            </label>
            <select
              id="settings-language"
              value={settings.language}
              onChange={(e) => {
                onUpdateSettings({ language: e.target.value as SupportedLanguage });
                showToast('Preferred language updated.');
              }}
              className="mt-2 h-11 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              {(Object.keys(LANGUAGE_LABELS) as SupportedLanguage[]).map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code].name} ({LANGUAGE_LABELS[code].nativeName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-length"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Smart response length
            </label>
            <select
              id="settings-length"
              value={settings.responseLength}
              onChange={(e) => {
                onUpdateSettings({
                  responseLength: e.target.value as ResponseLengthPref,
                });
                showToast('Response length preference updated.');
              }}
              className="mt-2 h-11 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 text-sm text-[#0F172A] focus:border-[#0F766E] focus:bg-white focus:outline-none"
            >
              <option value="adaptive">Adaptive (matches mood &amp; context)</option>
              <option value="brief">Brief (concise, focused points)</option>
              <option value="detailed">Detailed (thorough examples &amp; steps)</option>
            </select>
          </div>
        </div>

        <fieldset className="space-y-2.5 border-t border-[#F1F5F9] pt-5">
          <legend className="text-sm font-medium text-[#0F172A]">
            Preferred response style
          </legend>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {RESPONSE_STYLE_OPTIONS.map((option) => {
              const selected = settings.responseStyle === option.value;
              return (
                <label
                  key={option.value}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                    selected
                      ? 'border-[#0F766E] bg-[#F0FDFA]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]'
                  }`}
                >
                  <input
                    type="radio"
                    name="responseStyle"
                    value={option.value}
                    checked={selected}
                    onChange={() => {
                      onUpdateSettings({ responseStyle: option.value });
                      showToast(`Response style set to ${option.label}.`);
                    }}
                    className="mt-1 accent-[#0F766E]"
                  />
                  <div>
                    <p className="text-sm font-medium text-[#0F172A]">{option.label}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                      {option.description}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="flex items-start justify-between gap-4 border-t border-[#F1F5F9] pt-5">
          <div>
            <p className="text-sm font-medium text-[#0F172A]">
              Automatic Adaptive Explanation Mode
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
              Automatically simplifies explanations, adds examples, and switches teaching method on phrases like &ldquo;I don&rsquo;t understand&rdquo; or repeated confusion.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.autoAdaptiveExplanation}
            onChange={(e) =>
              onUpdateSettings({ autoAdaptiveExplanation: e.target.checked })
            }
            aria-label="Toggle automatic adaptive explanation mode"
            className="mt-1 h-4 w-4 shrink-0 accent-[#0F766E]"
          />
        </div>
      </section>

      {/* Voice & Microphone Controls */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Voice Input &amp; Acoustic Privacy
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
            Voice input transcribes speech inside your browser. Raw audio recordings are never saved to local storage or sent to a file server. Acoustic signals alone do not reliably determine emotions.
          </p>
        </div>

        <div className="flex items-start justify-between gap-4 border-t border-[#F1F5F9] pt-4">
          <div>
            <p className="text-sm font-medium text-[#0F172A]">
              In-app microphone consent
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {settings.microphoneConsentGranted
                ? 'Granted — EmoSense may request microphone access when you click the mic button.'
                : 'Not granted — EmoSense will ask before activating your microphone.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !settings.microphoneConsentGranted;
              onUpdateSettings({ microphoneConsentGranted: next });
              showToast(
                next
                  ? 'Microphone consent enabled for voice input.'
                  : 'Microphone consent revoked.'
              );
            }}
            className="shrink-0 rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#334155] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
          >
            {settings.microphoneConsentGranted ? 'Revoke Consent' : 'Grant Consent'}
          </button>
        </div>

        <div className="flex items-start justify-between gap-4 border-t border-[#F1F5F9] pt-4">
          <div>
            <p className="text-sm font-medium text-[#0F172A]">
              Supplementary acoustic feature analysis
            </p>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Temporarily measures pitch proxy, speech rate, and pause count in memory during speech.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.enableAcousticAnalysis}
            onChange={(e) =>
              onUpdateSettings({ enableAcousticAnalysis: e.target.checked })
            }
            aria-label="Toggle supplementary acoustic feature analysis"
            className="mt-1 h-4 w-4 shrink-0 accent-[#0F766E]"
          />
        </div>
      </section>

      {/* Privacy & Data Management */}
      <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Privacy, Security &amp; Data Management
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
            Your conversation history, feedback votes, and emotion corrections are stored locally in this browser. Emotion estimates must not be used for medical diagnosis or high-stakes decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#F1F5F9] pt-4">
          <div className="text-xs text-[#475569] tabular-nums">
            Currently storing <strong className="text-[#0F172A]">{conversations.length}</strong>{' '}
            {conversations.length === 1 ? 'conversation' : 'conversations'} ({totalMessages}{' '}
            analysed user messages) · <strong className="text-[#0F172A]">0</strong> audio recordings.
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={conversations.length === 0}
              onClick={() => exportConversationsJson(conversations)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-xs font-medium text-[#334155] transition-colors hover:border-[#0F766E] hover:text-[#0F766E] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON
            </button>

            <button
              type="button"
              onClick={() => {
                onUpdateSettings(DEFAULT_SETTINGS);
                showToast('Preferences reset to defaults.');
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-xs font-medium text-[#334155] transition-colors hover:bg-[#F8FAFC]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset Preferences
            </button>

            <button
              type="button"
              disabled={conversations.length === 0}
              onClick={() => setShowDeleteAll(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#DC2626] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete All History
            </button>
          </div>
        </div>
      </section>

      <ConfirmModal
        open={showDeleteAll}
        title="Delete all conversation history?"
        description="This permanently removes all saved conversations, emotion statistics, corrections, and feedback from your local browser storage. This cannot be undone."
        confirmLabel="Delete Everything"
        destructive
        onConfirm={() => {
          setShowDeleteAll(false);
          onDeleteAllHistory();
          showToast('All local conversation history has been deleted.');
        }}
        onCancel={() => setShowDeleteAll(false)}
      />
    </div>
  );
}
