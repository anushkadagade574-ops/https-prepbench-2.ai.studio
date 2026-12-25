export type ExperienceLevel = 'Junior' | 'Mid-Level' | 'Senior' | 'Staff';

export type FocusMode = 'Mixed' | 'Fundamentals' | 'Deep Dive' | 'Scenario';

export type QuestionCategory =
  | 'Conceptual'
  | 'Coding'
  | 'System Design'
  | 'Debugging';

export interface PracticeEvaluation {
  rating: 'Strong' | 'Solid' | 'Developing';
  summary: string;
  strengths: string[];
  improvements: string[];
  refinedAnswer: string;
  evaluatedAt: string;
}

export interface InterviewQuestion {
  id: string;
  number: number;
  category: QuestionCategory;
  difficulty: 'Core' | 'Intermediate' | 'Advanced';
  estimatedMinutes: number;
  question: string;
  codeSnippet?: string;
  keyPoints: string[];
  modelAnswer: string;
  followUp: string;
  bookmarked?: boolean;
  userAnswer?: string;
  evaluation?: PracticeEvaluation;
}

export interface QuestionSet {
  id: string;
  topic: string;
  level: ExperienceLevel;
  focus: FocusMode;
  categories: QuestionCategory[];
  createdAt: string;
  summary: string;
  questions: InterviewQuestion[];
  emailedTo?: string[];
}

export interface EmailStatus {
  configured: boolean;
  provider: string;
  host: string;
  port: number;
  senderHint: string | null;
}

export interface EmailOptions {
  includeAnswers: boolean;
  includeKeyPoints: boolean;
  includeFollowUps: boolean;
  includePracticeWork: boolean;
}

export type AppView = 'generator' | 'practice' | 'history' | 'email';
