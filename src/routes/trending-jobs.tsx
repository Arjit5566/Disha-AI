import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useMemo, useEffect, useRef } from "react";
import gsap from "gsap";
import {
  Flame,
  Search,
  MapPin,
  DollarSign,
  Briefcase,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  Sparkles,
  Brain,
  Database,
  Code,
  Globe,
  Shield,
  Cloud,
  Palette,
  Layers,
  Megaphone,
  TrendingUp,
  AlertCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Clock,
  CheckCircle2,
  BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
} from "recharts";
import { toast } from "sonner";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { Tilt3DCard } from "@/components/effects/Tilt3DCard";
import { toggleSaveJob } from "@/lib/company-explorer.functions";
import {
  getTrendingJobs,
  listSavedTrendingJobs,
  updateSavedJobStatus,
  TRENDING_CATEGORIES,
  type TrendingJob,
  type ApplicationStatus,
} from "@/lib/trending-jobs.functions";

export const Route = createFileRoute("/trending-jobs")({
  head: () => ({ meta: [{ title: "Trending Jobs — Disha AI" }] }),
  component: () => (
    <AuthGate>
      <TrendingJobsPage />
    </AuthGate>
  ),
});

const CATEGORY_META: Record<string, { icon: any; color: string; short: string }> = {
  "all": { icon: Flame, color: "#8B5CF6", short: "All Trending" },
  "ai-ml": { icon: Brain, color: "#A855F7", short: "AI & ML" },
  "data-science": { icon: Database, color: "#06B6D4", short: "Data Science" },
  "software-dev": { icon: Code, color: "#3B82F6", short: "Software Dev" },
  "web-dev": { icon: Globe, color: "#10B981", short: "Web Dev" },
  "cybersecurity": { icon: Shield, color: "#EF4444", short: "Cybersecurity" },
  "cloud": { icon: Cloud, color: "#0EA5E9", short: "Cloud Computing" },
  "ui-ux": { icon: Palette, color: "#EC4899", short: "UI/UX Design" },
  "product-mgmt": { icon: Layers, color: "#F59E0B", short: "Product Mgmt" },
  "digital-marketing": { icon: Megaphone, color: "#14B8A6", short: "Digital Marketing" },
};

const COUNTRIES = [
  { code: "in", name: "India" },
  { code: "us", name: "United States" },
  { code: "gb", name: "United Kingdom" },
  { code: "ca", name: "Canada" },
  { code: "de", name: "Germany" },
  { code: "sg", name: "Singapore" },
  { code: "au", name: "Australia" },
];

const STATUS_OPTIONS: ApplicationStatus[] = ["Saved", "Applied", "Interviewing", "Offer"];

