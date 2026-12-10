import React, { useState } from 'react';
import { AlertCircle, Bot, Send, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../services/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  model?: string;
}

const SUGGESTED_PROMPTS = [
  'What should I pack in a 72-hour flood emergency kit?',
  'Explain Drop, Cover, and Hold On during an earthquake.',
  'Where can I find nearby shelters and SOS tracking inside DisasterGuard?',
];

export const AiAssistantPage: React.FC = () => {
  const { language, t } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hello. I am the DisasterGuard Preparedness Assistant. I can explain safety procedures, help build checklists, and guide you to DisasterGuard shelters or alerts in English, Kannada, or Hindi. Note: My responses are AI-generated and do not replace official emergency services.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: trimmed };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiRequest<{ reply: string; model: string; isAiGenerated: true }>(
        '/api/ai/chat',
        {
          method: 'POST',
          body: JSON.stringify({
            message: trimmed,
            language,
            history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          }),
        },
      );

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          model: res.model,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to reach AI Disaster Assistant right now.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#0B1F3A]">
          AI Disaster Preparedness Assistant
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Multilingual guidance in English, Kannada, and Hindi via server-side Gemini integration.
        </p>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          {t.common.aiDisclaimer} In immediate danger, dial{' '}
          <span className="font-mono font-bold">112</span>.
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {SUGGESTED_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => void sendMessage(p)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 text-left"
          >
            {p}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white flex flex-col h-[460px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-[#0B1F3A] text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-teal-800">
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>AI-Generated Safety Guidance</span>
                  </div>
                )}
                {m.text}
              </div>
            </div>
          ))}
          {loading && (
            <div className="text-xs text-slate-500">Generating verified preparedness guidance...</div>
          )}
        </div>

        {error && (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
          className="border-t border-slate-200 p-3 flex items-center gap-2"
        >
          <label htmlFor="ai-input" className="sr-only">
            Ask a disaster preparedness question
          </label>
          <input
            id="ai-input"
            type="text"
            placeholder="Ask about flood kits, alerts, shelters, or earthquake safety..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-700 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
