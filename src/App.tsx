import { useEffect, useMemo, useState } from 'react';
import { TopBar } from './components/TopBar';
import { GeneratorView } from './components/GeneratorView';
import { PracticeView } from './components/PracticeView';
import { HistoryView } from './components/HistoryView';
import { EmailDeliveryView } from './components/EmailDeliveryView';
import type {
  AppView,
  EmailStatus,
  ExperienceLevel,
  FocusMode,
  PracticeEvaluation,
  QuestionCategory,
  QuestionSet,
} from './types';

const STORAGE_KEY = 'prepbench_saved_sets_v1';

interface GeneratorConfigState {
  topic: string;
  level: ExperienceLevel;
  focus: FocusMode;
  count: number;
  categories: QuestionCategory[];
  notes: string;
  autoEmailEnabled: boolean;
  autoEmailRecipient: string;
}

const DEFAULT_CONFIG: GeneratorConfigState = {
  topic: '',
  level: 'Mid-Level',
  focus: 'Mixed',
  count: 6,
  categories: ['Conceptual', 'Coding', 'System Design', 'Debugging'],
  notes: '',
  autoEmailEnabled: false,
  autoEmailRecipient: '',
};

const DEFAULT_EMAIL_STATUS: EmailStatus = {
  configured: false,
  provider: 'Google Gmail SMTP',
  host: 'smtp.gmail.com',
  port: 465,
  senderHint: null,
};

