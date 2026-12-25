import { useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Mail,
  Play,
  Printer,
  RotateCcw,
} from 'lucide-react';
import type {
  EmailStatus,
  ExperienceLevel,
  FocusMode,
  QuestionCategory,
  QuestionSet,
} from '../types';
import { downloadTextFile, formatSetAsMarkdown, slugifyTopic } from '../utils/exportFormat';

interface GeneratorConfig {
  topic: string;
  level: ExperienceLevel;
  focus: FocusMode;
  count: number;
  categories: QuestionCategory[];
  notes: string;
  autoEmailEnabled: boolean;
  autoEmailRecipient: string;
}

interface GeneratorViewProps {
  config: GeneratorConfig;
  onConfigChange: (next: Partial<GeneratorConfig>) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  error: string | null;
  activeSet: QuestionSet | null;
  onToggleBookmark: (questionId: string) => void;
  onStartPractice: (questionId?: string) => void;
  onOpenEmail: () => void;
  emailStatus: EmailStatus;
  autoEmailNotice: { type: 'success' | 'error'; message: string } | null;
}

const LEVELS: ExperienceLevel[] = ['Junior', 'Mid-Level', 'Senior', 'Staff'];
const FOCUS_MODES: FocusMode[] = ['Mixed', 'Fundamentals', 'Deep Dive', 'Scenario'];
const COUNTS = [4, 6, 8, 10];
const ALL_CATEGORIES: QuestionCategory[] = [
  'Conceptual',
  'Coding',
  'System Design',
  'Debugging',
];

const STARTER_TOPICS = [
  'React Rendering & Hooks',
  'PostgreSQL Indexing & Locks',
  'REST API Design & Auth',
  'Distributed Caching',
  'Python Concurrency',
  'TypeScript Type System',
];

const STUDIO_IMAGE_PATH = '/src/assets/images/studio_prep_desk_1798192900277.jpg';

