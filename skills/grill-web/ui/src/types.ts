export interface QuestionOption {
  id: string;
  label: string;
  description: string;
  recommended: boolean;
}

export interface Question {
  id: string;
  title: string;
  body: string;
  recommendation: string;
  multi: boolean;
  placeholder: string;
  options: QuestionOption[];
}

export interface RoundData {
  round: number;
  heading: string;
  subtitle: string;
  questions: Question[];
  createdAt: string;
}

export interface FormattedAnswer {
  id: string;
  title: string;
  selectedIds: string[];
  selectedLabels: string[];
  text: string;
}

export interface HistoryRecord {
  round: number;
  questions: Question[];
  answers: FormattedAnswer[];
  submittedAt: string;
}

export interface DecisionRecord {
  round: number;
  questionId: string;
  title: string;
  answer: string;
  note: string;
}

export interface SummaryDecision {
  title?: string;
  decision?: string;
  answer?: string;
  rationale?: string;
  note?: string;
}

export interface SummaryData {
  heading: string;
  overview: string;
  decisions: SummaryDecision[];
  openItems: string[];
  confirmLabel: string;
  reviseLabel: string;
  createdAt: string;
}

export type ServerPhase = "waiting" | "round" | "thinking" | "summary" | "complete";

export interface ServerState {
  sessionId: string;
  title: string;
  phase: ServerPhase;
  statusMessage: string;
  currentRound: RoundData | null;
  summary: SummaryData | null;
  history: HistoryRecord[];
  decisions: DecisionRecord[];
  drafts?: DraftMap;
  activeIndex?: number;
  reviseText?: string;
  draftUpdatedAt?: number;
  roundCounter: number;
  updatedAt: string;
}

export interface QuestionDraft {
  selected: string[];
  text: string;
}

export type DraftMap = Record<string, QuestionDraft>;
export type ThemeMode = "dark" | "light";
