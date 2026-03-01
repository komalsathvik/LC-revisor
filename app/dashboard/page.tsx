'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
    loadUserState,
    saveUserState,
    loadCurrentUsername,
    saveCurrentUsername,
    syncNewProblems,
    markProblemRevised,
    getTodayString,
} from '@/lib/storage';
import { assignDailyPair, shouldRefreshPair, getSecondsUntilMidnight, formatCountdown, getDifficultyColor } from '@/lib/scheduler';
import { fetchUserProfile, fetchSolvedProblems } from '@/lib/leetcode';
import { UserState, Problem } from '@/lib/types';
import Link from 'next/link';

export default function Dashboard() {
    const router = useRouter();
    const [state, setState] = useState<UserState | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [countdown, setCountdown] = useState(getSecondsUntilMidnight());
    const [confetti, setConfetti] = useState<{ id: number; x: number; color: string }[]>([]);
    const [justRevised, setJustRevised] = useState<Set<string>>(new Set());

    // Load state on mount
    useEffect(() => {
        const username = loadCurrentUsername();
        if (!username) {
            router.replace('/');
            return;
        }
        let s = loadUserState(username);
        if (!s) {
            router.replace('/');
            return;
        }
        // Refresh pair if new day
        if (shouldRefreshPair(s)) {
            s = assignDailyPair(s);
            saveUserState(s);
        }
        setState(s);
    }, [router]);

    // Midnight polling: check every 60 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            if (!state) return;
            if (shouldRefreshPair(state)) {
                const fresh = assignDailyPair(state);
                saveUserState(fresh);
                setState(fresh);
            }
        }, 60_000);
        return () => clearInterval(interval);
    }, [state]);

    // Countdown timer
    useEffect(() => {
        const timer = setInterval(() => setCountdown(getSecondsUntilMidnight()), 1000);
        return () => clearInterval(timer);
    }, []);

    const handleMarkRevised = (titleSlug: string) => {
        if (!state) return;
        const updated = markProblemRevised(state, titleSlug);
        saveUserState(updated);
        setState(updated);
        setJustRevised((prev) => new Set([...prev, titleSlug]));

        // Confetti burst
        const colors = ['#7c3aed', '#2563eb', '#00b8a3', '#ffc01e', '#ef4743'];
        const particles = Array.from({ length: 12 }, (_, i) => ({
            id: Date.now() + i,
            x: 30 + Math.random() * 40,
            color: colors[Math.floor(Math.random() * colors.length)],
        }));
        setConfetti(particles);
        setTimeout(() => setConfetti([]), 1000);
    };

    const handleDiffModeToggle = () => {
        if (!state) return;
        const newMode = state.diffMode === 'easy-medium' ? 'medium-hard' : 'easy-medium';
        const updated = { ...state, diffMode: newMode } as UserState;
        saveUserState(updated);
        setState(updated);
    };

    const handleRefresh = async () => {
        if (!state?.username || refreshing) return;
        setRefreshing(true);
        try {
            const [profile, freshProblems] = await Promise.all([
                fetchUserProfile(state.username),
                fetchSolvedProblems(state.username),
            ]);
            let updated = { ...state, profile, lastFetchDate: getTodayString() } as UserState;
            updated = syncNewProblems(updated, freshProblems);
            if (shouldRefreshPair(updated)) {
                updated = assignDailyPair(updated);
            }
            saveUserState(updated);
            setState(updated);
        } catch (e) {
            console.error(e);
        } finally {
            setRefreshing(false);
        }
    };

    const handleLogout = () => {
        saveCurrentUsername('');
        router.replace('/');
    };

    if (!state) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div className="spinner" style={{ width: '40px', height: '40px' }} />
            </div>
        );
    }

    const { profile, todayPair, revisionStatus, streak, totalRevised, problems, shownSet } = state;
    const pendingCount = problems.length - shownSet.length;
    const progressPct = problems.length > 0 ? Math.round((shownSet.length / problems.length) * 100) : 0;

    const bothRevised =
        todayPair?.problems.every((p) => revisionStatus[p.titleSlug] === 'revised') ?? false;

    return (
        <div style={{ minHeight: '100vh', padding: '0 24px 60px' }}>
            {/* Confetti */}
            {confetti.map((p) => (
                <div
                    key={p.id}
                    className="confetti-particle"
                    style={{
                        left: `${p.x}%`,
                        top: '40%',
                        background: p.color,
                        position: 'fixed',
                        zIndex: 50,
                    }}
                />
            ))}

            {/* Navigation */}
            <nav
                style={{
                    maxWidth: '860px',
                    margin: '0 auto',
                    padding: '24px 0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '24px' }}>🚀</span>
                    <span
                        className="gradient-text"
                        style={{ fontWeight: 800, fontSize: '20px', letterSpacing: '-0.01em' }}
                    >
                        LC Revise
                    </span>
                </div>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                    <Link href="/history" className="nav-link">
                        📋 History
                    </Link>
                    <button className="btn-secondary" onClick={handleLogout} style={{ fontSize: '13px', padding: '8px 16px' }}>
                        Switch User
                    </button>
                </div>
            </nav>

            <div style={{ maxWidth: '860px', margin: '0 auto' }}>
                {/* Hero header */}
                <div className="slide-up" style={{ marginBottom: '32px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                            {profile?.avatar && (
                                <img
                                    src={profile.avatar}
                                    alt={profile.username}
                                    style={{ width: '52px', height: '52px', borderRadius: '50%', border: '2px solid rgba(124,58,237,0.4)' }}
                                />
                            )}
                            <div>
                                <h1 style={{ fontSize: '22px', fontWeight: 700, marginBottom: '4px' }}>
                                    Hey, <span className="gradient-text">{profile?.realName || state.username}</span> 👋
                                </h1>
                                <p style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                                    @{state.username} · Rank #{profile?.ranking?.toLocaleString() ?? '—'}
                                </p>
                            </div>
                        </div>

                        {/* Streak */}
                        <div
                            className="glass-card"
                            style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', gap: '12px' }}
                        >
                            <span className="flame-icon" style={{ fontSize: '28px' }}>🔥</span>
                            <div>
                                <div style={{ fontSize: '28px', fontWeight: 800, lineHeight: 1 }}>{streak}</div>
                                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>day streak</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats row */}
                <div
                    className="slide-up"
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', marginBottom: '32px' }}
                >
                    <StatCard icon="✅" label="Total Solved" value={profile?.totalSolved ?? 0} />
                    <StatCard icon="🟢" label="Easy" value={profile?.easySolved ?? 0} sub={`/ ${profile?.totalEasy ?? 0}`} color="var(--easy)" />
                    <StatCard icon="🟡" label="Medium" value={profile?.mediumSolved ?? 0} sub={`/ ${profile?.totalMedium ?? 0}`} color="var(--medium)" />
                    <StatCard icon="🔴" label="Hard" value={profile?.hardSolved ?? 0} sub={`/ ${profile?.totalHard ?? 0}`} color="var(--hard)" />
                    <StatCard icon="📝" label="Revised Total" value={totalRevised} />
                </div>

                {/* Progress bar */}
                <div className="glass-card slide-up" style={{ padding: '20px 24px', marginBottom: '32px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <span style={{ fontSize: '14px', fontWeight: 600 }}>Revision Cycle Progress</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            {/* Difficulty mode toggle */}
                            <div
                                style={{
                                    display: 'inline-flex',
                                    background: 'rgba(255,255,255,0.05)',
                                    border: '1px solid rgba(255,255,255,0.08)',
                                    borderRadius: '20px',
                                    padding: '3px',
                                    gap: '2px',
                                    cursor: 'pointer',
                                }}
                                title="Toggle difficulty pairing preference"
                            >
                                {(['easy-medium', 'medium-hard'] as const).map((mode) => (
                                    <button
                                        key={mode}
                                        onClick={handleDiffModeToggle}
                                        style={{
                                            background: state.diffMode === mode ? 'var(--accent-grad)' : 'transparent',
                                            border: 'none',
                                            borderRadius: '17px',
                                            padding: '4px 10px',
                                            fontSize: '11px',
                                            fontWeight: 600,
                                            color: state.diffMode === mode ? '#fff' : 'var(--text-muted)',
                                            cursor: 'pointer',
                                            transition: 'all 0.2s',
                                            whiteSpace: 'nowrap',
                                        }}
                                    >
                                        {mode === 'easy-medium' ? '🟢 Easy+Med' : '🔴 Med+Hard'}
                                    </button>
                                ))}
                            </div>
                            <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                                {shownSet.length} / {problems.length} shown
                                {pendingCount <= 0 && ' · 🎉 All done! Cycle will reset.'}
                            </span>
                        </div>
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.06)', borderRadius: '8px', height: '8px', overflow: 'hidden' }}>
                        <div
                            style={{
                                height: '100%',
                                width: `${progressPct}%`,
                                background: 'var(--accent-grad)',
                                borderRadius: '8px',
                                transition: 'width 0.5s ease',
                            }}
                        />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px' }}>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                            {pendingCount > 0 ? `${pendingCount} questions left in this cycle` : 'Starting fresh next refresh!'}
                        </span>
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{progressPct}%</span>
                    </div>
                </div>

                {/* Today's pair */}
                <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h2 style={{ fontSize: '18px', fontWeight: 700 }}>
                        📅 Today&apos;s Questions
                    </h2>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                            ⏱ Next in{' '}
                            <span style={{ color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                                {formatCountdown(countdown)}
                            </span>
                        </span>
                        <button
                            className="btn-secondary"
                            onClick={handleRefresh}
                            disabled={refreshing}
                            style={{ fontSize: '13px', padding: '8px 14px' }}
                        >
                            {refreshing ? <span className="spinner" style={{ width: '14px', height: '14px' }} /> : '🔄 Sync'}
                        </button>
                    </div>
                </div>

                {todayPair ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px', marginBottom: '40px' }}>
                        {todayPair.problems.map((problem, i) => (
                            <QuestionCard
                                key={problem.titleSlug}
                                problem={problem}
                                index={i}
                                isRevised={revisionStatus[problem.titleSlug] === 'revised'}
                                justRevised={justRevised.has(problem.titleSlug)}
                                onMarkRevised={() => handleMarkRevised(problem.titleSlug)}
                            />
                        ))}
                    </div>
                ) : (
                    <div
                        className="glass-card"
                        style={{ padding: '48px', textAlign: 'center', marginBottom: '40px' }}
                    >
                        <div style={{ fontSize: '40px', marginBottom: '12px' }}>😕</div>
                        <p style={{ color: 'var(--text-secondary)' }}>No problems assigned yet. Click Sync to load your questions.</p>
                    </div>
                )}

                {bothRevised && (
                    <div
                        className="glass-card slide-up"
                        style={{
                            padding: '24px',
                            marginBottom: '32px',
                            textAlign: 'center',
                            borderColor: 'rgba(0,184,163,0.3)',
                            background: 'rgba(0,184,163,0.05)',
                        }}
                    >
                        <div style={{ fontSize: '32px', marginBottom: '8px' }}>🎉</div>
                        <p style={{ fontWeight: 600, fontSize: '16px', color: 'var(--easy)' }}>
                            Both questions revised! Your streak keeps going 🔥
                        </p>
                        <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
                            Come back tomorrow for 2 new problems!
                        </p>
                    </div>
                )}

                {/* Streak calendar */}
                <StreakCalendar history={state.streakHistory} />
            </div>
        </div>
    );
}

function StatCard({ icon, label, value, sub, color }: { icon: string; label: string; value: number; sub?: string; color?: string }) {
    return (
        <div className="glass-card" style={{ padding: '20px', textAlign: 'center' }}>
            <div style={{ fontSize: '20px', marginBottom: '8px' }}>{icon}</div>
            <div style={{ fontSize: '26px', fontWeight: 800, color: color ?? 'var(--text-primary)', lineHeight: 1 }}>
                {value.toLocaleString()}
                {sub && <span style={{ fontSize: '14px', fontWeight: 400, color: 'var(--text-muted)' }}>{sub}</span>}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>{label}</div>
        </div>
    );
}

function QuestionCard({
    problem,
    index,
    isRevised,
    justRevised,
    onMarkRevised,
}: {
    problem: Problem;
    index: number;
    isRevised: boolean;
    justRevised: boolean;
    onMarkRevised: () => void;
}) {
    const diffColor = getDifficultyColor(problem.difficulty);
    const diffClass = {
        Easy: 'badge-easy',
        Medium: 'badge-medium',
        Hard: 'badge-hard',
    }[problem.difficulty];

    return (
        <div
            className={`glass-card glass-card-hover slide-up`}
            style={{
                padding: '24px',
                animationDelay: `${index * 0.1}s`,
                borderColor: isRevised ? 'rgba(0,184,163,0.3)' : undefined,
                background: isRevised ? 'rgba(0,184,163,0.04)' : undefined,
                position: 'relative',
                overflow: 'hidden',
            }}
        >
            {/* Shimmer overlay – pointer-events:none so buttons/links underneath remain clickable */}
            {!isRevised && <div className="shimmer" style={{ position: 'absolute', inset: 0, borderRadius: '16px', pointerEvents: 'none' }} />}

            {/* Difficulty stripe */}
            <div
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    right: 0,
                    height: '3px',
                    background: diffColor,
                    borderRadius: '16px 16px 0 0',
                }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px', paddingTop: '4px' }}>
                <span className={`badge ${diffClass}`}>{problem.difficulty}</span>
                {problem.frontendId && (
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>#{problem.frontendId}</span>
                )}
            </div>

            <h3 style={{ fontSize: '17px', fontWeight: 700, marginBottom: '8px', lineHeight: 1.4 }}>
                {problem.title}
            </h3>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '16px' }}>
                <a
                    href={problem.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary"
                    style={{ fontSize: '13px', padding: '8px 14px', textDecoration: 'none' }}
                >
                    🔗 Open on LeetCode
                </a>

                {!isRevised ? (
                    <button
                        className="btn-primary"
                        onClick={onMarkRevised}
                        style={{ fontSize: '13px', padding: '8px 16px' }}
                    >
                        ✓ Mark Revised
                    </button>
                ) : (
                    <div
                        className={justRevised ? 'check-pop' : ''}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: 'rgba(0,184,163,0.15)',
                            border: '1px solid rgba(0,184,163,0.3)',
                            borderRadius: '10px',
                            padding: '8px 16px',
                            fontSize: '13px',
                            fontWeight: 600,
                            color: 'var(--easy)',
                        }}
                    >
                        ✅ Revised!
                    </div>
                )}
            </div>
        </div>
    );
}

