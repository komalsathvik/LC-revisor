import { NextRequest, NextResponse } from 'next/server';

const LC_GRAPHQL = 'https://leetcode.com/graphql/';

const PROFILE_QUERY = `
query getUserProfile($username: String!) {
  matchedUser(username: $username) {
    username
    profile {
      realName
      userAvatar
      ranking
    }
    submitStatsGlobal {
      acSubmissionNum {
        difficulty
        count
      }
    }
  }
  allQuestionsCount {
    difficulty
    count
  }
}
`;

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();

        // If caller passes a raw GraphQL body (e.g. for the submissions fallback)
        let graphqlBody: string;
        if (body._rawGraphQL) {
            const { _rawGraphQL: _, ...rest } = body;
            graphqlBody = JSON.stringify(rest);
        } else {
            const { username } = body;
            if (!username) {
                return NextResponse.json({ error: 'username required' }, { status: 400 });
            }
            graphqlBody = JSON.stringify({ query: PROFILE_QUERY, variables: { username } });
        }

        const res = await fetch(LC_GRAPHQL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Referer': 'https://leetcode.com',
                'User-Agent': 'Mozilla/5.0',
            },
            body: graphqlBody,
        });

        if (!res.ok) {
            return NextResponse.json({ error: 'LeetCode API error' }, { status: res.status });
        }

        const data = await res.json();
        return NextResponse.json(data);
    } catch (err) {
        console.error('[lc-profile]', err);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
