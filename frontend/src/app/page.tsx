"use client";

import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useRouter } from "next/navigation";
import DocumentUploader from "@/components/DocumentUploader";
import SummaryPanel from "@/components/SummaryPanel";
import ChatInterface from "@/components/ChatInterface";
import { useAuth } from "@/context/AuthContext";
import {
  PanelRightClose, PanelRightOpen, FileText, Brain, MessageSquare,
  Menu, X, Sparkles, LogOut, Globe, User, Shield, ChevronRight,
  Loader2,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// ─── Loading screen ────────────────────────────────────────────────────────────
function LoadingScreen() {
  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center gap-4"
      style={{ background: "#080808" }}>
      <motion.div
        animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
        className="w-10 h-10 rounded-xl flex items-center justify-center"
        style={{ background: "linear-gradient(135deg, #10b981, #6366f1)" }}>
        <Sparkles size={20} className="text-white" />
      </motion.div>
      <p className="text-sm" style={{ color: "rgba(255,255,255,0.3)" }}>Loading intelligence core…</p>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────────────────────
function EmptyState() {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center p-8 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col items-center max-w-md"
      >
        <motion.div
          animate={{ scale: [1, 1.08, 1], opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="w-20 h-20 rounded-3xl flex items-center justify-center mb-8 relative"
          style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)" }}
        >
          <Sparkles size={32} style={{ color: "#10b981" }} />
          <div className="absolute inset-0 rounded-3xl blur-2xl"
            style={{ background: "rgba(16,185,129,0.15)" }} />
        </motion.div>
        <h2 className="text-2xl font-black text-white mb-3"
          style={{ fontFamily: "'Space Grotesk','Inter',sans-serif", letterSpacing: "-0.02em" }}>
          Chat with your PDF
        </h2>
        <p className="text-sm leading-relaxed mb-10" style={{ color: "rgba(255,255,255,0.38)" }}>
          Select a document from the sidebar or upload a new one to unlock AI-powered summaries, quizzes, and chat.
        </p>
        <div className="grid grid-cols-3 gap-3 w-full">
          {[
            { icon: FileText,     label: "Auto Summary",  color: "#10b981" },
            { icon: Brain,        label: "Smart Quiz",    color: "#6366f1" },
            { icon: MessageSquare,label: "Document Chat", color: "#a855f7" },
          ].map(({ icon: Icon, label, color }) => (
            <div key={label}
              className="flex flex-col items-center gap-2 p-4 rounded-2xl text-center"
              style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ background: `${color}18` }}>
                <Icon size={16} style={{ color }} />
              </div>
              <span className="text-xs font-semibold text-white">{label}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}

// ─── Document Button ──────────────────────────────────────────────────────────
function DocButton({ doc, active, onClick }: { doc: any; active: boolean; onClick: () => void }) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ x: 3 }}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm group relative transition-colors"
      style={{
        background: active ? "rgba(16,185,129,0.1)" : "transparent",
        border: active ? "1px solid rgba(16,185,129,0.2)" : "1px solid transparent",
      }}
    >
      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: active ? "rgba(16,185,129,0.15)" : "rgba(255,255,255,0.05)" }}>
        <FileText size={13} style={{ color: active ? "#10b981" : "rgba(255,255,255,0.4)" }} />
      </div>
      <div className="flex-1 min-w-0 text-left">
        <div className="truncate text-[13px] font-medium"
          style={{ color: active ? "#ececec" : "rgba(255,255,255,0.7)" }}>
          {doc.filename}
        </div>
        <div className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.25)" }}>
          {doc.status === "completed" ? "Ready" : doc.status}
        </div>
      </div>
      {active && <ChevronRight size={13} style={{ color: "#10b981" }} />}
    </motion.button>
  );
}

