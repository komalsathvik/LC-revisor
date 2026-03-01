'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { fetchUserProfile, fetchSolvedProblems } from '@/lib/leetcode';
import {
  loadUserState,
  saveUserState,
  saveCurrentUsername,
  loadCurrentUsername,
  createInitialState,
  syncNewProblems,
  getTodayString,
} from '@/lib/storage';
import { UserState } from '@/lib/types';
import { assignDailyPair, shouldRefreshPair } from '@/lib/scheduler';

export default function Home() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState<'idle' | 'profile' | 'problems'>('idle');

  // Auto-redirect if already logged in
  useEffect(() => {
    const existing = loadCurrentUsername();
    if (existing) router.replace('/dashboard');
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) return;

    const trimmed = username.trim();
    setLoading(true);
    setError('');

    try {
      setPhase('profile');
      const profile = await fetchUserProfile(trimmed);

      setPhase('problems');
      const freshProblems = await fetchSolvedProblems(trimmed);

      if (freshProblems.length < 2) {
        setError('You need at least 2 solved problems to use this app. Go solve some problems first! 😄');
        setLoading(false);
        setPhase('idle');
        return;
      }

      // Load or create user state
      let state = loadUserState(trimmed) ?? createInitialState(trimmed);
      state = { ...state, profile } as UserState;

      // Sync new problems (merged in without resetting cycle)
      state = syncNewProblems(state, freshProblems);
      state.lastFetchDate = getTodayString();

      // Assign daily pair if needed
      if (shouldRefreshPair(state)) {
        state = assignDailyPair(state);
      }

      saveUserState(state);
      saveCurrentUsername(trimmed);
      router.push('/dashboard');
    } catch (err) {
      console.error(err);
      setError('Could not fetch your LeetCode profile. Check the username and try again.');
      setPhase('idle');
    } finally {
      setLoading(false);
    }
  };

  const phaseLabel = {
    idle: '',
    profile: 'Fetching profile…',
    problems: 'Loading your solved problems…',
  }[phase];

  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
      }}
    >
      <div className="slide-up" style={{ width: '100%', maxWidth: '440px' }}>
        {/* Logo / Brand */}
        <div style={{ textAlign: 'center', marginBottom: '48px' }}>
          <div style={{ fontSize: '48px', marginBottom: '16px' }}>🚀</div>
          <h1
            className="gradient-text"
            style={{ fontSize: '36px', fontWeight: 800, letterSpacing: '-0.02em', marginBottom: '12px' }}
          >
            LC Revise
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '16px', lineHeight: 1.6 }}>
            Your daily LeetCode revision companion.
            <br />
            2 questions a day. No repeats. Build your streak.
          </p>
        </div>

        {/* Feature chips */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            flexWrap: 'wrap',
            justifyContent: 'center',
            marginBottom: '40px',
          }}
        >
          {[
            { icon: '🔄', label: 'Auto-refresh' },
            { icon: '🔥', label: 'Streak tracking' },
            { icon: '🚫', label: 'No repeats' },
            { icon: '⏰', label: 'Daily reset' },
          ].map((f) => (
            <span
              key={f.label}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '20px',
                padding: '6px 14px',
                fontSize: '13px',
                color: 'var(--text-secondary)',
              }}
            >
              {f.icon} {f.label}
            </span>
          ))}
        </div>

        {/* Form */}
        <div className="glass-card" style={{ padding: '32px' }}>
          <form onSubmit={handleSubmit}>
            <label
              htmlFor="username"
              style={{
                display: 'block',
                fontSize: '14px',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                marginBottom: '10px',
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
              }}
            >
              LeetCode Username
            </label>

            <div style={{ position: 'relative', marginBottom: '20px' }}>
              <span
                style={{
                  position: 'absolute',
                  left: '14px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                  fontSize: '15px',
                  pointerEvents: 'none',
                }}
              >
                @
              </span>
              <input
                id="username"
                className="input-field"
                type="text"
                placeholder="your_leetcode_username"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError('');
                }}
                disabled={loading}
                autoComplete="off"
                style={{ paddingLeft: '32px' }}
              />
            </div>

            {error && (
              <div
                style={{
                  background: 'rgba(239, 71, 67, 0.1)',
                  border: '1px solid rgba(239, 71, 67, 0.25)',
                  borderRadius: '10px',
                  padding: '12px 14px',
                  fontSize: '14px',
                  color: '#ef4743',
                  marginBottom: '16px',
                  lineHeight: 1.5,
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn-primary"
              disabled={loading || !username.trim()}
              style={{ width: '100%', justifyContent: 'center', padding: '14px' }}
            >
              {loading ? (
                <>
                  <div className="spinner" style={{ width: '18px', height: '18px' }} />
                  {phaseLabel}
                </>
              ) : (
                <>
                  <span>🎯</span>
                  Start Revising
                </>
              )}
            </button>
          </form>
        </div>

        {/* How it works */}
        <div style={{ marginTop: '40px' }}>
          <p
            style={{
              textAlign: 'center',
              fontSize: '13px',
              color: 'var(--text-muted)',
              marginBottom: '20px',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
            }}
          >
            How it works
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[
              { n: '1', t: 'Enter your username', d: 'We fetch all your solved LeetCode problems' },
              { n: '2', t: 'Get 2 daily problems', d: 'Balanced mix of Easy/Medium and Medium/Hard' },
              { n: '3', t: 'Mark as revised', d: 'Track your progress and maintain your streak 🔥' },
            ].map((s) => (
              <div
                key={s.n}
                className="glass-card"
                style={{ padding: '16px 20px', display: 'flex', alignItems: 'flex-start', gap: '16px' }}
              >
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    background: 'var(--accent-grad)',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '14px',
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  {s.n}
                </div>
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '2px' }}>{s.t}</div>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>{s.d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
