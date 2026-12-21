import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Download, Search, Sparkles, Trash2 } from 'lucide-react';
import {
  ALL_EMOTIONS,
  TEST_PROMPTS,
  type Conversation,
  type DashboardInsightsResponse,
  type EmotionLabel,
  type UserSettings,
} from '../types/emosense';
import { computeDashboardMetrics } from '../lib/analytics';
import { fetchDashboardInsights } from '../lib/api';
import { EMOTION_META, LANGUAGE_LABELS } from '../lib/emotions';
import { exportConversationsJson } from '../lib/storage';
import { EmotionIcon } from './EmotionIcon';

interface DashboardViewProps {
  conversations: Conversation[];
  settings: UserSettings;
  onOpenConversation: (conversationId: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onRunPrompt: (prompt: string) => void;
  onStartChat: () => void;
}

export function DashboardView({
  conversations,
  settings,
  onOpenConversation,
  onDeleteConversation,
  onRunPrompt,
  onStartChat,
}: DashboardViewProps) {
  const metrics = useMemo(() => computeDashboardMetrics(conversations), [conversations]);

  const [searchQuery, setSearchQuery] = useState('');
  const [emotionFilter, setEmotionFilter] = useState<EmotionLabel | 'All'>('All');
  const [modeFilter, setModeFilter] = useState<'all' | 'text' | 'voice'>('all');
  const [insights, setInsights] = useState<DashboardInsightsResponse | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return metrics.historyRows.filter((row) => {
      if (emotionFilter !== 'All' && row.emotion !== emotionFilter) return false;
      if (modeFilter !== 'all' && row.inputMode !== modeFilter) return false;
      if (
        q &&
        !row.text.toLowerCase().includes(q) &&
        !row.conversationTitle.toLowerCase().includes(q) &&
        !row.emotion.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [metrics.historyRows, searchQuery, emotionFilter, modeFilter]);

  const totalAccuracyVotes = metrics.emotionCorrectCount + metrics.emotionIncorrectCount;
  const accuracyPct =
    totalAccuracyVotes > 0
      ? Math.round((metrics.emotionCorrectCount / totalAccuracyVotes) * 100)
      : null;

  const totalHelpfulVotes = metrics.helpfulCount + metrics.notHelpfulCount;
  const helpfulPct =
    totalHelpfulVotes > 0
      ? Math.round((metrics.helpfulCount / totalHelpfulVotes) * 100)
      : null;

  const handleGenerateInsights = async () => {
    if (!metrics.dominantEmotion || loadingInsights) return;
    setLoadingInsights(true);
    setInsightsError(null);
    try {
      const result = await fetchDashboardInsights({
        totalMessages: metrics.totalMessages,
        dominantEmotion: metrics.dominantEmotion,
        distribution: metrics.distribution.map((d) => ({ emotion: d.emotion, count: d.count })),
        transitionsCount: metrics.transitionsCount,
        adaptiveTriggersCount: metrics.adaptiveTriggersCount,
        helpfulCount: metrics.helpfulCount,
        notHelpfulCount: metrics.notHelpfulCount,
        emotionCorrectCount: metrics.emotionCorrectCount,
        emotionIncorrectCount: metrics.emotionIncorrectCount,
        avgSupportiveScore: metrics.avgSupportiveScore,
        language: settings.language,
      });
      setInsights(result);
    } catch (err) {
      setInsightsError(
        err instanceof Error ? err.message : 'Unable to generate insights right now.'
      );
    } finally {
      setLoadingInsights(false);
    }
  };

  if (metrics.totalMessages === 0) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center sm:p-12">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">
            Emotion Dashboard
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[#475569]">
            Dashboard statistics, emotion distribution charts, trends over time, and adaptive insights are calculated directly from your real conversations. Send your first message to begin building analytics.
          </p>

          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={onStartChat}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0D625C]"
            >
              Start First Chat
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-10 border-t border-[#E2E8F0] pt-8 text-left">
            <p className="text-xs font-medium text-[#64748B]">
              Or launch a test scenario directly
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {TEST_PROMPTS.map((item) => (
                <button
                  key={item.text}
                  type="button"
                  onClick={() => onRunPrompt(item.text)}
                  className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-left text-xs font-medium text-[#0F172A] transition-colors hover:border-[#0F766E] hover:bg-[#F0FDFA]"
                >
                  &ldquo;{item.text}&rdquo;
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const dominantMeta = metrics.dominantEmotion
    ? EMOTION_META[metrics.dominantEmotion]
    : null;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] pb-6 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] sm:text-3xl">
            Emotion Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Calculated live from {metrics.totalConversations}{' '}
            {metrics.totalConversations === 1 ? 'conversation' : 'conversations'} saved locally in your browser.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportConversationsJson(conversations)}
          className="inline-flex h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#CBD5E1] bg-white px-4 text-sm font-medium text-[#334155] transition-colors hover:border-[#0F766E] hover:text-[#0F766E]"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Export JSON
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-[#E2E8F0] overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#64748B]">Messages analysed</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#0F172A] tabular-nums">
            {metrics.totalMessages}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {metrics.totalMessages - metrics.voiceMessages} text · {metrics.voiceMessages} voice
          </p>
        </div>

        <div className="border-l border-[#E2E8F0] p-5 sm:p-6 lg:border-l-0">
          <p className="text-xs font-medium text-[#64748B]">Most frequent signal</p>
          <div className="mt-2 flex items-center gap-2">
            {dominantMeta && (
              <span style={{ color: dominantMeta.color }}>
                <EmotionIcon emotion={dominantMeta.label} className="h-5 w-5" />
              </span>
            )}
            <p className="font-display text-2xl font-bold text-[#0F172A] sm:text-3xl">
              {metrics.dominantEmotion ?? '—'}
            </p>
          </div>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {metrics.distribution[0].percent}% of analysed turns
          </p>
        </div>

        <div className="p-5 sm:p-6">
          <p className="text-xs font-medium text-[#64748B]">Emotion accuracy feedback</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#0F172A] tabular-nums">
            {accuracyPct !== null ? `${accuracyPct}%` : '—'}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {totalAccuracyVotes > 0
              ? `${metrics.emotionCorrectCount} accurate · ${metrics.emotionIncorrectCount} inaccurate`
              : 'Rate replies in chat to track'}
          </p>
        </div>

        <div className="border-l border-[#E2E8F0] p-5 sm:p-6 lg:border-l-0">
          <p className="text-xs font-medium text-[#64748B]">Avg. supportive wording</p>
          <p className="mt-2 font-display text-3xl font-bold text-[#0F766E] tabular-nums">
            {metrics.avgSupportiveScore}/100
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Language estimate, not empathy
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Emotion Distribution */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-[#0F172A]">
                Emotion Distribution
              </h2>
              <p className="mt-0.5 text-xs text-[#64748B]">
                Counts include any manual corrections you made. Click a bar to filter history.
              </p>
            </div>
            {emotionFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setEmotionFilter('All')}
                className="shrink-0 text-xs font-medium text-[#0F766E] hover:underline"
              >
                Reset filter
              </button>
            )}
          </div>

          <div className="mt-5 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.distribution}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                />
                <YAxis
                  type="category"
                  dataKey="emotion"
                  width={90}
                  tick={{ fill: '#334155', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  formatter={(value) => {
                    const num = Number(value ?? 0);
                    const pct =
                      metrics.totalMessages > 0
                        ? Math.round((num / metrics.totalMessages) * 100)
                        : 0;
                    return [`${num} messages (${pct}%)`, 'Count'];
                  }}
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[0, 6, 6, 0]}
                  barSize={20}
                  onClick={(data) => {
                    const clicked = (
                      data as unknown as { payload?: { emotion?: EmotionLabel } }
                    )?.payload?.emotion;
                    if (clicked) {
                      setEmotionFilter((prev) => (prev === clicked ? 'All' : clicked));
                    }
                  }}
                >
                  {metrics.distribution.map((entry) => (
                    <Cell
                      key={entry.emotion}
                      fill={entry.color}
                      fillOpacity={
                        emotionFilter === 'All' || emotionFilter === entry.emotion ? 0.9 : 0.25
                      }
                      style={{ cursor: 'pointer' }}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Emotion Trends Over Time */}
        <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6">
          <div>
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Emotion Signal Trends Over Time
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Estimated tone trajectory across your latest {metrics.trendPoints.length} turns (+2 positive to -2 tense).
            </p>
          </div>

          <div className="mt-5 h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={metrics.trendPoints}
                margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="valenceGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                />
                <YAxis
                  domain={[-2.2, 2.2]}
                  ticks={[-2, -1, 0, 1, 2]}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    borderColor: '#E2E8F0',
                    fontSize: '12px',
                  }}
                  formatter={(value, _name, item) => {
                    const p = item?.payload as {
                      emotion?: string;
                      confidence?: number;
                      timestamp?: string;
                    };
                    return [
                      `${p?.emotion ?? ''} (valence ${value}, ${p?.confidence ?? 0}% conf.)`,
                      p?.timestamp ?? 'Turn',
                    ];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="valence"
                  stroke="#0F766E"
                  strokeWidth={2}
                  fill="url(#valenceGrad)"
                  activeDot={{ r: 5, fill: '#0F766E' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Feedback & Adaptive Insights */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Adaptive Performance Summary
          </h2>
          <dl className="mt-4 divide-y divide-[#F1F5F9] text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475569]">Helpful responses</dt>
              <dd className="font-mono font-medium text-[#0F172A] tabular-nums">
                {helpfulPct !== null ? `${helpfulPct}%` : '—'}{' '}
                <span className="text-xs font-normal text-[#64748B]">
                  ({metrics.helpfulCount}/{totalHelpfulVotes})
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475569]">Emotion transitions detected</dt>
              <dd className="font-mono font-medium text-[#0F172A] tabular-nums">
                {metrics.transitionsCount}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475569]">Adaptive explanations triggered</dt>
              <dd className="font-mono font-medium text-[#0F172A] tabular-nums">
                {metrics.adaptiveTriggersCount}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475569]">Repeated confusion switches</dt>
              <dd className="font-mono font-medium text-[#0F172A] tabular-nums">
                {metrics.repeatedConfusionCount}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-[#475569]">Manual emotion corrections</dt>
              <dd className="font-mono font-medium text-[#0F172A] tabular-nums">
                {metrics.correctionsCount}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#0F172A]">
                  Adaptive Communication Insights
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Summarize patterns and communication preferences from your actual statistics.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingInsights}
                onClick={() => void handleGenerateInsights()}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 text-xs font-medium text-white transition-colors hover:bg-[#0D625C] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {loadingInsights ? 'Generating…' : insights ? 'Refresh Insights' : 'Generate Insights'}
              </button>
            </div>

            {insightsError && (
              <p className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]">
                {insightsError}
              </p>
            )}

            {insights ? (
              <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">Observed patterns</p>
                  <ul className="mt-2 space-y-2 text-sm leading-relaxed text-[#475569]">
                    {insights.insights.map((line, idx) => (
                      <li key={idx}>· {line}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0F172A]">Suggested adjustments</p>
                  <ul className="mt-2 space-y-2 text-sm leading-relaxed text-[#475569]">
                    {insights.recommendations.map((line, idx) => (
                      <li key={idx}>· {line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <p className="mt-5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-5 text-sm leading-relaxed text-[#64748B]">
                Click &ldquo;Generate Insights&rdquo; to produce grounded communication observations based solely on your recorded message counts, transitions, and feedback votes.
              </p>
            )}
          </div>

          <p className="mt-5 border-t border-[#F1F5F9] pt-3 text-[11px] text-[#64748B]">
            Insights describe conversational patterns only and never represent emotional or medical diagnosis.
          </p>
        </div>
      </section>

      {/* Conversation History Table */}
      <section className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E2E8F0] p-5 sm:flex-row sm:items-center">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Conversation &amp; Signal History
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search messages…"
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0F766E] focus:bg-white focus:outline-none sm:w-48"
              />
            </label>

            <select
              aria-label="Filter by emotion"
              value={emotionFilter}
              onChange={(e) => setEmotionFilter(e.target.value as EmotionLabel | 'All')}
              className="h-9 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="All">All emotions</option>
              {ALL_EMOTIONS.map((em) => (
                <option key={em} value={em}>
                  {em}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by input mode"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'all' | 'text' | 'voice')}
              className="h-9 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 text-xs text-[#0F172A] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="all">Text &amp; Voice</option>
              <option value="text">Text only</option>
              <option value="voice">Voice only</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="px-5 py-3">Message</th>
                <th className="px-4 py-3">Estimated Signal</th>
                <th className="px-4 py-3 text-right">Conf.</th>
                <th className="px-4 py-3">Mode</th>
                <th className="px-4 py-3 text-right">Supportive</th>
                <th className="px-4 py-3">Feedback</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-8 text-center text-sm text-[#64748B]">
                    No messages match the current filters.
                  </td>
                </tr>
              ) : (
                filteredRows.slice(0, 50).map((row) => {
                  const meta = EMOTION_META[row.emotion];
                  return (
                    <tr
                      key={row.messageId}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="max-w-[280px] px-5 py-3">
                        <p className="truncate font-medium text-[#0F172A]">{row.text}</p>
                        <p className="mt-0.5 truncate text-[11px] text-[#64748B]">
                          {row.conversationTitle} · {LANGUAGE_LABELS[row.language].name} ·{' '}
                          {new Date(row.timestamp).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="inline-flex items-center gap-1.5 text-xs font-medium"
                          style={{ color: meta.color }}
                        >
                          <EmotionIcon emotion={row.emotion} className="h-3.5 w-3.5" />
                          {row.emotion}
                        </span>
                        {row.wasCorrected && (
                          <span className="ml-1.5 text-[11px] text-[#0F766E]">(edited)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#334155] tabular-nums">
                        {row.confidence}%
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-[#475569]">
                        {row.inputMode}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[#334155] tabular-nums">
                        {row.supportiveScore !== null ? `${row.supportiveScore}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569]">
                        {row.helpful === 'helpful'
                          ? 'Helpful'
                          : row.helpful === 'not-helpful'
                            ? 'Not helpful'
                            : '—'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenConversation(row.conversationId)}
                            className="text-xs font-medium text-[#0F766E] hover:underline"
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteConversation(row.conversationId)}
                            className="rounded p-1 text-[#94A3B8] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                            aria-label={`Delete conversation ${row.conversationTitle}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
