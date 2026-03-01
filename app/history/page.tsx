'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { loadUserState, loadCurrentUsername, resetCycle, saveUserState } from '@/lib/storage';
import { UserState, Problem } from '@/lib/types';

export default function HistoryPage() {
    const router = useRouter();
    const [state, setState] = useState<UserState | null>(null);
    const [showResetConfirm, setShowResetConfirm] = useState(false);

    useEffect(() => {
        const username = loadCurrentUsername();
        if (!username) { router.replace('/'); return; }
        const s = loadUserState(username);
        if (!s) { router.replace('/'); return; }
        setState(s);
    }, [router]);

    const handleReset = () => {
        if (!state) return;
        const fresh = resetCycle(state);
        saveUserState(fresh);
        setState(fresh);
        setShowResetConfirm(false);
    };

    if (!state) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="spinner" style={{ width: '40px', height: '40px' }} />
            </div>
        );
    }

    // Show the shownSet as a list, grouped by difficulty
    const shownProblems = state.problems.filter((p) => state.shownSet.includes(p.titleSlug));
    const pendingProblems = state.problems.filter((p) => !state.shownSet.includes(p.titleSlug));

    const diffOrder = { Easy: 0, Medium: 1, Hard: 2 };
    const sorted = [...shownProblems].sort((a, b) => diffOrder[a.difficulty] - diffOrder[b.difficulty]);

    return (
        <div style={{ minHeight: '100vh', padding: '0 24px 80px' }}>
            {/* Nav */}
            <nav style={{ maxWidth: '860px', margin: '0 auto', padding: '24px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '24px' }}>🚀</span>
                    <span className="gradient-text" style={{ fontWeight: 800, fontSize: '20px' }}>LC Revise</span>
                </div>
                <Link href="/dashboard" className="btn-secondary" style={{ textDecoration: 'none', fontSize: '13px', padding: '8px 16px', display: 'inline-block' }}>
                    ← Dashboard
                </Link>
            </nav>

            <div style={{ maxWidth: '860px', margin: '0 auto' }} className="slide-up">
                <div style={{ marginBottom: '32px', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px' }}>
                    <div>
                        <h1 style={{ fontSize: '26px', fontWeight: 800, marginBottom: '6px' }}>📋 Revision History</h1>
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                            {state.shownSet.length} of {state.problems.length} problems shown in this cycle
                        </p>
                    </div>
                    <button
                        className="btn-secondary"
                        onClick={() => setShowResetConfirm(true)}
                        style={{ borderColor: 'rgba(239,71,67,0.3)', color: '#ef4743' }}
                    >
                        🔄 Reset Cycle
                    </button>
                </div>

                {/* Reset confirm dialog */}
                {showResetConfirm && (
                    <div
                        className="glass-card"
                        style={{
                            padding: '24px',
                            marginBottom: '24px',
                            borderColor: 'rgba(239,71,67,0.3)',
                            background: 'rgba(239,71,67,0.05)',
                        }}
                    >
                        <p style={{ fontWeight: 600, marginBottom: '8px' }}>⚠️ Reset the revision cycle?</p>
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '16px' }}>
                            This will clear all shown problems and start fresh. Your streak is <strong>not</strong> affected.
                        </p>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button className="btn-primary" onClick={handleReset} style={{ background: 'linear-gradient(135deg,#ef4743,#c53030)' }}>
                                Yes, Reset
                            </button>
                            <button className="btn-secondary" onClick={() => setShowResetConfirm(false)}>Cancel</button>
                        </div>
                    </div>
                )}

                {/* Pending problems */}
                {pendingProblems.length > 0 && (
                    <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
                        <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: 'var(--easy)' }}>
                            🟢 Pending in this Cycle ({pendingProblems.length})
                        </h2>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {pendingProblems.map((p) => (
                                <ProblemChip key={p.titleSlug} problem={p} />
                            ))}
                        </div>
                    </div>
                )}

                {/* Already shown */}
                <div className="glass-card" style={{ padding: '24px' }}>
                    <h2 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: 'var(--text-secondary)' }}>
                        ✅ Already Shown ({sorted.length})
                    </h2>
                    {sorted.length === 0 ? (
                        <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>No problems shown yet in this cycle.</p>
                    ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {sorted.map((p) => (
                                <ProblemChip key={p.titleSlug} problem={p} dimmed />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function ProblemChip({ problem, dimmed }: { problem: Problem; dimmed?: boolean }) {
    const diffClass = { Easy: 'badge-easy', Medium: 'badge-medium', Hard: 'badge-hard' }[problem.difficulty];
    return (
        <a
            href={problem.url}
            target="_blank"
            rel="noopener noreferrer"
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '10px',
                padding: '8px 12px',
                fontSize: '13px',
                fontWeight: 500,
                color: dimmed ? 'var(--text-muted)' : 'var(--text-primary)',
                textDecoration: 'none',
                transition: 'all 0.2s',
                opacity: dimmed ? 0.7 : 1,
            }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = '1'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = dimmed ? '0.7' : '1'; }}
        >
            <span className={`badge ${diffClass}`} style={{ padding: '2px 6px', fontSize: '11px' }}>
                {problem.difficulty[0]}
            </span>
            {problem.frontendId && <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>#{problem.frontendId}</span>}
            {problem.title}
        </a>
    );
}
