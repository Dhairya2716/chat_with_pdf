"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform, useInView } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  Sparkles, FileText, Brain, MessageSquare, Zap, Shield, ArrowRight,
  ChevronDown, Upload, Play, Star, CheckCircle, Cpu, Database,
  TrendingUp, Lock,
} from "lucide-react";

// ─── Particle Canvas ──────────────────────────────────────────────────────────
function ParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let W = (canvas.width = window.innerWidth);
    let H = (canvas.height = window.innerHeight);

    const onResize = () => {
      W = canvas.width = window.innerWidth;
      H = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    type P = { x: number; y: number; vx: number; vy: number; r: number; o: number };
    const N = 90;
    const pts: P[] = Array.from({ length: N }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      r: Math.random() * 1.6 + 0.4,
      o: Math.random() * 0.5 + 0.15,
    }));

    const LINK_DIST = 140;

    const tick = () => {
      ctx.clearRect(0, 0, W, H);
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
        if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
      }
      for (let i = 0; i < N; i++) {
        for (let j = i + 1; j < N; j++) {
          const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < LINK_DIST) {
            const a = (1 - d / LINK_DIST) * 0.12;
            ctx.strokeStyle = `rgba(16,185,129,${a})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          }
        }
      }
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(16,185,129,${p.o})`;
        ctx.fill();
      }
      animId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
}

// ─── Typewriter ───────────────────────────────────────────────────────────────
function Typewriter({ words }: { words: string[] }) {
  const [idx, setIdx] = useState(0);
  const [text, setText] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const current = words[idx];
    const speed = deleting ? 40 : 80;
    const timeout = setTimeout(() => {
      if (!deleting && text === current) {
        setTimeout(() => setDeleting(true), 1800);
        return;
      }
      if (deleting && text === "") {
        setDeleting(false);
        setIdx((i) => (i + 1) % words.length);
        return;
      }
      setText((t) => (deleting ? t.slice(0, -1) : current.slice(0, t.length + 1)));
    }, speed);
    return () => clearTimeout(timeout);
  }, [text, deleting, idx, words]);

  return (
    <span
      className="text-transparent bg-clip-text"
      style={{ backgroundImage: "linear-gradient(135deg, #10b981, #6366f1, #a855f7)" }}
    >
      {text}
      <span className="animate-pulse">|</span>
    </span>
  );
}

// ─── Glow Orb ─────────────────────────────────────────────────────────────────
function GlowOrb({ color, size, x, y, delay }: { color: string; size: number; x: string; y: string; delay: number }) {
  return (
    <motion.div
      className="absolute rounded-full pointer-events-none"
      style={{ width: size, height: size, left: x, top: y, background: color, opacity: 0.15, filter: "blur(100px)" }}
      animate={{ scale: [1, 1.25, 1], opacity: [0.12, 0.22, 0.12] }}
      transition={{ duration: 6 + delay, repeat: Infinity, ease: "easeInOut", delay }}
    />
  );
}

// ─── Reveal Section Wrapper ───────────────────────────────────────────────────
function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.65, ease: "easeOut", delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// ─── Data ─────────────────────────────────────────────────────────────────────
const features = [
  { icon: FileText,     title: "Instant Summary",        desc: "AI reads and structures complex PDFs into clear, scannable summaries in seconds.",               color: "#10b981", tag: "NLP" },
  { icon: Brain,        title: "Smart Quizzes",           desc: "Auto-generated MCQs from document content with AI-powered scoring and topic breakdown.",         color: "#6366f1", tag: "AI" },
  { icon: MessageSquare,title: "Document Chat",           desc: "Talk to any PDF like a colleague. Ask technical questions, get precise citation-aware answers.",  color: "#a855f7", tag: "LLM" },
  { icon: TrendingUp,   title: "Performance Analytics",   desc: "Topic-level quiz breakdown + personalized study coaching from an AI study coach.",              color: "#f59e0b", tag: "Analytics" },
  { icon: Shield,       title: "Role-based Access",       desc: "Admins upload global resources; users manage private docs. JWT-protected endpoints.",           color: "#ef4444", tag: "Security" },
  { icon: Zap,          title: "Real-time Processing",    desc: "Parallel AI pipelines run summaries and quizzes simultaneously. Background tasks keep it fast.", color: "#06b6d4", tag: "Fast" },
];