export function GeneratorView({
  config,
  onConfigChange,
  onGenerate,
  isGenerating,
  error,
  activeSet,
  onToggleBookmark,
  onStartPractice,
  onOpenEmail,
  emailStatus,
  autoEmailNotice,
}: GeneratorViewProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState<'All' | QuestionCategory>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedSet, setCopiedSet] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const toggleCategory = (cat: QuestionCategory) => {
    const exists = config.categories.includes(cat);
    if (exists && config.categories.length === 1) return;
    const next = exists
      ? config.categories.filter((c) => c !== cat)
      : [...config.categories, cat];
    onConfigChange({ categories: next });
  };

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAll = () => {
    if (!activeSet) return;
    const allOpen = activeSet.questions.every((q) => expandedIds.has(q.id));
    if (allOpen) {
      setExpandedIds(new Set());
    } else {
      setExpandedIds(new Set(activeSet.questions.map((q) => q.id)));
    }
  };

  const handleCopyQuestion = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleCopyMarkdown = async () => {
    if (!activeSet) return;
    const md = formatSetAsMarkdown(activeSet, {
      includeAnswers: true,
      includeKeyPoints: true,
      includeFollowUps: true,
      includePracticeWork: true,
    });
    try {
      await navigator.clipboard.writeText(md);
      setCopiedSet(true);
      setTimeout(() => setCopiedSet(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadMarkdown = () => {
    if (!activeSet) return;
    const md = formatSetAsMarkdown(activeSet, {
      includeAnswers: true,
      includeKeyPoints: true,
      includeFollowUps: true,
      includePracticeWork: true,
    });
    downloadTextFile(`${slugifyTopic(activeSet.topic)}-questions.md`, md, 'text/markdown;charset=utf-8');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCategoryFilter('All');
    setExpandedIds(new Set());
    onGenerate();
  };

  const filteredQuestions = activeSet
    ? categoryFilter === 'All'
      ? activeSet.questions
      : activeSet.questions.filter((q) => q.category === categoryFilter)
    : [];

  const totalMinutes = activeSet
    ? activeSet.questions.reduce((acc, q) => acc + q.estimatedMinutes, 0)
    : 0;

  const allExpanded =
    activeSet !== null &&
    activeSet.questions.length > 0 &&
    activeSet.questions.every((q) => expandedIds.has(q.id));

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Control Rail */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white border border-[#E4E7EC] rounded-xl p-6 no-print">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <h1 className="font-display text-xl font-semibold tracking-tight text-[#101828]">
                Configure Question Set
              </h1>
              <p className="mt-1 text-sm text-[#667085] leading-relaxed">
                Pass any technical topic to generate structured interview questions, key points, and model answers.
              </p>
            </div>

            <div>
              <label
                htmlFor="topic-input"
                className="block text-sm font-medium text-[#101828] mb-2"
              >
                Technical topic
              </label>
              <input
                id="topic-input"
                type="text"
                value={config.topic}
                onChange={(e) => onConfigChange({ topic: e.target.value })}
                placeholder="e.g. Node.js Event Loop & Streams"
                maxLength={140}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none transition"
              />
              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5">
                {STARTER_TOPICS.slice(0, 4).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onConfigChange({ topic: preset })}
                    className="text-xs text-[#475467] hover:text-[#1D4ED8] underline decoration-[#D0D5DD] hover:decoration-[#1D4ED8] underline-offset-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#101828] mb-2">
                Candidate level
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 bg-[#F2F4F7] rounded-lg">
                {LEVELS.map((lvl) => {
                  const selected = config.level === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => onConfigChange({ level: lvl })}
                      className={`py-1.5 px-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        selected
                          ? 'bg-white text-[#101828] shadow-sm'
                          : 'text-[#475467] hover:text-[#101828]'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="focus-select"
                  className="block text-sm font-medium text-[#101828] mb-2"
                >
                  Focus
                </label>
                <select
                  id="focus-select"
                  value={config.focus}
                  onChange={(e) => onConfigChange({ focus: e.target.value as FocusMode })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none"
                >
                  {FOCUS_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="count-select"
                  className="block text-sm font-medium text-[#101828] mb-2"
                >
                  Questions
                </label>
                <select
                  id="count-select"
                  value={config.count}
                  onChange={(e) => onConfigChange({ count: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] tabular-nums focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none"
                >
                  {COUNTS.map((n) => (
                    <option key={n} value={n}>
                      {n} questions
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-[#101828] mb-2">
                Question types
              </span>
              <div className="grid grid-cols-2 gap-2">
                {ALL_CATEGORIES.map((cat) => {
                  const active = config.categories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => toggleCategory(cat)}
                      className={`px-3 py-2 text-xs font-medium text-left rounded-lg border transition-colors cursor-pointer flex items-center justify-between gap-2 whitespace-nowrap ${
                        active
                          ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E40AF]'
                          : 'bg-white border-[#E4E7EC] text-[#475467] hover:border-[#D0D5DD]'
                      }`}
                    >
                      <span>{cat}</span>
                      {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="notes-input"
                className="block text-sm font-medium text-[#101828] mb-2"
              >
                Role or stack notes <span className="text-[#667085] font-normal">(optional)</span>
              </label>
              <textarea
                id="notes-input"
                rows={2}
                value={config.notes}
                onChange={(e) => onConfigChange({ notes: e.target.value })}
                maxLength={500}
                placeholder="e.g. Preparing for a backend role using Go and Kafka"
                className="w-full px-3.5 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none resize-none"
              />
            </div>

            {/* Optional Phase 2 Auto-Email Toggle */}
            <div className="pt-4 border-t border-[#E4E7EC]">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.autoEmailEnabled}
                  onChange={(e) =>
                    onConfigChange({ autoEmailEnabled: e.target.checked })
                  }
                  className="mt-0.5 w-4 h-4 rounded border-[#D0D5DD] text-[#1D4ED8] focus:ring-[#1D4ED8]"
                />
                <span className="text-xs leading-relaxed text-[#475467]">
                  <strong className="font-medium text-[#101828]">
                    Auto-email after generation
                  </strong>{' '}
                  via Gmail SMTP
                  {!emailStatus.configured && (
                    <span className="block text-[#B45309] mt-0.5">
                      SMTP not configured on server yet — configure in Phase 2.
                    </span>
                  )}
                </span>
              </label>

              {config.autoEmailEnabled && (
                <input
                  type="email"
                  value={config.autoEmailRecipient}
                  onChange={(e) =>
                    onConfigChange({ autoEmailRecipient: e.target.value })
                  }
                  placeholder="Recipient Gmail or email address"
                  className="mt-2.5 w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] outline-none"
                />
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isGenerating || config.topic.trim().length < 2}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#93C5FD] disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer min-h-[44px]"
            >
              {isGenerating ? 'Generating questions...' : 'Generate Questions'}
            </button>
          </form>
        </aside>

        {/* Right Output Workspace */}
        <section className="lg:col-span-8 min-w-0">
          {autoEmailNotice && (
            <div
              role="status"
              className={`mb-5 px-4 py-3 text-sm rounded-lg border ${
                autoEmailNotice.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
              }`}
            >
              {autoEmailNotice.message}
            </div>
          )}

          {isGenerating ? (
            <div className="space-y-4">
              <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 animate-pulse">
                <div className="h-4 w-40 bg-[#F2F4F7] rounded" />
                <div className="mt-3 h-7 w-2/3 bg-[#E4E7EC] rounded" />
                <div className="mt-3 h-4 w-full bg-[#F2F4F7] rounded" />
              </div>
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-[#E4E7EC] rounded-xl p-6 animate-pulse"
                >
                  <div className="h-3 w-48 bg-[#F2F4F7] rounded" />
                  <div className="mt-3 h-5 w-5/6 bg-[#E4E7EC] rounded" />
                  <div className="mt-2 h-5 w-3/5 bg-[#E4E7EC] rounded" />
                </div>
              ))}
            </div>
          ) : !activeSet ? (
            <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
              <div className="relative h-56 sm:h-64 w-full bg-[#E4E7EC] overflow-hidden">
                {!imgFailed ? (
                  <img
                    src={STUDIO_IMAGE_PATH}
                    alt="Clean software engineering study desk with notebook and laptop"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#F2F4F7] via-[#E4E7EC] to-[#DBEAFE]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#101828]/70 via-[#101828]/20 to-transparent flex items-end">
                  <div className="p-6 sm:p-8 max-w-xl">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
                      Focused technical interview prep, built around your topic.
                    </h2>
                  </div>
                </div>
              </div>

              <div className="p-6 sm:p-8">
                <p className="text-base text-[#475467] leading-relaxed max-w-2xl">
                  Enter any language, framework, or architecture topic on the left. PrepBench creates realistic interview prompts paired with talking points, follow-up probes, and clear model answers.
                </p>

                <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-[#E4E7EC]">
                  <div>
                    <h3 className="text-sm font-semibold text-[#101828]">
                      01. Generate sets
                    </h3>
                    <p className="mt-1.5 text-sm text-[#667085] leading-relaxed">
                      Calibrated to seniority, focus depth, and question mix using Gemini.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#101828]">
                      02. Practice aloud or written
                    </h3>
                    <p className="mt-1.5 text-sm text-[#667085] leading-relaxed">
                      Draft answers against a timer and receive constructive feedback before revealing solutions.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#101828]">
                      03. Export or email Q&amp;A
                    </h3>
                    <p className="mt-1.5 text-sm text-[#667085] leading-relaxed">
                      Copy, print, download Markdown, or send formatted sheets through Gmail SMTP in Phase 2.
                    </p>
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-[#E4E7EC]">
                  <span className="block text-xs font-medium text-[#667085] mb-3">
                    Quick-start topics
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_TOPICS.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => onConfigChange({ topic })}
                        className="px-3.5 py-2 text-xs font-medium text-[#344054] bg-[#F7F8FA] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] border border-[#E4E7EC] hover:border-[#BFDBFE] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Active Set Header */}
              <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 print-clean">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums">
                      <span>{activeSet.level}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeSet.focus}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeSet.questions.length} questions</span>
                      <span aria-hidden="true">·</span>
                      <span>~{totalMinutes} min</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#101828] text-balance">
                      {activeSet.topic}
                    </h2>
                    {activeSet.summary && (
                      <p className="mt-2 text-sm text-[#475467] leading-relaxed max-w-2xl">
                        {activeSet.summary}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 no-print">
                    <button
                      type="button"
                      onClick={() => onStartPractice()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Practice Mode
                    </button>
                    <button
                      type="button"
                      onClick={onOpenEmail}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#101828] bg-white hover:bg-[#F7F8FA] border border-[#D0D5DD] rounded-lg transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      Email Q&amp;A
                    </button>
                  </div>
                </div>

                {/* Secondary Toolbar */}
                <div className="mt-5 pt-4 border-t border-[#E4E7EC] flex flex-wrap items-center justify-between gap-3 no-print">
                  <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg overflow-x-auto">
                    {(['All', ...activeSet.categories] as const).map((tab) => {
                      const active = categoryFilter === tab;
                      return (
                        <button
                          key={tab}
                          type="button"
                          onClick={() => setCategoryFilter(tab)}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-white text-[#101828] shadow-sm'
                              : 'text-[#475467] hover:text-[#101828]'
                          }`}
                        >
                          {tab}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleAll}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#475467] hover:text-[#101828] rounded-md hover:bg-[#F2F4F7] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {allExpanded ? 'Collapse all' : 'Reveal all'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyMarkdown}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475467] hover:text-[#101828] rounded-md hover:bg-[#F2F4F7] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedSet ? (
                        <Check className="w-3.5 h-3.5 text-[#047857]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedSet ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadMarkdown}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475467] hover:text-[#101828] rounded-md hover:bg-[#F2F4F7] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Markdown
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475467] hover:text-[#101828] rounded-md hover:bg-[#F2F4F7] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                  </div>
                </div>
              </div>

              {/* Questions List */}
              {filteredQuestions.length === 0 ? (
                <div className="bg-white border border-[#E4E7EC] rounded-xl p-8 text-center">
                  <p className="text-sm text-[#667085]">
                    No questions match the selected category.
                  </p>
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('All')}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Show all questions
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredQuestions.map((q) => {
                    const isOpen = expandedIds.has(q.id);
                    return (
                      <article
                        key={q.id}
                        className="bg-white border border-[#E4E7EC] rounded-xl p-6 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums">
                            <span className="font-mono font-medium text-[#101828]">
                              Q{String(q.number).padStart(2, '0')}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{q.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{q.difficulty}</span>
                            <span aria-hidden="true">·</span>
                            <span>~{q.estimatedMinutes} min</span>
                            {q.evaluation && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-[#1D4ED8]">
                                  Reviewed: {q.evaluation.rating}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0 no-print">
                            <button
                              type="button"
                              aria-label={q.bookmarked ? 'Remove bookmark' : 'Bookmark question'}
                              onClick={() => onToggleBookmark(q.id)}
                              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                                q.bookmarked
                                  ? 'text-[#1D4ED8] bg-[#EFF6FF]'
                                  : 'text-[#667085] hover:text-[#101828] hover:bg-[#F2F4F7]'
                              }`}
                            >
                              <Bookmark
                                className="w-4 h-4"
                                fill={q.bookmarked ? 'currentColor' : 'none'}
                              />
                            </button>
                            <button
                              type="button"
                              aria-label="Copy question"
                              onClick={() =>
                                handleCopyQuestion(
                                  q.id,
                                  `Q${q.number}. ${q.question}${q.codeSnippet ? `\n\n${q.codeSnippet}` : ''}`
                                )
                              }
                              className="p-1.5 rounded-md text-[#667085] hover:text-[#101828] hover:bg-[#F2F4F7] transition-colors cursor-pointer"
                            >
                              {copiedId === q.id ? (
                                <Check className="w-4 h-4 text-[#047857]" />
                              ) : (
                                <Copy className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <h3 className="mt-2.5 text-base sm:text-[17px] font-semibold leading-snug text-[#101828]">
                          {q.question}
                        </h3>

                        {q.codeSnippet && (
                          <pre className="mt-4 p-4 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] font-mono text-xs sm:text-[13px] leading-relaxed text-[#101828] overflow-x-auto">
                            <code>{q.codeSnippet}</code>
                          </pre>
                        )}

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 no-print">
                          <button
                            type="button"
                            onClick={() => toggleExpanded(q.id)}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] transition-colors cursor-pointer"
                          >
                            {isOpen ? (
                              <>
                                <ChevronUp className="w-4 h-4" />
                                Hide answer &amp; guidance
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-4 h-4" />
                                Reveal answer &amp; guidance
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onStartPractice(q.id)}
                            className="text-xs font-medium text-[#475467] hover:text-[#101828] underline decoration-[#D0D5DD] hover:decoration-[#101828] underline-offset-2 transition-colors cursor-pointer"
                          >
                            Practice this question
                          </button>
                        </div>

                        {isOpen && (
                          <div className="mt-5 pt-5 border-t border-[#E4E7EC] space-y-5">
                            {q.keyPoints.length > 0 && (
                              <div>
                                <h4 className="text-xs font-semibold text-[#475467] mb-2">
                                  Key points to hit
                                </h4>
                                <ul className="space-y-1.5 text-sm text-[#344054] list-disc pl-5 leading-relaxed">
                                  {q.keyPoints.map((pt, idx) => (
                                    <li key={idx}>{pt}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div>
                              <h4 className="text-xs font-semibold text-[#1D4ED8] mb-2">
                                Model answer
                              </h4>
                              <p className="text-sm text-[#101828] leading-relaxed whitespace-pre-wrap max-w-[72ch]">
                                {q.modelAnswer}
                              </p>
                            </div>

                            {q.followUp && (
                              <div className="pt-3 border-t border-[#F2F4F7]">
                                <span className="text-xs font-semibold text-[#475467]">
                                  Interviewer follow-up:{' '}
                                </span>
                                <span className="text-sm text-[#344054] leading-relaxed">
                                  {q.followUp}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
