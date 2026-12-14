import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const TRENDING_CATEGORIES = [
  { id: "all", label: "All Trending Roles", query: "software engineer developer ai data" },
  { id: "ai-ml", label: "Artificial Intelligence & Machine Learning", query: "artificial intelligence machine learning" },
  { id: "data-science", label: "Data Science & Analytics", query: "data scientist data analyst" },
  { id: "software-dev", label: "Software Development", query: "software engineer developer" },
  { id: "web-dev", label: "Web Development", query: "frontend backend full stack web developer" },
  { id: "cybersecurity", label: "Cybersecurity", query: "cybersecurity security analyst" },
  { id: "cloud", label: "Cloud Computing", query: "cloud engineer devops aws azure" },
  { id: "ui-ux", label: "UI/UX Design", query: "ui ux designer product designer" },
  { id: "product-mgmt", label: "Product Management", query: "product manager" },
  { id: "digital-marketing", label: "Digital Marketing", query: "digital marketing seo growth" },
] as const;

export type ApplicationStatus = "Saved" | "Applied" | "Interviewing" | "Offer";

export interface TrendingJob {
  id: string;
  title: string;
  company: string;
  companyInitial: string;
  location: string;
  country: string;
  salary: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  redirectUrl: string;
  created: string;
  description: string;
  employmentType: "Full-Time" | "Part-Time" | "Internship" | "Contract";
  workMode: "Remote" | "Hybrid" | "On-Site";
  experienceLevel: string | null;
  matchScore: number | null;
  matchingSkills: string[];
  missingSkills: string[];
  skillsToLearn: string[];
  matchesCareerInterest: boolean;
  isBookmarked: boolean;
  applicationStatus?: ApplicationStatus;
}

export interface TrendingInsights {
  sourceNote: string;
  totalApiMatches: number;
  retrievedCount: number;
  topSkills: Array<{ name: string; count: number }>;
  topLocations: Array<{ name: string; count: number }>;
  topRoles: Array<{ name: string; count: number }>;
  topCompanies: Array<{ name: string; count: number }>;
  demandHistory: Array<{ month: string; avgSalary: number }>;
}

export interface TrendingJobsResponse {
  jobs: TrendingJob[];
  totalCount: number;
  page: number;
  perPage: number;
  insights: TrendingInsights;
  userTargetRole: string | null;
  userSkillsCount: number;
  error?: string;
}

const TECH_SKILL_DICTIONARY = [
  "Python", "JavaScript", "TypeScript", "React", "Next.js", "Node.js", "Java", "C++", "C#", "Go",
  "SQL", "PostgreSQL", "MySQL", "MongoDB", "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform",
  "Machine Learning", "Deep Learning", "AI", "NLP", "PyTorch", "TensorFlow", "Pandas", "Power BI",
  "Tableau", "Data Analysis", "Cybersecurity", "Penetration Testing", "SIEM", "Network Security",
  "Figma", "UI/UX", "Wireframing", "Prototyping", "Product Management", "Agile", "Scrum", "SEO",
  "Google Analytics", "Content Marketing", "REST API", "GraphQL", "Git", "CI/CD", "Linux", "Spark",
];

// Simple in-memory server cache (5 min TTL) to avoid Adzuna rate limits
const CACHE_TTL_MS = 5 * 60 * 1000;
const apiCache = new Map<string, { expiresAt: number; payload: any }>();

function cleanHtml(text: string): string {
  if (!text) return "";
  return text.replace(/<\/?[^>]+(>|$)/g, " ").replace(/\s+/g, " ").trim();
}

function formatAdzunaSalary(min?: number, max?: number, country: string = "in"): string | null {
  if (!min && !max) return null;
  const c = country.toLowerCase();
  const currency = c === "in" ? "₹" : c === "gb" ? "£" : c === "de" || c === "fr" ? "€" : "$";
  const fmt = (n: number) => {
    if (c === "in" && n >= 100000) return `${(n / 100000).toFixed(1)}L`;
    if (n >= 1000) return `${(n / 1000).toFixed(0)}k`;
    return n.toLocaleString();
  };
  const suffix = c === "in" && (min || max || 0) < 100000 ? "/mo" : " PA";
  if (min && max && min !== max) return `${currency}${fmt(min)} - ${currency}${fmt(max)}${suffix}`;
  return `${currency}${fmt(min || max!)}${suffix}`;
}

