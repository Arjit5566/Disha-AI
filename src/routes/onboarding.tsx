import { createFileRoute, useNavigate, Link, ClientOnly } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useRef, useEffect, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Brain, FileText, Target, BookOpen, Briefcase, GraduationCap,
  FileCheck, TrendingUp, ArrowRight, Sparkles, Star, Zap, ChevronRight,
  MapPin, DollarSign, CheckCircle, Play, Rotate3d, MousePointerClick
} from "lucide-react";
import { HeroScene } from "@/components/three/HeroScene";
import { Tilt3DCard } from "@/components/effects/Tilt3DCard";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export const Route = createFileRoute("/onboarding")({ component: OnboardingPage });

const FEATURES = [
  { icon: FileText, title: "Resume Analysis", desc: "AI extracts skills, projects, education, certifications and experience.", route: "/dashboard" as const, color: "#8B5CF6", glow: "rgba(139,92,246,0.22)" },
  { icon: Target, title: "Skill Gap Detection", desc: "Compare your resume with industry requirements and identify missing skills.", route: "/dashboard" as const, color: "#06B6D4", glow: "rgba(6,182,212,0.22)" },
  { icon: BookOpen, title: "Learning Recommendations", desc: "Recommend courses, certifications, roadmaps and learning resources.", route: "/quiz" as const, color: "#10B981", glow: "rgba(16,185,129,0.22)" },
  { icon: TrendingUp, title: "Career Guidance", desc: "Provide role suggestions and career growth insights.", route: "/dashboard" as const, color: "#F59E0B", glow: "rgba(245,158,11,0.22)" },
  { icon: Briefcase, title: "Company Career Explorer", desc: "Explore live global jobs & internships with personalized skill matching.", route: "/companies" as const, color: "#60A5FA", glow: "rgba(96,165,250,0.22)" },
  { icon: GraduationCap, title: "Internship Matching", desc: "Suggest internships suitable for current skills and experience level.", route: "/companies" as const, color: "#A78BFA", glow: "rgba(167,139,250,0.22)" },
  { icon: FileCheck, title: "ATS Optimization", desc: "Improve ATS score and increase your interview chances.", route: "/dashboard" as const, color: "#22D3EE", glow: "rgba(34,211,238,0.22)" },
  { icon: Zap, title: "Progress Tracking", desc: "Track skill growth, badges, and career development over time.", route: "/profile" as const, color: "#FBBF24", glow: "rgba(251,191,36,0.22)" },
];

const STEPS = [
  { n: "01", title: "Upload Resume", desc: "Upload your PDF resume securely.", icon: FileText },
  { n: "02", title: "AI Analysis", desc: "Extract skills, projects, education and experience.", icon: Brain },
  { n: "03", title: "Skill Gap Analysis", desc: "Identify missing skills for your desired role.", icon: Target },
  { n: "04", title: "Career Intelligence", desc: "Generate personalized career insights.", icon: Sparkles },
  { n: "05", title: "Learning Paths", desc: "Recommend courses and certifications.", icon: BookOpen },
  { n: "06", title: "Job & Internship Match", desc: "Find matching opportunities tailored to your skills.", icon: Briefcase },
  { n: "07", title: "ATS Optimization", desc: "Improve resume quality and ATS score.", icon: FileCheck },
  { n: "08", title: "Achieve Goals", desc: "Track progress and land better opportunities.", icon: Star },
];

const JOBS = [
  { title: "Senior React Developer", company: "TechCorp India", match: 94, salary: "₹18-28 LPA", location: "Bangalore", type: "Full-time", skills: ["React", "TypeScript", "Node.js"] },
  { title: "Frontend Engineer", company: "StartupXYZ", match: 88, salary: "₹12-20 LPA", location: "Remote", type: "Full-time", skills: ["Vue.js", "CSS", "GraphQL"] },
  { title: "React Internship", company: "InnovateTech", match: 91, salary: "₹25K/mo", location: "Mumbai", type: "Internship", skills: ["React", "JavaScript"] },
];