function StreakCalendar({ history }: { history: { date: string; revised: boolean }[] }) {
    const today = getTodayString();
    const days: { date: string; revised: boolean; isToday: boolean }[] = [];

    for (let i = 29; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const dateStr = d.toISOString().split('T')[0];
        const h = history.find((x) => x.date === dateStr);
        days.push({ date: dateStr, revised: h?.revised ?? false, isToday: dateStr === today });
    }

    return (
        <div className="glass-card" style={{ padding: '24px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '16px' }}>📆 30-Day Revision Heatmap</h3>
            <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                {days.map((d) => (
                    <div
                        key={d.date}
                        className="heat-cell tooltip-wrapper"
                        style={{
                            background: d.revised
                                ? 'var(--accent-purple)'
                                : d.isToday
                                    ? 'rgba(124,58,237,0.25)'
                                    : 'rgba(255,255,255,0.05)',
                            border: d.isToday ? '1px solid rgba(124,58,237,0.5)' : '1px solid transparent',
                        }}
                    >
                        <div className="tooltip-box">
                            {d.date}
                            {d.revised ? ' · ✅ Revised' : d.isToday ? ' · Today' : ' · No revision'}
                        </div>
                    </div>
                ))}
            </div>
            <div style={{ display: 'flex', gap: '16px', marginTop: '12px', alignItems: 'center' }}>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'rgba(255,255,255,0.05)' }} />
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>No revision</span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '2px', background: 'var(--accent-purple)' }} />
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Revised</span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '2px', border: '1px solid rgba(124,58,237,0.5)' }} />
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Today</span>
                </div>
            </div>
        </div>
    );
}
