import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  DollarSign,
  Bookmark,
  ExternalLink,
  Briefcase,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Globe,
} from "lucide-react";
import type { CompanyJob } from "@/lib/company-explorer.functions";

interface CompanyJobs3DStageProps {
  jobs: CompanyJob[];
  savedJobIds: Set<string>;
  onToggleSave: (job: CompanyJob) => void;
  isSaving?: boolean;
}

export function CompanyJobs3DStage({
  jobs,
  savedJobIds,
  onToggleSave,
  isSaving,
}: CompanyJobs3DStageProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [autoCycle, setAutoCycle] = useState(false);

  const visibleJobs = jobs.slice(0, 10);
  const safeIndex = Math.min(activeIndex, Math.max(0, visibleJobs.length - 1));

  useEffect(() => {
    if (!autoCycle || visibleJobs.length <= 1) return;
    const id = setInterval(() => {
      setDirection(1);
      setActiveIndex((prev) => (prev + 1) % visibleJobs.length);
    }, 4200);
    return () => clearInterval(id);
  }, [autoCycle, visibleJobs.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowLeft") {
        setDirection(-1);
        setActiveIndex((prev) => Math.max(0, prev - 1));
      }
      if (e.key === "ArrowRight") {
        setDirection(1);
        setActiveIndex((prev) => Math.min(visibleJobs.length - 1, prev + 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visibleJobs.length]);

  if (!jobs || jobs.length === 0) return null;

  const current = visibleJobs[safeIndex];
  const isSaved = savedJobIds.has(current.id);
  const roundedScore = Math.round(current.matchScore);
  const isIntern = current.type === "internship";

  const goTo = (idx: number) => {
    setDirection(idx >= safeIndex ? 1 : -1);
    setActiveIndex(idx);
  };

  return (
    <div className="relative w-full rounded-3xl border border-border bg-card/90 backdrop-blur-xl p-5 sm:p-8 shadow-lg overflow-hidden">
      {/* Subtle Ambient Accent */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-secondary/10 blur-3xl" />

      {/* Top Controls Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex items-center gap-2 rounded-full bg-muted px-3.5 py-1.5 text-xs font-semibold text-foreground border border-border">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <span>Spotlight View — Use arrows to browse</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoCycle((v) => !v)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold border transition-colors cursor-pointer ${
              autoCycle
                ? "bg-primary text-white border-primary"
                : "bg-muted border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {autoCycle ? "Pause Auto-Play" : "Auto-Play"}
          </button>

          <span className="rounded-full bg-muted border border-border px-3 py-1.5 text-xs font-mono font-bold text-foreground">
            {safeIndex + 1} / {visibleJobs.length}
          </span>
        </div>
      </div>

      {/* Main Spotlight Card with Prev/Next */}
      <div className="relative z-10 flex items-center gap-3 sm:gap-5">
        <button
          type="button"
          onClick={() => goTo(Math.max(0, safeIndex - 1))}
          disabled={safeIndex === 0}
          className="p-2.5 sm:p-3 rounded-2xl bg-muted hover:bg-primary hover:text-white border border-border text-foreground transition-all disabled:opacity-30 cursor-pointer shrink-0"
          aria-label="Previous job"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={current.id}
              custom={direction}
              initial={{ opacity: 0, x: direction * 36 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -36 }}
              transition={{ duration: 0.28, ease: "easeOut" }}
              className="rounded-3xl border border-border bg-background p-6 sm:p-8 shadow-md space-y-5"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 text-primary font-black text-xl flex items-center justify-center border border-primary/25 shrink-0">
                    {current.company.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-primary truncate">{current.company}</div>
                    <h3 className="text-lg sm:text-xl font-extrabold text-foreground leading-snug">
                      {current.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => onToggleSave(current)}
                  className={`p-2.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
                    isSaved
                      ? "bg-amber-400/15 border-amber-400/40 text-amber-500"
                      : "bg-muted border-border text-muted-foreground hover:text-foreground"
                  }`}
                  title={isSaved ? "Remove bookmark" : "Save job"}
                >
                  <Bookmark className={`w-4 h-4 ${isSaved ? "fill-amber-400" : ""}`} />
                </button>
              </div>

              {/* Metadata Pills */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-muted border border-border text-muted-foreground font-medium">
                  <MapPin className="w-3.5 h-3.5 text-primary" /> {current.location}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 font-bold">
                  <DollarSign className="w-3.5 h-3.5" /> {current.salary}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border font-semibold ${
                    isIntern
                      ? "bg-purple-500/10 text-purple-500 border-purple-500/25"
                      : "bg-blue-500/10 text-blue-500 border-blue-500/25"
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5" /> {isIntern ? "Internship" : "Full-Time"}
                </span>
                {current.isRemote && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-cyan-500/10 text-cyan-500 border border-cyan-500/25 font-bold">
                    <Globe className="w-3 h-3" /> Remote
                  </span>
                )}
              </div>

              {/* Resume Match Bar */}
              <div className="rounded-2xl border border-border bg-muted/40 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-primary" /> Resume Skill Match
                  </span>
                  <span className="text-sm font-black text-emerald-500">{roundedScore}% Match</span>
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${roundedScore}%` }}
                    transition={{ duration: 0.6 }}
                    className="h-full rounded-full bg-gradient-to-r from-primary to-secondary"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {current.matchingSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-semibold text-emerald-600 dark:text-emerald-300"
                    >
                      ✓ {s}
                    </span>
                  ))}
                  {current.missingSkills.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] font-semibold text-amber-600 dark:text-amber-300"
                    >
                      + {s}
                    </span>
                  ))}
                </div>
              </div>

              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-3">
                {current.description}
              </p>

              {/* Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
                <span className="text-xs text-muted-foreground font-medium">
                  {current.experienceLevel}
                </span>
                <a
                  href={current.redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-primary to-secondary text-white text-xs sm:text-sm font-bold shadow-sm hover:opacity-95 transition-opacity"
                >
                  Apply on Original Listing <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        <button
          type="button"
          onClick={() => goTo(Math.min(visibleJobs.length - 1, safeIndex + 1))}
          disabled={safeIndex >= visibleJobs.length - 1}
          className="p-2.5 sm:p-3 rounded-2xl bg-muted hover:bg-primary hover:text-white border border-border text-foreground transition-all disabled:opacity-30 cursor-pointer shrink-0"
          aria-label="Next job"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* Dot Indicators */}
      <div className="relative z-10 flex items-center justify-center gap-1.5 mt-6">
        {visibleJobs.map((j, idx) => (
          <button
            key={j.id}
            type="button"
            onClick={() => goTo(idx)}
            className={`h-2 rounded-full transition-all cursor-pointer ${
              idx === safeIndex ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30 hover:bg-muted-foreground/60"
            }`}
            aria-label={`View job ${idx + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
