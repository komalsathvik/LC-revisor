import { UserState, Problem, DailyPair, Difficulty } from './types';
import {
    getPendingPool,
    addToShownSet,
    getTodayString,
    resetCycle,
    checkAndBreakStreak,
} from './storage';

/**
 * Returns true if we need to refresh the daily pair (new day or never assigned).
 */
export function shouldRefreshPair(state: UserState): boolean {
    if (!state.todayPair) return true;
    const today = getTodayString();
    return state.todayPair.date !== today;
}

/**
 * Picks 2 problems from the pending pool:
 *  - Tries 1 Easy/Medium + 1 Medium/Hard for variety
 *  - Falls back to any 2 if not enough variety
 * Also handles the cycle reset when the pool runs out.
 */
export function assignDailyPair(state: UserState): UserState {
    let workingState = checkAndBreakStreak(state);
    let pool = getPendingPool(workingState);

    // If pool is almost empty (< 2), reset the cycle and start over
    if (pool.length < 2) {
        workingState = { ...resetCycle(workingState), problems: workingState.problems };
        pool = [...workingState.problems];
    }

    // Still not enough (user has fewer than 2 solved problems)
    if (pool.length < 2) {
        return workingState;
    }

    const today = getTodayString();
    const selected = selectTwoProblems(pool, workingState.diffMode ?? 'easy-medium');
    const pair: DailyPair = { problems: [selected[0], selected[1]], date: today };

    // Mark selected as shown
    const slugs = selected.map((p) => p.titleSlug);
    workingState = addToShownSet(workingState, slugs);

    // Reset revision status for the new pair
    const newRevisionStatus = { ...workingState.revisionStatus };
    for (const slug of slugs) {
        newRevisionStatus[slug] = 'pending';
    }

    return {
        ...workingState,
        todayPair: pair,
        revisionStatus: newRevisionStatus,
    };
}

function selectTwoProblems(pool: Problem[], diffMode: 'easy-medium' | 'medium-hard' = 'easy-medium'): [Problem, Problem] {
    const easy = pool.filter((p) => p.difficulty === 'Easy');
    const medium = pool.filter((p) => p.difficulty === 'Medium');
    const hard = pool.filter((p) => p.difficulty === 'Hard');

    let first: Problem | null = null;
    let second: Problem | null = null;

    if (diffMode === 'easy-medium') {
        // Strategy: 1 Easy/Medium + 1 Medium (prefer variety within the easier tier)
        const easyMedium = [...easy, ...medium];
        const mediumOnly = medium.length > 0 ? medium : easy;
        if (easyMedium.length >= 1) first = pickRandom(easyMedium);
        if (first && mediumOnly.length >= 1) {
            const remaining = mediumOnly.filter((p) => p.titleSlug !== first!.titleSlug);
            second = remaining.length > 0 ? pickRandom(remaining) : null;
        }
    } else {
        // Strategy: 1 Medium/Hard + 1 Hard (prefer harder tier)
        const mediumHard = [...medium, ...hard];
        const hardPrefer = hard.length > 0 ? hard : medium;
        if (mediumHard.length >= 1) first = pickRandom(mediumHard);
        if (first && hardPrefer.length >= 1) {
            const remaining = hardPrefer.filter((p) => p.titleSlug !== first!.titleSlug);
            second = remaining.length > 0 ? pickRandom(remaining) : null;
        }
    }

    // Fallback: pick any 2 different from pool
    if (!first || !second) {
        const shuffled = shuffle([...pool]);
        first = shuffled[0];
        second = shuffled[1];
    }

    return [first, second];
}

function pickRandom<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

export function getDifficultyColor(diff: Difficulty): string {
    switch (diff) {
        case 'Easy':
            return '#00b8a3';
        case 'Medium':
            return '#ffc01e';
        case 'Hard':
            return '#ef4743';
    }
}

export function getSecondsUntilMidnight(): number {
    const now = new Date();
    const midnight = new Date();
    midnight.setHours(24, 0, 0, 0);
    return Math.floor((midnight.getTime() - now.getTime()) / 1000);
}

export function formatCountdown(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
