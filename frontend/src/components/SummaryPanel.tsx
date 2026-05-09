"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, CheckCircle2, XCircle, HelpCircle, Tag, TrendingUp, AlertCircle, BookOpen } from "lucide-react";
import ReactMarkdown from "react-markdown";

interface Question {
  question: string;
  options: string[];
  topic: string;
  answer?: string;
  explanation?: string;
}

interface SummaryData {
  summary?: string;
  questions?: Question[];
}

interface SummaryPanelProps {
  data: SummaryData | null;
  documentId: string | null;
}

interface QuizFeedback {
  score: number;
  correct: number;
  total: number;
  results: {
    q_num: number;
    question: string;
    user_ans: string;
    correct_ans: string;
    is_correct: boolean;
    topic: string;
    explanation: string;
  }[];
  topic_map: Record<string, any>;
  strong_topics: string[];
  weak_topics: string[];
  ok_topics: string[];
  suggestions: string;
}

export default function SummaryPanel({ data, documentId }: SummaryPanelProps) {
  const [activeTab, setActiveTab] = useState<"summary" | "quiz">("summary");
  const [answers, setAnswers] = useState<Record<number, string>>({});
  
  // Feedback state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<QuizFeedback | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!data) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center" style={{ color: "var(--color-text-muted)" }}>
        <HelpCircle size={40} className="mb-4 opacity-40" />
        <p className="text-sm">Upload a document to view its summary and quiz here.</p>
      </div>
    );
  }

  const handleSelectOption = (qIndex: number, option: string) => {
    if (feedback || isSubmitting) return; // Disable changes after submission
    setAnswers((prev) => ({ ...prev, [qIndex]: option }));
  };

  const handleSubmitQuiz = async () => {
    if (!documentId || !data.questions) return;
    
    setIsSubmitting(true);
    setError(null);
    
    // Extract just the letters
    const userAnswersList = data.questions.map((q, i) => {
      const selected = answers[i] || "";
      return selected ? selected.split(')')[0].trim() : "X"; // Send "X" if unanswered
    });
    
    try {
      const res = await fetch("http://localhost:8000/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_id: documentId,
          user_answers: userAnswersList
        })
      });
      
      if (!res.ok) {
        throw new Error("Failed to evaluate quiz.");
      }
      
      const result = await res.json();
      setFeedback(result);
    } catch (err: any) {
      setError(err.message || "An error occurred submitting the quiz.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const getOptionStyle = (qIndex: number, option: string) => {
    const isSelected = answers[qIndex] === option;
    
    // Before submission
    if (!feedback) {
      return {
        background: isSelected ? "var(--color-accent-subtle)" : "var(--color-surface)",
        border: isSelected ? "1px solid var(--color-accent)" : "1px solid var(--color-border)",
        cursor: "pointer",
        color: "var(--color-text-primary)"
      };
    }
    
    // After submission
    const result = feedback.results[qIndex];
    if (!result) return { opacity: 0.5 };
    
    const optionLetter = option.split(')')[0].trim().toUpperCase();
    const isCorrectChoice = optionLetter === result.correct_ans;
    
    if (isCorrectChoice) {
      return {
        background: "rgba(34, 197, 94, 0.12)",
        border: "1px solid rgba(34, 197, 94, 0.5)",
        cursor: "default",
      };
    }
    
    if (isSelected && !isCorrectChoice) {
      return {
        background: "rgba(239, 68, 68, 0.12)",
        border: "1px solid rgba(239, 68, 68, 0.5)",
        cursor: "default",
      };
    }
    
    return {
      background: "var(--color-surface)",
      border: "1px solid var(--color-border)",
      cursor: "default",
      opacity: 0.5,
    };
  };

  const tabs = [
    { id: "summary" as const, label: "Summary", icon: FileText },
    { id: "quiz" as const, label: "Quiz", icon: CheckCircle2 },
  ];

  const allQuestionsAnswered = data.questions && Object.keys(answers).length === data.questions.length;

  return (
    <div className="h-full flex flex-col overflow-hidden" style={{ background: "var(--color-surface)" }}>
      {/* Tab Navigation */}
      <div className="flex" style={{ borderBottom: "1px solid var(--color-border)" }}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex-1 py-3.5 px-2 flex items-center justify-center gap-2 text-sm font-medium transition-colors relative"
            style={{
              color: activeTab === tab.id ? "var(--color-text-primary)" : "var(--color-text-muted)",
            }}
          >
            <tab.icon size={15} />
            <span>{tab.label}</span>
            {activeTab === tab.id && (
              <motion.div
                layoutId="activeTabContext"
                className="absolute bottom-0 left-0 right-0 h-0.5"
                style={{ background: "var(--color-accent)" }}
              />
            )}
          </button>
        ))}
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-5">
        <AnimatePresence mode="wait">
          {activeTab === "summary" && (
            <motion.div
              key="summary"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="prose prose-invert prose-chat prose-sm max-w-none"
            >
              <ReactMarkdown>{data.summary || "No summary available."}</ReactMarkdown>
            </motion.div>
          )}

          {activeTab === "quiz" && !feedback && (
            <motion.div
              key="quiz"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-5 pb-20"
            >
              {data.questions && data.questions.length > 0 ? (
                <>
                  {data.questions.map((q, i) => (
                    <div
                      key={i}
                      className="rounded-xl p-5 space-y-3"
                      style={{
                        background: "var(--color-bg)",
                        border: "1px solid var(--color-border)",
                        opacity: isSubmitting ? 0.6 : 1,
                        pointerEvents: isSubmitting ? "none" : "auto"
                      }}
                    >
                      {/* Topic Badge */}
                      {q.topic && (
                        <div className="flex items-center gap-1.5 mb-2">
                          <Tag size={11} style={{ color: "var(--color-accent)" }} />
                          <span className="text-[11px] font-medium uppercase tracking-wider" style={{ color: "var(--color-accent)" }}>
                            {q.topic}
                          </span>
                        </div>
                      )}

                      {/* Question */}
                      <p className="text-sm font-medium leading-relaxed" style={{ color: "var(--color-text-primary)" }}>
                        {i + 1}. {q.question}
                      </p>

                      {/* Options */}
                      <div className="space-y-2">
                        {q.options.map((opt, j) => (
                          <div
                            key={j}
                            onClick={() => handleSelectOption(i, opt)}
                            className="flex items-start gap-3 p-3 rounded-lg text-sm transition-all duration-150"
                            style={getOptionStyle(i, opt)}
                          >
                            <div
                              className="w-4 h-4 rounded-full flex-shrink-0 mt-0.5 flex items-center justify-center"
                              style={{
                                border: answers[i] === opt ? "none" : "1.5px solid var(--color-text-muted)",
                                background: answers[i] === opt ? "var(--color-accent)" : "transparent",
                              }}
                            >
                              {answers[i] === opt && (
                                <div className="w-1.5 h-1.5 rounded-full bg-white" />
                              )}
                            </div>
                            <span style={{ color: "var(--color-text-primary)" }}>{opt}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                  
                  {error && (
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 font-medium text-sm flex gap-2">
                      <AlertCircle size={18}/> {error}
                    </div>
                  )}

                  {/* Submit Button Area */}
                  <div className="sticky bottom-0 pt-4 bg-gradient-to-t from-[var(--color-surface)] to-transparent text-center">
                    <button
                      disabled={!allQuestionsAnswered || isSubmitting}
                      onClick={handleSubmitQuiz}
                      className="w-full py-3 px-4 rounded-xl font-medium text-white shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      style={{ background: "var(--color-accent)" }}
                    >
                      {isSubmitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Evaluating answers...
                        </>
                      ) : (
                        <>Check Answers & Get Feedback</>
                      )}
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center p-12 text-sm gap-3" style={{ color: "var(--color-text-muted)" }}>
                  <XCircle size={32} className="opacity-40" />
                  <p>No quiz questions generated.</p>
                </div>
              )}
            </motion.div>
          )}

          {/* Feedback View */}
          {activeTab === "quiz" && feedback && (
            <motion.div
              key="feedback"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              {/* Score Header */}
              <div 
                className="p-6 rounded-2xl flex flex-col items-center justify-center text-center space-y-2 relative overflow-hidden"
                style={{
                  background: "var(--color-bg)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <div className="text-[10px] uppercase tracking-widest font-semibold" style={{ color: "var(--color-text-muted)" }}>
                  Your Score
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-5xl font-bold" style={{ color: feedback.score >= 70 ? "var(--color-success)" : "var(--color-accent)" }}>
                    {Math.round(feedback.score)}%
                  </span>
                </div>
                <div className="text-sm font-medium" style={{ color: "var(--color-text-secondary)" }}>
                  {feedback.correct} correct out of {feedback.total} questions
                </div>
              </div>

              {/* Topic Performance */}
              {(feedback.strong_topics.length > 0 || feedback.weak_topics.length > 0) && (
                <div className="grid grid-cols-2 gap-3">
                  {feedback.strong_topics.length > 0 && (
                    <div className="p-4 rounded-xl space-y-2" style={{ background: "var(--color-bg)", border: "1px solid rgba(34, 197, 94, 0.2)" }}>
                      <div className="flex items-center gap-2 text-xs font-semibold text-green-500 uppercase tracking-widest mb-3">
                        <TrendingUp size={14} /> Strong Topics
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {feedback.strong_topics.map(t => (
                          <span key={t} className="px-2 py-1 bg-green-500/10 text-green-400 border border-green-500/20 rounded-md text-xs font-medium">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {feedback.weak_topics.length > 0 && (
                    <div className="p-4 rounded-xl space-y-2" style={{ background: "var(--color-bg)", border: "1px solid rgba(239, 68, 68, 0.2)" }}>
                      <div className="flex items-center gap-2 text-xs font-semibold text-red-500 uppercase tracking-widest mb-3">
                        <TrendingUp size={14} className="rotate-180" /> Needs Work
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {feedback.weak_topics.map(t => (
                          <span key={t} className="px-2 py-1 bg-red-500/10 text-red-400 border border-red-500/20 rounded-md text-xs font-medium">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* AI Study Suggestions */}
              {feedback.suggestions && (
                <div className="p-5 rounded-xl space-y-3" style={{ background: "var(--color-bg)", border: "1px solid var(--color-border)" }}>
                  <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--color-accent)" }}>
                    <BookOpen size={16} /> AI Study Coach
                  </div>
                  <div className="prose prose-invert prose-sm max-w-none text-[13px] leading-relaxed" style={{ color: "var(--color-text-secondary)" }}>
                    <ReactMarkdown>{feedback.suggestions}</ReactMarkdown>
                  </div>
                </div>
              )}

              {/* Question Review List */}
              <div className="space-y-3 pt-4 border-t" style={{ borderColor: "var(--color-border)" }}>
                <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--color-text)" }}>Review Answers</h3>
                {feedback.results.map((res, i) => (
                  <div key={i} className="p-4 rounded-xl space-y-2 text-sm" style={{ background: "var(--color-bg)", border: "1px solid var(--color-border)" }}>
                    <div className="flex items-start gap-2 justify-between">
                      <p className="font-medium" style={{ color: "var(--color-text)" }}>{res.q_num}. {res.question}</p>
                      {res.is_correct ? 
                        <CheckCircle2 className="text-green-500 shrink-0" size={18} /> : 
                        <XCircle className="text-red-500 shrink-0" size={18} />
                      }
                    </div>
                    
                    {!res.is_correct && (
                      <div className="p-2.5 rounded-lg bg-red-500/5 text-red-400/90 text-[13px] font-medium border border-red-500/10">
                        You answered: {res.user_ans} <br/>
                        Correct answer: {res.correct_ans}
                      </div>
                    )}
                    
                    {res.explanation && (
                      <div className="text-[13px] mt-2 opacity-80 pl-2 border-l-2" style={{ borderColor: "var(--color-border)", color: "var(--color-text-muted)"}}>
                        {res.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Retake Button */}
              <button
                onClick={() => {
                  setFeedback(null);
                  setAnswers({});
                }}
                className="w-full py-3 rounded-xl font-medium text-sm transition-all"
                style={{ background: "var(--color-surface-raised)", border: "1px solid var(--color-border)", color: "var(--color-text-primary)" }}
              >
                Retake Quiz
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
