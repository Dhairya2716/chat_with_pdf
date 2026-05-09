"use client";

import { useState, useRef, useEffect } from "react";
import axios from "axios";
import { Send, User, Bot, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface ChatInterfaceProps {
  documentId: string | null;
}

export default function ChatInterface({ documentId }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Hello! I've analyzed your document. Ask me anything about it — I can summarize sections, explain concepts, or answer specific questions." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  const sendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!input.trim() || loading || !documentId) return;

    const userQuery = input.trim();
    setMessages((prev) => [...prev, { role: "user", content: userQuery }]);
    setInput("");
    setLoading(true);

    try {
      const { data } = await axios.post("http://localhost:8000/api/chat", {
        document_id: documentId,
        question: userQuery,
      });
      setMessages((prev) => [...prev, { role: "assistant", content: data.answer }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "I encountered an error connecting to the server. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full relative" style={{ background: "var(--color-bg)" }}>
      {/* Messages */}
      <div className="flex-1 overflow-y-auto w-full pb-40">
        <AnimatePresence mode="popLayout">
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`w-full py-6 flex justify-center ${
                msg.role === "assistant" ? "bg-[var(--color-surface)]" : ""
              }`}
              style={{
                borderBottom: "1px solid var(--color-border)",
              }}
            >
              <div className="flex gap-4 w-full max-w-3xl px-6">
                {/* Avatar */}
                <div
                  className="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-white"
                  style={{
                    background:
                      msg.role === "user"
                        ? "linear-gradient(135deg, #6366f1, #4f46e5)"
                        : "linear-gradient(135deg, #10b981, #059669)",
                  }}
                >
                  {msg.role === "user" ? <User size={18} /> : <Bot size={18} />}
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0 pt-0.5">
                  <div className="text-xs font-semibold mb-1.5" style={{ color: "var(--color-text-secondary)" }}>
                    {msg.role === "user" ? "You" : "Assistant"}
                  </div>
                  {msg.role === "assistant" ? (
                    <div className="prose prose-invert prose-chat prose-sm max-w-none leading-7 text-[15px]">
                      <ReactMarkdown>{msg.content}</ReactMarkdown>
                    </div>
                  ) : (
                    <p className="text-[15px] leading-7" style={{ color: "var(--color-text)" }}>
                      {msg.content}
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          ))}

          {/* Loading indicator */}
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="w-full py-6 flex justify-center"
              style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-border)" }}
            >
              <div className="flex gap-4 w-full max-w-3xl px-6">
                <div
                  className="flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-white"
                  style={{ background: "linear-gradient(135deg, #10b981, #059669)" }}
                >
                  <Bot size={18} />
                </div>
                <div className="flex-1 pt-2 flex items-center gap-1.5">
                  {[0, 1, 2].map((dot) => (
                    <div
                      key={dot}
                      className="w-2 h-2 rounded-full"
                      style={{
                        background: "var(--color-text-muted)",
                        animation: `pulse-dot 1.4s ease-in-out ${dot * 0.2}s infinite`,
                      }}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div
        className="absolute bottom-0 left-0 w-full pt-8 pb-6"
        style={{
          background: `linear-gradient(to top, var(--color-bg) 60%, transparent)`,
        }}
      >
        <div className="max-w-3xl mx-auto px-6 w-full">
          <form onSubmit={sendMessage} className="relative">
            <div
              className="rounded-xl overflow-hidden transition-all duration-200"
              style={{
                border: "1px solid var(--color-border)",
                background: "var(--color-surface)",
              }}
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={documentId ? "Ask anything about your document..." : "Upload a document to start..."}
                disabled={!documentId || loading}
                className="w-full bg-transparent border-0 pl-4 pr-14 py-4 text-[15px] outline-none placeholder:text-[var(--color-text-muted)] disabled:opacity-40"
                style={{ color: "var(--color-text)" }}
              />
              <button
                disabled={!documentId || loading || !input.trim()}
                type="submit"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 rounded-lg text-white transition-all duration-200 disabled:opacity-30"
                style={{
                  background: !input.trim() ? "var(--color-text-muted)" : "var(--color-accent)",
                }}
              >
                {loading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Send size={18} />
                )}
              </button>
            </div>
          </form>
          <p className="text-center text-xs mt-3" style={{ color: "var(--color-text-muted)" }}>
            AI may produce inaccurate information. Verify important facts.
          </p>
        </div>
      </div>
    </div>
  );
}