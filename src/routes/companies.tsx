// src/routes/companies.tsx
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useMemo } from "react";
import {
  Search, Building2, MapPin, DollarSign, ExternalLink,
  Bookmark, BookmarkCheck, Sparkles, Briefcase,
  Globe, Loader2, LayoutGrid, Compass
} from "lucide-react";
import { toast } from "sonner";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { CompanyJobs3DStage } from "@/components/three/CompanyJobs3DStage";
import {
  searchCompanyCareers,
  toggleSaveJob,
  listSavedJobs,
  type CompanyJob
} from "@/lib/company-explorer.functions";

export const Route = createFileRoute("/companies")({
  head: () => ({ meta: [{ title: "Company Career Explorer — Disha AI" }] }),
  component: () => (
    <AuthGate>
      <CompanyExplorer />
    </AuthGate>
  ),
});

const POPULAR_COMPANIES = [
  "Google", "Microsoft", "Amazon", "Tata", "Infosys",
  "Flipkart", "Meta", "NVIDIA", "Apple", "Accenture", "Wipro"
];

const COUNTRIES = [
  { code: "in", name: "India 🇮🇳", currency: "₹" },
  { code: "us", name: "United States 🇺🇸", currency: "$" },
  { code: "gb", name: "United Kingdom 🇬🇧", currency: "£" },
  { code: "ca", name: "Canada 🇨🇦", currency: "$" },
  { code: "de", name: "Germany 🇩🇪", currency: "€" },
  { code: "sg", name: "Singapore 🇸🇬", currency: "$" },
  { code: "au", name: "Australia 🇦🇺", currency: "$" },
];

function MatchScoreRing({ score }: { score: number }) {
  const R = 18;
  const C = 2 * Math.PI * R;
  const strokeColor = score >= 80 ? "#10B981" : score >= 65 ? "#06B6D4" : "#F59E0B";

  return (
    <div className="relative grid h-11 w-11 place-items-center shrink-0">
      <svg viewBox="0 0 44 44" className="-rotate-90 w-full h-full">
        <circle cx="22" cy="22" r={R} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="4" />
        <motion.circle
          cx="22"
          cy="22"
          r={R}
          fill="none"
          stroke={strokeColor}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C * (1 - score / 100) }}
          transition={{ duration: 0.85, ease: "easeOut" }}
        />
      </svg>
      <span className="absolute text-[10px] font-black text-foreground">{score}%</span>
    </div>
  );
}

