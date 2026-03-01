export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface Problem {
    titleSlug: string;
    title: string;
    difficulty: Difficulty;
    frontendId: string;
    url: string;
}

export interface UserProfile {
    username: string;
    realName: string;
    avatar: string;
    ranking: number;
    totalSolved: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
    totalEasy: number;
    totalMedium: number;
    totalHard: number;
}

export interface DailyPair {
    problems: [Problem, Problem];
    date: string; // YYYY-MM-DD
}

export interface RevisionStatus {
    [titleSlug: string]: 'pending' | 'revised';
}

export interface StreakDay {
    date: string; // YYYY-MM-DD
    revised: boolean;
}

export interface UserState {
    username: string;
    profile: UserProfile | null;
    problems: Problem[];
    shownSet: string[]; // titleSlugs already shown in past rounds
    todayPair: DailyPair | null;
    revisionStatus: RevisionStatus;
    streak: number;
    lastStreakDate: string; // YYYY-MM-DD of last completed revision
    totalRevised: number;
    streakHistory: StreakDay[];
    lastFetchDate: string; // YYYY-MM-DD when we last fetched from API
    diffMode: 'easy-medium' | 'medium-hard'; // preferred difficulty pairing
}