export default function OnboardingPage() {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeFeature, setActiveFeature] = useState(0);
  const [activeStep, setActiveStep] = useState(0);
  const [activeJob, setActiveJob] = useState(0);
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setActiveJob((j) => (j + 1) % JOBS.length), 3500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>(".gs-reveal").forEach((el) => {
        gsap.from(el, {
          y: 36,
          opacity: 0,
          duration: 0.7,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 86%", once: true },
        });
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  const currentFeature = FEATURES[activeFeature];

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen text-white overflow-x-hidden"
      style={{
        background:
          "radial-gradient(ellipse at 15% 10%, rgba(79,70,229,0.28) 0%, transparent 45%), radial-gradient(ellipse at 85% 25%, rgba(6,182,212,0.18) 0%, transparent 42%), radial-gradient(ellipse at 50% 90%, rgba(124,58,237,0.22) 0%, transparent 50%), linear-gradient(160deg, #0D142B 0%, #121A38 52%, #0C1329 100%)",
      }}
    >
      <div className="fixed inset-0 grid-bg-dark opacity-20 pointer-events-none z-0" />

      {/* Nav */}
      <nav className="relative z-20 flex items-center justify-between px-6 py-4 border-b border-white/10 backdrop-blur-md">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl gradient-aurora-bg flex items-center justify-center shadow-lg shadow-violet-500/25">
            <Brain className="w-4 h-4 text-white" />
          </div>
          <span className="text-lg font-bold gradient-text">Disha AI</span>
        </Link>
        <div className="flex items-center gap-4">
          <Link to="/companies" className="hidden sm:inline text-sm text-cyan-300 hover:text-white transition-colors">
            Company Explorer
          </Link>
          <button
            onClick={() => navigate({ to: "/dashboard" })}
            className="flex items-center gap-1.5 text-sm text-white/75 hover:text-white transition-colors cursor-pointer"
          >
            Go to Dashboard <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </nav>

      {/* ── HERO WITH SINGLE CLEAN INTERACTIVE 3D STAGE ── */}
      <section className="relative z-10 px-6 pt-12 pb-24 max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div className="text-center lg:text-left space-y-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 text-violet-200 text-xs font-semibold backdrop-blur-md"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-300" /> Interactive AI Career Companion
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight"
          >
            What is <span className="gradient-text">Disha AI?</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.24 }}
            className="text-base sm:text-lg text-slate-200/80 max-w-xl mx-auto lg:mx-0 leading-relaxed"
          >
            Disha AI analyzes your resume, identifies skill gaps, creates personalized learning paths, runs proctored AI mock interviews, and helps you discover real jobs & internships.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.36 }}
            className="flex flex-wrap items-center justify-center lg:justify-start gap-4"
          >
            <button
              onClick={() => navigate({ to: "/dashboard" })}
              className="group flex items-center gap-2 px-7 py-3.5 rounded-2xl gradient-aurora-bg font-bold text-white shadow-[0_0_30px_rgba(139,92,246,0.45)] hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              Get Started <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
            <button
              onClick={() => navigate({ to: "/companies" })}
              className="flex items-center gap-2 px-7 py-3.5 rounded-2xl border border-white/20 bg-white/8 text-white font-semibold hover:bg-white/15 transition-all backdrop-blur-sm cursor-pointer"
            >
              <Play className="w-4 h-4" /> Explore Careers
            </button>
          </motion.div>

          <div className="grid grid-cols-3 gap-4 max-w-md mx-auto lg:mx-0 pt-2">
            {[
              ["10K+", "Users"],
              ["95%", "Accuracy"],
              ["500+", "Companies"],
            ].map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md p-3.5 text-center">
                <div className="text-xl font-bold gradient-text">{n}</div>
                <div className="text-[11px] text-slate-300/70 mt-0.5">{l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Dedicated Interactive 3D WebGL Stage */}
        <div className="relative h-[380px] sm:h-[460px] w-full rounded-[2rem] border border-white/12 bg-[#0F1733]/45 backdrop-blur-md shadow-[0_25px_90px_-20px_rgba(79,70,229,0.45)] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(124,58,237,0.22),transparent_65%)]" />
          <ClientOnly fallback={null}>
            <HeroScene interactive onPulse={() => setPulseCount((c) => c + 1)} />
          </ClientOnly>
          <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-center justify-between z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/60 border border-white/15 px-3 py-1 text-[11px] font-semibold text-white/90">
              <Rotate3d className="w-3.5 h-3.5 text-cyan-400" /> Drag to rotate
            </span>
            {pulseCount > 0 && (
              <span className="rounded-full bg-violet-500/25 border border-violet-400/40 px-3 py-1 text-[11px] font-bold text-violet-200">
                ⚡ Pulse ×{pulseCount}
              </span>
            )}
          </div>
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/60 border border-white/15 px-3.5 py-1.5 text-[11px] text-cyan-200/90">
              <MousePointerClick className="w-3.5 h-3.5" /> Click core for energy burst
            </span>
          </div>
        </div>
      </section>

      {/* ── INTERACTIVE FEATURES EXPLORER ── */}
      <section className="gs-reveal relative z-10 px-6 py-20 max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-bold">
            Everything you need to <span className="gradient-text">accelerate</span> your career
          </h2>
          <p className="mt-3 text-slate-300/70 text-sm sm:text-base max-w-2xl mx-auto">
            Click any feature card below to preview and launch it directly.
          </p>
        </div>

        {/* Live Selected Feature Banner */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentFeature.title}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
            className="mb-8 rounded-3xl border border-white/12 bg-[#101936]/80 backdrop-blur-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl"
          >
            <div className="flex items-center gap-4">
              <div
                className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0"
                style={{ background: `${currentFeature.color}25`, border: `1px solid ${currentFeature.color}55` }}
              >
                <currentFeature.icon className="w-7 h-7" style={{ color: currentFeature.color }} />
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-widest font-bold text-cyan-300 mb-0.5">
                  Selected Module ({activeFeature + 1} / {FEATURES.length})
                </div>
                <h3 className="text-xl font-bold text-white">{currentFeature.title}</h3>
                <p className="text-xs sm:text-sm text-slate-300/80 mt-0.5">{currentFeature.desc}</p>
              </div>
            </div>
            <button
              onClick={() => navigate({ to: currentFeature.route })}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl gradient-primary-bg text-xs sm:text-sm font-bold text-white shrink-0 hover:opacity-95 cursor-pointer"
            >
              Open Module <ArrowRight className="w-4 h-4" />
            </button>
          </motion.div>
        </AnimatePresence>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map((f, i) => {
            const isActive = i === activeFeature;
            return (
              <div key={f.title} onClick={() => setActiveFeature(i)} className="h-full cursor-pointer">
                <Tilt3DCard
                  intensity={5}
                  glowColor={f.glow}
                  className={`p-6 rounded-3xl border backdrop-blur-xl transition-all duration-200 ${
                    isActive
                      ? "border-cyan-400/60 bg-[#15224A]/90 shadow-[0_0_28px_rgba(6,182,212,0.2)]"
                      : "border-white/10 bg-[#101936]/70 hover:border-violet-400/40"
                  }`}
                >
                  <div style={{ transform: "translateZ(14px)" }}>
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center mb-4"
                      style={{ background: `${f.color}22`, border: `1px solid ${f.color}44` }}
                    >
                      <f.icon className="w-5 h-5" style={{ color: f.color }} />
                    </div>
                    <h3 className="font-bold text-white mb-1.5 text-sm sm:text-base">{f.title}</h3>
                    <p className="text-xs text-slate-300/70 leading-relaxed">{f.desc}</p>
                  </div>
                </Tilt3DCard>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── INTERACTIVE HOW IT WORKS ── */}
      <section className="gs-reveal relative z-10 px-6 py-20 max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-5xl font-bold">
            How <span className="gradient-text">Disha AI</span> works
          </h2>
          <p className="mt-3 text-slate-300/70 max-w-xl mx-auto text-sm">
            Eight intelligent steps from resume upload to landing your dream role.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {STEPS.map((s, i) => {
            const isSelected = i === activeStep;
            return (
              <div key={s.n} onClick={() => setActiveStep(i)} className="h-full cursor-pointer">
                <Tilt3DCard
                  intensity={5}
                  glowColor="rgba(139,92,246,0.2)"
                  className={`p-6 rounded-3xl border backdrop-blur-xl transition-all duration-200 ${
                    isSelected
                      ? "border-violet-400/60 bg-[#15224A]/90 shadow-[0_0_24px_rgba(139,92,246,0.22)]"
                      : "border-white/10 bg-[#101936]/70 hover:border-violet-400/35"
                  }`}
                >
                  <div style={{ transform: "translateZ(14px)" }}>
                    <div className="text-4xl font-black text-violet-400/25 mb-3 font-mono">{s.n}</div>
                    <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center mb-3">
                      <s.icon className="w-5 h-5 text-violet-300" />
                    </div>
                    <h3 className="font-bold text-white mb-1 text-sm sm:text-base">{s.title}</h3>
                    <p className="text-xs text-slate-300/70">{s.desc}</p>
                  </div>
                </Tilt3DCard>
              </div>
            );
          })}
        </div>
      </section>

      {/* ── INTERACTIVE JOB MATCHER PREVIEW ── */}
      <section className="gs-reveal relative z-10 px-6 py-20 max-w-7xl mx-auto">
        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-cyan-400/35 bg-cyan-500/15 text-cyan-200 text-xs font-semibold mb-4">
            <Zap className="w-3.5 h-3.5" /> Live Opportunity Preview
          </div>
          <h2 className="text-3xl md:text-5xl font-bold">
            Jobs & Internships <span className="gradient-text">matched for you</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {JOBS.map((job, i) => (
            <div key={job.title} onClick={() => setActiveJob(i)} className="h-full cursor-pointer">
              <Tilt3DCard
                intensity={6}
                glowColor="rgba(6,182,212,0.2)"
                className={`relative p-6 rounded-3xl border backdrop-blur-xl transition-all duration-300 ${
                  activeJob === i
                    ? "border-cyan-400/60 bg-[#15224A]/90 shadow-[0_0_28px_rgba(6,182,212,0.2)]"
                    : "border-white/10 bg-[#101936]/75 hover:border-violet-400/40"
                }`}
              >
                <div style={{ transform: "translateZ(14px)" }}>
                  <div className="flex items-center justify-between mb-4">
                    <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${job.type === "Internship" ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"}`}>
                      {job.type}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/40 text-violet-200 text-xs font-bold">
                      <Sparkles className="w-3 h-3" /> {job.match}% Match
                    </span>
                  </div>
                  <h3 className="text-lg font-bold mb-1 text-white">{job.title}</h3>
                  <p className="text-sm text-slate-300/70 mb-4">{job.company}</p>
                  <div className="space-y-1.5 mb-4">
                    <div className="flex items-center gap-2 text-xs text-slate-300/75"><MapPin className="w-3.5 h-3.5 text-violet-400" />{job.location}</div>
                    <div className="flex items-center gap-2 text-xs text-white font-semibold"><DollarSign className="w-3.5 h-3.5 text-cyan-400" />{job.salary}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-5">
                    {job.skills.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded text-xs bg-white/8 border border-white/10 text-slate-200">{s}</span>
                    ))}
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/10 mb-4 overflow-hidden">
                    <motion.div
                      className="h-full rounded-full"
                      style={{ background: "linear-gradient(90deg,#8B5CF6,#06B6D4)" }}
                      initial={{ width: 0 }}
                      whileInView={{ width: `${job.match}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.9, delay: 0.2 + i * 0.1 }}
                    />
                  </div>
                  <button
                    onClick={() => navigate({ to: "/companies" })}
                    className="w-full py-2.5 rounded-xl text-sm font-bold bg-violet-500/20 border border-violet-400/35 text-violet-200 hover:bg-violet-500/30 transition-colors cursor-pointer"
                  >
                    Explore Careers <ArrowRight className="w-3.5 h-3.5 inline ml-1" />
                  </button>
                </div>
              </Tilt3DCard>
            </div>
          ))}
        </div>
      </section>

      {/* ── CLEAN CTA ── */}
      <section className="gs-reveal relative z-10 px-6 py-24 text-center">
        <div className="max-w-3xl mx-auto rounded-[2rem] border border-white/12 bg-[#101936]/75 backdrop-blur-xl p-8 sm:p-12 shadow-2xl">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 text-violet-200 text-xs font-semibold mb-6">
            <Star className="w-3.5 h-3.5" /> Start your journey today
          </div>
          <h2 className="text-3xl sm:text-5xl font-bold leading-tight mb-5">
            Your Career Journey <br /><span className="gradient-text">Starts Here</span>
          </h2>
          <p className="text-sm sm:text-base text-slate-300/80 max-w-2xl mx-auto mb-8">
            Disha AI helps students and professionals discover their strengths, improve their skills, and achieve their dream careers.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={() => navigate({ to: "/dashboard" })}
              className="group flex items-center gap-2 px-8 py-3.5 rounded-2xl gradient-aurora-bg font-bold text-white shadow-[0_0_32px_rgba(139,92,246,0.45)] hover:-translate-y-0.5 transition-all cursor-pointer"
            >
              Get Started Free <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
            <Link
              to="/companies"
              className="flex items-center gap-2 px-8 py-3.5 rounded-2xl border border-white/20 bg-white/8 text-white font-semibold hover:bg-white/15 transition-all"
            >
              Explore Careers
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-slate-300/60">
            {["No credit card required", "Free to start", "AI-powered insights"].map((t) => (
              <div key={t} className="flex items-center gap-1.5">
                <CheckCircle className="w-4 h-4 text-violet-400" /> {t}
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/10 px-6 py-8 text-center text-xs text-slate-400/70">
        © 2026 Disha AI • Intelligent Career Guidance Platform
      </footer>
    </div>
  );
}