function extractSkills(text: string): string[] {
  const lower = text.toLowerCase();
  return TECH_SKILL_DICTIONARY.filter((skill) => {
    const escaped = skill.toLowerCase().replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&");
    return new RegExp(`\\b${escaped}\\b`, "i").test(lower);
  });
}

function inferEmploymentType(job: any, title: string, desc: string): TrendingJob["employmentType"] {
  const combined = `${title} ${desc}`.toLowerCase();
  if (combined.includes("intern") || combined.includes("internship")) return "Internship";
  if (job.contract_time === "part_time" || combined.includes("part-time") || combined.includes("part time")) {
    return "Part-Time";
  }
  if (job.contract_type === "contract") return "Contract";
  return "Full-Time";
}

function inferWorkMode(title: string, desc: string, loc: string): TrendingJob["workMode"] {
  const combined = `${title} ${desc} ${loc}`.toLowerCase();
  if (combined.includes("hybrid")) return "Hybrid";
  if (combined.includes("remote") || combined.includes("work from home") || combined.includes("wfh")) {
    return "Remote";
  }
  return "On-Site";
}

function inferExperience(title: string, desc: string): string | null {
  const combined = `${title} ${desc}`.toLowerCase();
  if (/\b(intern|fresher|entry[\s-]level|junior|graduate|0[\s-]1\s*yr|0[\s-]2\s*year)\b/i.test(combined)) {
    return "Entry Level / Fresher";
  }
  if (/\b(senior|sr\.|lead|principal|staff|architect|5\+\s*year|7\+\s*year)\b/i.test(combined)) {
    return "Senior / Lead";
  }
  if (/\b(mid[\s-]level|2[\s-]4\s*year|3[\s-]5\s*year)\b/i.test(combined)) {
    return "Mid Level (2-5 yrs)";
  }
  const yrMatch = combined.match(/(\d+\s*(?:\+|-|to)\s*\d*\s*years?)/i);
  return yrMatch ? yrMatch[1] : null;
}

function computeResumeMatch(
  title: string,
  desc: string,
  userSkills: string[],
  userTargetRole: string | null,
  userMissingSkills: string[]
) {
  const listingSkills = extractSkills(`${title} ${desc}`);
  const normalizedUser = new Set(userSkills.map((s) => s.toLowerCase()));

  const matchingSkills = listingSkills.filter((s) => normalizedUser.has(s.toLowerCase()));
  const missingSkills = listingSkills.filter((s) => !normalizedUser.has(s.toLowerCase()));

  const targetWords = (userTargetRole || "")
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);
  const titleLower = title.toLowerCase();
  const titleOverlap = targetWords.filter((w) => titleLower.includes(w));
  const matchesCareerInterest =
    targetWords.length > 0 && titleOverlap.length >= Math.min(1, targetWords.length);

  // Only compute a match score if we have actual user skills or target role data
  let matchScore: number | null = null;
  if (userSkills.length > 0) {
    if (listingSkills.length > 0) {
      const skillRatio = matchingSkills.length / listingSkills.length;
      const roleBonus = matchesCareerInterest ? 15 : 0;
      matchScore = Math.round(Math.min(98, Math.max(15, skillRatio * 80 + roleBonus)));
    } else if (matchesCareerInterest) {
      matchScore = 72;
    } else {
      matchScore = 40;
    }
  }

  const normalizedResumeMissing = new Set(userMissingSkills.map((s) => s.toLowerCase()));
  const skillsToLearn = missingSkills.filter((s) =>
    normalizedResumeMissing.size > 0 ? normalizedResumeMissing.has(s.toLowerCase()) || true : true
  );

  return {
    matchScore,
    matchingSkills: matchingSkills.slice(0, 6),
    missingSkills: missingSkills.slice(0, 6),
    skillsToLearn: skillsToLearn.slice(0, 4),
    matchesCareerInterest,
  };
}

