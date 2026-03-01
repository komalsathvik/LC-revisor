import { NextRequest, NextResponse } from 'next/server';

const ALFA_API = 'https://alfa-leetcode-api.onrender.com';

export async function POST(req: NextRequest) {
    try {
        const { username } = await req.json();
        if (!username) {
            return NextResponse.json({ error: 'username required' }, { status: 400 });
        }

        const url = `${ALFA_API}/${encodeURIComponent(username)}/solvedProblems`;
        const res = await fetch(url, {
            signal: AbortSignal.timeout(20000),
            headers: { 'User-Agent': 'Mozilla/5.0' },
        });

        if (!res.ok) {
            // Alfa API can be slow/cold-starting — return empty so caller can fallback
            return NextResponse.json({ solvedProblems: null }, { status: 200 });
        }

        const data = await res.json();
        return NextResponse.json(data);
    } catch (err) {
        console.error('[lc-solved]', err);
        // Return empty rather than an error so client can gracefully fall back
        return NextResponse.json({ solvedProblems: null }, { status: 200 });
    }
}
