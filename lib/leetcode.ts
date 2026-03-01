import { Problem, UserProfile } from './types';

// ── Proxy routes (avoids browser CORS on LeetCode / alfa-leetcode-api) ──────
const PROFILE_API = '/api/lc-profile';
const SOLVED_API = '/api/lc-solved';

// Direct LeetCode GraphQL – used server-side fallback only (from route handlers)
const LC_GRAPHQL = 'https://leetcode.com/graphql/';

// ─────────────────────────────────────────────────────────────────────────────

export async function fetchUserProfile(username: string): Promise<UserProfile> {
    const res = await fetch(PROFILE_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username }),
    });

    if (!res.ok) throw new Error('Failed to fetch LeetCode profile');
    const data = await res.json();
    const user = data?.data?.matchedUser;
    if (!user) throw new Error(`User "${username}" not found`);

    const submissionNums: { difficulty: string; count: number }[] =
        user.submitStatsGlobal?.acSubmissionNum ?? [];
    const allCounts: { difficulty: string; count: number }[] =
        data?.data?.allQuestionsCount ?? [];

    const getCount = (arr: { difficulty: string; count: number }[], diff: string) =>
        arr.find((x) => x.difficulty === diff)?.count ?? 0;

    return {
        username: user.username,
        realName: user.profile?.realName ?? username,
        avatar: user.profile?.userAvatar ?? '',
        ranking: user.profile?.ranking ?? 0,
        totalSolved: getCount(submissionNums, 'All'),
        easySolved: getCount(submissionNums, 'Easy'),
        mediumSolved: getCount(submissionNums, 'Medium'),
        hardSolved: getCount(submissionNums, 'Hard'),
        totalEasy: getCount(allCounts, 'Easy'),
        totalMedium: getCount(allCounts, 'Medium'),
        totalHard: getCount(allCounts, 'Hard'),
    };
}

export async function fetchSolvedProblems(username: string): Promise<Problem[]> {
    // Try the alfa-leetcode-api proxy first (full solved list)
    try {
        const res = await fetch(SOLVED_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username }),
        });
        if (res.ok) {
            const data: { solvedProblems?: SolvedProblemRaw[] | null } = await res.json();
            if (data?.solvedProblems) {
                return data.solvedProblems.map((p) => ({
                    titleSlug: p.titleSlug,
                    title: p.title,
                    difficulty: normalizeDiff(p.difficulty),
                    frontendId: String(p.questionFrontendId ?? p.questionId ?? ''),
                    url: `https://leetcode.com/problems/${p.titleSlug}/`,
                }));
            }
        }
    } catch {
        // fall through to GraphQL fallback
    }

    // Fallback: recent AC submissions via the profile proxy (last 100)
    return fetchSolvedProblemsViaGraphQL(username);
}

interface SolvedProblemRaw {
    titleSlug: string;
    title: string;
    difficulty: string;
    questionFrontendId?: number | string;
    questionId?: number | string;
}

const AC_SUBMISSIONS_QUERY = `
query userRecentAcSubmissions($username: String!, $limit: Int!) {
  recentAcSubmissionList(username: $username, limit: $limit) {
    titleSlug
    title
  }
}
`;

async function fetchSolvedProblemsViaGraphQL(username: string): Promise<Problem[]> {
    // Uses the same lc-profile proxy to avoid CORS — sends a different query body
    const res = await fetch(PROFILE_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // We send the raw GraphQL body via a special key the route handler will forward
        body: JSON.stringify({
            _rawGraphQL: true,
            query: AC_SUBMISSIONS_QUERY,
            variables: { username, limit: 100 },
        }),
    });

    if (!res.ok) throw new Error('LeetCode GraphQL unavailable');
    const data = await res.json();
    const submissions: { titleSlug: string; title: string }[] =
        data?.data?.recentAcSubmissionList ?? [];

    const seen = new Set<string>();
    const unique: Problem[] = [];
    for (const s of submissions) {
        if (!seen.has(s.titleSlug)) {
            seen.add(s.titleSlug);
            unique.push({
                titleSlug: s.titleSlug,
                title: s.title,
                difficulty: 'Medium',
                frontendId: '',
                url: `https://leetcode.com/problems/${s.titleSlug}/`,
            });
        }
    }
    return unique;
}

function normalizeDiff(d: string): 'Easy' | 'Medium' | 'Hard' {
    const lower = d?.toLowerCase() ?? '';
    if (lower === 'easy') return 'Easy';
    if (lower === 'hard') return 'Hard';
    return 'Medium';
}