const steps = [
  { num: "01", icon: Upload,       title: "Upload your PDF",    desc: "Drag and drop any PDF document — papers, manuals, reports. Any text-heavy content works." },
  { num: "02", icon: Cpu,          title: "AI processes it",    desc: "Embeddings built locally via SentenceTransformers. Summary & quiz run in parallel through Groq LLM." },
  { num: "03", icon: MessageSquare,title: "Chat, quiz & learn", desc: "Ask questions, take quizzes, get AI feedback on weak topics, and master your content." },
];

const stats = [
  { value: "< 10s",  label: "Processing Time",     icon: Zap },
  { value: "70B",    label: "LLaMA Parameters",    icon: Brain },
  { value: "100%",   label: "Private & Secure",    icon: Lock },
  { value: "∞",      label: "Documents Supported", icon: Database },
];

const techStack = [
  { name: "Groq + LLaMA 3.3",    sub: "70B LLM Inference",  color: "#f59e0b" },
  { name: "SentenceTransformers", sub: "Local Embeddings",   color: "#10b981" },
  { name: "ChromaDB",             sub: "Vector Database",    color: "#6366f1" },
  { name: "PyMuPDF",              sub: "PDF Extraction",     color: "#ef4444" },
  { name: "FastAPI",              sub: "Backend REST API",   color: "#06b6d4" },
  { name: "PostgreSQL",           sub: "User & Doc Store",   color: "#a855f7" },
  { name: "Next.js 16",           sub: "React Frontend",     color: "#ffffff" },
  { name: "Framer Motion",        sub: "UI Animations",      color: "#ec4899" },
];

// ─── Navbar ───────────────────────────────────────────────────────────────────
function Navbar({ onLaunch }: { onLaunch: () => void }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = document.getElementById("landing-scroll");
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 40);
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTo = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <motion.nav
      initial={{ y: -60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 md:px-14 h-16 transition-all duration-300"
      style={{
        background: scrolled ? "rgba(8,8,8,0.85)" : "transparent",
        backdropFilter: scrolled ? "blur(20px)" : "none",
        borderBottom: scrolled ? "1px solid rgba(255,255,255,0.06)" : "none",
      }}
    >
      {/* Logo */}
      <div className="flex items-center gap-2.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #10b981, #6366f1)" }}
        >
          <Sparkles size={16} className="text-white" />
        </div>
        <span className="font-bold text-white text-lg tracking-tight">
          Jarvis<span style={{ color: "#10b981" }}>.ai</span>
        </span>
      </div>

      {/* Links */}
      <div className="hidden md:flex items-center gap-8 text-sm font-medium" style={{ color: "rgba(255,255,255,0.45)" }}>
        {[["features", "Features"], ["how-it-works", "How It Works"], ["technology", "Technology"]].map(([id, label]) => (
          <button
            key={id}
            className="hover:text-white transition-colors cursor-pointer"
            onClick={() => scrollTo(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* CTA */}
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.96 }}
        onClick={onLaunch}
        className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold text-white"
        style={{ background: "linear-gradient(135deg, #10b981, #059669)", boxShadow: "0 0 20px rgba(16,185,129,0.35)" }}
      >
        Launch App <ArrowRight size={15} />
      </motion.button>
    </motion.nav>
  );
}

