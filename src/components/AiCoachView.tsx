import React, { useEffect, useState } from 'react';
import { Brain, Send, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import type { ChatMessage } from '../shared/types';

const SUGGESTED_QUESTIONS = [
  'Why has my sleep schedule changed?',
  'Am I achieving my sleep target?',
  'What habits might be affecting my sleep?',
  'How can I maintain a consistent bedtime?',
  'What improvements have I made this month?',
];

const renderInlineBold = (line: string): React.ReactNode[] => {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={idx} className="font-semibold text-slate-950 dark:text-white">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
};

const renderFormattedMessage = (content: string): React.ReactNode => {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" />;
        }
        if (line.startsWith('### ') || line.startsWith('## ')) {
          const headingText = line.replace(/^#{2,3}\s+/, '');
          return (
            <p
              key={idx}
              className="font-display text-sm font-semibold text-indigo-700 dark:text-indigo-200 pt-1"
            >
              {renderInlineBold(headingText)}
            </p>
          );
        }
        if (line.startsWith('* ') || line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="text-indigo-400 mt-0.5">·</span>
              <span>{renderInlineBold(line.slice(2))}</span>
            </div>
          );
        }
        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
};

export const AiCoachView: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [weeklySummary, setWeeklySummary] = useState<{
    summary: string;
    highlights: string[];
    focusAreas: string[];
    suggestedExperiment: string;
  } | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  useEffect(() => {
    api
      .getChatHistory()
      .then((res) => setMessages(Array.isArray(res?.messages) ? res.messages : []))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load chat history.'))
      .finally(() => setLoadingHistory(false));
  }, []);

  const handleSend = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError(null);
    setSending(true);
    setInput('');
    try {
      const res = await api.sendChatMessage(trimmed);
      if (Array.isArray(res?.messages)) {
        setMessages(res.messages);
      } else if (res?.reply) {
        setMessages((prev) => [...(Array.isArray(prev) ? prev : []), res.reply]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SOMNIA AI could not respond.');
      setInput(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    setError(null);
    try {
      await api.clearChatHistory();
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to clear conversation.');
    }
  };

  const handleWeeklySummary = async () => {
    setSummaryLoading(true);
    setError(null);
    try {
      const res = await api.getWeeklyAISummary();
      if (res?.summary) {
        setWeeklySummary({
          summary: typeof res.summary.summary === 'string' ? res.summary.summary : '',
          highlights: Array.isArray(res.summary.highlights) ? res.summary.highlights : [],
          focusAreas: Array.isArray(res.summary.focusAreas) ? res.summary.focusAreas : [],
          suggestedExperiment:
            typeof res.summary.suggestedExperiment === 'string'
              ? res.summary.suggestedExperiment
              : '',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate weekly summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const safeMessages = Array.isArray(messages) ? messages : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            SOMNIA AI – Your Personal Sleep Companion
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Sleep Analyst · Sleep Planner · Sleep Detective · Sleep Companion · Progress Advisor
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleWeeklySummary}
            disabled={summaryLoading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-medium whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{summaryLoading ? 'Summarizing...' : 'Weekly AI Summary'}</span>
          </button>

          {safeMessages.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-indigo-900/70 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#141D38] whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Chat</span>
            </button>
          )}
        </div>
      </div>

      {weeklySummary && (
        <section className="p-6 rounded-2xl bg-indigo-50 dark:bg-[#111933] border border-indigo-200 dark:border-indigo-800/70 space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Weekly AI Progress Summary
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
            {weeklySummary.summary}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
                Highlights
              </p>
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {(weeklySummary.highlights ?? []).map((h, i) => (
                  <li key={i}>· {h}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 mb-1">
                Focus Areas
              </p>
              <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {(weeklySummary.focusAreas ?? []).map((f, i) => (
                  <li key={i}>· {f}</li>
                ))}
              </ul>
            </div>
          </div>
          <p className="text-xs font-medium text-indigo-700 dark:text-indigo-200">
            Suggested Experiment: {weeklySummary.suggestedExperiment}
          </p>
        </section>
      )}

      {/* Conversational Interface */}
      <div className="rounded-2xl bg-white dark:bg-[#0E1528] border border-slate-200 dark:border-indigo-950/80 flex flex-col min-h-[480px]">
        {/* Suggested Prompts */}
        <div className="p-4 border-b border-slate-200 dark:border-indigo-950/80 flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={sending}
              onClick={() => handleSend(q)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#141D38] hover:bg-indigo-50 dark:hover:bg-indigo-950/70 border border-slate-200 dark:border-indigo-900/60 text-xs text-slate-700 dark:text-slate-200 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Message List */}
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[440px]">
          {loadingHistory ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Loading conversation...</p>
          ) : safeMessages.length === 0 ? (
            <div className="text-center py-14 space-y-2">
              <Brain className="w-9 h-9 text-indigo-400 mx-auto" />
              <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Ask SOMNIA AI about your sleep patterns
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Your companion reviews your logged sleep schedule and lifestyle habits to offer practical, non-medical wellness guidance.
              </p>
            </div>
          ) : (
            safeMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] px-4 py-3 rounded-xl text-sm leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-indigo-600 text-white whitespace-pre-wrap'
                      : 'bg-slate-100 dark:bg-[#141D38] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-indigo-900/60'
                  }`}
                >
                  {m.role === 'assistant' ? renderFormattedMessage(m.content) : m.content}
                </div>
              </div>
            ))
          )}
          {sending && (
            <div className="flex justify-start">
              <div className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#141D38] text-xs text-slate-500 dark:text-slate-300">
                SOMNIA AI is reviewing your sleep logs...
              </div>
            </div>
          )}
        </div>

        {error && (
          <div role="alert" className="mx-5 mb-3 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
            {error}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="p-4 border-t border-slate-200 dark:border-indigo-950/80 flex items-center gap-3"
        >
          <input
            type="text"
            aria-label="Message SOMNIA AI"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about your schedule, habits, or consistency..."
            className="flex-1 px-4 py-2.5 rounded-lg bg-slate-50 dark:bg-[#070B16] border border-slate-200 dark:border-indigo-900/70 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>Send</span>
          </button>
        </form>
      </div>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        AI Safety Notice: SOMNIA AI provides general sleep wellness guidance based on your self-reported logs. It does not diagnose sleep disorders, detect medical conditions, or replace professional healthcare advice.
      </p>
    </div>
  );
};
