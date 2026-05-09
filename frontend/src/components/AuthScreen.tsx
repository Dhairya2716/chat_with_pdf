"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { Sparkles, Loader2, Eye, EyeOff, ArrowRight, User, Lock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";

const API_URL = "http://localhost:8000/api";

// ─── Mini Particle Canvas (same style as landing) ────────────────────────────
function ParticleBg() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let id: number;
    let W = (canvas.width = window.innerWidth);
    let H = (canvas.height = window.innerHeight);
    const onResize = () => { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; };
    window.addEventListener("resize", onResize);
    type P = { x: number; y: number; vx: number; vy: number; r: number; o: number };
    const pts: P[] = Array.from({ length: 55 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3,
      r: Math.random() * 1.4 + 0.3, o: Math.random() * 0.4 + 0.1,
    }));
    const DIST = 130;
    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
        if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
      }
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < DIST) {
            ctx.strokeStyle = `rgba(16,185,129,${(1 - d / DIST) * 0.1})`;
            ctx.lineWidth = 0.7;
            ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
          }
        }
      }
      for (const p of pts) {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(16,185,129,${p.o})`; ctx.fill();
      }
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(id); window.removeEventListener("resize", onResize); };
  }, []);
  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />;
}

// ─── Floating Input Field ────────────────────────────────────────────────────
function InputField({
  label, icon: Icon, type, value, onChange, placeholder, disabled,
}: {
  label: string; icon: React.ElementType; type: string; value: string;
  onChange: (v: string) => void; placeholder: string; disabled: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const actualType = type === "password" ? (showPw ? "text" : "password") : type;
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>
        {label}
      </label>
      <motion.div
        animate={{ borderColor: focused ? "rgba(16,185,129,0.6)" : "rgba(255,255,255,0.08)" }}
        className="relative flex items-center rounded-xl overflow-hidden transition-all"
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
      >
        <div className="pl-4 pr-2 flex-shrink-0" style={{ color: focused ? "#10b981" : "rgba(255,255,255,0.3)" }}>
          <Icon size={16} />
        </div>
        <input
          type={actualType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder}
          disabled={disabled}
          required
          className="flex-1 bg-transparent py-3.5 pr-4 text-sm outline-none disabled:opacity-40 placeholder:text-[rgba(255,255,255,0.2)]"
          style={{ color: "#ececec" }}
        />
        {type === "password" && (
          <button type="button" onClick={() => setShowPw(s => !s)}
            className="pr-4 flex-shrink-0 cursor-pointer" style={{ color: "rgba(255,255,255,0.3)" }}>
            {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        )}
        {/* Focus glow line */}
        <AnimatePresence>
          {focused && (
            <motion.div
              initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} exit={{ scaleX: 0 }}
              className="absolute bottom-0 left-0 right-0 h-[2px] origin-left"
              style={{ background: "linear-gradient(90deg, #10b981, #6366f1)" }}
            />
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export default function AuthScreen() {
  const { login } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [mouse, setMouse] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const m = (e: MouseEvent) => setMouse({ x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", m);
    return () => window.removeEventListener("mousemove", m);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setSuccessMsg(""); setLoading(true);
    try {
      if (isLogin) {
        const formData = new URLSearchParams();
        formData.append("username", username); formData.append("password", password);
        const res = await axios.post(`${API_URL}/auth/login`, formData, {
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
        });
        login(res.data.access_token, { username, role: res.data.role });
      } else {
        await axios.post(`${API_URL}/auth/signup`, { username, password });
        setSuccessMsg("Account created! Please log in.");
        setIsLogin(true); setUsername(""); setPassword("");
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || (isLogin ? "Invalid credentials" : "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="h-screen w-screen flex overflow-hidden"
      style={{ background: "#080808", color: "#ececec" }}
    >
      <ParticleBg />

      {/* Mouse spotlight */}
      <div className="absolute inset-0 pointer-events-none"
        style={{ background: `radial-gradient(circle 450px at ${mouse.x}px ${mouse.y}px, rgba(16,185,129,0.04), transparent)` }} />

      {/* Ambient orbs */}
      <motion.div className="absolute rounded-full pointer-events-none"
        style={{ width: 500, height: 500, left: "-10%", top: "20%", background: "#10b981", opacity: 0.08, filter: "blur(100px)" }}
        animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 8, repeat: Infinity }} />
      <motion.div className="absolute rounded-full pointer-events-none"
        style={{ width: 400, height: 400, right: "-5%", bottom: "10%", background: "#6366f1", opacity: 0.08, filter: "blur(100px)" }}
        animate={{ scale: [1, 1.25, 1] }} transition={{ duration: 10, repeat: Infinity, delay: 2 }} />

      {/* ── Left panel (branding) — hidden on mobile ── */}
      <div className="hidden lg:flex flex-col justify-between w-[52%] relative p-14 z-10">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #10b981, #6366f1)" }}>
            <Sparkles size={18} className="text-white" />
          </div>
          <span className="font-bold text-white text-xl tracking-tight">
            Jarvis<span style={{ color: "#10b981" }}>.ai</span>
          </span>
        </div>

        {/* Center hero text */}
        <div className="max-w-md">
          <motion.div
            initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, delay: 0.2 }}
          >
            <div className="text-5xl font-black leading-tight mb-5 text-white"
              style={{ fontFamily: "'Space Grotesk','Inter',sans-serif", letterSpacing: "-0.03em" }}>
              Intelligence<br />starts with<br />
              <span className="text-transparent bg-clip-text"
                style={{ backgroundImage: "linear-gradient(135deg, #10b981, #6366f1, #a855f7)" }}>
                your documents.
              </span>
            </div>
            <p className="text-base leading-relaxed" style={{ color: "rgba(255,255,255,0.38)" }}>
              Upload any PDF and unlock instant AI summaries, adaptive quizzes, study coaching, and
              a conversational AI that understands your content at depth.
            </p>
          </motion.div>

          {/* Feature pills */}
          <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
            className="flex flex-wrap gap-2 mt-8"
          >
            {["AI Summaries", "Smart Quizzes", "Document Chat", "Study Coach"].map(f => (
              <span key={f} className="px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)", color: "#10b981" }}>
                {f}
              </span>
            ))}
          </motion.div>
        </div>

        {/* Bottom quote */}
        <div className="text-xs" style={{ color: "rgba(255,255,255,0.2)" }}>
          Powered by LLaMA 3.3 70B · ChromaDB · FastAPI
        </div>
      </div>

      {/* ── Right panel (form) ── */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}
          className="w-full max-w-md"
        >
          {/* Card */}
          <div className="p-8 rounded-3xl relative overflow-hidden"
            style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", backdropFilter: "blur(24px)" }}>

            {/* Corner glow */}
            <div className="absolute -top-20 -right-20 w-52 h-52 rounded-full pointer-events-none"
              style={{ background: "radial-gradient(circle, rgba(16,185,129,0.12), transparent 70%)" }} />

            {/* Header */}
            <div className="relative z-10 mb-8">
              {/* Mobile logo */}
              <div className="flex items-center gap-2 mb-6 lg:hidden">
                <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                  style={{ background: "linear-gradient(135deg, #10b981, #6366f1)" }}>
                  <Sparkles size={14} className="text-white" />
                </div>
                <span className="font-bold text-white">Jarvis<span style={{ color: "#10b981" }}>.ai</span></span>
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={isLogin ? "login-h" : "signup-h"}
                  initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                  transition={{ duration: 0.25 }}>
                  <h2 className="text-2xl font-black text-white mb-1"
                    style={{ fontFamily: "'Space Grotesk','Inter',sans-serif", letterSpacing: "-0.02em" }}>
                    {isLogin ? "Welcome back" : "Create account"}
                  </h2>
                  <p className="text-sm" style={{ color: "rgba(255,255,255,0.38)" }}>
                    {isLogin ? "Sign in to your intelligence core" : "Start your AI document journey"}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Alerts */}
            <AnimatePresence>
              {(error || successMsg) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                  className="mb-5 px-4 py-3 rounded-xl text-sm font-medium border"
                  style={{
                    background: successMsg ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)",
                    borderColor: successMsg ? "rgba(16,185,129,0.25)" : "rgba(239,68,68,0.25)",
                    color: successMsg ? "#10b981" : "#ef4444",
                  }}>
                  {successMsg || error}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
              <InputField label="Username" icon={User} type="text" value={username}
                onChange={setUsername} placeholder="Enter your username" disabled={loading} />
              <InputField label="Password" icon={Lock} type="password" value={password}
                onChange={setPassword} placeholder="••••••••" disabled={loading} />

              <motion.button
                type="submit" disabled={loading}
                whileHover={!loading ? { scale: 1.02, boxShadow: "0 0 30px rgba(16,185,129,0.4)" } : {}}
                whileTap={!loading ? { scale: 0.98 } : {}}
                className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2.5 mt-2 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                style={{ background: "linear-gradient(135deg, #10b981, #059669)", boxShadow: "0 0 20px rgba(16,185,129,0.25)" }}
              >
                {loading
                  ? <><Loader2 size={18} className="animate-spin" /> {isLogin ? "Signing in..." : "Creating..."}</>
                  : <>{isLogin ? "Enter System" : "Create Account"} <ArrowRight size={16} /></>
                }
              </motion.button>
            </form>

            {/* Toggle mode */}
            <div className="mt-6 text-center text-sm relative z-10" style={{ color: "rgba(255,255,255,0.35)" }}>
              {isLogin ? "New here?" : "Already have an account?"}{" "}
              <button type="button" onClick={() => { setIsLogin(l => !l); setError(""); setSuccessMsg(""); }}
                className="font-semibold cursor-pointer hover:opacity-80 transition-opacity"
                style={{ color: "#10b981" }}>
                {isLogin ? "Create account" : "Sign in"}
              </button>
            </div>
          </div>

          {/* Back to landing */}
          <div className="text-center mt-5">
            <a href="/landing" className="text-xs hover:text-white transition-colors"
              style={{ color: "rgba(255,255,255,0.25)" }}>
              ← Back to home
            </a>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