// ─── Feature Card ─────────────────────────────────────────────────────────────
function FeatureCard({ feat, i }: { feat: typeof features[0]; i: number }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const Icon = feat.icon;
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 50, scale: 0.94 }}
      animate={inView ? { opacity: 1, y: 0, scale: 1 } : {}}
      transition={{ duration: 0.55, ease: "easeOut", delay: i * 0.08 }}
      whileHover={{ y: -8 }}
      className="relative group rounded-2xl p-6 overflow-hidden"
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
    >
      {/* Hover glow */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{ background: `radial-gradient(circle at 30% 30%, ${feat.color}18, transparent 70%)` }}
      />
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-4">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{ background: `${feat.color}18`, border: `1px solid ${feat.color}28` }}
          >
            <Icon size={22} style={{ color: feat.color }} />
          </div>
          <span
            className="text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded-full"
            style={{ background: `${feat.color}18`, color: feat.color, border: `1px solid ${feat.color}28` }}
          >
            {feat.tag}
          </span>
        </div>
        <h3 className="text-lg font-bold text-white mb-2">{feat.title}</h3>
        <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.42)" }}>{feat.desc}</p>
      </div>
    </motion.div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function LandingPage() {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ container: scrollRef });
  const heroOpacity = useTransform(scrollYProgress, [0, 0.18], [1, 0]);
  const heroY = useTransform(scrollYProgress, [0, 0.18], [0, -60]);

  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  useEffect(() => {
    const m = (e: MouseEvent) => setMouse({ x: e.clientX, y: e.clientY });
    window.addEventListener("mousemove", m);
    return () => window.removeEventListener("mousemove", m);
  }, []);

  const handleLaunch = () => router.push("/login");
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <div
      id="landing-scroll"
      ref={scrollRef}
      className="h-screen overflow-y-auto overflow-x-hidden"
      style={{ background: "#080808", color: "#ececec", scrollbarWidth: "thin", scrollbarColor: "#1f1f1f transparent" }}
    >
      <Navbar onLaunch={handleLaunch} />

      {/* ── HERO ────────────────────────────────────────────────────────────── */}
      <section className="relative flex flex-col items-center justify-center min-h-screen overflow-hidden px-6">
        <ParticleCanvas />

        {/* Ambient orbs */}
        <GlowOrb color="#10b981" size={600} x="5%"  y="10%" delay={0} />
        <GlowOrb color="#6366f1" size={500} x="60%" y="5%"  delay={2} />
        <GlowOrb color="#a855f7" size={400} x="75%" y="55%" delay={4} />
        <GlowOrb color="#10b981" size={350} x="15%" y="65%" delay={1.5} />

        {/* Mouse spotlight */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(circle 480px at ${mouse.x}px ${mouse.y}px, rgba(16,185,129,0.045), transparent)`, transition: "background 0.3s" }}
        />

        <motion.div
          style={{ opacity: heroOpacity, y: heroY }}
          className="relative z-10 flex flex-col items-center text-center max-w-5xl mx-auto"
        >
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="flex items-center gap-2 px-4 py-1.5 rounded-full mb-8 text-sm font-medium"
            style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)", color: "#10b981" }}
          >
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }}>
              <Sparkles size={14} />
            </motion.div>
            Powered by LLaMA 3.3 70B · Groq Inference
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.75, delay: 0.2 }}
            className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tight mb-5 leading-none"
            style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif", letterSpacing: "-0.035em" }}
          >
            <span className="text-white">Your PDFs,</span>
            <br />
            <Typewriter words={["Now Intelligent.", "Now Interactive.", "Now Quantified.", "Now Explained."]} />
          </motion.h1>

          {/* Sub */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.45 }}
            className="text-lg md:text-xl max-w-2xl mb-10 leading-relaxed"
            style={{ color: "rgba(255,255,255,0.42)" }}
          >
            Upload any document — get instant AI summaries, adaptive quizzes, personalised study coaching,
            and a conversational AI that understands your content deeply.
          </motion.p>

          {/* Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="flex flex-col sm:flex-row items-center gap-4"
          >
            <motion.button
              whileHover={{ scale: 1.05, boxShadow: "0 0 45px rgba(16,185,129,0.55)" }}
              whileTap={{ scale: 0.97 }}
              onClick={handleLaunch}
              className="flex items-center gap-3 px-8 py-4 rounded-2xl font-bold text-lg text-white"
              style={{ background: "linear-gradient(135deg, #10b981, #059669)", boxShadow: "0 0 30px rgba(16,185,129,0.35)" }}
            >
              <Play size={20} className="fill-white" /> Start for Free
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.03, background: "rgba(255,255,255,0.07)" }}
              whileTap={{ scale: 0.97 }}
              onClick={() => scrollTo("how-it-works")}
              className="flex items-center gap-2 px-8 py-4 rounded-2xl border font-semibold text-white transition-all"
              style={{ borderColor: "rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)" }}
            >
              See How It Works <ChevronDown size={18} />
            </motion.button>
          </motion.div>

          {/* Social proof */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.95 }}
            className="flex items-center gap-3 mt-12 text-sm"
            style={{ color: "rgba(255,255,255,0.3)" }}
          >
            <div className="flex">
              {[...Array(5)].map((_, i) => <Star key={i} size={14} className="fill-amber-400 text-amber-400" />)}
            </div>
            <span>Trusted by researchers & students worldwide</span>
          </motion.div>
        </motion.div>

        {/* Scroll cue */}
        <motion.div
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 cursor-pointer"
          style={{ color: "rgba(255,255,255,0.18)" }}
          onClick={() => scrollTo("stats")}
        >
          <span className="text-[10px] tracking-widest uppercase">Scroll</span>
          <ChevronDown size={20} />
        </motion.div>
      </section>

      {/* ── STATS ─────────────────────────────────────────────────────────── */}
      <section
        id="stats"
        className="py-16 px-6"
        style={{ borderTop: "1px solid rgba(255,255,255,0.05)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}
      >
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s, i) => {
            const Icon = s.icon;
            const ref = useRef(null);
            const inView = useInView(ref, { once: true });
            return (
              <motion.div
                ref={ref}
                key={i}
                initial={{ opacity: 0, y: 24 }}
                animate={inView ? { opacity: 1, y: 0 } : {}}
                transition={{ delay: i * 0.1, duration: 0.5 }}
                className="flex flex-col items-center text-center gap-2"
              >
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center mb-1"
                  style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.2)" }}
                >
                  <Icon size={18} style={{ color: "#10b981" }} />
                </div>
                <div className="text-3xl md:text-4xl font-black text-white" style={{ letterSpacing: "-0.03em" }}>{s.value}</div>
                <div className="text-xs font-medium uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.32)" }}>{s.label}</div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* ── FEATURES ──────────────────────────────────────────────────────── */}
      <section id="features" className="py-28 px-6">
        <div className="max-w-6xl mx-auto">
          <Reveal className="text-center mb-16">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest mb-5"
              style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.25)", color: "#6366f1" }}
            >
              <Zap size={12} /> Features
            </div>
            <h2
              className="text-4xl md:text-5xl font-black text-white mb-4"
              style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif", letterSpacing: "-0.035em" }}
            >
              Everything your PDF ever needed
            </h2>
            <p className="text-lg max-w-xl mx-auto" style={{ color: "rgba(255,255,255,0.38)" }}>
              A complete AI-powered learning suite built around your documents.
            </p>
          </Reveal>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feat, i) => <FeatureCard key={i} feat={feat} i={i} />)}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-28 px-6 relative overflow-hidden">
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ background: "radial-gradient(ellipse 80% 50% at 50% 50%, rgba(16,185,129,0.04), transparent)" }}
        />
        <div className="max-w-5xl mx-auto relative z-10">
          <Reveal className="text-center mb-20">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest mb-5"
              style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.25)", color: "#10b981" }}
            >
              <Play size={12} className="fill-current" /> Process
            </div>
            <h2
              className="text-4xl md:text-5xl font-black text-white mb-4"
              style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif", letterSpacing: "-0.035em" }}
            >
              From upload to intelligence<br />in three steps
            </h2>
          </Reveal>

          <div className="relative">
            {/* Connector line */}
            <div
              className="absolute top-14 left-[16.67%] right-[16.67%] hidden md:block"
              style={{ height: "1px", background: "linear-gradient(90deg, transparent, rgba(16,185,129,0.3), rgba(16,185,129,0.3), transparent)" }}
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              {steps.map((step, i) => {
                const Icon = step.icon;
                const ref = useRef(null);
                const inView = useInView(ref, { once: true, margin: "-50px" });
                return (
                  <motion.div
                    ref={ref}
                    key={i}
                    initial={{ opacity: 0, y: 40 }}
                    animate={inView ? { opacity: 1, y: 0 } : {}}
                    transition={{ duration: 0.6, delay: i * 0.15 }}
                    className="flex flex-col items-center text-center"
                  >
                    <div className="relative mb-6">
                      <div
                        className="w-28 h-28 rounded-3xl flex items-center justify-center relative"
                        style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}
                      >
                        <Icon size={36} style={{ color: "#10b981" }} />
                        <div
                          className="absolute -top-3 -right-3 w-7 h-7 rounded-full flex items-center justify-center text-xs font-black text-white"
                          style={{ background: "linear-gradient(135deg, #10b981, #6366f1)" }}
                        >
                          {i + 1}
                        </div>
                      </div>
                      <motion.div
                        animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                        transition={{ duration: 3, repeat: Infinity, delay: i * 0.8 }}
                        className="absolute inset-0 rounded-3xl blur-xl pointer-events-none"
                        style={{ background: "rgba(16,185,129,0.15)" }}
                      />
                    </div>
                    <div className="text-4xl font-black mb-3" style={{ color: "rgba(255,255,255,0.05)" }}>{step.num}</div>
                    <h3 className="text-xl font-bold text-white mb-3">{step.title}</h3>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.38)" }}>{step.desc}</p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── TECH STACK ────────────────────────────────────────────────────── */}
      <section id="technology" className="py-28 px-6" style={{ borderTop: "1px solid rgba(255,255,255,0.05)" }}>
        <div className="max-w-5xl mx-auto">
          <Reveal className="text-center mb-16">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest mb-5"
              style={{ background: "rgba(168,85,247,0.1)", border: "1px solid rgba(168,85,247,0.25)", color: "#a855f7" }}
            >
              <Cpu size={12} /> Technology
            </div>
            <h2
              className="text-4xl md:text-5xl font-black text-white mb-4"
              style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif", letterSpacing: "-0.035em" }}
            >
              Built on cutting-edge AI
            </h2>
            <p className="text-lg max-w-xl mx-auto" style={{ color: "rgba(255,255,255,0.38)" }}>
              Production-grade stack combining local embeddings with frontier LLMs.
            </p>
          </Reveal>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {techStack.map((tech, i) => {
              const ref = useRef(null);
              const inView = useInView(ref, { once: true });
              return (
                <motion.div
                  ref={ref}
                  key={i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={inView ? { opacity: 1, scale: 1 } : {}}
                  transition={{ delay: i * 0.06, duration: 0.4 }}
                  whileHover={{ y: -5, scale: 1.04 }}
                  className="p-5 rounded-2xl flex flex-col items-center text-center gap-2.5"
                  style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}
                >
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ background: tech.color, boxShadow: `0 0 8px ${tech.color}` }}
                  />
                  <div className="text-sm font-bold text-white leading-tight">{tech.name}</div>
                  <div className="text-xs" style={{ color: "rgba(255,255,255,0.28)" }}>{tech.sub}</div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────────────────────────── */}
      <section className="py-32 px-6 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none">
          <GlowOrb color="#10b981" size={700} x="20%" y="10%" delay={0} />
          <GlowOrb color="#6366f1" size={500} x="60%" y="30%" delay={2} />
        </div>
        <Reveal className="relative z-10 max-w-3xl mx-auto">
          <motion.div
            className="p-10 md:p-14 rounded-3xl relative overflow-hidden text-center"
            style={{
              background: "rgba(255,255,255,0.025)",
              border: "1px solid rgba(255,255,255,0.08)",
              backdropFilter: "blur(20px)",
            }}
          >
            <div
              className="absolute inset-0 pointer-events-none"
              style={{ background: "linear-gradient(135deg, rgba(16,185,129,0.06), rgba(99,102,241,0.06))" }}
            />
            <div className="relative z-10">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6"
                style={{ background: "linear-gradient(135deg, #10b981, #6366f1)", boxShadow: "0 0 40px rgba(16,185,129,0.4)" }}
              >
                <Sparkles size={28} className="text-white" />
              </div>
              <h2
                className="text-4xl md:text-5xl font-black text-white mb-4"
                style={{ fontFamily: "'Space Grotesk', 'Inter', sans-serif", letterSpacing: "-0.035em" }}
              >
                Ready to unlock<br />your documents?
              </h2>
              <p className="text-lg mb-10" style={{ color: "rgba(255,255,255,0.42)" }}>
                Experience AI-powered document intelligence today. Free — no credit card required.
              </p>
              <motion.button
                whileHover={{ scale: 1.05, boxShadow: "0 0 55px rgba(16,185,129,0.6)" }}
                whileTap={{ scale: 0.97 }}
                onClick={handleLaunch}
                className="inline-flex items-center gap-3 px-10 py-4 rounded-2xl font-bold text-lg text-white mb-8"
                style={{ background: "linear-gradient(135deg, #10b981, #059669)", boxShadow: "0 0 30px rgba(16,185,129,0.35)" }}
              >
                Get Started Free <ArrowRight size={20} />
              </motion.button>
              <div className="flex items-center justify-center gap-6 flex-wrap">
                {["No credit card", "Instant access", "Full AI suite"].map((t) => (
                  <div key={t} className="flex items-center gap-2 text-sm" style={{ color: "rgba(255,255,255,0.38)" }}>
                    <CheckCircle size={14} style={{ color: "#10b981" }} />
                    {t}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </Reveal>
      </section>

      {/* ── FOOTER ────────────────────────────────────────────────────────── */}
      <footer
        className="py-8 px-6 text-center"
        style={{ borderTop: "1px solid rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.22)" }}
      >
        <div className="flex items-center justify-center gap-2 mb-3">
          <div
            className="w-6 h-6 rounded-md flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #10b981, #6366f1)" }}
          >
            <Sparkles size={12} className="text-white" />
          </div>
          <span className="font-bold text-white text-sm">
            Jarvis<span style={{ color: "#10b981" }}>.ai</span>
          </span>
        </div>
        <p className="text-xs">Built with FastAPI · Next.js · Groq · ChromaDB · PyMuPDF</p>
      </footer>
    </div>
  );
}
