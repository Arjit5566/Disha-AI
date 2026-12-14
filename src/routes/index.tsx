import { createFileRoute, Link, ClientOnly } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  Brain,
  Building2,
  Mic,
  FileCheck,
  Sparkles,
  Target,
  BookOpen,
  TrendingUp,
  GraduationCap,
  CheckCircle2,
  Code,
  Award,
} from "lucide-react";
import { DishaLogo } from "@/components/DishaLogo";
import { CursorGlow } from "@/components/effects/CursorGlow";
import { ParticleField } from "@/components/effects/ParticleField";
import { Tilt3DCard } from "@/components/effects/Tilt3DCard";
import { useAuth } from "@/lib/auth";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Disha AI — Learn • Analyze • Grow" },
      {
        name: "description",
        content:
          "AI-powered career readiness platform. Upload your resume, find skill gaps, practice mock interviews, and explore live company jobs.",
      },
      { property: "og:title", content: "Disha AI" },
      { property: "og:description", content: "Learn • Analyze • Grow" },
    ],
  }),
  component: InfoLandingPage,
});

const PREVIEW_TABS = [
  {
    id: "resume",
    label: "Resume Fit",
    icon: FileCheck,
    title: "AI Resume & ATS Analyzer",
    metric: "88%",
    metricLabel: "Readiness Score",
    summary: "Extracts your skills, detects missing competencies for your target role, and generates a week-by-week learning roadmap.",
    tags: ["React", "TypeScript", "Node.js", "SQL", "+ Docker"],
  },
  {
    id: "companies",
    label: "Companies",
    icon: Building2,
    title: "Company Career Explorer",
    metric: "92%",
    metricLabel: "Role Match",
    summary: "Search any company in India or globally via live job feeds with instant skill-match scoring and direct apply links.",
    tags: ["Google", "Microsoft", "Amazon", "Infosys", "Flipkart"],
  },
  {
    id: "interview",
    label: "Interview",
    icon: Mic,
    title: "Proctored AI Mock Interview",
    metric: "8.9 / 10",
    metricLabel: "AI Evaluation",
    summary: "Real-time voice & video interviews with gaze monitoring, anti-cheat proctoring, and question-by-question feedback.",
    tags: ["Technical", "Behavioral", "System Design", "Live Audio"],
  },
  {
    id: "quizlab",
    label: "Quiz & Lab",
    icon: Brain,
    title: "Quiz AI & Code Lab Evaluator",
    metric: "94%",
    metricLabel: "Lab Accuracy",
    summary: "Convert study notes or PDFs into adaptive MCQs and submit code for automated AST & quality diagnostics.",
    tags: ["DSA", "Python", "SQL", "System Design"],
  },
] as const;

const FEATURES = [
  {
    icon: FileCheck,
    title: "Resume & ATS Analysis",
    desc: "Upload your PDF resume to extract skills, check ATS compatibility, and score your readiness.",
    color: "#8B5CF6",
  },
  {
    icon: Target,
    title: "Skill Gap Detection",
    desc: "Compare your current stack against real industry role requirements and pinpoint missing skills.",
    color: "#06B6D4",
  },
  {
    icon: Building2,
    title: "Company Career Explorer",
    desc: "Search any company worldwide for live jobs and internships matched directly to your resume.",
    color: "#3B82F6",
  },
  {
    icon: Mic,
    title: "AI Mock Interviews",
    desc: "Practice role-specific voice interviews with smart proctoring and detailed answer feedback.",
    color: "#10B981",
  },
  {
    icon: Brain,
    title: "Note-to-Quiz AI",
    desc: "Turn lecture notes or PDF slides into timed, difficulty-adjusted practice quizzes.",
    color: "#EC4899",
  },
  {
    icon: Code,
    title: "Lab Code Evaluator",
    desc: "Submit code or technical reports for instant logic, modularity, and quality scoring.",
    color: "#F59E0B",
  },
  {
    icon: BookOpen,
    title: "Personalized Roadmaps",
    desc: "Follow structured week-by-week learning plans with curated courses and milestones.",
    color: "#A78BFA",
  },
  {
    icon: Award,
    title: "Growth & Badges",
    desc: "Track your score progression, earn achievement badges, and export PDF evaluation reports.",
    color: "#22D3EE",
  },
];

const JOURNEY_STEPS = [
  {
    step: "01",
    title: "Create Your Account",
    desc: "Sign up with email or Google in seconds to unlock your personal career workspace.",
    icon: Sparkles,
  },
  {
    step: "02",
    title: "Analyze Your Resume",
    desc: "Upload your PDF resume and select your target role to uncover skill gaps and ATS fit.",
    icon: FileCheck,
  },
  {
    step: "03",
    title: "Upskill & Practice",
    desc: "Sharpen weak areas with Quiz AI, Lab Evaluator, and proctored AI Mock Interviews.",
    icon: TrendingUp,
  },
  {
    step: "04",
    title: "Explore & Apply",
    desc: "Discover matching jobs and internships at top companies and apply directly.",
    icon: GraduationCap,
  },
];

