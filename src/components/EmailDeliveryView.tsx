import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  Send,
} from 'lucide-react';
import type { EmailOptions, EmailStatus, QuestionSet } from '../types';
import {
  downloadTextFile,
  formatSetAsMarkdown,
  formatSetAsPlainText,
  slugifyTopic,
} from '../utils/exportFormat';

interface EmailDeliveryViewProps {
  sets: QuestionSet[];
  activeSetId: string | null;
  emailStatus: EmailStatus;
  onRefreshStatus: () => void;
  onMarkEmailed: (setId: string, recipient: string) => void;
  onGoToGenerator: () => void;
}

export function EmailDeliveryView({
  sets,
  activeSetId,
  emailStatus,
  onRefreshStatus,
  onMarkEmailed,
  onGoToGenerator,
}: EmailDeliveryViewProps) {
  const [selectedSetId, setSelectedSetId] = useState<string>(
    activeSetId || sets[0]?.id || ''
  );
  const [recipient, setRecipient] = useState('');
  const [subject, setSubject] = useState('');
  const [options, setOptions] = useState<EmailOptions>({
    includeAnswers: true,
    includeKeyPoints: true,
    includeFollowUps: true,
    includePracticeWork: true,
  });
  const [isSending, setIsSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedMode, setCopiedMode] = useState<'text' | 'md' | null>(null);

  useEffect(() => {
    if (activeSetId && sets.some((s) => s.id === activeSetId)) {
      setSelectedSetId(activeSetId);
    } else if (!selectedSetId && sets.length > 0) {
      setSelectedSetId(sets[0].id);
    }
  }, [activeSetId, sets]);

  const selectedSet = useMemo(
    () => sets.find((s) => s.id === selectedSetId) || null,
    [sets, selectedSetId]
  );

  useEffect(() => {
    if (selectedSet) {
      setSubject(`Interview Prep: ${selectedSet.topic} (${selectedSet.level})`);
      setSendFeedback(null);
    }
  }, [selectedSet?.id]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSet) return;
    const trimmedTo = recipient.trim();
    if (!trimmedTo || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedTo)) {
      setSendFeedback({
        type: 'error',
        message: 'Enter a valid recipient email address before sending.',
      });
      return;
    }

    setIsSending(true);
    setSendFeedback(null);
    try {
      const response = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: trimmedTo,
          subject: subject.trim(),
          questionSet: selectedSet,
          options,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not send email via Gmail SMTP.');
      }

      onMarkEmailed(selectedSet.id, trimmedTo);
      setSendFeedback({
        type: 'success',
        message: `Delivered to ${trimmedTo} via ${emailStatus.provider}.`,
      });
    } catch (err) {
      setSendFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Email delivery failed.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleCopyPlain = async () => {
    if (!selectedSet) return;
    try {
      await navigator.clipboard.writeText(formatSetAsPlainText(selectedSet, options));
      setCopiedMode('text');
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyMarkdown = async () => {
    if (!selectedSet) return;
    try {
      await navigator.clipboard.writeText(formatSetAsMarkdown(selectedSet, options));
      setCopiedMode('md');
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownload = () => {
    if (!selectedSet) return;
    const md = formatSetAsMarkdown(selectedSet, options);
    downloadTextFile(`${slugifyTopic(selectedSet.topic)}-email-sheet.md`, md, 'text/markdown;charset=utf-8');
  };

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#101828]">
            Email Delivery (Google Gmail SMTP)
          </h1>
          <p className="mt-1 text-sm text-[#667085] max-w-2xl leading-relaxed">
            Phase 2 delivery sends a formatted HTML and plain-text copy of your questions, model answers, and practice feedback through Gmail SMTP.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefreshStatus}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#344054] bg-white hover:bg-[#F7F8FA] border border-[#D0D5DD] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Check SMTP status
        </button>
      </div>

      {/* SMTP Configuration Status Strip */}
      <div
        className={`mb-6 p-5 rounded-xl border flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
          emailStatus.configured
            ? 'bg-[#ECFDF5] border-[#A7F3D0]'
            : 'bg-white border-[#E4E7EC]'
        }`}
      >
        <div className="flex items-start gap-3">
          {emailStatus.configured ? (
            <CheckCircle2 className="w-5 h-5 text-[#047857] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          )}
          <div>
            <h2 className="text-sm font-semibold text-[#101828]">
              {emailStatus.configured
                ? 'Google Gmail SMTP is configured and ready'
                : 'Gmail SMTP credentials are not configured yet'}
            </h2>
            <p className="mt-1 text-sm text-[#475467] leading-relaxed">
              {emailStatus.configured ? (
                <>
                  Connected to <span className="font-mono text-xs">{emailStatus.host}:{emailStatus.port}</span>
                  {emailStatus.senderHint ? ` sending from ${emailStatus.senderHint}` : ''}.
                </>
              ) : (
                <>
                  Once you finish testing Phase 1, add{' '}
                  <code className="font-mono text-xs px-1.5 py-0.5 bg-[#F2F4F7] rounded">
                    SMTP_USER
                  </code>{' '}
                  (your Gmail address) and{' '}
                  <code className="font-mono text-xs px-1.5 py-0.5 bg-[#F2F4F7] rounded">
                    SMTP_APP_PASSWORD
                  </code>{' '}
                  (a 16-character Google App Password) in your server Secrets panel. Until then, you can preview, copy, or download any formatted sheet below.
                </>
              )}
            </p>
          </div>
        </div>
      </div>

      {sets.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-[#101828]">
            Generate a question set to preview email delivery
          </h2>
          <p className="mt-2 text-sm text-[#667085] max-w-md mx-auto">
            Create a technical interview session in the Generator first, then compose and send it here.
          </p>
          <button
            type="button"
            onClick={onGoToGenerator}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            Go to Generator
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Compose Panel */}
          <form
            onSubmit={handleSend}
            className="lg:col-span-5 bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5"
          >
            <h2 className="font-display text-lg font-semibold text-[#101828]">
              Compose Study Sheet
            </h2>

            <div>
              <label
                htmlFor="email-set-select"
                className="block text-sm font-medium text-[#101828] mb-1.5"
              >
                Question set
              </label>
              <select
                id="email-set-select"
                value={selectedSetId}
                onChange={(e) => setSelectedSetId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] focus:border-[#1D4ED8] outline-none"
              >
                {sets.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.topic} ({s.level} · {s.questions.length} Qs)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="recipient-email"
                className="block text-sm font-medium text-[#101828] mb-1.5"
              >
                Recipient email
              </label>
              <input
                id="recipient-email"
                type="email"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                placeholder="name@gmail.com"
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="email-subject"
                className="block text-sm font-medium text-[#101828] mb-1.5"
              >
                Subject line
              </label>
              <input
                id="email-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={180}
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none"
              />
            </div>

            <div className="pt-2 space-y-2.5">
              <span className="block text-sm font-medium text-[#101828]">
                Include in email
              </span>
              {(
                [
                  ['includeKeyPoints', 'Key points to cover'],
                  ['includeAnswers', 'Model answers'],
                  ['includeFollowUps', 'Interviewer follow-up probes'],
                  ['includePracticeWork', 'Your practice responses & feedback'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 text-sm text-[#344054] cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={options[key]}
                    onChange={(e) =>
                      setOptions((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="w-4 h-4 rounded border-[#D0D5DD] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>

            {sendFeedback && (
              <div
                role="status"
                className={`px-3.5 py-2.5 text-sm rounded-lg border ${
                  sendFeedback.type === 'success'
                    ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {sendFeedback.message}
              </div>
            )}

            <button
              type="submit"
              disabled={isSending || !selectedSet || !emailStatus.configured}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#93C5FD] disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer min-h-[44px]"
            >
              <Send className="w-4 h-4" />
              {isSending
                ? 'Sending via Gmail SMTP...'
                : emailStatus.configured
                ? 'Send via Gmail SMTP'
                : 'SMTP Setup Required to Send'}
            </button>

            <div className="pt-4 border-t border-[#E4E7EC]">
              <span className="block text-xs font-medium text-[#667085] mb-2.5">
                Phase 1 instant export alternatives
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyPlain}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white hover:bg-[#F7F8FA] border border-[#D0D5DD] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedMode === 'text' ? (
                    <Check className="w-3.5 h-3.5 text-[#047857]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedMode === 'text' ? 'Copied' : 'Copy text'}
                </button>
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white hover:bg-[#F7F8FA] border border-[#D0D5DD] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedMode === 'md' ? (
                    <Check className="w-3.5 h-3.5 text-[#047857]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedMode === 'md' ? 'Copied' : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-white hover:bg-[#F7F8FA] border border-[#D0D5DD] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .md
                </button>
              </div>
            </div>
          </form>

          {/* Live Email Preview */}
          <div className="lg:col-span-7 bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
            <div className="px-6 py-4 bg-[#F7F8FA] border-b border-[#E4E7EC]">
              <div className="text-xs text-[#667085]">Email preview</div>
              <div className="mt-1 text-sm font-medium text-[#101828] truncate">
                {subject || 'Interview Prep Study Sheet'}
              </div>
              <div className="mt-0.5 text-xs text-[#667085] truncate">
                To: {recipient.trim() || 'recipient@example.com'}
              </div>
            </div>

            {selectedSet && (
              <div className="p-6 max-h-[620px] overflow-y-auto space-y-6">
                <div>
                  <div className="text-xs font-bold text-[#1D4ED8] mb-1">PrepBench</div>
                  <h3 className="font-display text-xl font-bold text-[#101828]">
                    {selectedSet.topic}
                  </h3>
                  <div className="mt-1 text-xs text-[#667085] tabular-nums">
                    {selectedSet.level} · {selectedSet.focus} · {selectedSet.questions.length} questions
                  </div>
                  {selectedSet.summary && (
                    <p className="mt-2.5 text-sm text-[#475467] leading-relaxed">
                      {selectedSet.summary}
                    </p>
                  )}
                </div>

                <div className="divide-y divide-[#E4E7EC] border-t border-[#E4E7EC]">
                  {selectedSet.questions.map((q) => (
                    <div key={q.id} className="py-5 space-y-3">
                      <div className="text-xs text-[#667085] tabular-nums">
                        Question {q.number} · {q.category} · {q.difficulty} · ~{q.estimatedMinutes} min
                      </div>
                      <h4 className="text-[15px] font-semibold text-[#101828] leading-snug">
                        {q.question}
                      </h4>
                      {q.codeSnippet && (
                        <pre className="p-3 rounded-md bg-[#F2F4F7] border border-[#E4E7EC] font-mono text-xs text-[#101828] overflow-x-auto">
                          <code>{q.codeSnippet}</code>
                        </pre>
                      )}
                      {options.includeKeyPoints && q.keyPoints.length > 0 && (
                        <div>
                          <div className="text-xs font-semibold text-[#475467] mb-1">
                            Key points to cover
                          </div>
                          <ul className="list-disc pl-5 space-y-0.5 text-xs text-[#344054] leading-relaxed">
                            {q.keyPoints.map((pt, idx) => (
                              <li key={idx}>{pt}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {options.includeAnswers && (
                        <div className="p-3.5 rounded-md bg-[#F7F8FA] border border-[#E4E7EC]">
                          <div className="text-xs font-semibold text-[#1D4ED8] mb-1">
                            Model answer
                          </div>
                          <p className="text-xs text-[#101828] leading-relaxed whitespace-pre-wrap">
                            {q.modelAnswer}
                          </p>
                        </div>
                      )}
                      {options.includeFollowUps && q.followUp && (
                        <p className="text-xs text-[#475467] leading-relaxed">
                          <strong className="text-[#101828]">Follow-up probe:</strong>{' '}
                          {q.followUp}
                        </p>
                      )}
                      {options.includePracticeWork && q.userAnswer && q.userAnswer.trim() && (
                        <div className="p-3 rounded-md bg-[#EFF6FF] border border-[#BFDBFE]">
                          <div className="text-xs font-semibold text-[#1E40AF] mb-1">
                            Your practice response
                            {q.evaluation ? ` · ${q.evaluation.rating}` : ''}
                          </div>
                          <p className="text-xs text-[#1E293B] leading-relaxed whitespace-pre-wrap">
                            {q.userAnswer.trim()}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