function TrendingJobsPage() {
  const queryClient = useQueryClient();
  const headerRef = useRef<HTMLDivElement>(null);

  // Tabs: "discover" | "insights" | "saved"
  const [activeTab, setActiveTab] = useState<"discover" | "insights" | "saved">("discover");

  // Search & Filter states
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [country, setCountry] = useState("in");
  const [cityInput, setCityInput] = useState("");
  const [city, setCity] = useState("");
  const [jobType, setJobType] = useState<"all" | "full_time" | "part_time" | "internship">("all");
  const [experience, setExperience] = useState<"all" | "entry" | "mid" | "senior">("all");
  const [workMode, setWorkMode] = useState<"all" | "remote" | "onsite" | "hybrid">("all");
  const [salaryMin, setSalaryMin] = useState(0);
  const [sortBy, setSortBy] = useState<"relevance" | "newest" | "salary">("relevance");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!headerRef.current) return;
    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (prefersReduced) return;
    const ctx = gsap.context(() => {
      gsap.from(".tj-stat-pill", {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
        ease: "power2.out",
      });
    }, headerRef);
    return () => ctx.revert();
  }, []);

  const fetchTrendingFn = useServerFn(getTrendingJobs);
  const toggleSaveFn = useServerFn(toggleSaveJob);
  const listSavedFn = useServerFn(listSavedTrendingJobs);
  const updateStatusFn = useServerFn(updateSavedJobStatus);

  const {
    data: jobsData,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: [
      "trending-jobs",
      query,
      category,
      country,
      city,
      jobType,
      experience,
      workMode,
      salaryMin,
      sortBy,
      page,
    ],
    queryFn: () =>
      fetchTrendingFn({
        data: {
          query,
          category,
          country,
          city,
          jobType,
          experience,
          workMode,
          salaryMin,
          sortBy,
          page,
        },
      }),
    staleTime: 1000 * 60 * 5,
  });

  const { data: savedJobs = [] } = useQuery({
    queryKey: ["saved-trending-jobs"],
    queryFn: () => listSavedFn(),
  });

  const savedIds = useMemo(() => new Set(savedJobs.map((j) => j.id)), [savedJobs]);

  const bookmarkMutation = useMutation({
    mutationFn: (job: TrendingJob) =>
      toggleSaveFn({
        data: {
          jobId: job.id,
          title: job.title,
          company: job.company,
          location: job.location,
          salary: job.salary || undefined,
          redirectUrl: job.redirectUrl,
          jobType: job.employmentType === "Internship" ? "internship" : "job",
          description: job.description,
          matchScore: job.matchScore ?? 0,
          matchingSkills: job.matchingSkills,
          missingSkills: job.missingSkills,
          country: job.country,
        },
      }),
    onSuccess: (res, job) => {
      queryClient.invalidateQueries({ queryKey: ["saved-trending-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["trending-jobs"] });
      toast.success(res.isSaved ? `Saved "${job.title}"` : `Removed "${job.title}" from saved jobs`);
    },
    onError: () => toast.error("Failed to update bookmark"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ jobId, status }: { jobId: string; status: ApplicationStatus }) =>
      updateStatusFn({ data: { jobId, status } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-trending-jobs"] });
      toast.success("Application status updated");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Failed to update status"),
  });

  function applyQuickPreset(preset: "ai" | "internships" | "remote" | "latest") {
    setActiveTab("discover");
    setPage(1);
    if (preset === "ai") {
      setCategory("ai-ml");
      setJobType("all");
      setWorkMode("all");
      setSortBy("relevance");
    } else if (preset === "internships") {
      setCategory("all");
      setJobType("internship");
      setWorkMode("all");
      setSortBy("newest");
    } else if (preset === "remote") {
      setCategory("all");
      setJobType("all");
      setWorkMode("remote");
      setSortBy("newest");
    } else if (preset === "latest") {
      setCategory("all");
      setJobType("all");
      setWorkMode("all");
      setSortBy("newest");
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPage(1);
    setQuery(searchInput.trim());
    setCity(cityInput.trim());
  }

  const jobs = jobsData?.jobs ?? [];
  const insights = jobsData?.insights;
  const totalPages = Math.max(1, Math.min(20, Math.ceil((jobsData?.totalCount || 0) / 20)));

  const formatPosted = (iso: string) => {
    try {
      const diff = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60 * 24));
      if (diff <= 0) return "Today";
      if (diff === 1) return "1d ago";
      if (diff < 7) return `${diff}d ago`;
      return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "Recent";
    }
  };

  return (
    <AppShell>
      <div ref={headerRef} className="w-full min-h-screen pb-24 space-y-7 max-w-6xl mx-auto py-4 sm:py-6">
        {/* Hero Header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="border-b border-border/70 pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary mb-3">
              <Flame className="w-3.5 h-3.5" /> Real-Time Market Demand • Adzuna Feed
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
              Trending <span className="gradient-text">Jobs & Internships</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1.5 max-w-2xl leading-relaxed">
              Discover live hiring demand across top tech & product domains, inspect in-demand skills, and see personalized resume fit scores.
            </p>
          </div>

          {/* Quick Market Presets */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: "ai" as const, label: "Trending AI Jobs", icon: Brain },
              { id: "internships" as const, label: "Popular Internships", icon: Sparkles },
              { id: "remote" as const, label: "Remote & WFH", icon: Globe },
              { id: "latest" as const, label: "Latest Openings", icon: Clock },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyQuickPreset(p.id)}
                className="tj-stat-pill inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/85 hover:border-primary/45 px-3 py-2 text-xs font-bold text-foreground transition-all cursor-pointer"
              >
                <p.icon className="w-3.5 h-3.5 text-primary" />
                {p.label}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Personalization Context Strip */}
        <div className="card rounded-2xl p-4 border border-border bg-card/80 backdrop-blur-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-primary/15 border border-primary/25 flex items-center justify-center text-primary shrink-0">
              <TrendingUp className="w-4.5 h-4.5" />
            </div>
            <div className="text-xs">
              {jobsData?.userSkillsCount ? (
                <span>
                  Resume personalization active:{" "}
                  <strong className="text-foreground">{jobsData.userSkillsCount} skills</strong>
                  {jobsData.userTargetRole ? (
                    <>
                      {" "}for <strong className="text-primary">{jobsData.userTargetRole}</strong>
                    </>
                  ) : null}
                </span>
              ) : (
                <span>
                  Upload your resume on the{" "}
                  <Link to="/dashboard" className="text-primary font-bold hover:underline">
                    Dashboard
                  </Link>{" "}
                  to unlock personalized resume match percentages.
                </span>
              )}
            </div>
          </div>

          {/* Section View Tabs */}
          <div className="flex items-center gap-1.5 bg-muted/70 p-1 rounded-xl border border-border self-start sm:self-auto">
            {[
              { id: "discover" as const, label: "Live Jobs" },
              { id: "insights" as const, label: "Trending Insights" },
              { id: "saved" as const, label: `Saved (${savedJobs.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === t.id
                    ? "bg-primary text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* 9+ Trending Category Cards */}
        {activeTab !== "saved" && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {TRENDING_CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat.id] || CATEGORY_META.all;
              const Icon = meta.icon;
              const active = category === cat.id;
              return (
                <motion.button
                  key={cat.id}
                  type="button"
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    setCategory(cat.id);
                    setQuery("");
                    setSearchInput("");
                    setPage(1);
                  }}
                  className={`text-left rounded-2xl p-3.5 border transition-all cursor-pointer flex items-center gap-3 ${
                    active
                      ? "bg-primary/12 border-primary shadow-md shadow-primary/10"
                      : "bg-card/85 border-border hover:border-primary/40"
                  }`}
                >
                  <div
                    className="h-9 w-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ background: `${meta.color}20`, border: `1px solid ${meta.color}40` }}
                  >
                    <Icon className="w-4 h-4" style={{ color: meta.color }} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-foreground truncate">{meta.short}</div>
                    <div className="text-[10px] text-muted-foreground truncate">
                      {active ? "Selected" : "View jobs"}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}

        {/* Search & Filters */}
        {activeTab !== "saved" && (
          <div className="card rounded-3xl p-5 border border-border bg-card/90 backdrop-blur-xl shadow-sm space-y-4">
            <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="relative sm:col-span-6">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search job title, skill, or company..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-background text-xs sm:text-sm outline-none focus:border-primary"
                />
              </div>

              <div className="relative sm:col-span-4">
                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  placeholder="City or region (e.g. Bengaluru, London)"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border bg-background text-xs sm:text-sm outline-none focus:border-primary"
                />
              </div>

              <button
                type="submit"
                disabled={isFetching}
                className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-primary to-secondary text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-95 disabled:opacity-50"
              >
                <Search className="w-3.5 h-3.5" /> Search
              </button>
            </form>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-border/60 text-xs">
              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground block mb-1">Country</label>
                <select
                  value={country}
                  onChange={(e) => { setCountry(e.target.value); setPage(1); }}
                  className="w-full bg-background border border-border rounded-xl p-2 text-xs outline-none focus:border-primary"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground block mb-1">Job Type</label>
                <select
                  value={jobType}
                  onChange={(e) => { setJobType(e.target.value as any); setPage(1); }}
                  className="w-full bg-background border border-border rounded-xl p-2 text-xs outline-none focus:border-primary"
                >
                  <option value="all">All Types</option>
                  <option value="full_time">Full-Time</option>
                  <option value="internship">Internship</option>
                  <option value="part_time">Part-Time</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground block mb-1">Experience</label>
                <select
                  value={experience}
                  onChange={(e) => { setExperience(e.target.value as any); setPage(1); }}
                  className="w-full bg-background border border-border rounded-xl p-2 text-xs outline-none focus:border-primary"
                >
                  <option value="all">All Levels</option>
                  <option value="entry">Entry / Fresher</option>
                  <option value="mid">Mid Level</option>
                  <option value="senior">Senior / Lead</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground block mb-1">Work Mode</label>
                <select
                  value={workMode}
                  onChange={(e) => { setWorkMode(e.target.value as any); setPage(1); }}
                  className="w-full bg-background border border-border rounded-xl p-2 text-xs outline-none focus:border-primary"
                >
                  <option value="all">All Modes</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="onsite">On-Site</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground block mb-1">Min Salary</label>
                <select
                  value={salaryMin}
                  onChange={(e) => { setSalaryMin(Number(e.target.value)); setPage(1); }}
                  className="w-full bg-background border border-border rounded-xl p-2 text-xs outline-none focus:border-primary"
                >
                  <option value={0}>Any Salary</option>
                  <option value={300000}>300k+ / ₹3L+</option>
                  <option value={600000}>600k+ / ₹6L+</option>
                  <option value={1000000}>1M+ / ₹10L+</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase text-muted-foreground block mb-1">Sort By</label>
                <select
                  value={sortBy}
                  onChange={(e) => { setSortBy(e.target.value as any); setPage(1); }}
                  className="w-full bg-background border border-border rounded-xl p-2 text-xs outline-none focus:border-primary"
                >
                  <option value="relevance">Relevance</option>
                  <option value="newest">Newest First</option>
                  <option value="salary">Highest Salary</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: DISCOVER LIVE JOBS */}
        {activeTab === "discover" && (
          <div className="space-y-6">
            {isLoading ? (
              <div className="grid gap-6 md:grid-cols-2">
                {[...Array(4)].map((_, idx) => (
                  <div key={idx} className="card rounded-3xl p-6 border border-border space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="h-11 w-11 rounded-2xl skeleton" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3 w-28 rounded skeleton" />
                        <div className="h-4 w-56 rounded skeleton" />
                      </div>
                    </div>
                    <div className="h-16 w-full rounded-2xl skeleton" />
                    <div className="h-10 w-full rounded-xl skeleton" />
                  </div>
                ))}
              </div>
            ) : jobsData?.error ? (
              <div className="card rounded-3xl p-12 text-center border border-destructive/30 bg-destructive/5 space-y-3">
                <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
                <h3 className="text-base font-bold text-foreground">Unable to Fetch Live Listings</h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">{jobsData.error}</p>
                <button
                  onClick={() => refetch()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Retry
                </button>
              </div>
            ) : jobs.length === 0 ? (
              <div className="card rounded-3xl p-14 text-center border border-border space-y-3">
                <Briefcase className="w-10 h-10 text-muted-foreground/50 mx-auto" />
                <h3 className="text-base font-bold text-foreground">No Matching Real-Time Listings Found</h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Try broadening your city, salary, or work-mode filters, or choose another trending category.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
                  <span>
                    Showing <strong className="text-foreground">{jobs.length}</strong> live listings of{" "}
                    <strong className="text-foreground">{jobsData?.totalCount.toLocaleString()}</strong> matches
                  </span>
                  {isFetching && <span className="text-primary font-semibold">Refreshing...</span>}
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <AnimatePresence mode="popLayout">
                    {jobs.map((job) => {
                      const isSaved = savedIds.has(job.id) || job.isBookmarked;
                      const isExpanded = expandedId === job.id;

                      return (
                        <motion.div
                          key={job.id}
                          layout
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className="h-full"
                        >
                          <Tilt3DCard
                            intensity={4}
                            glowColor="rgba(124, 58, 237, 0.14)"
                            className={`card rounded-3xl p-6 border bg-card/95 flex flex-col justify-between space-y-4 transition-all ${
                              job.matchesCareerInterest
                                ? "border-primary/45 shadow-md shadow-primary/10"
                                : "border-border hover:border-primary/35"
                            }`}
                          >
                            <div>
                              {/* Career interest highlight */}
                              {job.matchesCareerInterest && (
                                <div className="inline-flex items-center gap-1 rounded-full bg-primary/15 border border-primary/25 px-2.5 py-0.5 text-[10px] font-bold text-primary mb-2.5">
                                  <Sparkles className="w-3 h-3" /> Matches Your Career Goal
                                </div>
                              )}

                              <div className="flex items-start justify-between gap-3 mb-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary/20 to-secondary/20 text-primary font-black text-lg flex items-center justify-center border border-primary/25 shrink-0">
                                    {job.companyInitial}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-primary truncate">{job.company}</div>
                                    <h3 className="text-sm sm:text-base font-bold text-foreground leading-snug line-clamp-2">
                                      {job.title}
                                    </h3>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => bookmarkMutation.mutate(job)}
                                  className={`p-2 rounded-xl border transition-colors cursor-pointer shrink-0 ${
                                    isSaved
                                      ? "bg-amber-400/15 border-amber-400/40 text-amber-500"
                                      : "bg-muted/60 border-border text-muted-foreground hover:text-foreground"
                                  }`}
                                  title={isSaved ? "Remove bookmark" : "Bookmark job"}
                                >
                                  <Bookmark className={`w-4 h-4 ${isSaved ? "fill-amber-400" : ""}`} />
                                </button>
                              </div>

                              {/* Metadata */}
                              <div className="flex flex-wrap items-center gap-2 text-[11px] mb-3">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted border border-border text-muted-foreground font-medium">
                                  <MapPin className="w-3 h-3 text-primary" /> {job.location}
                                </span>
                                {job.salary && (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 font-bold">
                                    <DollarSign className="w-3 h-3" /> {job.salary}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-500 font-semibold">
                                  <Briefcase className="w-3 h-3" /> {job.employmentType}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-500 font-semibold">
                                  {job.workMode}
                                </span>
                                <span className="text-[10px] text-muted-foreground ml-auto">
                                  {formatPosted(job.created)}
                                </span>
                              </div>

                              {/* Personalization Box (only real computed matches) */}
                              {(job.matchScore !== null || job.matchingSkills.length > 0 || job.missingSkills.length > 0) && (
                                <div className="rounded-2xl p-3.5 bg-muted/40 border border-border/70 space-y-2 mb-3">
                                  {job.matchScore !== null && (
                                    <div className="flex items-center justify-between text-xs">
                                      <span className="font-bold text-foreground flex items-center gap-1.5">
                                        <Sparkles className="w-3.5 h-3.5 text-primary" /> Resume Match
                                      </span>
                                      <span className="font-black text-emerald-500">{job.matchScore}%</span>
                                    </div>
                                  )}

                                  {job.matchingSkills.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {job.matchingSkills.map((s) => (
                                        <span key={s} className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20 text-[10px] font-semibold">
                                          ✓ {s}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  {job.missingSkills.length > 0 && (
                                    <div className="flex flex-wrap gap-1">
                                      {job.missingSkills.map((s) => (
                                        <span key={s} className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20 text-[10px] font-semibold">
                                          Learn: {s}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Short Description */}
                              <div className="text-xs text-muted-foreground leading-relaxed">
                                <p className={isExpanded ? "" : "line-clamp-2"}>{job.description}</p>
                                {job.description.length > 110 && (
                                  <button
                                    type="button"
                                    onClick={() => setExpandedId(isExpanded ? null : job.id)}
                                    className="text-[11px] text-primary font-bold hover:underline mt-1 cursor-pointer"
                                  >
                                    {isExpanded ? "Show less" : "Read more"}
                                  </button>
                                )}
                              </div>
                            </div>

                            <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
                              <span className="text-[10px] text-muted-foreground font-medium">
                                {job.experienceLevel || "Experience not specified"}
                              </span>
                              <a
                                href={job.redirectUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-primary to-secondary text-white text-xs font-bold shadow-sm hover:opacity-95 transition-opacity"
                              >
                                Apply Now <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            </div>
                          </Tilt3DCard>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-center gap-3 pt-4">
                  <button
                    type="button"
                    disabled={page <= 1 || isFetching}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-border bg-card text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" /> Prev
                  </button>
                  <span className="text-xs font-bold text-muted-foreground">
                    Page {page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages || isFetching}
                    onClick={() => setPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-border bg-card text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 2: TRENDING INSIGHTS */}
        {activeTab === "insights" && insights && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary shrink-0" />
              <span>
                <strong className="text-foreground">Data Transparency:</strong> Skill, location, and role charts below reflect{" "}
                <em>measured counts from the {insights.retrievedCount} retrieved Adzuna listings</em> for your active query — separate from Adzuna&apos;s historical market salary index.
              </span>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Frequently Requested Skills */}
              <div className="card rounded-3xl p-6 border border-border bg-card space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Skills Frequently Requested in Retrieved Listings</h3>
                  <p className="text-[11px] text-muted-foreground">Count of occurrences across current search results</p>
                </div>
                <div className="h-64 w-full">
                  {insights.topSkills.length === 0 ? (
                    <div className="grid h-full place-items-center text-xs text-muted-foreground">No skill mentions extracted from current results.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={insights.topSkills} layout="vertical" margin={{ left: 10, right: 16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis type="number" allowDecimals={false} fontSize={10} stroke="#94a3b8" />
                        <YAxis type="category" dataKey="name" width={95} fontSize={10} stroke="#94a3b8" />
                        <Tooltip />
                        <Bar dataKey="count" fill="#8B5CF6" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Popular Hiring Locations */}
              <div className="card rounded-3xl p-6 border border-border bg-card space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Hiring Locations in Retrieved Listings</h3>
                  <p className="text-[11px] text-muted-foreground">Listing distribution by city/region</p>
                </div>
                <div className="h-64 w-full">
                  {insights.topLocations.length === 0 ? (
                    <div className="grid h-full place-items-center text-xs text-muted-foreground">No location breakdown available.</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={insights.topLocations} margin={{ left: -15, right: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis dataKey="name" fontSize={10} stroke="#94a3b8" />
                        <YAxis allowDecimals={false} fontSize={10} stroke="#94a3b8" />
                        <Tooltip />
                        <Bar dataKey="count" fill="#06B6D4" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>

            {/* Adzuna Market Demand / Salary History (only rendered when Adzuna provides real historical data) */}
            {insights.demandHistory.length > 0 && (
              <div className="card rounded-3xl p-6 border border-border bg-card space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Measured Adzuna Historical Market Trend ({country.toUpperCase()})</h3>
                  <p className="text-[11px] text-muted-foreground">Monthly average offered salary trend from Adzuna&apos;s historical API</p>
                </div>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={insights.demandHistory} margin={{ left: 0, right: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="month" fontSize={10} stroke="#94a3b8" />
                      <YAxis fontSize={10} stroke="#94a3b8" />
                      <Tooltip />
                      <Area type="monotone" dataKey="avgSalary" stroke="#4F8CFF" fill="#4F8CFF" fillOpacity={0.2} strokeWidth={2.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SAVED JOBS & APPLICATION TRACKER */}
        {activeTab === "saved" && (
          <div className="space-y-4">
            {savedJobs.length === 0 ? (
              <div className="card rounded-3xl p-14 text-center border border-border space-y-3">
                <BookmarkCheck className="w-10 h-10 text-muted-foreground/50 mx-auto" />
                <h3 className="text-base font-bold text-foreground">No Saved Jobs Yet</h3>
                <p className="text-xs text-muted-foreground max-w-md mx-auto">
                  Bookmark any job or internship from Trending Jobs to track your application status here.
                </p>
                <button
                  onClick={() => setActiveTab("discover")}
                  className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
                >
                  Browse Trending Jobs
                </button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {savedJobs.map((job) => (
                  <div key={job.id} className="card rounded-3xl p-5 border border-border bg-card space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-xs font-bold text-primary">{job.company}</span>
                          <h4 className="text-sm font-bold text-foreground">{job.title}</h4>
                          <p className="text-[11px] text-muted-foreground mt-0.5">{job.location}</p>
                        </div>
                        <button
                          onClick={() => bookmarkMutation.mutate(job)}
                          className="p-2 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-500 cursor-pointer"
                          title="Remove from saved"
                        >
                          <Bookmark className="w-4 h-4 fill-amber-400" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        <select
                          value={job.applicationStatus || "Saved"}
                          onChange={(e) =>
                            statusMutation.mutate({
                              jobId: job.id,
                              status: e.target.value as ApplicationStatus,
                            })
                          }
                          className="bg-background border border-border rounded-lg px-2.5 py-1 text-xs font-semibold outline-none focus:border-primary cursor-pointer"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                      </div>

                      <a
                        href={job.redirectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold"
                      >
                        Apply <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
