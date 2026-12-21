import { X } from 'lucide-react';
import { EMOTION_META, getEffectiveEmotion } from '../lib/emotions';
import type { ChatMessage } from '../types/emosense';
import { EmotionIcon } from './EmotionIcon';

interface SignalInspectorProps {
  selectedUserMessage?: ChatMessage;
  selectedAssistantMessage?: ChatMessage;
  onClose?: () => void;
}

export function SignalInspector({
  selectedUserMessage,
  selectedAssistantMessage,
  onClose,
}: SignalInspectorProps) {
  const analysis = selectedUserMessage?.emotionAnalysis;
  const adaptation = selectedAssistantMessage?.adaptationMeta;
  const effective = analysis ? getEffectiveEmotion(analysis) : null;
  const meta = effective ? EMOTION_META[effective] : null;
  const acoustic = selectedUserMessage?.acousticFeatures;

  return (
    <aside className="flex h-full flex-col border-l border-[#E2E8F0] bg-white">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#E2E8F0] px-5">
        <h2 className="font-display text-sm font-semibold text-[#0F172A]">
          Signal &amp; Adaptation Details
        </h2>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] lg:hidden"
            aria-label="Close signal details"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {!analysis || !meta || !effective ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-sm leading-relaxed text-[#64748B]">
            Send a text or voice message to inspect estimated emotion probabilities, context cues, and how EmoSense adapted its response.
          </div>
        ) : (
          <div className="space-y-6">
            {/* Primary Signal */}
            <div>
              <p className="text-xs font-medium text-[#64748B]">
                Estimated primary signal
              </p>
              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span style={{ color: meta.color }}>
                    <EmotionIcon emotion={effective} className="h-4 w-4" />
                  </span>
                  <span className="font-display text-lg font-semibold text-[#0F172A]">
                    {effective}
                  </span>
                </div>
                <span className="font-mono text-sm font-medium text-[#334155] tabular-nums">
                  {Math.round(analysis.confidence * 100)}%
                </span>
              </div>
              {analysis.userCorrectedEmotion && (
                <p className="mt-1 text-xs text-[#0F766E]">
                  Corrected by you from {analysis.emotion}
                </p>
              )}
              <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
                {analysis.isEstimateDisclaimer}
              </p>
            </div>

            {/* Probability Distribution */}
            <div className="border-t border-[#E2E8F0] pt-5">
              <p className="text-xs font-medium text-[#64748B]">
                Model probability breakdown
              </p>
              <div className="mt-3 space-y-2.5">
                {analysis.scores.slice(0, 5).map((entry) => {
                  const pct = Math.round(entry.score * 100);
                  const entryColor = EMOTION_META[entry.emotion].color;
                  return (
                    <div key={entry.emotion}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#334155]">
                          {entry.emotion}
                        </span>
                        <span className="font-mono text-[#64748B] tabular-nums">
                          {pct}%
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EFF3F7]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.max(2, pct)}%`, backgroundColor: entryColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Context & Cues */}
            <div className="border-t border-[#E2E8F0] pt-5">
              <p className="text-xs font-medium text-[#64748B]">
                Context &amp; observed cues
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                {analysis.contextInfluence}
              </p>
              {analysis.signalCues.length > 0 && (
                <ul className="mt-2.5 space-y-1 text-xs text-[#475569]">
                  {analysis.signalCues.map((cue, idx) => (
                    <li key={idx}>· {cue}</li>
                  ))}
                </ul>
              )}
            </div>

            {/* Optional Acoustic Cues */}
            {acoustic && (
              <div className="border-t border-[#E2E8F0] pt-5">
                <p className="text-xs font-medium text-[#64748B]">
                  Voice acoustic signals (transient)
                </p>
                <dl className="mt-2.5 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-[#64748B]">Duration</dt>
                    <dd className="mt-0.5 font-mono font-medium text-[#0F172A] tabular-nums">
                      {acoustic.durationSec}s
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Pitch proxy</dt>
                    <dd className="mt-0.5 font-mono font-medium text-[#0F172A] tabular-nums">
                      {acoustic.estimatedPitchHz ? `${acoustic.estimatedPitchHz} Hz` : 'N/A'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Speech rate</dt>
                    <dd className="mt-0.5 font-mono font-medium text-[#0F172A] tabular-nums">
                      {acoustic.speechRateWpm ? `${acoustic.speechRateWpm} WPM` : 'N/A'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#64748B]">Pauses</dt>
                    <dd className="mt-0.5 font-mono font-medium text-[#0F172A] tabular-nums">
                      {acoustic.pauseCount}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 text-[11px] leading-relaxed text-[#64748B]">
                  Acoustic cues alone do not reliably reveal emotions. Audio is never saved.
                </p>
              </div>
            )}

            {/* Response Adaptation */}
            {adaptation && (
              <div className="border-t border-[#E2E8F0] pt-5">
                <p className="text-xs font-medium text-[#64748B]">
                  Response adaptation applied
                </p>
                <dl className="mt-2.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <dt className="text-[#64748B]">Tone</dt>
                    <dd className="text-right font-medium text-[#0F172A]">
                      {adaptation.toneApplied}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">Length</dt>
                    <dd className="font-medium capitalize text-[#0F172A]">
                      {adaptation.lengthApplied}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#64748B]">Explanation</dt>
                    <dd className="font-medium text-[#0F172A]">
                      {adaptation.explanationMode === 'analogy-guided'
                        ? 'Analogy-guided steps'
                        : adaptation.explanationMode === 'simplified-step-by-step'
                          ? 'Simplified step-by-step'
                          : 'Standard'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <dt className="text-[#64748B]">Supportive wording</dt>
                    <dd className="font-mono font-medium text-[#0F766E] tabular-nums">
                      {adaptation.supportiveScore}/100
                    </dd>
                  </div>
                </dl>
                <p className="mt-2 text-[11px] leading-relaxed text-[#64748B]">
                  {adaptation.supportiveRationale} Score reflects supportive phrasing and relevance, not genuine empathy.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