function CompanyExplorer() {
  const queryClient = useQueryClient();

  // Search & filter states
  const [searchTerm, setSearchTerm] = useState("Google");
  const [activeCompany, setActiveCompany] = useState("Google");
  const [country, setCountry] = useState("in");
  const [jobType, setJobType] = useState<"all" | "job" | "internship">("all");
  const [experience, setExperience] = useState<"all" | "entry" | "mid" | "senior">("all");
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"match" | "date">("match");
  const [viewTab, setViewTab] = useState<"explore" | "saved">("explore");
  const [displayMode, setDisplayMode] = useState<"grid" | "orbit">("grid");
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  // Server functions
  const searchCareersFn = useServerFn(searchCompanyCareers);
  const toggleSaveFn = useServerFn(toggleSaveJob);
  const getSavedJobsFn = useServerFn(listSavedJobs);

  // Query: Live Company Careers
  const {
    data: searchData,
    isLoading: loadingJobs,
  } = useQuery({
    queryKey: ["company-careers", activeCompany, country, jobType, experience, remoteOnly],
    queryFn: () =>
      searchCareersFn({
        data: {
          company: activeCompany,
          country,
          jobType,
          experience,
          remoteOnly,
          page: 1,
        },
      }),
    staleTime: 1000 * 60 * 5,
  });

  // Query: User Bookmarked / Saved Jobs
  const { data: savedJobsList = [] } = useQuery({
    queryKey: ["saved-jobs"],
    queryFn: () => getSavedJobsFn(),
  });

  // Mutation: Toggle Save Job
  const saveMutation = useMutation({
    mutationFn: (job: CompanyJob) =>
      toggleSaveFn({
        data: {
          jobId: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          salary: job.salary,
          redirectUrl: job.redirectUrl,
          jobType: job.type,
          description: job.description,
          matchScore: job.matchScore,
          matchingSkills: job.matchingSkills,
          missingSkills: job.missingSkills,
          country: job.country,
        },
      }),
    onSuccess: (result, job) => {
      queryClient.invalidateQueries({ queryKey: ["saved-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["company-careers"] });
      if (result.isSaved) {
        toast.success(`Saved "${job.title}" at ${job.company} to your bookmarks!`);
      } else {
        toast.info(`Removed "${job.title}" from bookmarks.`);
      }
    },
    onError: () => {
      toast.error("Failed to update bookmark status");
    },
  });

  const savedJobIds = useMemo(() => new Set(savedJobsList.map((j) => j.id)), [savedJobsList]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setActiveCompany(searchTerm.trim());
  }

  function handleTagClick(company: string) {
    setSearchTerm(company);
    setActiveCompany(company);
  }

  const jobsToDisplay = useMemo(() => {
    const list = viewTab === "saved" ? [...savedJobsList] : [...(searchData?.jobs || [])];
    if (sortBy === "match") {
      list.sort((a, b) => b.matchScore - a.matchScore);
    } else {
      list.sort((a, b) => new Date(b.created).getTime() - new Date(a.created).getTime());
    }
    return list;
  }, [viewTab, searchData?.jobs, savedJobsList, sortBy]);

  function getRelativeTime(isoString: string) {
    try {
      const diffDays = Math.floor((Date.now() - new Date(isoString).getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays <= 0) return "Posted today";
      if (diffDays === 1) return "1 day ago";
      if (diffDays < 7) return `${diffDays} days ago`;
      if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
      return new Date(isoString).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "Recently";
    }
  }

  return (
    <AppShell>
      <div className="w-full min-h-screen pb-24 space-y-7 max-w-6xl mx-auto py-4 sm:py-6">
        
        {/* Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="border-b border-border/70 pb-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary mb-3">
            <Building2 className="w-3.5 h-3.5" />
            Adzuna-Powered Career Intelligence
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            Company Career <span className="gradient-text">Explorer</span>
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 max-w-2xl leading-relaxed">
            Search any company in India or internationally to view live jobs and internships, compare skill alignment with your resume, and apply directly.
          </p>
        </motion.div>

        {/* Search & Quick Company Bar */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="card rounded-3xl p-5 sm:p-6 border border-border bg-card/90 backdrop-blur-xl shadow-sm space-y-4"
        >
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search any company (e.g. Google, Microsoft, Amazon, Infosys, Flipkart, Apple)..."
                className="w-full pl-11 pr-4 py-3 rounded-2xl border border-border bg-muted/40 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all"
              />
            </div>

            <motion.button
              type="submit"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={loadingJobs || !searchTerm.trim()}
              className="px-6 py-3 bg-gradient-to-r from-primary to-secondary text-white rounded-2xl text-xs sm:text-sm font-bold shadow-md shadow-primary/20 hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loadingJobs ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              Explore Company
            </motion.button>
          </form>

          {/* Popular Company Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/50">
            <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider mr-1">
              Popular:
            </span>
            {POPULAR_COMPANIES.map((company) => {
              const isSelected = activeCompany.toLowerCase() === company.toLowerCase();
              return (
                <button
                  key={company}
                  onClick={() => handleTagClick(company)}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? "bg-primary text-white shadow-sm shadow-primary/25"
                      : "bg-muted/80 hover:bg-muted text-muted-foreground hover:text-foreground border border-border/60"
                  }`}
                >
                  {company}
                </button>
              );
            })}
          </div>
        </motion.div>

        {/* Filter Toolbar & View Mode Switcher */}
        <div className="card rounded-2xl p-4 sm:p-5 border border-border bg-card/85 backdrop-blur-xl shadow-sm space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            
            {/* View Tabs: Explore vs Saved */}
            <div className="flex flex-wrap items-center gap-2 border-b lg:border-b-0 pb-3 lg:pb-0 border-border/60">
              <button
                onClick={() => setViewTab("explore")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  viewTab === "explore"
                    ? "bg-primary text-white shadow-sm shadow-primary/25"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Openings at {activeCompany}</span>
                {searchData?.jobs && (
                  <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white/20 text-white font-mono">
                    {searchData.jobs.length}
                  </span>
                )}
              </button>

              <button
                onClick={() => setViewTab("saved")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  viewTab === "saved"
                    ? "bg-primary text-white shadow-sm shadow-primary/25"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                <BookmarkCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>Saved Jobs</span>
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-400/20 text-amber-500 font-mono">
                  {savedJobsList.length}
                </span>
              </button>
            </div>

            {/* Right Controls: Grid / Orbit Switcher + Status */}
            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
              <div className="inline-flex items-center rounded-xl bg-muted/70 p-1 border border-border">
                <button
                  type="button"
                  onClick={() => setDisplayMode("grid")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    displayMode === "grid"
                      ? "bg-primary text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> Grid View
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode("orbit")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    displayMode === "orbit"
                      ? "bg-primary text-white shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Compass className="w-3.5 h-3.5" /> Spotlight View
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>
                  {searchData?.isMock
                    ? "Simulated Adzuna Feed"
                    : "Live Adzuna API Stream"}
                </span>
              </div>
            </div>
          </div>

          {/* Filter Controls Row */}
          {viewTab === "explore" && (
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 pt-3 border-t border-border/50 text-xs">
              <div>
                <label className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">
                  Country
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full bg-background border border-border rounded-xl p-2.5 text-xs text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">
                  Job Type
                </label>
                <select
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value as any)}
                  className="w-full bg-background border border-border rounded-xl p-2.5 text-xs text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
                >
                  <option value="all">All (Jobs & Interns)</option>
                  <option value="job">Full-Time Jobs</option>
                  <option value="internship">Internships Only</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">
                  Experience Level
                </label>
                <select
                  value={experience}
                  onChange={(e) => setExperience(e.target.value as any)}
                  className="w-full bg-background border border-border rounded-xl p-2.5 text-xs text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
                >
                  <option value="all">All Experience Levels</option>
                  <option value="entry">Entry Level / Fresher</option>
                  <option value="mid">Mid Level</option>
                  <option value="senior">Senior / Lead</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">
                  Sort Opportunities
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="w-full bg-background border border-border rounded-xl p-2.5 text-xs text-foreground outline-none focus:border-primary transition-colors cursor-pointer"
                >
                  <option value="match">Highest Resume Match %</option>
                  <option value="date">Most Recent Listings</option>
                </select>
              </div>

              <div className="col-span-2 sm:col-span-1 flex flex-col justify-end">
                <button
                  type="button"
                  onClick={() => setRemoteOnly(!remoteOnly)}
                  className={`w-full p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                    remoteOnly
                      ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-500"
                      : "bg-muted/50 border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Remote Only {remoteOnly ? "✓" : ""}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Jobs Showcase */}
        <div>
          {loadingJobs && viewTab === "explore" ? (
            <div className="card rounded-3xl p-16 text-center border border-border bg-card/85 backdrop-blur-xl">
              <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-3" />
              <h3 className="text-sm font-bold text-foreground">
                Fetching Live Opportunities at {activeCompany}...
              </h3>
              <p className="text-xs text-muted-foreground mt-1">
                Matching job requirements against your resume skills.
              </p>
            </div>
          ) : jobsToDisplay.length === 0 ? (
            <div className="card rounded-3xl p-16 text-center border border-border bg-card/85 backdrop-blur-xl space-y-3">
              <Building2 className="w-12 h-12 text-muted-foreground/50 mx-auto" />
              <h3 className="text-base font-bold text-foreground">
                {viewTab === "saved"
                  ? "No saved jobs yet"
                  : `No current openings found matching criteria at ${activeCompany}`}
              </h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
                {viewTab === "saved"
                  ? "Bookmark positions from the Company Explorer to easily revisit and apply later."
                  : "Try clearing filters (e.g. Remote or Experience), changing the target country, or exploring another company."}
              </p>
              {viewTab === "saved" && (
                <button
                  onClick={() => setViewTab("explore")}
                  className="px-4 py-2 bg-primary text-white text-xs font-bold rounded-xl hover:bg-primary/90 transition-colors cursor-pointer"
                >
                  Explore Companies Now
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-8">
              {/* Optional Orbit View */}
              {displayMode === "orbit" && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.35 }}
                >
                  <CompanyJobs3DStage
                    jobs={jobsToDisplay}
                    savedJobIds={savedJobIds}
                    onToggleSave={(job) => saveMutation.mutate(job)}
                    isSaving={saveMutation.isPending}
                  />
                </motion.div>
              )}

              {/* Clean Responsive Grid View (Default) */}
              {displayMode === "grid" && (
                <div className="grid gap-6 md:grid-cols-2">
                  <AnimatePresence mode="popLayout">
                    {jobsToDisplay.map((job, idx) => {
                      const isSaved = savedJobIds.has(job.id);
                      const isExpanded = expandedJobId === job.id;

                      const matchBadge =
                        job.matchScore >= 80
                          ? "text-emerald-500 bg-emerald-500/10 border-emerald-500/25"
                          : job.matchScore >= 65
                          ? "text-cyan-500 bg-cyan-500/10 border-cyan-500/25"
                          : "text-amber-500 bg-amber-500/10 border-amber-500/25";

                      return (
                        <motion.div
                          key={job.id}
                          layout
                          initial={{ opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ delay: Math.min(idx * 0.04, 0.25) }}
                          whileHover={{ y: -4 }}
                          className="card rounded-3xl p-6 border border-border bg-card/95 hover:border-primary/45 hover:shadow-lg transition-all duration-200 flex flex-col justify-between space-y-4"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-3 mb-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary/20 via-primary/10 to-secondary/20 text-primary font-black text-lg flex items-center justify-center border border-primary/25 shrink-0">
                                  {job.company.charAt(0).toUpperCase()}
                                </div>

                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-bold text-foreground truncate">
                                      {job.company}
                                    </span>
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                                  </div>
                                  <h3 className="text-sm sm:text-base font-bold text-foreground tracking-tight leading-snug line-clamp-2">
                                    {job.title}
                                  </h3>
                                </div>
                              </div>

                              <button
                                onClick={() => saveMutation.mutate(job)}
                                disabled={saveMutation.isPending}
                                className={`p-2 rounded-xl border transition-all cursor-pointer shrink-0 ${
                                  isSaved
                                    ? "bg-amber-400/15 border-amber-400/40 text-amber-500 hover:bg-amber-400/25"
                                    : "bg-muted/50 border-border text-muted-foreground hover:text-foreground hover:bg-muted"
                                }`}
                                title={isSaved ? "Remove bookmark" : "Save this job"}
                              >
                                <Bookmark className={`w-4 h-4 ${isSaved ? "fill-amber-400" : ""}`} />
                              </button>
                            </div>

                            {/* Metadata Chips */}
                            <div className="flex flex-wrap items-center gap-2 text-xs mb-3">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-muted-foreground border border-border text-[11px] font-medium">
                                <MapPin className="w-3 h-3 text-primary" /> {job.location}
                              </span>

                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 text-[11px] font-bold">
                                <DollarSign className="w-3 h-3" /> {job.salary}
                              </span>

                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                                  job.type === "internship"
                                    ? "bg-purple-500/10 text-purple-500 border-purple-500/20"
                                    : "bg-blue-500/10 text-blue-500 border-blue-500/20"
                                }`}
                              >
                                <Briefcase className="w-3 h-3" />{" "}
                                {job.type === "internship" ? "Internship" : "Full-Time"}
                              </span>

                              {job.isRemote && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-500/10 text-cyan-500 border border-cyan-500/20 text-[10px] font-bold">
                                  Remote
                                </span>
                              )}

                              <span className="text-[10px] text-muted-foreground ml-auto">
                                {getRelativeTime(job.created)}
                              </span>
                            </div>

                            {/* Resume Fit Analysis Box */}
                            <div className="rounded-2xl p-3.5 bg-muted/40 border border-border/70 space-y-2.5 mb-3">
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                                  <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                                    Resume Fit Analysis
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <MatchScoreRing score={Math.round(job.matchScore)} />
                                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${matchBadge}`}>
                                    Match
                                  </span>
                                </div>
                              </div>

                              {job.matchingSkills.length > 0 && (
                                <div>
                                  <span className="text-[9px] uppercase font-bold text-emerald-500 block mb-1">
                                    ✓ Matching Skills from your Profile:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {job.matchingSkills.map((s) => (
                                      <span
                                        key={s}
                                        className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 text-[10px] font-semibold"
                                      >
                                        {s}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {job.missingSkills.length > 0 && (
                                <div>
                                  <span className="text-[9px] uppercase font-bold text-amber-500 block mb-1">
                                    + Skills Mentioned in Listing:
                                  </span>
                                  <div className="flex flex-wrap gap-1">
                                    {job.missingSkills.map((s) => (
                                      <span
                                        key={s}
                                        className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20 text-[10px] font-semibold"
                                      >
                                        {s}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {job.recommendation && (
                                <p className="text-[11px] text-muted-foreground leading-relaxed italic border-t border-border/50 pt-2">
                                  💡 {job.recommendation}
                                </p>
                              )}
                            </div>

                            {/* Description */}
                            <div className="text-xs text-muted-foreground leading-relaxed">
                              <p className={isExpanded ? "" : "line-clamp-2"}>
                                {job.description}
                              </p>
                              {job.description.length > 120 && (
                                <button
                                  onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                                  className="text-[11px] text-primary hover:underline font-bold mt-1 inline-block cursor-pointer"
                                >
                                  {isExpanded ? "Show less" : "Read more"}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Card Footer */}
                          <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
                            <div className="text-[10px] text-muted-foreground font-medium">
                              {job.experienceLevel}
                            </div>

                            <a
                              href={job.redirectUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-primary to-secondary text-white rounded-xl text-xs font-bold shadow-sm shadow-primary/20 hover:opacity-95 transition-all cursor-pointer"
                            >
                              Apply on Original Listing <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </AppShell>
  );
}