function InfoLandingPage() {
  const { user } = useAuth();
  const [activePreview, setActivePreview] = useState(0);
  const sectionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setActivePreview((prev) => (prev + 1) % PREVIEW_TABS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!sectionsRef.current) return;
    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>(".info-reveal").forEach((el) => {
        gsap.from(el, {
          y: 30,
          opacity: 0,
          duration: 0.65,
          ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 86%", once: true },
        });
      });
    }, sectionsRef);

    return () => ctx.revert();
  }, []);

  const currentTab = PREVIEW_TABS[activePreview];

  return (
    <main
      ref={sectionsRef}
      suppressHydrationWarning
      className="relative min-h-screen overflow-x-hidden text-white"
      style={{
        background:
          "radial-gradient(ellipse at 15% 12%, rgba(79,70,229,0.28) 0%, transparent 45%), radial-gradient(ellipse at 85% 25%, rgba(6,182,212,0.18) 0%, transparent 42%), radial-gradient(ellipse at 50% 92%, rgba(124,58,237,0.22) 0%, transparent 50%), linear-gradient(160deg, #0D142B 0%, #121A38 52%, #0C1329 100%)",
      }}
    >
      <ClientOnly fallback={null}>
        <CursorGlow />
        <div className="fixed inset-0 grid-bg-dark opacity-20 pointer-events-none z-0" />
        <ParticleField density={36} />
      </ClientOnly>

      {/* Top Navigation */}
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="relative z-20 flex items-center justify-between px-6 py-5 md:px-12 max-w-7xl mx-auto"
      >
        <Link to="/" className="flex items-center">
          <DishaLogo size={46} showText={true} dark={true} animate3d={true} />
        </Link>

        <div className="flex items-center gap-3">
          {user ? (
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-full gradient-primary-bg px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_24px_rgba(124,58,237,0.45)] hover:opacity-95 transition-opacity"
            >
              Open Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/auth"
                search={{ tab: "login" }}
                className="rounded-full border border-white/20 bg-white/5 backdrop-blur-md px-5 sm:px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/15"
              >
                Log in
              </Link>
              <Link
                to="/auth"
                search={{ tab: "signup" }}
                className="rounded-full gradient-primary-bg px-5 sm:px-6 py-2.5 text-sm font-bold text-white shadow-[0_0_24px_rgba(124,58,237,0.45)] transition-opacity hover:opacity-90"
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </motion.header>

      {/* Hero: Info Overview + Interactive Platform Preview */}
      <section className="relative z-10 mx-auto grid min-h-[calc(100vh-92px)] max-w-7xl grid-cols-1 items-center gap-12 px-6 pb-20 pt-6 lg:grid-cols-2 md:px-12">
        {/* Left: Clear Info + Sign up / Login CTAs */}
        <div className="space-y-6 text-center lg:text-left">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="inline-flex items-center gap-2 rounded-full border border-violet-400/35 bg-violet-500/15 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-violet-200"
          >
            <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
            AI-Powered Career Readiness Platform
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1]"
          >
            Your Intelligent Path to{" "}
            <span
              style={{
                background: "linear-gradient(135deg,#38BDF8,#818CF8,#C084FC)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Career Readiness
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-base sm:text-lg text-slate-200/85 max-w-xl mx-auto lg:mx-0 leading-relaxed"
          >
            Disha AI analyzes your resume, identifies skill gaps, generates personalized learning roadmaps, runs proctored mock interviews, and matches you with live company jobs & internships.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2"
          >
            {user ? (
              <Link
                to="/dashboard"
                className="flex items-center gap-2.5 rounded-2xl gradient-primary-bg px-8 py-3.5 text-sm sm:text-base font-bold text-white shadow-[0_0_32px_rgba(124,58,237,0.45)] transition-all hover:opacity-95 hover:-translate-y-0.5"
              >
                Launch Your Features <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  search={{ tab: "signup" }}
                  className="flex items-center gap-2.5 rounded-2xl gradient-primary-bg px-8 py-3.5 text-sm sm:text-base font-bold text-white shadow-[0_0_32px_rgba(124,58,237,0.45)] transition-all hover:opacity-95 hover:-translate-y-0.5"
                >
                  Sign up Free <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/auth"
                  search={{ tab: "login" }}
                  className="flex items-center gap-2.5 rounded-2xl border border-white/20 bg-white/8 backdrop-blur-md px-8 py-3.5 text-sm sm:text-base font-semibold text-white transition-all hover:bg-white/15 hover:-translate-y-0.5"
                >
                  Log in
                </Link>
              </>
            )}
          </motion.div>

          <div className="grid grid-cols-3 gap-4 max-w-md mx-auto lg:mx-0 pt-4 border-t border-white/10">
            {[
              ["10K+", "Learners"],
              ["95%", "ATS Accuracy"],
              ["500+", "Companies"],
            ].map(([val, label]) => (
              <div key={label}>
                <div className="text-xl sm:text-2xl font-extrabold text-white">{val}</div>
                <div className="text-[11px] text-slate-300/70">{label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Clean Interactive Platform Preview Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="w-full"
        >
          <div className="rounded-[2rem] border border-white/15 bg-[#101936]/85 backdrop-blur-xl p-6 sm:p-8 shadow-[0_25px_80px_-20px_rgba(79,70,229,0.45)] space-y-6">
            {/* Preview Switcher Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PREVIEW_TABS.map((tab, idx) => {
                const active = idx === activePreview;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePreview(idx)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer border ${
                      active
                        ? "bg-primary text-white border-primary shadow-md shadow-primary/30"
                        : "bg-white/5 text-slate-300 border-white/10 hover:bg-white/10"
                    }`}
                  >
                    <tab.icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Module Preview Body */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentTab.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="rounded-2xl border border-white/10 bg-[#0B1124]/80 p-6 space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-400/20 to-violet-500/25 border border-violet-400/35 flex items-center justify-center text-sky-300 shrink-0">
                      <currentTab.icon className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                        Included After Login
                      </div>
                      <h3 className="text-lg font-bold text-white">{currentTab.title}</h3>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-2xl font-black text-emerald-400">{currentTab.metric}</div>
                    <div className="text-[10px] text-slate-400 uppercase font-semibold">
                      {currentTab.metricLabel}
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-300/85 leading-relaxed">{currentTab.summary}</p>

                <div className="flex flex-wrap gap-2">
                  {currentTab.tags.map((tag) => (
                    <span
                      key={tag}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                        tag.startsWith("+")
                          ? "bg-amber-500/10 text-amber-300 border-amber-400/25"
                          : "bg-sky-500/10 text-sky-200 border-sky-400/25"
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                {/* Live Sample Opportunity Strip */}
                <div className="rounded-xl border border-white/10 bg-white/5 p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-slate-200 font-medium truncate">
                      Sign in to unlock your personalized dashboard & live career feed
                    </span>
                  </div>
                  <Link
                    to="/auth"
                    search={{ tab: "signup" }}
                    className="text-cyan-300 font-bold hover:underline shrink-0"
                  >
                    Start →
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </section>

      {/* Section 2: Complete Platform Features */}
      <section className="info-reveal relative z-10 mx-auto max-w-7xl px-6 py-20 md:px-12">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            Everything Inside <span className="gradient-text">Disha AI</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300/75 max-w-2xl mx-auto">
            Sign up or log in to access all eight career-acceleration modules in one unified workspace.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <Tilt3DCard
              key={f.title}
              intensity={5}
              glowColor={`${f.color}33`}
              className="rounded-3xl border border-white/10 bg-[#101936]/75 backdrop-blur-xl p-6 flex flex-col justify-between shadow-lg hover:border-violet-400/40 transition-colors"
            >
              <div>
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center mb-4"
                  style={{ background: `${f.color}22`, border: `1px solid ${f.color}44` }}
                >
                  <f.icon className="w-5 h-5" style={{ color: f.color }} />
                </div>
                <h3 className="text-base font-bold text-white mb-2">{f.title}</h3>
                <p className="text-xs text-slate-300/75 leading-relaxed">{f.desc}</p>
              </div>
            </Tilt3DCard>
          ))}
        </div>
      </section>

      {/* Section 3: How It Works */}
      <section className="info-reveal relative z-10 mx-auto max-w-7xl px-6 py-20 md:px-12">
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            How <span className="gradient-text">It Works</span>
          </h2>
          <p className="mt-3 text-sm sm:text-base text-slate-300/75 max-w-xl mx-auto">
            From your first login to landing your target role in four simple steps.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {JOURNEY_STEPS.map((item) => (
            <div
              key={item.step}
              className="rounded-3xl border border-white/10 bg-[#101936]/75 backdrop-blur-xl p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-3xl font-black text-violet-400/35 font-mono">{item.step}</span>
                <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center text-violet-300">
                  <item.icon className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-base font-bold text-white">{item.title}</h3>
              <p className="text-xs text-slate-300/75 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 4: Final CTA */}
      <section className="info-reveal relative z-10 mx-auto max-w-4xl px-6 py-20 text-center">
        <div className="rounded-[2rem] border border-white/12 bg-[#101936]/80 backdrop-blur-xl p-8 sm:p-12 shadow-2xl space-y-6">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
            Ready to Unlock Your <span className="gradient-text">Career Potential?</span>
          </h2>
          <p className="text-sm sm:text-base text-slate-300/80 max-w-xl mx-auto">
            Create a free account or log in to access your Dashboard, Resume Analyzer, Company Career Explorer, Quiz AI, Lab Evaluator, and Mock Interviews.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-2xl gradient-primary-bg px-8 py-3.5 text-sm sm:text-base font-bold text-white shadow-lg"
              >
                Go to Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  search={{ tab: "signup" }}
                  className="inline-flex items-center gap-2 rounded-2xl gradient-primary-bg px-8 py-3.5 text-sm sm:text-base font-bold text-white shadow-lg"
                >
                  Sign up Free <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/auth"
                  search={{ tab: "login" }}
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/8 px-8 py-3.5 text-sm sm:text-base font-semibold text-white hover:bg-white/15"
                >
                  Log in
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/10 px-6 py-8 text-center text-xs text-slate-400/75">
        © 2026 Disha AI • Learn • Analyze • Grow
      </footer>
    </main>
  );
}
