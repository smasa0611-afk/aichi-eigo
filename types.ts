
export interface WordCard {
  id: string;
  word: string;
  meaning: string;
  pronunciation: string;
  exampleSentence: string;
  exampleMeaning: string;
  category: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface TestResult {
  score: number;
  total: number;
  date: string;
  timestamp: number;
  category: string;
}

export interface UserProfile {
  id: string;
  nickname: string;
  city: string; // 市町村
  points: number;
  totalPoints: number;
  loginDays: number;
  lastLoginDate: string;
  unlockedRewards: string[];
}

export interface Reward {
  id: string;
  name: string;
  cost: number;
  emoji: string;
  description: string;
}

export type AppState = 'LOGIN' | 'HOME' | 'LEARN' | 'QUIZ' | 'REVIEW' | 'TEST' | 'RANKING' | 'SHOP';

export type StudyMode = 'EN_TO_JP' | 'JP_TO_EN' | 'EXAMPLE_FILL';
