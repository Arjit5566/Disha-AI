// src/routes/profile.tsx
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Download, Loader2, Mail, Pencil, Award, Brain, CheckCircle2, 
  FileCheck, Database, Play, Clock, Star, Flame, Trophy, Trash2,
  AlertCircle, ArrowRight, Eye, ShieldCheck, Check, Camera, Github, Linkedin, 
  ExternalLink, Phone, MapPin, GraduationCap, Briefcase, Globe, Sparkles, 
  Code, BookOpen, User, FileText, X, Layers, Calendar, ChevronRight
} from "lucide-react";
import { listMyAnalyses, getAnalysis } from "@/lib/analysis.functions";
import { listQuizResults } from "@/lib/quiz.functions";
import { listLabEvaluations } from "@/lib/lab.functions";
import { listInterviewResults } from "@/lib/interview.functions";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/lib/auth";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import jsPDF from "jspdf";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useState, useRef } from "react";
import { ProfileScene } from "@/components/three/ProfileScene";
import { Tilt3DCard } from "@/components/effects/Tilt3DCard";

export const Route = createFileRoute("/profile")({
  head: () => ({ meta: [{ title: "My Profile & Info — Disha AI" }] }),
  component: () => <AuthGate><Profile /></AuthGate>,
});

// Helper for image compression to avoid user metadata size limit
function compressAndResizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_WIDTH = 240;
        const MAX_HEIGHT = 240;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx?.drawImage(img, 0, 0, width, height);
        // Compress to JPEG with 0.6 quality for small payload size (~15KB)
        const dataUrl = canvas.toDataURL("image/jpeg", 0.6);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