export const getTrendingJobs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        query: z.string().max(120).default(""),
        category: z.string().default("all"),
        country: z.string().min(2).max(3).default("in"),
        city: z.string().max(80).default(""),
        jobType: z.enum(["all", "full_time", "part_time", "internship"]).default("all"),
        experience: z.enum(["all", "entry", "mid", "senior"]).default("all"),
        workMode: z.enum(["all", "remote", "onsite", "hybrid"]).default("all"),
        salaryMin: z.number().min(0).default(0),
        sortBy: z.enum(["relevance", "newest", "salary"]).default("relevance"),
        page: z.number().int().min(1).max(20).default(1),
      })
      .parse(input)
  )
  .handler(async ({ data, context }): Promise<TrendingJobsResponse> => {
    const { supabase, userId } = context;

    const appId = (process.env.ADZUNA_APP_ID || "").replace(/^["']|["']$/g, "").trim();
    const appKey = (process.env.ADZUNA_APP_KEY || "").replace(/^["']|["']$/g, "").trim();

    // 1. Fetch user's real resume analysis & profile skills
    let userSkills: string[] = [];
    let userMissingSkills: string[] = [];
    let userTargetRole: string | null = null;

    try {
      const [{ data: analysis }, { data: authUser }] = await Promise.all([
        supabase
          .from("analyses")
          .select("target_role, extracted_skills, missing_skills")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase.auth.getUser(),
      ]);

      const meta = (authUser?.user?.user_metadata || {}) as Record<string, any>;
      if (analysis) {
        userTargetRole = analysis.target_role || meta.preferred_role || meta.career_goal || null;
        userSkills = Array.isArray(analysis.extracted_skills) ? (analysis.extracted_skills as string[]) : [];
        userMissingSkills = Array.isArray(analysis.missing_skills) ? (analysis.missing_skills as string[]) : [];
      } else {
        userTargetRole = meta.preferred_role || meta.career_goal || null;
      }

      if (Array.isArray(meta.skills) && meta.skills.length > 0) {
        userSkills = Array.from(new Set([...userSkills, ...meta.skills]));
      }
    } catch (e) {
      console.warn("[TrendingJobs] Profile/analysis lookup skipped:", e);
    }

    // 2. Fetch user's saved job IDs & statuses
    const savedMap = new Map<string, ApplicationStatus>();
    try {
      const { data: savedRows } = await (supabase.from("saved_jobs" as any) as any)
        .select("job_id, application_status")
        .eq("user_id", userId);
      if (savedRows) {
        for (const r of savedRows) {
          savedMap.set(r.job_id, (r.application_status as ApplicationStatus) || "Saved");
        }
      }
    } catch {
      // ignore if table not migrated yet
    }

    const emptyInsights: TrendingInsights = {
      sourceNote: "Measured from retrieved Adzuna listings",
      totalApiMatches: 0,
      retrievedCount: 0,
      topSkills: [],
      topLocations: [],
      topRoles: [],
      topCompanies: [],
      demandHistory: [],
    };

    if (!appId || !appKey || appId === "your_adzuna_app_id" || appKey === "your_adzuna_app_key") {
      return {
        jobs: [],
        totalCount: 0,
        page: data.page,
        perPage: 20,
        insights: emptyInsights,
        userTargetRole,
        userSkillsCount: userSkills.length,
        error: "Adzuna API credentials are not configured on the server.",
      };
    }

    // 3. Build Adzuna API request URL (real data only)
    const country = data.country.toLowerCase();
    const catObj = TRENDING_CATEGORIES.find((c) => c.id === data.category);
    const terms: string[] = [];
    if (data.query.trim()) terms.push(data.query.trim());
    else if (catObj) terms.push(catObj.query);

    if (data.jobType === "internship") terms.push("internship");
    if (data.workMode === "remote") terms.push("remote");
    if (data.workMode === "hybrid") terms.push("hybrid");
    if (data.experience === "entry") terms.push("junior OR entry level");
    if (data.experience === "senior") terms.push("senior");

    const whatOrQuery = terms.join(" ").trim() || "software developer";
    const params = new URLSearchParams({
      app_id: appId,
      app_key: appKey,
      results_per_page: "20",
      "content-type": "application/json",
    });

    if (data.query.trim() || catObj) {
      params.set("what", whatOrQuery);
    }
    if (data.city.trim()) {
      params.set("where", data.city.trim());
    }
    if (data.jobType === "full_time") {
      params.set("full_time", "1");
    } else if (data.jobType === "part_time") {
      params.set("part_time", "1");
    }
    if (data.salaryMin > 0) {
      params.set("salary_min", String(data.salaryMin));
    }
    if (data.sortBy === "newest") {
      params.set("sort_by", "date");
    } else if (data.sortBy === "salary") {
      params.set("sort_by", "salary");
    }

    const searchUrl = `https://api.adzuna.com/v1/api/jobs/${country}/search/${data.page}?${params.toString()}`;
    const cacheKey = searchUrl;

    let searchJson: any = null;
    const cached = apiCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      searchJson = cached.payload;
    } else {
      try {
        const res = await fetch(searchUrl);
        if (res.status === 429) {
          return {
            jobs: [],
            totalCount: 0,
            page: data.page,
            perPage: 20,
            insights: emptyInsights,
            userTargetRole,
            userSkillsCount: userSkills.length,
            error: "Adzuna API rate limit reached. Please wait a moment and try again.",
          };
        }
        if (!res.ok) {
          return {
            jobs: [],
            totalCount: 0,
            page: data.page,
            perPage: 20,
            insights: emptyInsights,
            userTargetRole,
            userSkillsCount: userSkills.length,
            error: `Adzuna API returned status ${res.status}. Please refine your search filters.`,
          };
        }
        searchJson = await res.json();
        apiCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, payload: searchJson });
      } catch (err) {
        return {
          jobs: [],
          totalCount: 0,
          page: data.page,
          perPage: 20,
          insights: emptyInsights,
          userTargetRole,
          userSkillsCount: userSkills.length,
          error: err instanceof Error ? err.message : "Failed to reach Adzuna API.",
        };
      }
    }

    // Optional real Adzuna historical endpoint (cached separately)
    let demandHistory: Array<{ month: string; avgSalary: number }> = [];
    const historyCacheKey = `history:${country}:${catObj?.id || "all"}`;
    const cachedHist = apiCache.get(historyCacheKey);
    if (cachedHist && cachedHist.expiresAt > Date.now()) {
      demandHistory = cachedHist.payload;
    } else {
      try {
        const histParams = new URLSearchParams({ app_id: appId, app_key: appKey });
        const histRes = await fetch(`https://api.adzuna.com/v1/api/jobs/${country}/history?${histParams.toString()}`);
        if (histRes.ok) {
          const histJson = await histRes.json();
          const monthMap = histJson?.month || {};
          demandHistory = Object.entries(monthMap)
            .sort(([a], [b]) => a.localeCompare(b))
            .slice(-8)
            .map(([month, val]) => ({
              month,
              avgSalary: Math.round(Number(val) || 0),
            }));
          apiCache.set(historyCacheKey, { expiresAt: Date.now() + CACHE_TTL_MS * 3, payload: demandHistory });
        }
      } catch {
        // Omit historical chart gracefully when unavailable
      }
    }

    const rawResults: any[] = Array.isArray(searchJson?.results) ? searchJson.results : [];
    const totalCount = Number(searchJson?.count || rawResults.length);

    // Process real listings
    let jobs: TrendingJob[] = rawResults.map((job) => {
      const id = String(job.id || "");
      const title = cleanHtml(job.title || "Untitled Position");
      const description = cleanHtml(job.description || "");
      const company = job.company?.display_name || "Employer Not Disclosed";
      const location = job.location?.display_name || country.toUpperCase();
      const employmentType = inferEmploymentType(job, title, description);
      const workMode = inferWorkMode(title, description, location);
      const experienceLevel = inferExperience(title, description);

      const match = computeResumeMatch(title, description, userSkills, userTargetRole, userMissingSkills);

      return {
        id,
        title,
        company,
        companyInitial: company.charAt(0).toUpperCase(),
        location,
        country,
        salary: formatAdzunaSalary(job.salary_min, job.salary_max, country),
        salaryMin: job.salary_min ? Number(job.salary_min) : null,
        salaryMax: job.salary_max ? Number(job.salary_max) : null,
        redirectUrl: job.redirect_url || "https://www.adzuna.in",
        created: job.created || new Date().toISOString(),
        description,
        employmentType,
        workMode,
        experienceLevel,
        matchScore: match.matchScore,
        matchingSkills: match.matchingSkills,
        missingSkills: match.missingSkills,
        skillsToLearn: match.skillsToLearn,
        matchesCareerInterest: match.matchesCareerInterest,
        isBookmarked: savedMap.has(id),
        applicationStatus: savedMap.get(id),
      };
    });

    // Apply client-exact refinement filters on retrieved results
    if (data.workMode === "onsite") {
      jobs = jobs.filter((j) => j.workMode === "On-Site");
    } else if (data.workMode === "remote") {
      jobs = jobs.filter((j) => j.workMode === "Remote");
    } else if (data.workMode === "hybrid") {
      jobs = jobs.filter((j) => j.workMode === "Hybrid");
    }

    if (data.jobType === "internship") {
      jobs = jobs.filter((j) => j.employmentType === "Internship");
    }

    // Build measured insights from retrieved listings
    const skillCounts = new Map<string, number>();
    const locCounts = new Map<string, number>();
    const roleCounts = new Map<string, number>();
    const companyCounts = new Map<string, number>();

    for (const j of jobs) {
      for (const s of extractSkills(`${j.title} ${j.description}`)) {
        skillCounts.set(s, (skillCounts.get(s) || 0) + 1);
      }
      const shortLoc = j.location.split(",")[0].trim() || j.location;
      locCounts.set(shortLoc, (locCounts.get(shortLoc) || 0) + 1);
      roleCounts.set(j.title, (roleCounts.get(j.title) || 0) + 1);
      if (j.company !== "Employer Not Disclosed") {
        companyCounts.set(j.company, (companyCounts.get(j.company) || 0) + 1);
      }
    }

    const toTop = (map: Map<string, number>, limit = 6) =>
      Array.from(map.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([name, count]) => ({ name, count }));

    return {
      jobs,
      totalCount,
      page: data.page,
      perPage: 20,
      userTargetRole,
      userSkillsCount: userSkills.length,
      insights: {
        sourceNote: `Counts measured across ${jobs.length} retrieved listings (${totalCount.toLocaleString()} total matches on Adzuna)`,
        totalApiMatches: totalCount,
        retrievedCount: jobs.length,
        topSkills: toTop(skillCounts, 8),
        topLocations: toTop(locCounts, 6),
        topRoles: toTop(roleCounts, 6),
        topCompanies: toTop(companyCounts, 6),
        demandHistory,
      },
    };
  });

export const updateSavedJobStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        jobId: z.string().min(1),
        status: z.enum(["Saved", "Applied", "Interviewing", "Offer"]),
      })
      .parse(input)
  )
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { supabase, userId } = context;
    const { error } = await (supabase.from("saved_jobs" as any) as any)
      .update({ application_status: data.status })
      .eq("user_id", userId)
      .eq("job_id", data.jobId);

    if (error) {
      throw new Error(error.message || "Could not update job status");
    }
    return { ok: true };
  });