// ─── Sidebar ──────────────────────────────────────────────────────────────────
function Sidebar({
  user, documents, docId, activeTab, isMobileOpen,
  onSelectDoc, onScanComplete, onTabChange, onClose, onLogout,
}: {
  user: any; documents: any[]; docId: string | null;
  activeTab: "docs" | "admin"; isMobileOpen: boolean;
  onSelectDoc: (id: string) => void; onScanComplete: (id: string, d: any) => void;
  onTabChange: (t: "docs" | "admin") => void; onClose: () => void; onLogout: () => void;
}) {
  const globalDocs = documents.filter(d => d.is_global);
  const myDocs = documents.filter(d => !d.is_global);

  return (
    <motion.aside
      initial={false}
      animate={{ x: isMobileOpen ? 0 : undefined }}
      className="fixed md:relative inset-y-0 left-0 z-50 flex flex-col h-full w-64 flex-shrink-0"
      style={{ background: "rgba(255,255,255,0.02)", borderRight: "1px solid rgba(255,255,255,0.06)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 h-14 flex-shrink-0"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #10b981, #6366f1)" }}>
            <Sparkles size={13} className="text-white" />
          </div>
          <span className="font-bold text-white text-base tracking-tight">
            Jarvis<span style={{ color: "#10b981" }}>.ai</span>
          </span>
        </div>
        <button onClick={onClose} className="md:hidden p-1.5 rounded-lg cursor-pointer"
          style={{ color: "rgba(255,255,255,0.4)" }}>
          <X size={16} />
        </button>
      </div>

      {/* Admin tab switcher */}
      {user?.role === "admin" && (
        <div className="px-3 pt-3 pb-1 flex gap-1.5">
          {(["docs", "admin"] as const).map(t => (
            <button key={t} onClick={() => onTabChange(t)}
              className="flex-1 py-1.5 text-xs font-semibold rounded-lg capitalize transition-all cursor-pointer"
              style={{
                background: activeTab === t ? "rgba(16,185,129,0.15)" : "transparent",
                color: activeTab === t ? "#10b981" : "rgba(255,255,255,0.35)",
                border: activeTab === t ? "1px solid rgba(16,185,129,0.25)" : "1px solid transparent",
              }}>
              {t === "docs" ? "Library" : "Admin"}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {activeTab === "admin" ? (
          <div>
            <div className="flex items-center gap-1.5 mb-3 px-1">
              <Shield size={11} style={{ color: "#10b981" }} />
              <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>
                Global Upload
              </span>
            </div>
            <DocumentUploader onScanComplete={onScanComplete} />
          </div>
        ) : (
          <>
            {/* Global Docs */}
            <div>
              <div className="flex items-center gap-1.5 mb-2 px-1">
                <Globe size={11} style={{ color: "rgba(255,255,255,0.3)" }} />
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.25)" }}>
                  Global Resources
                </span>
              </div>
              {globalDocs.length > 0 ? (
                <div className="space-y-0.5">
                  {globalDocs.map(doc => (
                    <DocButton key={doc.doc_id} doc={doc} active={docId === doc.doc_id}
                      onClick={() => onSelectDoc(doc.doc_id)} />
                  ))}
                </div>
              ) : (
                <p className="px-3 text-xs italic" style={{ color: "rgba(255,255,255,0.2)" }}>No global documents</p>
              )}
            </div>

            {/* My Docs */}
            <div>
              <div className="flex items-center gap-1.5 mb-2 px-1">
                <User size={11} style={{ color: "rgba(255,255,255,0.3)" }} />
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.25)" }}>
                  Your Documents
                </span>
              </div>
              {user?.role !== "admin" && (
                <div className="mb-2">
                  <DocumentUploader onScanComplete={onScanComplete} />
                </div>
              )}
              {myDocs.length > 0 ? (
                <div className="space-y-0.5">
                  {myDocs.map(doc => (
                    <DocButton key={doc.doc_id} doc={doc} active={docId === doc.doc_id}
                      onClick={() => onSelectDoc(doc.doc_id)} />
                  ))}
                </div>
              ) : (
                <p className="px-3 text-xs italic" style={{ color: "rgba(255,255,255,0.2)" }}>No private documents yet</p>
              )}
            </div>
          </>
        )}
      </div>

      {/* User footer */}
      <div className="px-3 pb-3 pt-2 flex-shrink-0" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        <div className="flex items-center gap-3 p-2.5 rounded-xl group"
          style={{ background: "rgba(255,255,255,0.03)" }}>
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-white text-sm font-black uppercase"
            style={{ background: "linear-gradient(135deg, #6366f1, #4f46e5)" }}>
            {user?.username?.charAt(0)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-white truncate">{user?.username}</div>
            <div className="text-[10px] uppercase font-bold tracking-widest" style={{ color: "#10b981" }}>{user?.role}</div>
          </div>
          <button onClick={onLogout} title="Logout"
            className="p-1.5 rounded-lg cursor-pointer hover:bg-red-500/10 transition-colors"
            style={{ color: "rgba(255,255,255,0.3)" }}>
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </motion.aside>
  );
}

// ─── Main Dashboard ─────────────────────────────────────────────────────────────
export default function Home() {
  const router = useRouter();
  const { user, loading, logout, token } = useAuth();
  const [docId, setDocId] = useState<string | null>(null);
  const [analysisData, setAnalysisData] = useState<any>(null);
  const [isContextOpen, setIsContextOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"docs" | "admin">("docs");
  const [documents, setDocuments] = useState<any[]>([]);

  const fetchDocuments = () => {
    if (user && token) {
      axios.get("http://localhost:8000/api/documents", { headers: { Authorization: `Bearer ${token}` } })
        .then(res => setDocuments(res.data))
        .catch(console.error);
    }
  };

  useEffect(() => { fetchDocuments(); }, [user, token]);

  const handleSelectDocument = async (id: string) => {
    setDocId(id);
    setIsMobileMenuOpen(false);
    try {
      const res = await axios.get(`http://localhost:8000/api/status/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setAnalysisData(res.data);
      if (res.data) setIsContextOpen(true);
    } catch (err) { console.error(err); }
  };

  const handleScanComplete = (id: string, data: any) => {
    setDocId(id); setAnalysisData(data);
    if (data) setIsContextOpen(true);
    setIsMobileMenuOpen(false);
    fetchDocuments();
  };

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user]);

  if (loading || !user) return <LoadingScreen />;

  return (
    <div className="flex h-screen w-screen overflow-hidden"
      style={{ background: "#080808", color: "#ececec" }}>

      {/* Mobile overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-40 md:hidden backdrop-blur-sm"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar — hidden on mobile unless opened */}
      <div className={`
        fixed inset-y-0 left-0 z-50 md:relative md:flex
        transition-transform duration-300 ease-in-out
        ${isMobileMenuOpen ? "translate-x-0 flex" : "-translate-x-full md:translate-x-0"}
      `}>
        <Sidebar
          user={user} documents={documents} docId={docId}
          activeTab={activeTab} isMobileOpen={isMobileMenuOpen}
          onSelectDoc={handleSelectDocument}
          onScanComplete={handleScanComplete}
          onTabChange={setActiveTab}
          onClose={() => setIsMobileMenuOpen(false)}
          onLogout={logout}
        />
      </div>

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0 relative overflow-hidden">
        {/* Topbar */}
        <header
          className="h-14 flex items-center justify-between px-4 flex-shrink-0"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", background: "rgba(8,8,8,0.8)", backdropFilter: "blur(12px)" }}
        >
          <div className="flex items-center gap-3">
            <button onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-1 rounded-lg cursor-pointer"
              style={{ color: "rgba(255,255,255,0.4)" }}>
              <Menu size={18} />
            </button>
            {docId ? (
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-md flex items-center justify-center"
                  style={{ background: "rgba(16,185,129,0.15)" }}>
                  <MessageSquare size={11} style={{ color: "#10b981" }} />
                </div>
                <span className="text-sm font-semibold" style={{ color: "rgba(255,255,255,0.7)" }}>
                  Document Chat
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Sparkles size={14} style={{ color: "#10b981" }} />
                <span className="text-sm font-semibold hidden sm:inline" style={{ color: "rgba(255,255,255,0.5)" }}>
                  Jarvis Intelligence Core
                </span>
              </div>
            )}
          </div>

          {docId && (
            <motion.button
              whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}
              onClick={() => setIsContextOpen(o => !o)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
              style={{
                background: isContextOpen ? "rgba(16,185,129,0.12)" : "rgba(255,255,255,0.04)",
                border: isContextOpen ? "1px solid rgba(16,185,129,0.25)" : "1px solid rgba(255,255,255,0.07)",
                color: isContextOpen ? "#10b981" : "rgba(255,255,255,0.4)",
              }}
            >
              {isContextOpen ? <PanelRightClose size={15} /> : <PanelRightOpen size={15} />}
              <span className="hidden sm:inline">{isContextOpen ? "Close" : "Summary & Quiz"}</span>
            </motion.button>
          )}
        </header>

        {/* Body */}
        <div className="flex-1 flex min-w-0 overflow-hidden relative">
          {/* Chat / Empty state */}
          <div className="flex-1 min-w-0 h-full relative">
            {docId ? <ChatInterface documentId={docId} /> : <EmptyState />}
          </div>

          {/* Context panel */}
          <AnimatePresence>
            {isContextOpen && docId && (
              <motion.div
                key="context-panel"
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 380, opacity: 1 }}
                exit={{ width: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: "easeInOut" }}
                className="h-full flex-shrink-0 overflow-hidden absolute right-0 top-0 bottom-0 z-20 md:relative"
                style={{
                  borderLeft: "1px solid rgba(255,255,255,0.06)",
                  background: "rgba(255,255,255,0.02)",
                }}
              >
                {/* Mobile close */}
                <button
                  className="absolute top-3 right-3 z-30 md:hidden p-2 rounded-xl cursor-pointer"
                  style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)" }}
                  onClick={() => setIsContextOpen(false)}
                >
                  <X size={14} />
                </button>
                <SummaryPanel data={analysisData} documentId={docId} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
