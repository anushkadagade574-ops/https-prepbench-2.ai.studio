import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import type { InterviewQuestion, PracticeEvaluation, QuestionSet } from '../types';

interface PracticeViewProps {
  activeSet: QuestionSet | null;
  initialQuestionId?: string;
  onGoToGenerator: () => void;
  onToggleBookmark: (questionId: string) => void;
  onSaveAnswer: (questionId: string, answer: string, evaluation?: PracticeEvaluation) => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PracticeView({
  activeSet,
  initialQuestionId,
  onGoToGenerator,
  onToggleBookmark,
  onSaveAnswer,
}: PracticeViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [draftAnswer, setDraftAnswer] = useState('');
  const [showReference, setShowReference] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!activeSet) return;
    if (initialQuestionId) {
      const idx = activeSet.questions.findIndex((q) => q.id === initialQuestionId);
      setCurrentIndex(idx >= 0 ? idx : 0);
    } else {
      setCurrentIndex(0);
    }
  }, [activeSet?.id, initialQuestionId]);

  const currentQuestion: InterviewQuestion | undefined =
    activeSet?.questions[currentIndex];

  useEffect(() => {
    setDraftAnswer(currentQuestion?.userAnswer || '');
    setShowReference(false);
    setEvalError(null);
    setSeconds(0);
    setTimerRunning(false);
  }, [currentQuestion?.id]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  if (!activeSet || !currentQuestion) {
    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white border border-[#E4E7EC] rounded-xl p-10 text-center">
          <h1 className="font-display text-2xl font-bold text-[#101828]">
            No active question set yet
          </h1>
          <p className="mt-2 text-sm text-[#667085] max-w-md mx-auto leading-relaxed">
            Generate a set of technical interview questions first, then come back to Practice Mode to draft timed responses and receive feedback.
          </p>
          <button
            type="button"
            onClick={onGoToGenerator}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            Go to Generator
          </button>
        </div>
      </div>
    );
  }

  const reviewedCount = activeSet.questions.filter((q) => Boolean(q.evaluation)).length;
  const progressPercent = Math.round(((currentIndex + 1) / activeSet.questions.length) * 100);

  const handleEvaluate = async () => {
    const trimmed = draftAnswer.trim();
    if (trimmed.length < 10) {
      setEvalError('Write at least a brief answer (10+ characters) before requesting feedback.');
      return;
    }

    setTimerRunning(false);
    setIsEvaluating(true);
    setEvalError(null);

    try {
      const response = await fetch('/api/evaluate-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: activeSet.topic,
          level: activeSet.level,
          question: currentQuestion.question,
          modelAnswer: currentQuestion.modelAnswer,
          userAnswer: trimmed,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not evaluate your answer.');
      }

      const evaluation: PracticeEvaluation = {
        rating: data.rating,
        summary: data.summary,
        strengths: data.strengths || [],
        improvements: data.improvements || [],
        refinedAnswer: data.refinedAnswer || '',
        evaluatedAt: data.evaluatedAt || new Date().toISOString(),
      };
      onSaveAnswer(currentQuestion.id, trimmed, evaluation);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleSaveDraftOnly = () => {
    onSaveAnswer(currentQuestion.id, draftAnswer.trim(), currentQuestion.evaluation);
  };

  const evaluation = currentQuestion.evaluation;

  return (
    <div className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
      {/* Top Progress Strip */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums">
            <span>{activeSet.topic}</span>
            <span aria-hidden="true">·</span>
            <span>{activeSet.level}</span>
            <span aria-hidden="true">·</span>
            <span>
              Question {currentIndex + 1} of {activeSet.questions.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>{reviewedCount} evaluated</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-[#101828]">
            Practice Mode
          </h1>
        </div>

        {/* Clean Timer */}
        <div className="flex items-center gap-2 bg-white border border-[#E4E7EC] rounded-lg px-3 py-1.5 shrink-0">
          <span className="font-mono text-sm font-medium text-[#101828] tabular-nums w-12 text-center">
            {formatTimer(seconds)}
          </span>
          <button
            type="button"
            aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
            onClick={() => setTimerRunning((r) => !r)}
            className="p-1.5 rounded-md text-[#475467] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
          >
            {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>
          <button
            type="button"
            aria-label="Reset timer"
            onClick={() => {
              setTimerRunning(false);
              setSeconds(0);
            }}
            className="p-1.5 rounded-md text-[#475467] hover:text-[#101828] hover:bg-[#F2F4F7] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Linear Progress Track */}
      <div className="h-1.5 w-full bg-[#E4E7EC] rounded-full overflow-hidden mb-6">
        <div
          className="h-full bg-[#1D4ED8] transition-all duration-200"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Question Card */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#667085] tabular-nums">
            <span className="font-mono font-medium text-[#101828]">
              Q{String(currentQuestion.number).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{currentQuestion.category}</span>
            <span aria-hidden="true">·</span>
            <span>{currentQuestion.difficulty}</span>
            <span aria-hidden="true">·</span>
            <span>Target ~{currentQuestion.estimatedMinutes} min</span>
          </div>

          <button
            type="button"
            aria-label={currentQuestion.bookmarked ? 'Remove bookmark' : 'Bookmark question'}
            onClick={() => onToggleBookmark(currentQuestion.id)}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              currentQuestion.bookmarked
                ? 'text-[#1D4ED8] bg-[#EFF6FF]'
                : 'text-[#667085] hover:text-[#101828] hover:bg-[#F2F4F7]'
            }`}
          >
            <Bookmark
              className="w-4 h-4"
              fill={currentQuestion.bookmarked ? 'currentColor' : 'none'}
            />
          </button>
        </div>

        <h2 className="mt-3 font-display text-xl sm:text-2xl font-semibold text-[#101828] leading-snug text-balance">
          {currentQuestion.question}
        </h2>

        {currentQuestion.codeSnippet && (
          <pre className="mt-5 p-4 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC] font-mono text-xs sm:text-[13px] leading-relaxed text-[#101828] overflow-x-auto">
            <code>{currentQuestion.codeSnippet}</code>
          </pre>
        )}

        <div className="mt-6">
          <label
            htmlFor="practice-answer"
            className="block text-sm font-medium text-[#101828] mb-2"
          >
            Your answer
          </label>
          <textarea
            id="practice-answer"
            rows={7}
            value={draftAnswer}
            onChange={(e) => setDraftAnswer(e.target.value)}
            onBlur={handleSaveDraftOnly}
            placeholder="Structure your answer clearly: state the core principle, trade-offs, edge cases, and a concrete example..."
            className="w-full px-4 py-3 text-sm leading-relaxed bg-white border border-[#D0D5DD] rounded-lg text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 outline-none resize-y"
          />
        </div>

        {evalError && (
          <div
            role="alert"
            className="mt-4 px-4 py-2.5 text-sm text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg"
          >
            {evalError}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleEvaluate}
              disabled={isEvaluating || draftAnswer.trim().length < 10}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#93C5FD] disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer min-h-[42px]"
            >
              {isEvaluating ? 'Evaluating answer...' : 'Evaluate Answer'}
            </button>

            <button
              type="button"
              onClick={() => setShowReference((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-[#475467] hover:text-[#101828] transition-colors cursor-pointer"
            >
              {showReference ? (
                <>
                  <ChevronUp className="w-4 h-4" />
                  Hide model answer
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4" />
                  Show model answer
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F7F8FA] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer min-h-[40px]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Previous
            </button>
            <button
              type="button"
              disabled={currentIndex >= activeSet.questions.length - 1}
              onClick={() =>
                setCurrentIndex((i) => Math.min(activeSet.questions.length - 1, i + 1))
              }
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:bg-[#F7F8FA] disabled:opacity-40 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer min-h-[40px]"
            >
              Next
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Evaluation Output */}
        {evaluation && (
          <div className="mt-7 pt-6 border-t border-[#E4E7EC] space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              {evaluation.rating === 'Developing' ? (
                <AlertCircle className="w-5 h-5 text-[#B45309] shrink-0" />
              ) : (
                <CheckCircle2
                  className={`w-5 h-5 shrink-0 ${
                    evaluation.rating === 'Strong' ? 'text-[#047857]' : 'text-[#1D4ED8]'
                  }`}
                />
              )}
              <span
                className={`text-sm font-semibold ${
                  evaluation.rating === 'Strong'
                    ? 'text-[#047857]'
                    : evaluation.rating === 'Solid'
                    ? 'text-[#1D4ED8]'
                    : 'text-[#B45309]'
                }`}
              >
                Assessment: {evaluation.rating}
              </span>
              <span aria-hidden="true" className="text-[#98A2B3]">
                ·
              </span>
              <span className="text-xs text-[#667085] tabular-nums">
                Evaluated {new Date(evaluation.evaluatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>

            <p className="text-sm text-[#101828] leading-relaxed">{evaluation.summary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-semibold text-[#047857] mb-2">
                  What went well
                </h3>
                <ul className="space-y-1.5 text-sm text-[#344054] list-disc pl-5 leading-relaxed">
                  {evaluation.strengths.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#B45309] mb-2">
                  What to strengthen
                </h3>
                <ul className="space-y-1.5 text-sm text-[#344054] list-disc pl-5 leading-relaxed">
                  {evaluation.improvements.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>

            {evaluation.refinedAnswer && (
              <div className="p-4 rounded-lg bg-[#F7F8FA] border border-[#E4E7EC]">
                <h3 className="text-xs font-semibold text-[#1D4ED8] mb-1.5">
                  Polished sample response
                </h3>
                <p className="text-sm text-[#101828] leading-relaxed whitespace-pre-wrap">
                  {evaluation.refinedAnswer}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Reference Solution */}
        {showReference && (
          <div className="mt-7 pt-6 border-t border-[#E4E7EC] space-y-4">
            {currentQuestion.keyPoints.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-[#475467] mb-2">
                  Key concepts expected
                </h3>
                <ul className="space-y-1 text-sm text-[#344054] list-disc pl-5 leading-relaxed">
                  {currentQuestion.keyPoints.map((pt, idx) => (
                    <li key={idx}>{pt}</li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <h3 className="text-xs font-semibold text-[#1D4ED8] mb-1.5">
                Model answer
              </h3>
              <p className="text-sm text-[#101828] leading-relaxed whitespace-pre-wrap">
                {currentQuestion.modelAnswer}
              </p>
            </div>
            {currentQuestion.followUp && (
              <p className="text-sm text-[#475467] leading-relaxed">
                <strong className="font-semibold text-[#101828]">Follow-up probe:</strong>{' '}
                {currentQuestion.followUp}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Question Index Strip */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        {activeSet.questions.map((q, idx) => {
          const isCurrent = idx === currentIndex;
          const isDone = Boolean(q.evaluation);
          return (
            <button
              key={q.id}
              type="button"
              onClick={() => setCurrentIndex(idx)}
              className={`w-9 h-9 rounded-lg text-xs font-mono font-medium transition-colors cursor-pointer tabular-nums border ${
                isCurrent
                  ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                  : isDone
                  ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E40AF]'
                  : 'bg-white border-[#E4E7EC] text-[#475467] hover:border-[#D0D5DD]'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