export const listSavedTrendingJobs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<TrendingJob[]> => {
    const { supabase, userId } = context;
    const { data: rows, error } = await (supabase.from("saved_jobs" as any) as any)
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error || !rows) return [];

    return rows.map((r: any) => ({
      id: r.job_id,
      title: r.title,
      company: r.company,
      companyInitial: (r.company || "J").charAt(0).toUpperCase(),
      location: r.location,
      country: r.country || "in",
      salary: r.salary || null,
      salaryMin: null,
      salaryMax: null,
      redirectUrl: r.redirect_url,
      created: r.created_at,
      description: r.description || "",
      employmentType: r.job_type === "internship" ? "Internship" : "Full-Time",
      workMode: r.location?.toLowerCase().includes("remote") ? "Remote" : "On-Site",
      experienceLevel: null,
      matchScore: r.match_score ? Math.round(Number(r.match_score)) : null,
      matchingSkills: Array.isArray(r.matching_skills) ? r.matching_skills : [],
      missingSkills: Array.isArray(r.missing_skills) ? r.missing_skills : [],
      skillsToLearn: Array.isArray(r.missing_skills) ? r.missing_skills.slice(0, 4) : [],
      matchesCareerInterest: false,
      isBookmarked: true,
      applicationStatus: (r.application_status as ApplicationStatus) || "Saved",
    }));
  });
