import { useState } from 'react';
import { ArrowRight, Mic, ShieldCheck } from 'lucide-react';
import { TEST_PROMPTS } from '../types/emosense';
import type { AppView } from './Navbar';

interface HomeViewProps {
  onNavigate: (view: AppView) => void;
  onRunPrompt: (prompt: string) => void;
  totalMessagesAnalysed: number;
}

const HERO_IMAGE = '/src/assets/images/emosense_hero_visual_1797835416381.jpg';
const VOICE_IMAGE = '/src/assets/images/emosense_voice_waves_1797835417820.jpg';

const CAPABILITIES = [
  {
    index: '01.',
    title: 'Context-Aware Emotion Estimation',
    description:
      'Every message is analysed alongside recent turns to estimate likely signals across eight emotions, tracking shifts over the course of a conversation.',
  },
  {
    index: '02.',
    title: 'Adaptive Tone & Explanation Mode',
    description:
      'Responses change in pace, warmth, length, and structure. Repeated confusion automatically triggers step-by-step simplifications and everyday analogies.',
  },
  {
    index: '03.',
    title: 'Multilingual & Voice Signals',
    description:
      'Converse naturally in English, Telugu, or Hindi via typing or optional microphone input with on-device acoustic cue estimation and zero audio retention.',
  },
];

export function HomeView({
  onNavigate,
  onRunPrompt,
  totalMessagesAnalysed,
}: HomeViewProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [voiceImgFailed, setVoiceImgFailed] = useState(false);

  return (
    <div className="bg-[#F6F8FA]">
      {/* Hero Section */}
      <section className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium tracking-wide text-[#0F766E]">
              Emotion-Aware Communication Chatbot
            </p>
            <h1
              className="mt-4 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.1] tracking-tight text-[#0F172A]"
              style={{ textWrap: 'balance' }}
            >
              Understand the Emotion. Adapt the Conversation.
            </h1>
            <p className="mt-5 max-w-[56ch] text-base leading-relaxed text-[#475569]">
              EmoSense estimates emotional cues from your messages and optional voice input, then adapts its tone, wording, response length, and explanation style so every conversation feels clearer and more supportive.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => onNavigate('chat')}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F766E] px-6 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#0D625C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] focus-visible:ring-offset-2"
              >
                Start Chatting
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[#334155] underline-offset-4 transition-colors hover:text-[#0F766E] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E] rounded-sm"
              >
                View Emotion Dashboard
                {totalMessagesAnalysed > 0 && (
                  <span className="font-mono text-xs text-[#64748B] tabular-nums">
                    ({totalMessagesAnalysed})
                  </span>
                )}
              </button>
            </div>

            <p className="mt-8 border-t border-[#E2E8F0] pt-5 text-xs leading-relaxed text-[#64748B]">
              Languages: English · తెలుగు (Telugu) · हिन्दी (Hindi) · Emotion labels are communication estimates, not clinical diagnoses.
            </p>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[300px] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#EDF1F5]">
              {!heroImgFailed ? (
                <img
                  src={HERO_IMAGE}
                  alt="Translucent glass and porcelain acoustic wave sculpture symbolizing calm, adaptive communication"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center bg-gradient-to-br from-[#F0FDFA] via-[#F1F5F9] to-[#E2E8F0] p-10 text-center">
                  <Mic className="h-10 w-10 text-[#0F766E]" />
                  <p className="mt-4 font-display text-lg font-semibold text-[#0F172A]">
                    EmoSense Acoustic Studio
                  </p>
                  <p className="mt-1 max-w-xs text-sm text-[#475569]">
                    Text and voice signal analysis designed for clear, calm dialogue.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 md:flex-row md:items-end">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">
              How EmoSense Adapts
            </h2>
            <p className="mt-2 max-w-[60ch] text-sm text-[#475569] sm:text-base">
              Built around transparent signal estimates, user corrections, and responsive teaching styles across eight emotional categories.
            </p>
          </div>
          <p className="text-xs text-[#64748B]">
            Happiness · Sadness · Anger · Frustration · Confusion · Stress · Fear · Neutral
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
          {CAPABILITIES.map((cap) => (
            <div key={cap.index} className="border-t border-[#CBD5E1] pt-5">
              <span className="font-mono text-xs font-medium text-[#0F766E]">
                {cap.index}
              </span>
              <h3 className="mt-2 font-display text-lg font-semibold text-[#0F172A]">
                {cap.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                {cap.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Test Scenario Strip */}
      <section className="border-y border-[#E2E8F0] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
              Try Real Adaptation Scenarios
            </h2>
            <p className="mt-2 text-sm text-[#475569]">
              Select any prompt below to open a live conversation and see how EmoSense classifies the emotional cue, explains its reasoning, and adjusts its communication style.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TEST_PROMPTS.map((item) => (
              <button
                key={item.text}
                type="button"
                onClick={() => onRunPrompt(item.text)}
                className="group flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5 text-left transition-colors duration-150 hover:border-[#0F766E] hover:bg-[#F0FDFA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
              >
                <div>
                  <p className="text-xs font-medium text-[#64748B] group-hover:text-[#0F766E]">
                    {item.hint}
                  </p>
                  <p className="mt-2 text-sm font-medium text-[#0F172A]">
                    &ldquo;{item.text}&rdquo;
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#0F766E]">
                  Test in chat
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Voice & Privacy Statement */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#E5EAF0] lg:col-span-5">
            {!voiceImgFailed ? (
              <img
                src={VOICE_IMAGE}
                alt="Frosted glass arcs and matte ceramic wave ribbons in natural daylight"
                referrerPolicy="no-referrer"
                onError={() => setVoiceImgFailed(true)}
                className="h-full min-h-[220px] w-full object-cover"
              />
            ) : (
              <div className="flex h-full min-h-[220px] items-center justify-center bg-[#EEF2F6] p-8">
                <ShieldCheck className="h-10 w-10 text-[#0F766E]" />
              </div>
            )}
          </div>

          <div className="flex flex-col justify-center rounded-2xl border border-[#E2E8F0] bg-white p-8 lg:col-span-7">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
              Designed With Privacy &amp; Honesty
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#475569]">
              EmoSense treats emotion detection as a fallible communication estimate, never a definitive reading of your internal state. Acoustic features such as pitch proxy, speech rate, and pauses are analysed transiently in your browser only after you grant microphone permission—raw voice recordings are never stored.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-5 sm:grid-cols-2">
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">Local History Control</p>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                  Conversations and feedback are saved locally in your browser so you can review trends, export JSON, or delete everything at any time.
                </p>
              </div>
              <div>
                <p className="text-sm font-semibold text-[#0F172A]">Not for Medical Use</p>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                  Predicted signals and supportive-language scores must never be used for clinical diagnosis, hiring, or high-stakes decisions.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-[#64748B] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <p>EmoSense — Emotion-Aware Communication Chatbot</p>
          <p>English · Telugu · Hindi · Local browser storage · No audio recordings saved</p>
        </div>
      </footer>
    </div>
  );
}
