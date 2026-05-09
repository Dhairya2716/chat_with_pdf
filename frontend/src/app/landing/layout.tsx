import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Jarvis.ai — Intelligent PDF Analysis',
  description: 'Upload any PDF and unlock AI-powered summaries, knowledge quizzes, and a conversational AI to chat with your documents.',
};

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ height: 'auto', overflow: 'auto' }}>
      {children}
    </div>
  );
}
