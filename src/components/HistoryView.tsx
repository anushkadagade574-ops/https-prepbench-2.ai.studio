import { useMemo, useState } from 'react';
import { Download, Mail, Play, Search, Trash2 } from 'lucide-react';
import type { ExperienceLevel, QuestionSet } from '../types';
import { downloadTextFile, formatSetAsMarkdown, slugifyTopic } from '../utils/exportFormat';

interface HistoryViewProps {
  sets: QuestionSet[];
  activeSetId: string | null;
  onOpenSet: (setId: string) => void;
  onPracticeSet: (setId: string) => void;
  onEmailSet: (setId: string) => void;
  onDeleteSet: (setId: string) => void;
  onGoToGenerator: () => void;
}

const LEVEL_FILTERS: Array<'All' | ExperienceLevel> = [
  'All',
  'Junior',
  'Mid-Level',
  'Senior',
  'Staff',
];

export function HistoryView({
  sets,
  activeSetId,
  onOpenSet,
  onPracticeSet,
  onEmailSet,
  onDeleteSet,
  onGoToGenerator,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<'All' | ExperienceLevel>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sets.filter((s) => {
      if (levelFilter !== 'All' && s.level !== levelFilter) return false;
      if (!q) return true;
      return (
        s.topic.toLowerCase().includes(q) ||
        s.categories.some((c) => c.toLowerCase().includes(q)) ||
        s.summary.toLowerCase().includes(q)
      );
    });
  }, [sets, query, levelFilter]);

  const handleExport = (set: QuestionSet) => {
    const md = formatSetAsMarkdown(set, {
      includeAnswers: true,
      includeKeyPoints: true,
      includeFollowUps: true,
      includePracticeWork: true,
    });
    downloadTextFile(`${slugifyTopic(set.topic)}-questions.md`, md, 'text/markdown;charset=utf-8');
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#101828]">
            Saved Question Sets
          </h1>
          <p className="mt-1 text-sm text-[#667085]">
            Generated sessions are saved automatically in your browser for quick revision and export.
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToGenerator}
          className="px-4 py-2 text-sm font-medium text-[#101828] bg-white hover:bg-[#F7F8FA] border border-[#D0D5DD] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
        >
          Create new set
        </button>
      </div>

      {sets.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-[#101828]">
            No saved sets yet
          </h2>
          <p className="mt-2 text-sm text-[#667085] max-w-md mx-auto leading-relaxed">
            Once you generate technical interview questions for a topic, they will appear here so you can reopen, practice, or email them anytime.
          </p>
          <button
            type="button"
            onClick={onGoToGenerator}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            Generate your first set
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          {/* Filter Bar */}
          <div className="p-4 sm:px-6 border-b border-[#E4E7EC] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:max-w-xs">
              <Search className="w-4 h-4 text-[#667085] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search topics or categories..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg overflow-x-auto">
              {LEVEL_FILTERS.map((lvl) => {
                const active = levelFilter === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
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

          {filtered.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#667085]">
              No saved sets match your search or level filter.
            </div>
          ) : (
            <ul className="divide-y divide-[#E4E7EC]">
              {filtered.map((set) => {
                const isActive = set.id === activeSetId;
                const evaluatedCount = set.questions.filter((q) => Boolean(q.evaluation)).length;
                const dateLabel = new Date(set.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <li
                    key={set.id}
                    className={`p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                      isActive ? 'bg-[#EFF6FF]/40' : 'hover:bg-[#F7F8FA]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenSet(set.id)}
                        className="text-left group cursor-pointer"
                      >
                        <h2 className="text-base font-semibold text-[#101828] group-hover:text-[#1D4ED8] transition-colors truncate">
                          {set.topic}
                        </h2>
                      </button>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums">
                        <span>{set.level}</span>
                        <span aria-hidden="true">·</span>
                        <span>{set.focus}</span>
                        <span aria-hidden="true">·</span>
                        <span>{set.questions.length} questions</span>
                        {evaluatedCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#1D4ED8] font-medium">
                              {evaluatedCount} practiced
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{dateLabel}</span>
                        {set.emailedTo && set.emailedTo.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#047857] font-medium">
                              Emailed ({set.emailedTo.length})
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenSet(set.id)}
                        className="px-3 py-1.5 text-xs font-medium text-[#101828] bg-white hover:bg-[#F2F4F7] border border-[#D0D5DD] rounded-lg transition-colors cursor-pointer whitespace-nowrap min-h-[36px]"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => onPracticeSet(set.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-lg transition-colors cursor-pointer whitespace-nowrap min-h-[36px]"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Practice
                      </button>
                      <button
                        type="button"
                        aria-label="Email question set"
                        onClick={() => onEmailSet(set.id)}
                        className="p-2 text-[#475467] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                      >
                        <Mail className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Download Markdown"
                        onClick={() => handleExport(set)}
                        className="p-2 text-[#475467] hover:text-[#101828] hover:bg-[#F2F4F7] rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete saved set"
                        onClick={() => onDeleteSet(set.id)}
                        className="p-2 text-[#667085] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