function Profile() {
  const { user } = useAuth();
  const list = useServerFn(listMyAnalyses);
  const fetchOne = useServerFn(getAnalysis);
  const listQuizzes = useServerFn(listQuizResults);
  const listLabs = useServerFn(listLabEvaluations);
  const listInterviews = useServerFn(listInterviewResults);

  // Queries
  const { data: analyses, isLoading: loadingAnalyses } = useQuery({ queryKey: ["my-analyses"], queryFn: () => list() });
  const { data: quizzes, isLoading: loadingQuizzes } = useQuery({ queryKey: ["my-quizzes"], queryFn: () => listQuizzes() });
  const { data: labs, isLoading: loadingLabs } = useQuery({ queryKey: ["my-labs"], queryFn: () => listLabs() });
  const { data: interviews, isLoading: loadingInterviews } = useQuery({ queryKey: ["my-interviews"], queryFn: () => listInterviews() });

  // Navigation tab state: "info" | "performance" | "history"
  const [activeTab, setActiveTab] = useState<"info" | "performance" | "history">("info");
  
  // History sub-filter: "resumes" | "interviews" | "quizzes" | "labs"
  const [historyFilter, setHistoryFilter] = useState<"resumes" | "interviews" | "quizzes" | "labs">("resumes");

  // Selected interview details modal state
  const [selectedInterview, setSelectedInterview] = useState<any | null>(null);

  // Profile metadata fields
  const meta = (user?.user_metadata ?? {}) as Record<string, any>;
  const fullName = meta.full_name || user?.email?.split("@")[0] || "User";
  const profilePic = meta.profilePic ?? 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=180&h=180&q=80';
  const bio = meta.bio ?? 'Passionate learner actively acquiring technical skills and preparing for industry roles.';
  const phone = meta.phone ?? '';
  const location = meta.location ?? 'Bengaluru, India';
  const careerGoal = meta.career_goal ?? 'Full Stack Developer';
  const preferredRole = meta.preferred_role ?? 'Software Engineer';
  const experienceLevel = meta.experience_level ?? 'Fresher / College Graduate';
  const currentOrg = meta.current_org ?? '';
  const degree = meta.degree ?? 'Bachelor of Technology';
  const institution = meta.institution ?? 'Engineering College / University';
  const graduationYear = meta.graduation_year ?? '2025';
  const cgpa = meta.cgpa ?? '';
  const linkedIn = meta.linkedin ?? '';
  const github = meta.github ?? '';
  const portfolio = meta.portfolio ?? '';
  const skills: string[] = Array.isArray(meta.skills) && meta.skills.length > 0 
    ? meta.skills 
    : ["JavaScript", "React", "TypeScript", "Python", "SQL", "Git"];

  // Edit details form states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [formName, setFormName] = useState("");
  const [formBio, setFormBio] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formCareerGoal, setFormCareerGoal] = useState("");
  const [formPreferredRole, setFormPreferredRole] = useState("");
  const [formExperienceLevel, setFormExperienceLevel] = useState("");
  const [formCurrentOrg, setFormCurrentOrg] = useState("");
  const [formDegree, setFormDegree] = useState("");
  const [formInstitution, setFormInstitution] = useState("");
  const [formGradYear, setFormGradYear] = useState("");
  const [formCgpa, setFormCgpa] = useState("");
  const [formLinkedIn, setFormLinkedIn] = useState("");
  const [formGitHub, setFormGitHub] = useState("");
  const [formPortfolio, setFormPortfolio] = useState("");
  const [formSkillsText, setFormSkillsText] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  function openEditModal() {
    setFormName(fullName);
    setFormBio(bio);
    setFormPhone(phone);
    setFormLocation(location);
    setFormCareerGoal(careerGoal);
    setFormPreferredRole(preferredRole);
    setFormExperienceLevel(experienceLevel);
    setFormCurrentOrg(currentOrg);
    setFormDegree(degree);
    setFormInstitution(institution);
    setFormGradYear(graduationYear);
    setFormCgpa(cgpa);
    setFormLinkedIn(linkedIn);
    setFormGitHub(github);
    setFormPortfolio(portfolio);
    setFormSkillsText(Array.isArray(skills) ? skills.join(", ") : "");
    setIsEditModalOpen(true);
  }

  async function handleSaveDetails() {
    setIsSaving(true);
    try {
      const parsedSkills = formSkillsText
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);

      // 1. Update auth.users metadata with full user profile info
      const { error: authError } = await supabase.auth.updateUser({
        data: {
          full_name: formName,
          bio: formBio,
          phone: formPhone,
          location: formLocation,
          career_goal: formCareerGoal,
          preferred_role: formPreferredRole,
          experience_level: formExperienceLevel,
          current_org: formCurrentOrg,
          degree: formDegree,
          institution: formInstitution,
          graduation_year: formGradYear,
          cgpa: formCgpa,
          linkedin: formLinkedIn,
          github: formGitHub,
          portfolio: formPortfolio,
          skills: parsedSkills
        }
      });

      if (authError) throw authError;

      if (!user?.id) throw new Error("User session not found");

      // 2. Sync with public.profiles table
      const { error: profileError } = await supabase
        .from("profiles")
        .update({ full_name: formName })
        .eq("id", user.id);

      if (profileError) {
        console.warn("Could not sync to profiles table:", profileError);
      }

      await supabase.auth.refreshSession();
      toast.success("Profile details updated successfully!");
      setIsEditModalOpen(false);
    } catch (e: any) {
      toast.error(e.message || "Failed to update profile details");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image file.");
      return;
    }

    setIsUploading(true);
    try {
      const compressedBase64 = await compressAndResizeImage(file);
      
      const { error: authError } = await supabase.auth.updateUser({
        data: { profilePic: compressedBase64 }
      });

      if (authError) throw authError;

      await supabase.auth.refreshSession();
      toast.success("Profile picture updated!");
    } catch (e: any) {
      toast.error(e.message || "Failed to upload profile picture");
    } finally {
      setIsUploading(false);
    }
  }

  // Stats calculation
  const latestResumeScore = analyses && analyses.length > 0 ? analyses[0].readiness_score : 0;
  const latestAtsScore = analyses && analyses.length > 0 ? Math.max(45, Math.min(95, Math.round(analyses[0].readiness_score * 0.9 + 10))) : 0;
  const avgQuizScore = quizzes && quizzes.length > 0 ? Math.round(quizzes.reduce((acc: number, q: any) => acc + (q?.score ?? 0), 0) / quizzes.length) : 0;
  const avgLabScore = labs && labs.length > 0 ? Math.round(labs.reduce((acc: number, l: any) => acc + (l?.score ?? 0), 0) / labs.length) : 0;

  // Badges lists
  const badges = [
    { name: "Resume Master", desc: "Readiness score >= 80%", earned: latestResumeScore >= 80, icon: Award, color: "text-amber-400 border-amber-400/30 bg-amber-400/10" },
    { name: "ATS Expert", desc: "ATS compatibility >= 80%", earned: latestAtsScore >= 80, icon: ShieldCheck, color: "text-cyan-400 border-cyan-400/30 bg-cyan-400/10" },
    { name: "Code Wizard", desc: "Avg Lab score >= 75%", earned: avgLabScore >= 75, icon: Database, color: "text-purple-400 border-purple-400/30 bg-purple-400/10" },
    { name: "Perfect Quizzer", desc: "Avg Quiz score >= 85%", earned: avgQuizScore >= 85, icon: Brain, color: "text-pink-400 border-pink-400/30 bg-pink-400/10" },
    { name: "Consistent Learner", desc: "Completed 3+ activities", earned: ((analyses?.length || 0) + (quizzes?.length || 0) + (labs?.length || 0) + (interviews?.length || 0)) >= 3, icon: Trophy, color: "text-emerald-400 border-emerald-400/30 bg-emerald-400/10" },
  ];

  // Learning journey steps
  const journeySteps = [
    { title: "Profile & Identity Setup", desc: "Add personal background, skills, and academic qualifications.", completed: Boolean(fullName && skills.length > 0) },
    { title: "Resume Analysis & ATS Fit", desc: "Evaluate credentials and format parsed ATS scores.", completed: (analyses?.length || 0) > 0 },
    { title: "Skill Gap Detection", desc: "Identify technology deficits against target role requirements.", completed: (analyses?.length || 0) > 0 },
    { title: "Adaptive Quiz Practice", desc: "Challenge knowledge retention with targeted AI assessments.", completed: (quizzes?.length || 0) > 0 },
    { title: "Interactive Lab Evaluation", desc: "Submit code assignments for automatic validation.", completed: (labs?.length || 0) > 0 },
    { title: "AI Mock Interview", desc: "Face dynamic real-time AI interview questions with proctoring.", completed: (interviews?.length || 0) > 0 },
  ];

  const chart = (analyses ?? []).slice().reverse().map((a) => ({
    name: new Date(a.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    score: a.readiness_score,
  }));

  async function downloadPdf(id: string, role: string) {
    try {
      const a = await fetchOne({ data: { id } });
      const doc = new jsPDF({ unit: "pt", format: "a4" });
      let y = 50;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.text("Disha AI — Candidate Evaluation Report", 40, y);
      y += 28;
      doc.setFontSize(11);
      doc.setFont("helvetica", "normal");
      doc.text(`Candidate Name: ${fullName}`, 40, y); y += 16;
      doc.text(`Email Address: ${user?.email ?? ""}`, 40, y); y += 16;
      if (phone) { doc.text(`Phone: ${phone}`, 40, y); y += 16; }
      if (degree) { doc.text(`Education: ${degree} (${institution})`, 40, y); y += 16; }
      doc.text(`Target Role: ${role}`, 40, y); y += 16;
      doc.text(`Readiness Score: ${a.readiness_score} / 100`, 40, y); y += 24;

      if (a.summary) {
        doc.setFont("helvetica", "bold");
        doc.text("Executive Summary", 40, y); y += 16;
        doc.setFont("helvetica", "normal");
        const lines = doc.splitTextToSize(a.summary as string, 510);
        doc.text(lines, 40, y);
        y += lines.length * 14 + 12;
      }

      const section = (title: string, items: string[]) => {
        if (y > 740) { doc.addPage(); y = 50; }
        doc.setFont("helvetica", "bold");
        doc.text(title, 40, y); y += 16;
        doc.setFont("helvetica", "normal");
        items.forEach(it => {
          if (y > 770) { doc.addPage(); y = 50; }
          const lines = doc.splitTextToSize("• " + it, 510);
          doc.text(lines, 40, y);
          y += lines.length * 14;
        });
        y += 10;
      };

      section("Skills Found", (a.extracted_skills as string[]) || []);
      section("Missing Skills Needed for Target Role", (a.missing_skills as string[]) || []);

      doc.setFont("helvetica", "bold");
      if (y > 720) { doc.addPage(); y = 50; }
      doc.text("Personalized Roadmap", 40, y); y += 16;
      doc.setFont("helvetica", "normal");
      ((a.roadmap as { week: number; title: string; objectives?: string[] }[]) || []).forEach(w => {
        if (y > 760) { doc.addPage(); y = 50; }
        doc.setFont("helvetica", "bold");
        doc.text(`Week ${w.week}: ${w.title}`, 40, y); y += 14;
        doc.setFont("helvetica", "normal");
        (w.objectives || []).forEach(o => {
          if (y > 780) { doc.addPage(); y = 50; }
          const lines = doc.splitTextToSize("• " + o, 500);
          doc.text(lines, 50, y); y += lines.length * 13;
        });
        y += 6;
      });

      doc.save(`DishaAI-Report-${role.replace(/\s+/g, "_")}.pdf`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to generate PDF");
    }
  }

  return (
    <AppShell>
      {/* 3D background with guaranteed non-blocking touch/scroll events */}
      <ProfileScene />

      {/* Main Page Container - Fully Scrollable with generous bottom padding */}
      <div className="w-full min-h-screen pb-24 space-y-8 max-w-6xl mx-auto py-4 sm:py-6">
        
        {/* Page Title & Breadcrumb */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/80 pb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold mb-2">
              <User className="w-3.5 h-3.5" /> Candidate Information Center
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-foreground tracking-tight">
              My Profile & Information
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">
              Manage your personal credentials, contact info, academic details, and complete assessment journey.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={openEditModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-primary/20 hover:bg-primary/90 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
            >
              <Pencil className="w-4 h-4" /> Edit Profile Details
            </button>
          </div>
        </motion.div>

        {/* ─── Hero Profile Card (Identity, Cover & Quick Badges) ─── */}
        <motion.div 
          initial={{ opacity: 0, y: 15 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ delay: 0.05 }}
          className="card rounded-3xl border border-border bg-card/90 backdrop-blur-xl shadow-sm overflow-hidden relative"
        >
          {/* Subtle Decorative Cover Gradient */}
          <div className="h-32 sm:h-40 w-full bg-gradient-to-r from-violet-600/20 via-primary/25 to-blue-600/20 relative overflow-hidden">
            <div className="absolute inset-0 bg-dot-grid opacity-30" />
            <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-primary/20 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none" />
          </div>

          <div className="px-6 pb-6 pt-0 relative">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-16 sm:-mt-20 mb-6">
              
              {/* Avatar with Camera Trigger */}
              <div className="relative group/avatar inline-block">
                <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-full overflow-hidden ring-4 ring-card bg-card shadow-xl border border-border">
                  <img 
                    src={profilePic} 
                    alt={fullName} 
                    className="w-full h-full object-cover transition-transform duration-500 group-hover/avatar:scale-105" 
                  />
                </div>
                
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="absolute bottom-1 right-1 bg-background hover:bg-primary border border-border hover:border-primary text-foreground hover:text-white rounded-full p-2.5 shadow-md transition-all hover:scale-110 flex items-center justify-center cursor-pointer"
                  title="Upload profile photo"
                >
                  {isUploading ? (
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                </button>
              </div>

              {/* Action and Social Links */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {linkedIn ? (
                  <a
                    href={linkedIn.startsWith("http") ? linkedIn : `https://${linkedIn}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0A66C2]/10 hover:bg-[#0A66C2]/20 border border-[#0A66C2]/30 text-xs font-bold text-[#0A66C2] transition-colors"
                  >
                    <Linkedin className="w-3.5 h-3.5" /> LinkedIn <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                ) : null}

                {github ? (
                  <a
                    href={github.startsWith("http") ? github : `https://${github}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-muted hover:bg-muted/80 border border-border text-xs font-bold text-foreground transition-colors"
                  >
                    <Github className="w-3.5 h-3.5" /> GitHub <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                ) : null}

                {portfolio ? (
                  <a
                    href={portfolio.startsWith("http") ? portfolio : `https://${portfolio}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 hover:bg-primary/20 border border-primary/30 text-xs font-bold text-primary transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5" /> Portfolio <ExternalLink className="w-3 h-3 opacity-60" />
                  </a>
                ) : null}

                <button
                  onClick={openEditModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-border bg-muted/60 hover:bg-muted text-xs font-bold text-muted-foreground hover:text-foreground transition-all cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit Info
                </button>
              </div>
            </div>

            {/* Candidate Identity Details */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                  {fullName}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/25">
                  {preferredRole}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-muted border border-border text-muted-foreground">
                  {experienceLevel}
                </span>
              </div>

              {/* Bio summary */}
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-3xl">
                {bio}
              </p>

              {/* Quick Contact & Status Chips */}
              <div className="flex flex-wrap items-center gap-y-2 gap-x-4 pt-3 text-xs text-muted-foreground border-t border-border/60">
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                  <span>{user?.email}</span>
                </div>
                {phone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-primary" />
                    <span>{phone}</span>
                  </div>
                )}
                {location && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-primary" />
                    <span>{location}</span>
                  </div>
                )}
                {degree && (
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-primary" />
                    <span>{degree} {graduationYear ? `(${graduationYear})` : ''}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>

        {/* ─── Navigation Tabs for Comprehensive Sections ─── */}
        <div className="flex border-b border-border gap-2 overflow-x-auto scrollbar-none pb-1">
          <button
            onClick={() => setActiveTab("info")}
            className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 ${
              activeTab === "info"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <User className="w-4 h-4" /> Personal & Academic Information
          </button>
          
          <button
            onClick={() => setActiveTab("performance")}
            className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 ${
              activeTab === "performance"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Award className="w-4 h-4" /> Performance & Badges
          </button>

          <button
            onClick={() => setActiveTab("history")}
            className={`pb-3 px-4 text-xs sm:text-sm font-bold border-b-2 transition-all cursor-pointer whitespace-nowrap flex items-center gap-2 ${
              activeTab === "history"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Clock className="w-4 h-4" /> Activity & Evaluation History
            <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-primary/10 text-primary">
              {(analyses?.length || 0) + (interviews?.length || 0) + (quizzes?.length || 0) + (labs?.length || 0)}
            </span>
          </button>
        </div>

        {/* ─── TAB 1: COMPLETE INFORMATION (Personal, Academic, Career, Skills) ─── */}
        {activeTab === "info" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            
            <div className="grid gap-6 md:grid-cols-2">
              
              {/* Card A: Personal & Contact Information */}
              <Tilt3DCard intensity={5} glowColor="rgba(124, 58, 237, 0.15)">
              <div className="card rounded-3xl p-6 space-y-4 border border-border bg-card/90 backdrop-blur-xl h-full">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <User className="w-4 h-4 text-primary" /> Personal & Contact Info
                  </h3>
                  <button onClick={openEditModal} className="text-xs text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer">
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Full Legal Name</span>
                    <span className="font-semibold text-foreground">{fullName}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Primary Email</span>
                    <span className="font-semibold text-foreground">{user?.email}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Phone Number</span>
                    <span className="font-semibold text-foreground">{phone || <span className="text-muted-foreground italic">Not provided</span>}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Current Location</span>
                    <span className="font-semibold text-foreground">{location || <span className="text-muted-foreground italic">Not provided</span>}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-border/50">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Bio / Professional Headline</span>
                  <p className="text-xs text-muted-foreground leading-relaxed">{bio}</p>
                </div>
              </div>
              </Tilt3DCard>

              {/* Card B: Academic & Educational Background */}
              <Tilt3DCard intensity={5} glowColor="rgba(6, 182, 212, 0.15)">
              <div className="card rounded-3xl p-6 space-y-4 border border-border bg-card/90 backdrop-blur-xl h-full">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <GraduationCap className="w-4 h-4 text-primary" /> Academic Qualifications
                  </h3>
                  <button onClick={openEditModal} className="text-xs text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer">
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Degree / Course</span>
                    <span className="font-semibold text-foreground">{degree || "Bachelor of Technology"}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Graduation Year</span>
                    <span className="font-semibold text-foreground">{graduationYear || "2025"}</span>
                  </div>

                  <div className="sm:col-span-2">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">University / Institution</span>
                    <span className="font-semibold text-foreground">{institution || "Engineering College / University"}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">CGPA / Percentage</span>
                    <span className="font-semibold text-foreground">{cgpa || <span className="text-muted-foreground italic">Not specified</span>}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Verification Status</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Self-Certified
                    </span>
                  </div>
                </div>
              </div>
              </Tilt3DCard>

              {/* Card C: Career Goals & Professional Alignment */}
              <Tilt3DCard intensity={5} glowColor="rgba(16, 185, 129, 0.15)">
              <div className="card rounded-3xl p-6 space-y-4 border border-border bg-card/90 backdrop-blur-xl h-full">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-primary" /> Career Aspirations & Experience
                  </h3>
                  <button onClick={openEditModal} className="text-xs text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer">
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Target Career Goal</span>
                    <span className="font-semibold text-foreground">{careerGoal}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Preferred Role</span>
                    <span className="font-semibold text-foreground">{preferredRole}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Experience Level</span>
                    <span className="font-semibold text-foreground">{experienceLevel}</span>
                  </div>

                  <div>
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">Current Workplace / Org</span>
                    <span className="font-semibold text-foreground">{currentOrg || <span className="text-muted-foreground italic">Student / Open to Work</span>}</span>
                  </div>
                </div>
              </div>
              </Tilt3DCard>

              {/* Card D: Skills & Verified Proficiencies */}
              <Tilt3DCard intensity={5} glowColor="rgba(245, 158, 11, 0.15)">
              <div className="card rounded-3xl p-6 space-y-4 border border-border bg-card/90 backdrop-blur-xl h-full">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                      <Code className="w-4 h-4 text-primary" /> Core Technical & Soft Skills
                    </h3>
                    <span className="text-[10px] text-muted-foreground">{skills.length} skills listed</span>
                  </div>
                  <button onClick={openEditModal} className="text-xs text-primary hover:underline font-semibold flex items-center gap-1 cursor-pointer">
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-1 max-h-48 overflow-y-auto pr-1">
                  {skills.length > 0 ? (
                    skills.map((skill: string) => (
                      <span 
                        key={skill} 
                        className="px-3 py-1 bg-primary/10 text-primary border border-primary/20 rounded-xl text-xs font-semibold hover:bg-primary/20 transition-colors"
                      >
                        {skill}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground italic">No custom skills added yet. Click Edit to add your skills.</span>
                  )}
                </div>

                <div className="text-[10px] text-muted-foreground pt-2 border-t border-border/50">
                  Skills are automatically matched during AI resume analysis and mock interviews to evaluate your readiness.
                </div>
              </div>
              </Tilt3DCard>

            </div>

            {/* Latest Resume Snapshot Card (if analysis exists) */}
            {analyses && analyses.length > 0 && (
              <div className="card rounded-3xl p-6 border border-border bg-gradient-to-r from-card to-primary/5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4 mb-4">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-primary tracking-wider flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Latest Resume Evaluation Snapshot
                    </span>
                    <h3 className="text-base font-bold text-foreground mt-0.5">
                      Target Role: {analyses[0].target_role}
                    </h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Evaluated on {new Date(analyses[0].created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-2xl font-black text-primary">{analyses[0].readiness_score}%</div>
                      <div className="text-[9px] uppercase font-bold text-muted-foreground">Readiness Score</div>
                    </div>
                    <Link
                      to="/dashboard"
                      search={{ id: analyses[0].id }}
                      className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors"
                    >
                      View Report
                    </Link>
                  </div>
                </div>

                {(analyses[0] as any).summary && (
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {(analyses[0] as any).summary}
                  </p>
                )}
              </div>
            )}

          </motion.div>
        )}

        {/* ─── TAB 2: PERFORMANCE & METRICS ─── */}
        {activeTab === "performance" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
            
            {/* Top Stat Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Tilt3DCard intensity={12} glowColor="rgba(124, 58, 237, 0.22)">
                <div className="card rounded-2xl p-5 border border-border bg-card/90 backdrop-blur-xl text-center hover:border-primary/40 transition-colors shadow-sm h-full">
                  <Award className="h-6 w-6 text-primary mx-auto mb-2" />
                  <div className="text-2xl font-black text-foreground">{latestResumeScore}%</div>
                  <div className="text-[10px] text-muted-foreground uppercase font-bold mt-1">Resume Fit</div>
                </div>
              </Tilt3DCard>

              <Tilt3DCard intensity={12} glowColor="rgba(6, 182, 212, 0.22)">
                <div className="card rounded-2xl p-5 border border-border bg-card/90 backdrop-blur-xl text-center hover:border-cyan-400/40 transition-colors shadow-sm h-full">
                  <FileCheck className="h-6 w-6 text-cyan-400 mx-auto mb-2" />
                  <div className="text-2xl font-black text-foreground">{latestAtsScore}%</div>
                  <div className="text-[10px] text-muted-foreground uppercase font-bold mt-1">ATS Compatibility</div>
                </div>
              </Tilt3DCard>

              <Tilt3DCard intensity={12} glowColor="rgba(236, 72, 153, 0.22)">
                <div className="card rounded-2xl p-5 border border-border bg-card/90 backdrop-blur-xl text-center hover:border-pink-400/40 transition-colors shadow-sm h-full">
                  <Brain className="h-6 w-6 text-pink-400 mx-auto mb-2" />
                  <div className="text-2xl font-black text-foreground">{avgQuizScore}%</div>
                  <div className="text-[10px] text-muted-foreground uppercase font-bold mt-1">Avg Quiz Score</div>
                </div>
              </Tilt3DCard>

              <Tilt3DCard intensity={12} glowColor="rgba(168, 85, 247, 0.22)">
                <div className="card rounded-2xl p-5 border border-border bg-card/90 backdrop-blur-xl text-center hover:border-purple-400/40 transition-colors shadow-sm h-full">
                  <Database className="h-6 w-6 text-purple-400 mx-auto mb-2" />
                  <div className="text-2xl font-black text-foreground">{avgLabScore}%</div>
                  <div className="text-[10px] text-muted-foreground uppercase font-bold mt-1">Avg Lab Score</div>
                </div>
              </Tilt3DCard>
            </div>

            {/* Resume Score Progression Chart */}
            <div className="card rounded-3xl p-6 border border-border bg-card">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Resume Score Progression</h3>
                  <p className="text-[10px] text-muted-foreground mt-0.5">Historical trajectory across resume updates</p>
                </div>
                <span className="text-xs text-primary font-bold">{chart.length} records</span>
              </div>

              <div className="h-48 w-full">
                {chart.length === 0 ? (
                  <div className="grid h-full place-items-center text-xs text-muted-foreground">
                    Perform a resume analysis on the dashboard to visualize score growth.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" opacity={0.6} />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={10} />
                      <Tooltip />
                      <Line type="monotone" dataKey="score" stroke="#8B5CF6" strokeWidth={3} dot={{ r: 4, fill: "#8B5CF6" }} />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Badges & Learning Journey Grid */}
            <div className="grid gap-6 md:grid-cols-2">
              
              {/* Achievements & Badges */}
              <div className="card rounded-3xl p-6 space-y-4 border border-border bg-card">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-400" /> Achievements & Badges
                </h3>
                
                <div className="space-y-3">
                  {badges.map((b) => {
                    const Icon = b.icon;
                    return (
                      <div 
                        key={b.name} 
                        className={`flex items-center justify-between border rounded-2xl p-3.5 transition-all ${b.earned ? b.color : "opacity-40 border-border bg-muted/20"}`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="grid h-9 w-9 place-items-center rounded-xl bg-muted/60 shrink-0">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-foreground">{b.name}</h4>
                            <span className="text-[10px] text-muted-foreground block mt-0.5">{b.desc}</span>
                          </div>
                        </div>

                        <div className="text-xs font-bold shrink-0">
                          {b.earned ? (
                            <span className="flex items-center gap-1 text-emerald-400"><Check className="h-3.5 w-3.5" /> Earned</span>
                          ) : (
                            <span className="text-muted-foreground/60 text-[10px]">Locked</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Learning Journey Timeline */}
              <div className="card rounded-3xl p-6 space-y-4 border border-border bg-card">
                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                  <Flame className="w-4 h-4 text-orange-400" /> Career Readiness Milestones
                </h3>
                
                <div className="relative pl-6 py-2">
                  <div className="absolute left-[9px] top-4 bottom-4 w-[1px] border-l border-dashed border-border" />
                  
                  <div className="space-y-5">
                    {journeySteps.map((step, idx) => (
                      <div key={idx} className="relative flex gap-3.5">
                        <div className={`absolute left-[-22px] top-0.5 h-3.5 w-3.5 rounded-full border ${step.completed ? "bg-emerald-500 border-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-background border-border"}`} />

                        <div className="min-w-0">
                          <h4 className={`text-xs font-bold ${step.completed ? "text-foreground" : "text-muted-foreground/60"}`}>{step.title}</h4>
                          <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">{step.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            </div>

          </motion.div>
        )}

        {/* ─── TAB 3: COMPLETE ACTIVITY & HISTORICAL RECORDS ─── */}
        {activeTab === "history" && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
            
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setHistoryFilter("resumes")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  historyFilter === "resumes"
                    ? "bg-primary text-white shadow-md shadow-primary/20"
                    : "bg-muted text-muted-foreground hover:text-foreground border border-border"
                }`}
              >
                Resume Evaluations ({analyses?.length || 0})
              </button>

              <button
                onClick={() => setHistoryFilter("interviews")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  historyFilter === "interviews"
                    ? "bg-primary text-white shadow-md shadow-primary/20"
                    : "bg-muted text-muted-foreground hover:text-foreground border border-border"
                }`}
              >
                Mock Interviews ({interviews?.length || 0})
              </button>

              <button
                onClick={() => setHistoryFilter("quizzes")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  historyFilter === "quizzes"
                    ? "bg-primary text-white shadow-md shadow-primary/20"
                    : "bg-muted text-muted-foreground hover:text-foreground border border-border"
                }`}
              >
                AI Quizzes ({quizzes?.length || 0})
              </button>

              <button
                onClick={() => setHistoryFilter("labs")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  historyFilter === "labs"
                    ? "bg-primary text-white shadow-md shadow-primary/20"
                    : "bg-muted text-muted-foreground hover:text-foreground border border-border"
                }`}
              >
                Lab Submissions ({labs?.length || 0})
              </button>
            </div>

            {/* 1. Historical Resumes */}
            {historyFilter === "resumes" && (
              <div className="card rounded-3xl p-6 border border-border bg-card">
                <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" /> Historical Resume Evaluations
                </h3>

                {loadingAnalyses ? (
                  <div className="flex py-12 justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                ) : (analyses ?? []).length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    No resume evaluations recorded. <Link to="/dashboard" className="text-primary hover:underline font-bold">Run your first analysis →</Link>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {(analyses ?? []).map((a) => (
                      <div key={a.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 text-xs">
                        <div>
                          <div className="font-bold text-foreground text-sm">{a.target_role}</div>
                          <div className="text-[10px] text-muted-foreground mt-0.5">{new Date(a.created_at).toLocaleString()}</div>
                          {(a as any).summary && <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1 max-w-xl">{(a as any).summary}</p>}
                        </div>
                        
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-base font-extrabold text-primary">{a.readiness_score}%</div>
                            <div className="text-[8px] uppercase tracking-wider text-muted-foreground">Readiness</div>
                          </div>
                          
                          <Link 
                            to="/dashboard" 
                            search={{ id: a.id }} 
                            className="rounded-xl border border-border bg-muted px-3.5 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
                          >
                            View
                          </Link>

                          <button 
                            onClick={() => downloadPdf(a.id, a.target_role)} 
                            className="inline-flex items-center gap-1 rounded-xl bg-primary/15 text-primary border border-primary/25 px-3.5 py-1.5 text-xs font-bold hover:bg-primary/25 transition-colors cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" /> PDF
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 2. Historical Interviews */}
            {historyFilter === "interviews" && (
              <div className="card rounded-3xl p-6 border border-border bg-card">
                <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                  <Award className="w-4 h-4 text-primary" /> Historical AI Mock Interviews
                </h3>

                {loadingInterviews ? (
                  <div className="flex py-12 justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                ) : (interviews ?? []).length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    No mock interviews taken yet. <Link to="/interview" className="text-primary hover:underline font-bold">Start an AI interview →</Link>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {(interviews ?? []).map((i: any) => (
                      <div key={i.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 text-xs">
                        <div>
                          <div className="font-bold text-foreground text-sm">{i.target_role}</div>
                          <div className="text-[10px] text-muted-foreground mt-0.5">{new Date(i.created_at).toLocaleString()}</div>
                          {i.feedback && <p className="text-[11px] text-muted-foreground mt-1 line-clamp-1 max-w-xl">{i.feedback}</p>}
                        </div>
                        
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-base font-extrabold text-primary">{i.score} / 10</div>
                            <div className="text-[8px] uppercase tracking-wider text-muted-foreground">Score</div>
                          </div>
                          
                          <button 
                            onClick={() => setSelectedInterview(i)}
                            className="rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-1.5 text-xs font-bold text-primary hover:bg-primary/20 transition-colors cursor-pointer"
                          >
                            View Evaluation Report
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 3. Historical Quizzes */}
            {historyFilter === "quizzes" && (
              <div className="card rounded-3xl p-6 border border-border bg-card">
                <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                  <Brain className="w-4 h-4 text-pink-400" /> Historical AI Quiz Attempts
                </h3>

                {loadingQuizzes ? (
                  <div className="flex py-12 justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                ) : (quizzes ?? []).length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    No quizzes taken yet. <Link to="/quiz" className="text-primary hover:underline font-bold">Take an AI Quiz →</Link>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {(quizzes ?? []).map((q: any) => (
                      <div key={q.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 text-xs">
                        <div>
                          <div className="font-bold text-foreground text-sm">{q.subject || "Study Notes Assessment"}</div>
                          <div className="text-[10px] text-muted-foreground mt-0.5">{new Date(q.created_at).toLocaleString()}</div>
                          <div className="text-[11px] text-muted-foreground mt-1">Difficulty: {q.difficulty || "Standard"} · Type: {q.question_type || "MCQ"}</div>
                        </div>
                        
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-base font-extrabold text-pink-500">{q.score}%</div>
                            <div className="text-[8px] uppercase tracking-wider text-muted-foreground">Score</div>
                          </div>
                          
                          <Link 
                            to="/quiz" 
                            className="rounded-xl border border-border bg-muted px-3.5 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
                          >
                            Retake
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 4. Historical Labs */}
            {historyFilter === "labs" && (
              <div className="card rounded-3xl p-6 border border-border bg-card">
                <h3 className="text-sm font-bold text-foreground mb-4 flex items-center gap-2">
                  <Code className="w-4 h-4 text-purple-400" /> Historical Lab Evaluations
                </h3>

                {loadingLabs ? (
                  <div className="flex py-12 justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
                ) : (labs ?? []).length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    No lab submissions recorded. <Link to="/lab" className="text-primary hover:underline font-bold">Submit a code lab →</Link>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {(labs ?? []).map((l: any) => (
                      <div key={l.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-4 text-xs">
                        <div>
                          <div className="font-bold text-foreground text-sm">{l.subject || l.filename || "Coding Lab Submission"}</div>
                          <div className="text-[10px] text-muted-foreground mt-0.5">{new Date(l.created_at).toLocaleString()}</div>
                          {l.filename && <div className="text-[11px] text-muted-foreground mt-1 font-mono">File: {l.filename}</div>}
                        </div>
                        
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="text-base font-extrabold text-purple-500">{l.score}%</div>
                            <div className="text-[8px] uppercase tracking-wider text-muted-foreground">Lab Score</div>
                          </div>
                          
                          <Link 
                            to="/lab" 
                            className="rounded-xl border border-border bg-muted px-3.5 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
                          >
                            Open Lab
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          </motion.div>
        )}

        {/* ─── Hidden File Input for Avatar Upload ─── */}
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileChange} 
          accept="image/*" 
          className="hidden" 
        />

        {/* ─── Unified Comprehensive Edit Profile Modal with Full Native Scrolling ─── */}
        <AnimatePresence>
          {isEditModalOpen && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 overflow-y-auto p-4 sm:p-6 flex items-start sm:items-center justify-center">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="bg-card text-foreground border border-border rounded-3xl w-full max-w-2xl my-auto shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
              >
                {/* Sticky Modal Header */}
                <div className="flex justify-between items-center px-6 py-4 border-b border-border bg-card shrink-0">
                  <div>
                    <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                      <Pencil className="w-5 h-5 text-primary" /> Edit Candidate Profile & Info
                    </h2>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Update your identity, contact details, academic background, and technical proficiencies.
                    </p>
                  </div>
                  <button 
                    onClick={() => setIsEditModalOpen(false)}
                    className="p-2 hover:bg-muted rounded-full text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Scrollable Form Body with Smooth Touch and Mouse Scrolling */}
                <div className="p-6 space-y-6 overflow-y-auto flex-1 pr-4">
                  
                  {/* Section 1: Identity & Contact */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-border/60 pb-2">
                      <User className="w-3.5 h-3.5" /> 1. Personal & Contact Details
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Full Legal Name</label>
                        <input 
                          type="text" 
                          value={formName} 
                          onChange={e => setFormName(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. Alex Johnson"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Phone Number</label>
                        <input 
                          type="tel" 
                          value={formPhone} 
                          onChange={e => setFormPhone(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. +91 98765 43210"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Location (City, Country)</label>
                        <input 
                          type="text" 
                          value={formLocation} 
                          onChange={e => setFormLocation(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. Bengaluru, India"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Professional Bio / Summary</label>
                        <textarea 
                          value={formBio} 
                          onChange={e => setFormBio(e.target.value)} 
                          rows={2}
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground resize-none focus:border-primary transition-colors"
                          placeholder="Brief introduction of your career interests and strengths..."
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Career & Goals */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-border/60 pb-2">
                      <Briefcase className="w-3.5 h-3.5" /> 2. Career Aspirations
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Career Goal</label>
                        <input 
                          type="text" 
                          value={formCareerGoal} 
                          onChange={e => setFormCareerGoal(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. Full Stack Developer"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Preferred Role</label>
                        <input 
                          type="text" 
                          value={formPreferredRole} 
                          onChange={e => setFormPreferredRole(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. Software Engineer"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Experience Level</label>
                        <select 
                          value={formExperienceLevel} 
                          onChange={e => setFormExperienceLevel(e.target.value)}
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                        >
                          <option value="Fresher / College Graduate">Fresher / College Graduate</option>
                          <option value="Junior (1-2 years)">Junior (1-2 years)</option>
                          <option value="Mid-Level (3-5 years)">Mid-Level (3-5 years)</option>
                          <option value="Senior (5+ years)">Senior (5+ years)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Current Workplace / Org</label>
                        <input 
                          type="text" 
                          value={formCurrentOrg} 
                          onChange={e => setFormCurrentOrg(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. TechCorp / Student"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 3: Academic Qualifications */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-border/60 pb-2">
                      <GraduationCap className="w-3.5 h-3.5" /> 3. Academic Qualifications
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Degree / Program</label>
                        <input 
                          type="text" 
                          value={formDegree} 
                          onChange={e => setFormDegree(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. B.Tech Computer Science"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Graduation Year</label>
                        <input 
                          type="text" 
                          value={formGradYear} 
                          onChange={e => setFormGradYear(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. 2025"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">College / University</label>
                        <input 
                          type="text" 
                          value={formInstitution} 
                          onChange={e => setFormInstitution(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. State University"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">CGPA / Percentage</label>
                        <input 
                          type="text" 
                          value={formCgpa} 
                          onChange={e => setFormCgpa(e.target.value)} 
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                          placeholder="e.g. 8.8 / 10"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 4: Social & Portfolio Links */}
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-border/60 pb-2">
                      <Globe className="w-3.5 h-3.5" /> 4. Professional Links
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">LinkedIn Profile URL</label>
                        <input 
                          type="url" 
                          value={formLinkedIn} 
                          onChange={e => setFormLinkedIn(e.target.value)} 
                          placeholder="https://linkedin.com/in/username"
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-muted-foreground block mb-1">GitHub Profile URL</label>
                        <input 
                          type="url" 
                          value={formGitHub} 
                          onChange={e => setFormGitHub(e.target.value)} 
                          placeholder="https://github.com/username"
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-xs font-bold text-muted-foreground block mb-1">Personal Portfolio / Website</label>
                        <input 
                          type="url" 
                          value={formPortfolio} 
                          onChange={e => setFormPortfolio(e.target.value)} 
                          placeholder="https://myportfolio.dev"
                          className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground focus:border-primary transition-colors"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Section 5: Skills */}
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5 border-b border-border/60 pb-2">
                      <Code className="w-3.5 h-3.5" /> 5. Technical & Domain Skills
                    </h3>

                    <div>
                      <label className="text-xs font-bold text-muted-foreground block mb-1">Skills (Comma-separated)</label>
                      <textarea 
                        value={formSkillsText} 
                        onChange={e => setFormSkillsText(e.target.value)} 
                        placeholder="React, Node.js, Python, TypeScript, SQL, Docker, AWS"
                        rows={3}
                        className="w-full bg-background border border-border rounded-xl p-3 text-xs outline-none text-foreground resize-none focus:border-primary transition-colors"
                      />
                      <span className="text-[10px] text-muted-foreground mt-1 block">
                        Separate skills with commas. These skills will be prominently highlighted across your candidate profile.
                      </span>
                    </div>
                  </div>

                </div>

                {/* Sticky Action Footer */}
                <div className="flex justify-end gap-3 px-6 py-4 border-t border-border bg-card shrink-0">
                  <button 
                    onClick={() => setIsEditModalOpen(false)} 
                    className="px-4 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    disabled={isSaving}
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleSaveDetails} 
                    className="px-6 py-2.5 bg-primary hover:bg-primary/90 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 disabled:opacity-50 transition-all shadow-md shadow-primary/20 cursor-pointer"
                    disabled={isSaving}
                  >
                    {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    {isSaving ? "Saving Changes..." : "Save Profile Details"}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* ─── Interview Details Modal with Full Touch & Mouse Scrolling ─── */}
        <AnimatePresence>
          {selectedInterview && (
            <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 overflow-y-auto p-4 sm:p-6 flex items-start sm:items-center justify-center">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="bg-card text-foreground border border-border rounded-3xl w-full max-w-3xl my-auto shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
              >
                {/* Modal Header */}
                <div className="flex justify-between items-center px-6 py-4 border-b border-border bg-card shrink-0">
                  <div>
                    <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                      <Award className="w-5 h-5 text-primary" /> Interview Evaluation Report
                    </h2>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      Role: {selectedInterview.target_role} · Score: {selectedInterview.score}/10 · Date: {new Date(selectedInterview.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <button 
                    onClick={() => setSelectedInterview(null)}
                    className="p-2 hover:bg-muted rounded-full text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Body with Full Scrolling */}
                <div className="p-6 space-y-6 overflow-y-auto flex-1 pr-4">
                  {Array.isArray(selectedInterview.questions_answers) && selectedInterview.questions_answers.map((item: any, idx: number) => (
                    <div key={idx} className="border border-border/70 bg-muted/20 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-border/40 pb-2">
                        <span className="text-[10px] font-bold text-primary uppercase">Question {idx + 1} ({item.category})</span>
                        <span className="text-xs font-bold text-primary">Score: {item.score}/10</span>
                      </div>
                      <div>
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide block mb-1">Question</span>
                        <p className="text-xs text-foreground font-semibold">{item.question}</p>
                      </div>
                      <div className="bg-muted/50 rounded-xl p-3 border border-border/30">
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide block mb-1">Your Response</span>
                        <p className="text-xs text-foreground italic">"{item.answer}"</p>
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3 text-[10px]">
                          <span className="font-bold text-emerald-400 block mb-1 uppercase tracking-wider">Strengths</span>
                          <ul className="list-disc pl-3.5 space-y-1 text-muted-foreground">
                            {Array.isArray(item.strengths) && item.strengths.map((s: string, i: number) => <li key={i}>{s}</li>)}
                          </ul>
                        </div>
                        <div className="bg-amber-500/5 border border-amber-500/10 rounded-xl p-3 text-[10px]">
                          <span className="font-bold text-amber-400 block mb-1 uppercase tracking-wider">Suggestions</span>
                          <ul className="list-disc pl-3.5 space-y-1 text-muted-foreground">
                            {Array.isArray(item.improvements) && item.improvements.map((imp: string, i: number) => <li key={i}>{imp}</li>)}
                          </ul>
                        </div>
                      </div>
                      {item.sampleAnswer && (
                        <div className="bg-primary/5 border border-primary/10 rounded-xl p-3 text-[10px]">
                          <span className="font-bold text-primary block mb-1 uppercase tracking-wider">Ideal Model Response</span>
                          <p className="text-muted-foreground leading-relaxed">{item.sampleAnswer}</p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Modal Footer */}
                <div className="flex justify-end px-6 py-4 border-t border-border bg-card shrink-0">
                  <button 
                    onClick={() => setSelectedInterview(null)} 
                    className="px-5 py-2 bg-muted hover:bg-muted/80 rounded-xl text-xs font-bold text-foreground transition-all cursor-pointer"
                  >
                    Close Report
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

      </div>
    </AppShell>
  );
}