function loadSavedSets(): QuestionSet[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('generator');
  const [config, setConfig] = useState<GeneratorConfigState>(DEFAULT_CONFIG);
  const [savedSets, setSavedSets] = useState<QuestionSet[]>(() => loadSavedSets());
  const [activeSetId, setActiveSetId] = useState<string | null>(() => {
    const initial = loadSavedSets();
    return initial[0]?.id || null;
  });
  const [practiceQuestionId, setPracticeQuestionId] = useState<string | undefined>(undefined);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [emailStatus, setEmailStatus] = useState<EmailStatus>(DEFAULT_EMAIL_STATUS);
  const [autoEmailNotice, setAutoEmailNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(savedSets));
    } catch {
      // Ignore storage quota issues
    }
  }, [savedSets]);

  const fetchEmailStatus = async () => {
    try {
      const response = await fetch('/api/email/status');
      if (!response.ok) return;
      const data = (await response.json()) as EmailStatus;
      setEmailStatus(data);
    } catch {
      // Leave default unconfigured status
    }
  };

  useEffect(() => {
    fetchEmailStatus();
  }, []);

  const activeSet = useMemo(
    () => savedSets.find((s) => s.id === activeSetId) || null,
    [savedSets, activeSetId]
  );

  const handleConfigChange = (next: Partial<GeneratorConfigState>) => {
    setConfig((prev) => ({ ...prev, ...next }));
    if (generationError) setGenerationError(null);
  };

  const handleMarkEmailed = (setId: string, recipient: string) => {
    setSavedSets((prev) =>
      prev.map((s) =>
        s.id === setId
          ? {
              ...s,
              emailedTo: Array.from(new Set([...(s.emailedTo || []), recipient])),
            }
          : s
      )
    );
  };

  const handleGenerate = async () => {
    const topic = config.topic.trim();
    if (topic.length < 2) {
      setGenerationError('Please enter a technical topic (at least 2 characters).');
      return;
    }

    setIsGenerating(true);
    setGenerationError(null);
    setAutoEmailNotice(null);

    try {
      const response = await fetch('/api/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          level: config.level,
          focus: config.focus,
          count: config.count,
          categories: config.categories,
          notes: config.notes,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not generate questions.');
      }

      const newSet: QuestionSet = {
        id: `set-${Date.now()}`,
        topic: data.topic,
        level: data.level,
        focus: data.focus,
        categories: data.categories,
        summary: data.summary,
        questions: data.questions,
        createdAt: new Date().toISOString(),
        emailedTo: [],
      };

      setSavedSets((prev) => [newSet, ...prev]);
      setActiveSetId(newSet.id);
      setPracticeQuestionId(undefined);

      // Phase 2 optional auto-email after generation
      if (config.autoEmailEnabled && config.autoEmailRecipient.trim()) {
        const to = config.autoEmailRecipient.trim();
        try {
          const mailRes = await fetch('/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to,
              questionSet: newSet,
              options: {
                includeAnswers: true,
                includeKeyPoints: true,
                includeFollowUps: true,
                includePracticeWork: false,
              },
            }),
          });
          const mailData = await mailRes.json();
          if (!mailRes.ok) {
            setAutoEmailNotice({
              type: 'error',
              message: mailData.error || 'Auto-email could not be sent via Gmail SMTP.',
            });
          } else {
            handleMarkEmailed(newSet.id, to);
            setAutoEmailNotice({
              type: 'success',
              message: `Question set automatically emailed to ${to} via Gmail SMTP.`,
            });
          }
        } catch {
          setAutoEmailNotice({
            type: 'error',
            message: 'Questions generated, but auto-email delivery failed.',
          });
        }
      }
    } catch (err) {
      setGenerationError(
        err instanceof Error ? err.message : 'Something went wrong while generating questions.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleToggleBookmark = (questionId: string) => {
    if (!activeSetId) return;
    setSavedSets((prev) =>
      prev.map((set) =>
        set.id !== activeSetId
          ? set
          : {
              ...set,
              questions: set.questions.map((q) =>
                q.id === questionId ? { ...q, bookmarked: !q.bookmarked } : q
              ),
            }
      )
    );
  };

  const handleSaveAnswer = (
    questionId: string,
    answer: string,
    evaluation?: PracticeEvaluation
  ) => {
    if (!activeSetId) return;
    setSavedSets((prev) =>
      prev.map((set) =>
        set.id !== activeSetId
          ? set
          : {
              ...set,
              questions: set.questions.map((q) =>
                q.id === questionId
                  ? {
                      ...q,
                      userAnswer: answer,
                      evaluation: evaluation ?? q.evaluation,
                    }
                  : q
              ),
            }
      )
    );
  };

  const handleNewSession = () => {
    setActiveSetId(null);
    setPracticeQuestionId(undefined);
    setGenerationError(null);
    setAutoEmailNotice(null);
    setConfig((prev) => ({ ...prev, topic: '', notes: '' }));
    setActiveView('generator');
  };

  const handleDeleteSet = (setId: string) => {
    setSavedSets((prev) => {
      const next = prev.filter((s) => s.id !== setId);
      if (activeSetId === setId) {
        setActiveSetId(next[0]?.id || null);
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#101828]">
      <TopBar
        activeView={activeView}
        onNavigate={(view) => setActiveView(view)}
        onNewSession={handleNewSession}
      />

      <main className="flex-1">
        {activeView === 'generator' && (
          <GeneratorView
            config={config}
            onConfigChange={handleConfigChange}
            onGenerate={handleGenerate}
            isGenerating={isGenerating}
            error={generationError}
            activeSet={activeSet}
            onToggleBookmark={handleToggleBookmark}
            onStartPractice={(questionId) => {
              setPracticeQuestionId(questionId);
              setActiveView('practice');
            }}
            onOpenEmail={() => setActiveView('email')}
            emailStatus={emailStatus}
            autoEmailNotice={autoEmailNotice}
          />
        )}

        {activeView === 'practice' && (
          <PracticeView
            activeSet={activeSet}
            initialQuestionId={practiceQuestionId}
            onGoToGenerator={() => setActiveView('generator')}
            onToggleBookmark={handleToggleBookmark}
            onSaveAnswer={handleSaveAnswer}
          />
        )}

        {activeView === 'history' && (
          <HistoryView
            sets={savedSets}
            activeSetId={activeSetId}
            onOpenSet={(id) => {
              setActiveSetId(id);
              setActiveView('generator');
            }}
            onPracticeSet={(id) => {
              setActiveSetId(id);
              setPracticeQuestionId(undefined);
              setActiveView('practice');
            }}
            onEmailSet={(id) => {
              setActiveSetId(id);
              setActiveView('email');
            }}
            onDeleteSet={handleDeleteSet}
            onGoToGenerator={() => setActiveView('generator')}
          />
        )}

        {activeView === 'email' && (
          <EmailDeliveryView
            sets={savedSets}
            activeSetId={activeSetId}
            emailStatus={emailStatus}
            onRefreshStatus={fetchEmailStatus}
            onMarkEmailed={handleMarkEmailed}
            onGoToGenerator={() => setActiveView('generator')}
          />
        )}
      </main>

      <footer className="border-t border-[#E4E7EC] bg-white no-print">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#667085]">
          <span>PrepBench · Technical Interview Preparation Studio</span>
          <span>Phase 1 local history · Phase 2 Gmail SMTP delivery ready</span>
        </div>
      </footer>
    </div>
  );
}
