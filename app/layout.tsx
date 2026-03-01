import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LC Revise — LeetCode Daily Revision Scheduler',
  description:
    'Revise your solved LeetCode problems daily. 2 questions per day, streak tracking, no repeats.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* Animated background orbs */}
        <div className="orb orb-1" style={{ position: 'fixed', zIndex: 0 }} />
        <div className="orb orb-2" style={{ position: 'fixed', zIndex: 0 }} />
        <div className="orb orb-3" style={{ position: 'fixed', zIndex: 0 }} />
        <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
      </body>
    </html>
  );
}
