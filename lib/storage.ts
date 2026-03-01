import { UserState, Problem, DailyPair, StreakDay } from './types';

const STORAGE_PREFIX = 'lc_revision_';

export function getStorageKey(username: string) {
    return `${STORAGE_PREFIX}${username.toLowerCase()}`;
}

export function loadUserState(username: string): UserState | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(getStorageKey(username));
        if (!raw) return null;
        return JSON.parse(raw) as UserState;
    } catch {
        return null;
    }
}

export function saveUserState(state: UserState): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(getStorageKey(state.username), JSON.stringify(state));
}

export function loadCurrentUsername(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(`${STORAGE_PREFIX}current_user`);
}

export function saveCurrentUsername(username: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(`${STORAGE_PREFIX}current_user`, username);
}

export function clearUserState(username: string): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(getStorageKey(username));
}

export function createInitialState(username: string): UserState {
    return {
        username,
        profile: null,
        problems: [],
        shownSet: [],
        todayPair: null,
        revisionStatus: {},
        streak: 0,
        lastStreakDate: '',
        totalRevised: 0,
        streakHistory: [],
        lastFetchDate: '',
        diffMode: 'easy-medium',
    };
}

/**
 * Merge newly fetched problems into existing state without breaking the shown set.
 * New problems get added to the *pending* pool automatically.
 */
export function syncNewProblems(state: UserState, freshProblems: Problem[]): UserState {
    const existingSlugs = new Set(state.problems.map((p) => p.titleSlug));
    const newOnes = freshProblems.filter((p) => !existingSlugs.has(p.titleSlug));

    return {
        ...state,
        problems: [...state.problems, ...newOnes],
        // Don't touch shownSet/todayPair — new problems will naturally appear in future rounds
    };
}

/**
 * Reset the shown set so all problems can be shown again from scratch.
 */
export function resetCycle(state: UserState): UserState {
    return {
        ...state,
        shownSet: [],
        todayPair: null,
        revisionStatus: {},
    };
}

export function getTodayString(): string {
    const now = new Date();
    return now.toISOString().split('T')[0]; // YYYY-MM-DD
}

export function getPendingPool(state: UserState): Problem[] {
    const shownSet = new Set(state.shownSet);
    return state.problems.filter((p) => !shownSet.has(p.titleSlug));
}

export function addToShownSet(state: UserState, slugs: string[]): UserState {
    const newShown = Array.from(new Set([...state.shownSet, ...slugs]));
    return { ...state, shownSet: newShown };
}

export function updateStreakHistory(state: UserState, date: string, revised: boolean): UserState {
    const existing = state.streakHistory.filter((d) => d.date !== date);
    const entry: StreakDay = { date, revised };
    return { ...state, streakHistory: [...existing, entry].slice(-90) }; // keep last 90 days
}

export function markProblemRevised(state: UserState, titleSlug: string): UserState {
    // Don't double-count if already revised
    const alreadyRevised = state.revisionStatus[titleSlug] === 'revised';
    const newStatus = { ...state.revisionStatus, [titleSlug]: 'revised' as const };

    // Increment totalRevised immediately per-problem (not just when both are done)
    let newState: UserState = {
        ...state,
        revisionStatus: newStatus,
        totalRevised: alreadyRevised ? state.totalRevised : state.totalRevised + 1,
    };

    // Check if both today's pair are revised → update streak
    const pair = state.todayPair?.problems;
    if (pair) {
        const bothRevised = pair.every((p) => newStatus[p.titleSlug] === 'revised');
        if (bothRevised) {
            const today = getTodayString();
            const yesterday = getPreviousDay(today);
            const isConsecutive = state.lastStreakDate === yesterday || state.lastStreakDate === today;

            const newStreak = isConsecutive ? (state.lastStreakDate === today ? state.streak : state.streak + 1) : 1;
            newState = {
                ...newState,
                streak: newStreak,
                lastStreakDate: today,
            };
            newState = updateStreakHistory(newState, today, true);
        }
    }

    return newState;
}

function getPreviousDay(dateStr: string): string {
    const d = new Date(dateStr);
    d.setDate(d.getDate() - 1);
    return d.toISOString().split('T')[0];
}

export function checkAndBreakStreak(state: UserState): UserState {
    if (!state.lastStreakDate) return state;
    const today = getTodayString();
    const yesterday = getPreviousDay(today);

    // If lastStreakDate is neither today nor yesterday, streak broke
    if (state.lastStreakDate !== today && state.lastStreakDate !== yesterday) {
        return { ...state, streak: 0 };
    }
    return state;
}
