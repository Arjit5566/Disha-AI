import { useState, useRef, useEffect, useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic, Target, ArrowRight, Loader2, CheckCircle2,
  AlertTriangle, RotateCcw, Sparkles, Clock,
  Award, TrendingUp, MessageSquare, Lightbulb, Play, Square,
  Camera, ShieldCheck, HelpCircle, AlertCircle,
  ShieldAlert, Ban, Eye, EyeOff, ScanFace, Smartphone, Users,
  Maximize2
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import {
  generateFirstQuestion,
  generateFollowUpQuestion,
  evaluateFullInterview,
  saveInterviewResult
} from "@/lib/interview.functions";
import type { InterviewHistoryItem, FullInterviewEvaluation } from "@/lib/interview.functions";
import {
  loadProctoringModels,
  getObjectDetectionModel,
  analyzeVideoFrame,
  type DetectedObject,
  type ProctoringAnalysis
} from "@/lib/proctoring";

type Screen = "setup" | "permissions" | "interview" | "evaluating" | "results" | "cancelled";
type AIStatus = "idle" | "speaking" | "listening" | "thinking";

interface ProctoringViolation {
  id: string;
  type: "phone" | "looking_away" | "multiple_persons" | "tab_switch" | "window_blur" | "clipboard_paste";
  timestamp: string;
  message: string;
  severity: "warning" | "fatal";
}

const CATEGORY_STYLES: Record<string, { gradient: string; text: string }> = {
  Technical: { gradient: "from-blue-500/20 to-cyan-500/20 border-blue-500/30", text: "text-blue-400" },
  Behavioral: { gradient: "from-emerald-500/20 to-green-500/20 border-emerald-500/30", text: "text-emerald-400" },
  Situational: { gradient: "from-amber-500/20 to-orange-500/20 border-amber-500/30", text: "text-amber-400" },
  "Problem Solving": { gradient: "from-purple-500/20 to-violet-500/20 border-purple-500/30", text: "text-purple-400" },
};

const TOTAL_QUESTIONS = 5;

// Audio synth alerts using Web Audio API
function playWarningBeep() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12); // A5
    gain.gain.setValueAtTime(0.28, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch (e) {
    console.warn("Audio alert unavailable:", e);
  }
}

function playTerminationBuzzer() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(340, ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(100, ctx.currentTime + 0.65);
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.7);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.7);
  } catch (e) {
    console.warn("Audio buzzer unavailable:", e);
  }
}

export default function InterviewClient() {
  const genFirstQuestionFn = useServerFn(generateFirstQuestion);
  const genFollowUpFn = useServerFn(generateFollowUpQuestion);
  const evalInterviewFn = useServerFn(evaluateFullInterview);
  const saveResultFn = useServerFn(saveInterviewResult);

  // States
  const [screen, setScreen] = useState<Screen>("setup");
  const [targetRole, setTargetRole] = useState("");
  
  // Permissions & Streams
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [permissionsState, setPermissionsState] = useState<"idle" | "requesting" | "granted" | "denied">("idle");
  const [aiModelLoaded, setAiModelLoaded] = useState(false);
  
  // Interview state
  const [history, setHistory] = useState<InterviewHistoryItem[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<{
    question: string;
    category: "Technical" | "Behavioral" | "Situational" | "Problem Solving";
    tips: string;
  } | null>(null);
  const [transcript, setTranscript] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [aiStatus, setAiStatus] = useState<AIStatus>("idle");
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  // Results state
  const [evaluation, setEvaluation] = useState<FullInterviewEvaluation | null>(null);
  const [isSavingResult, setIsSavingResult] = useState(false);

  // Proctoring States
  const [violations, setViolations] = useState<ProctoringViolation[]>([]);
  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [activeWarning, setActiveWarning] = useState<ProctoringViolation | null>(null);
  const [proctorAnalysis, setProctorAnalysis] = useState<ProctoringAnalysis>({
    faceStatus: "initializing",
    lookingDirection: "center",
    phoneDetected: false,
    multiplePersonsDetected: false,
    detectedObjects: [],
    threatLevel: "normal",
    summary: "Initializing proctoring...",
  });

  // Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);
  const violationsRef = useRef<ProctoringViolation[]>([]);
  const screenRef = useRef<Screen>("setup");
  const warningModalOpenRef = useRef(false);
  const lastViolationTimeRef = useRef<number>(0);
  const consecutivePhoneRef = useRef<number>(0);
  const consecutiveMultiPersonRef = useRef<number>(0);
  const consecutiveAwayRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const objectModelRef = useRef<any>(null);

  const speechSupported = typeof window !== "undefined" && (!!(window as any).SpeechRecognition || !!(window as any).webkitSpeechRecognition);

  // Sync refs
  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  useEffect(() => {
    violationsRef.current = violations;
  }, [violations]);

  useEffect(() => {
    warningModalOpenRef.current = warningModalOpen;
  }, [warningModalOpen]);

  // Pre-load speech voices and AI vision model in background
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
    // Warm up proctoring models (MediaPipe FaceMesh + COCO-SSD via CDN)
    // We mark as loaded immediately so interview isn't blocked;
    // canvas fallbacks work even before CDN models finish loading.
    setAiModelLoaded(true);
    loadProctoringModels().then(() => {
      objectModelRef.current = getObjectDetectionModel();
      console.log("[Proctor] Models ready");
    }).catch((err) => {
      console.warn("[Proctor] Model pre-load warning:", err);
    });
  }, []);

  // Dedicated video element attachment callback ref to guarantee webcam video plays
  const attachVideoStream = useCallback((node: HTMLVideoElement | null) => {
    if (node) {
      videoRef.current = node;
      if (stream && node.srcObject !== stream) {
        node.srcObject = stream;
        node.play().catch(() => {});
      }
    }
  }, [stream]);

  // Update video element source object whenever stream or screen changes
  useEffect(() => {
    if (videoRef.current && stream) {
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
      videoRef.current.play().catch(() => {});
    }
  }, [stream, screen]);

  // Fullscreen Listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
    };
  }, []);

  // Reset timer only when entering interview screen
  useEffect(() => {
    if (screen === "interview") {
      setElapsed(0);
    }
  }, [screen]);

  // Run elapsed timer only while interview is active and NOT paused by a warning
  useEffect(() => {
    if (screen === "interview" && !warningModalOpen) {
      timerRef.current = setInterval(() => setElapsed(v => v + 1), 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [screen, warningModalOpen]);

  // Stop video stream
  const stopMediaStream = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  }, [stream]);

  // Fullscreen controls
  const enterFullscreen = async () => {
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else if ((el as any).webkitRequestFullscreen) {
        await (el as any).webkitRequestFullscreen();
      }
      setIsFullscreen(true);
    } catch (err) {
      console.warn("Fullscreen request not permitted:", err);
    }
  };

  const exitFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
      }
      setIsFullscreen(false);
    } catch (err) {
      console.warn("Failed to exit fullscreen:", err);
    }
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  /* ────────────────────────────────────────────────────────────
     PROCTORING ENGINE: Anti-Cheating, Phone, Gaze, Tab Monitors
     ──────────────────────────────────────────────────────────── */

  const triggerViolation = useCallback((type: ProctoringViolation["type"], message: string) => {
    if (screenRef.current !== "interview") return;
    // Do not fire another strike while the test is already paused on Warning 1
    if (warningModalOpenRef.current) return;

    const now = Date.now();
    // Cooldown of 3500ms to prevent double-firing on refocus
    if (now - lastViolationTimeRef.current < 3500) return;
    lastViolationTimeRef.current = now;

    const currentCount = violationsRef.current.length + 1;
    const timeStr = formatTime(elapsedRef.current);

    const record: ProctoringViolation = {
      id: Math.random().toString(36).substring(2, 9),
      type,
      timestamp: timeStr,
      message,
      severity: currentCount >= 2 ? "fatal" : "warning",
    };

    const newViolations = [...violationsRef.current, record];
    violationsRef.current = newViolations;
    setViolations(newViolations);

    if (currentCount === 1) {
      // ⚠️ FIRST WARNING: Pause test (timer, mic, speech, proctoring) and show warning sign
      playWarningBeep();
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch { /* ignore stop error */ }
        setIsRecording(false);
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try { window.speechSynthesis.pause(); } catch { /* ignore pause error */ }
      }
      setActiveWarning(record);
      setWarningModalOpen(true);
      toast.warning(`⚠️ Test Paused — Warning 1/2: ${message}`, {
        duration: 7000,
      });
    } else {
      // 🛑 SECOND WARNING: Cancel and terminate interview immediately
      playTerminationBuzzer();
      setWarningModalOpen(false);
      setActiveWarning(null);
      stopMediaStream();
      stopRecording();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      exitFullscreen();
      setScreen("cancelled");
      toast.error("Interview Cancelled! Warning appeared 2 times.", {
        duration: 9000,
      });
    }
  }, [stopMediaStream]);

  // Tab Switch & Window Focus & DevTools & Paste Listeners
  useEffect(() => {
    if (screen !== "interview") return;

    const handleVisibilityChange = () => {
      if (document.hidden && screenRef.current === "interview") {
        triggerViolation("tab_switch", "Tab switch or minimized browser window detected");
      }
    };

    const handleWindowBlur = () => {
      if (screenRef.current === "interview") {
        triggerViolation("window_blur", "Left interview tab / switched to another application");
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      if (screenRef.current === "interview") {
        triggerViolation("clipboard_paste", "External clipboard paste attempt detected");
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // DevTools or Alt-Tab detection
      if (e.key === "F12" || (e.ctrlKey && e.shiftKey && (e.key === "I" || e.key === "J" || e.key === "C"))) {
        e.preventDefault();
        triggerViolation("window_blur", "Developer tools inspection shortcut attempted");
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    window.addEventListener("paste", handlePaste);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      window.removeEventListener("paste", handlePaste);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [screen, triggerViolation]);

  // AI Vision & Gaze & Phone Frame Loop
  useEffect(() => {
    if (screen !== "interview") {
      consecutivePhoneRef.current = 0;
      consecutiveMultiPersonRef.current = 0;
      consecutiveAwayRef.current = 0;
      return;
    }

    if (!canvasRef.current && typeof document !== "undefined") {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 120;
      canvasRef.current = c;
    }

    const intervalId = setInterval(async () => {
      if (screenRef.current !== "interview" || warningModalOpenRef.current) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.paused || video.ended) {
        return;
      }

      const analysis = await analyzeVideoFrame(video, objectModelRef.current, canvasRef.current);
      setProctorAnalysis(analysis);

      // 1. Check Phone Detection (2 consecutive detections ≈ 1.3s to avoid single-frame noise)
      if (analysis.phoneDetected) {
        consecutivePhoneRef.current += 1;
        if (consecutivePhoneRef.current >= 2) {
          triggerViolation("phone", `📱 Mobile phone / unauthorized device detected in camera — ${analysis.summary}`);
          consecutivePhoneRef.current = 0;
        }
      } else {
        consecutivePhoneRef.current = Math.max(0, consecutivePhoneRef.current - 1);
      }

      // 2. Check Multiple People
      if (analysis.multiplePersonsDetected) {
        consecutiveMultiPersonRef.current += 1;
        if (consecutiveMultiPersonRef.current >= 2) {
          triggerViolation("multiple_persons", "Multiple people detected in interview room/camera feed");
          consecutiveMultiPersonRef.current = 0;
        }
      } else {
        consecutiveMultiPersonRef.current = Math.max(0, consecutiveMultiPersonRef.current - 1);
      }

      // 3. Check Gaze / Looking Outside Screen
      if (analysis.faceStatus === "away" || analysis.faceStatus === "missing") {
        consecutiveAwayRef.current += 1;
        // 3 consecutive ticks (~2s) of looking away triggers strike
        if (consecutiveAwayRef.current >= 3) {
          const dir = analysis.lookingDirection;
          const reason =
            dir === "down"
              ? "👇 Looking DOWN — notes, phone on lap, or desk cheat sheet detected"
              : dir === "left" || dir === "right"
              ? `👀 Looking ${dir?.toUpperCase()} — eyes outside screen for over 2 seconds`
              : dir === "up"
              ? "👆 Looking UP — away from screen for over 2 seconds"
              : analysis.faceStatus === "missing"
              ? "🚫 Face left camera frame — candidate not visible for over 2 seconds"
              : "👀 Looking outside screen for over 2 seconds";

          triggerViolation("looking_away", reason);
          consecutiveAwayRef.current = 0;
        }
      } else {
        consecutiveAwayRef.current = 0;
      }
    }, 650);

    return () => clearInterval(intervalId);
  }, [screen, triggerViolation]);

  /* ────────────────────────────────────────────────────────────
     PERMISSIONS & DEVICE SETUP
     ──────────────────────────────────────────────────────────── */

  const requestPermissions = async () => {
    setPermissionsState("requesting");
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: true
      });
      setStream(mediaStream);
      setPermissionsState("granted");
      toast.success("Camera and microphone permission granted.");
    } catch (err) {
      console.error("Permissions check failed:", err);
      setPermissionsState("denied");
      toast.error("Camera and microphone permissions are required to start the interview.");
    }
  };

  const startInterviewSetup = () => {
    if (!targetRole.trim()) {
      toast.error("Please enter a career role.");
      return;
    }
    setScreen("permissions");
    requestPermissions();
  };

  /* ────────────────────────────────────────────────────────────
     SPEECH & AUDIO
     ──────────────────────────────────────────────────────────── */

  const speakText = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setAiStatus("listening");
      startRecording();
      return;
    }
    
    stopRecording();
    window.speechSynthesis.cancel();
    setAiStatus("speaking");

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find(v => 
      v.lang.startsWith("en") && (v.name.includes("Google") || v.name.includes("Natural"))
    ) || voices.find(v => v.lang.startsWith("en"));
    
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }
    utterance.rate = 1.0;

    utterance.onend = () => {
      setAiStatus("listening");
      startRecording();
    };

    utterance.onerror = (e) => {
      console.error("SpeechSynthesis error:", e);
      setAiStatus("listening");
      startRecording();
    };

    window.speechSynthesis.speak(utterance);
  };

  const startRecording = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;

    if (recognitionRef.current) {
      recognitionRef.current.abort();
    }

    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    let finalTrans = "";
    rec.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTrans += event.results[i][0].transcript + " ";
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      setTranscript(finalTrans + interim);
    };

    rec.onerror = (e: any) => {
      console.warn("Speech recognition error:", e);
      if (e.error === "no-speech") return;
      setIsRecording(false);
    };

    rec.onend = () => {
      setIsRecording(false);
    };

    recognitionRef.current = rec;
    rec.start();
    setIsRecording(true);
  };

  const stopRecording = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    setIsRecording(false);
  };

  /* ────────────────────────────────────────────────────────────
     INTERVIEW WORKFLOW
     ──────────────────────────────────────────────────────────── */

  const handleStartInterview = async () => {
    if (permissionsState !== "granted") {
      toast.error("Camera and Microphone permissions are required to start the interview.");
      return;
    }

    setViolations([]);
    violationsRef.current = [];
    setWarningModalOpen(false);
    setActiveWarning(null);
    setAiStatus("thinking");
    setScreen("interview");
    
    await enterFullscreen();

    try {
      const res = await genFirstQuestionFn({ data: { targetRole: targetRole.trim() } });
      setCurrentQuestion(res);
      setHistory([]);
      setTranscript("");
      speakText(res.question);
    } catch (err) {
      toast.error("Failed to generate first question.");
      handleExitInterview();
    }
  };

  const handleSubmitAnswer = async () => {
    if (!transcript.trim()) {
      toast.error("Please provide an answer first. You can speak or type in the box.");
      return;
    }

    stopRecording();
    setAiStatus("thinking");

    const newHistoryItem: InterviewHistoryItem = {
      question: currentQuestion!.question,
      answer: transcript.trim(),
      category: currentQuestion!.category
    };

    const updatedHistory = [...history, newHistoryItem];
    setHistory(updatedHistory);
    setTranscript("");

    if (updatedHistory.length < TOTAL_QUESTIONS) {
      try {
        const nextQ = await genFollowUpFn({
          data: {
            targetRole: targetRole.trim(),
            history: updatedHistory
          }
        });
        setCurrentQuestion(nextQ);
        speakText(nextQ.question);
      } catch (err) {
        toast.error("Failed to generate follow-up question. Proceeding to evaluation.");
        handleFinishInterview(updatedHistory);
      }
    } else {
      handleFinishInterview(updatedHistory);
    }
  };

  const handleFinishInterview = async (finalHistory: InterviewHistoryItem[]) => {
    setScreen("evaluating");
    setAiStatus("thinking");
    stopRecording();
    stopMediaStream();
    await exitFullscreen();

    try {
      const evalRes = await evalInterviewFn({
        data: {
          targetRole: targetRole.trim(),
          history: finalHistory
        }
      });
      setEvaluation(evalRes);
      
      setIsSavingResult(true);
      try {
        await saveResultFn({
          data: {
            targetRole: targetRole.trim(),
            questionsAnswers: evalRes.evaluations,
            score: evalRes.score
          }
        });
        toast.success("Interview report generated and saved successfully!");
      } catch (dbErr) {
        console.error("Failed to save to Supabase", dbErr);
        toast.warning("Evaluation compiled successfully (local only).");
      } finally {
        setIsSavingResult(false);
      }

      setScreen("results");
    } catch (err) {
      toast.error("Evaluation compilation failed.");
      setScreen("setup");
    }
  };

  const handleExitInterview = () => {
    stopRecording();
    stopMediaStream();
    exitFullscreen();
    setScreen("setup");
    setCurrentQuestion(null);
    setHistory([]);
    setTranscript("");
    setShowExitConfirm(false);
    setViolations([]);
  };

  return (
    <AppShell>
      <div className="min-h-[85vh] flex flex-col justify-center py-4 relative">
        <AnimatePresence mode="wait">
          
          {/* ─── SCREEN: SETUP ─── */}
          {screen === "setup" && (
            <motion.div
              key="setup"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto w-full py-6 px-4"
            >
              <div className="text-center mb-10">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-semibold text-primary mb-4 shadow-[0_0_15px_rgba(139,92,246,0.15)]">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse text-primary" /> AI Mock Interview Coach & Smart Proctor
                </div>
                <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-3 tracking-tight">
                  Master Your Next Interview
                </h1>
                <p className="text-muted-foreground text-sm max-w-md mx-auto leading-relaxed">
                  Experience a high-fidelity interactive mock interview with real-time AI audio, phone detection, gaze monitoring, and rigorous anti-cheat proctoring.
                </p>
              </div>

              <motion.div
                whileHover={{ y: -4 }}
                className="card rounded-3xl p-8 border border-border bg-card/45 backdrop-blur-lg hover:border-primary/30 hover:shadow-[0_0_40px_rgba(139,92,246,0.06)] transition-all duration-300 relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
                
                <div className="flex items-center gap-3 mb-6">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-primary/25 to-violet-500/25 text-primary border border-primary/20">
                    <Target className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground">Target Career Role</h3>
                    <p className="text-xs text-muted-foreground">The AI will customize questions specifically to this field</p>
                  </div>
                </div>

                <input
                  type="text"
                  value={targetRole}
                  onChange={e => setTargetRole(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && startInterviewSetup()}
                  placeholder="e.g. Frontend Engineer, Product Manager, Data Analyst..."
                  className="w-full rounded-xl border border-border bg-muted/50 px-4 py-3.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/40 mb-6 transition-all"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-muted-foreground mb-6">
                  <div className="flex items-center gap-2 bg-muted/30 border border-border/50 rounded-xl p-3">
                    <Smartphone className="h-4 w-4 text-amber-400 shrink-0" />
                    <span>Phone Detection</span>
                  </div>
                  <div className="flex items-center gap-2 bg-muted/30 border border-border/50 rounded-xl p-3">
                    <Eye className="h-4 w-4 text-primary shrink-0" />
                    <span>Gaze & Look-Away</span>
                  </div>
                  <div className="flex items-center gap-2 bg-muted/30 border border-border/50 rounded-xl p-3">
                    <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Tab Monitoring</span>
                  </div>
                </div>

                <button
                  onClick={startInterviewSetup}
                  disabled={!targetRole.trim()}
                  className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-primary to-violet-600 px-6 py-4 text-sm font-bold text-white shadow-lg hover:shadow-primary/20 hover:scale-[1.01] transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 cursor-pointer"
                >
                  <Play className="h-4 w-4" /> Go to Permissions Setup
                </button>
              </motion.div>
            </motion.div>
          )}

          {/* ─── SCREEN: PERMISSIONS ─── */}
          {screen === "permissions" && (
            <motion.div
              key="permissions"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-2xl mx-auto w-full py-6 px-4"
            >
              <div className="text-center mb-8">
                <h1 className="text-2xl font-extrabold text-foreground mb-2 flex items-center justify-center gap-2">
                  <Camera className="h-6 w-6 text-primary" /> Set Up Device & Security
                </h1>
                <p className="text-xs text-muted-foreground">
                  Confirm your camera and microphone are operational. The AI proctor will scan for unauthorized items, phones, or tab switches.
                </p>
              </div>

              <div className="grid gap-6 md:grid-cols-2 mb-8">
                
                {/* Device Video Preview */}
                <div className="card rounded-2xl border border-border bg-card/45 backdrop-blur-md overflow-hidden aspect-video flex flex-col justify-center items-center relative">
                  {permissionsState === "granted" && stream ? (
                    <video
                      ref={attachVideoStream}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover transform -scale-x-100"
                    />
                  ) : (
                    <div className="text-center p-4">
                      {permissionsState === "requesting" ? (
                        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-3" />
                      ) : (
                        <Camera className="h-10 w-10 text-muted-foreground/60 mx-auto mb-3" />
                      )}
                      <p className="text-xs text-muted-foreground font-semibold">Camera feed disabled or pending</p>
                    </div>
                  )}
                  {permissionsState === "granted" && (
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-[9px] font-bold text-white uppercase tracking-wider backdrop-blur-md">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" /> Camera Active
                    </div>
                  )}
                </div>

                {/* Device Status Checklist */}
                <div className="card rounded-2xl border border-border bg-card/45 backdrop-blur-md p-6 flex flex-col justify-between">
                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-foreground mb-2">Proctoring System Status</h3>
                    
                    <div className="flex items-center justify-between border-b border-border/50 pb-3">
                      <span className="text-xs text-muted-foreground font-medium">Camera Feed</span>
                      {permissionsState === "granted" ? (
                        <span className="flex items-center gap-1 text-xs text-emerald-400 font-bold"><CheckCircle2 className="h-4 w-4" /> Connected</span>
                      ) : permissionsState === "denied" ? (
                        <span className="flex items-center gap-1 text-xs text-red-400 font-bold"><AlertTriangle className="h-4 w-4" /> Blocked</span>
                      ) : (
                        <span className="text-xs text-muted-foreground font-bold">Waiting...</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-b border-border/50 pb-3">
                      <span className="text-xs text-muted-foreground font-medium">Microphone Feed</span>
                      {permissionsState === "granted" ? (
                        <span className="flex items-center gap-1 text-xs text-emerald-400 font-bold"><CheckCircle2 className="h-4 w-4" /> Connected</span>
                      ) : permissionsState === "denied" ? (
                        <span className="flex items-center gap-1 text-xs text-red-400 font-bold"><AlertTriangle className="h-4 w-4" /> Blocked</span>
                      ) : (
                        <span className="text-xs text-muted-foreground font-bold">Waiting...</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-b border-border/50 pb-3">
                      <span className="text-xs text-muted-foreground font-medium">Phone & Cheat Scanner</span>
                      <span className="flex items-center gap-1 text-xs text-primary font-bold"><ShieldCheck className="h-4 w-4 text-emerald-400" /> Active (2-Strike Rule)</span>
                    </div>
                  </div>

                  {permissionsState === "denied" && (
                    <div className="flex gap-2 rounded-xl bg-red-500/10 border border-red-500/20 px-3.5 py-3 text-xs text-red-400 mt-4 leading-relaxed">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <strong>Permission Denied.</strong> You must grant camera and microphone access. Click the lock icon in your browser address bar to reset.
                      </div>
                    </div>
                  )}

                  {permissionsState === "granted" && (
                    <div className="flex gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-3 text-xs text-emerald-400 mt-4 leading-relaxed">
                      <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <strong>Security Ready.</strong> Keep your face in the camera frame, do not bring phones into view, and do not switch tabs.
                      </div>
                    </div>
                  )}

                  {permissionsState !== "granted" && permissionsState !== "denied" && (
                    <button
                      onClick={requestPermissions}
                      className="w-full mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-primary/45 bg-primary/10 hover:bg-primary/20 py-2.5 text-xs font-bold text-primary transition-colors cursor-pointer"
                    >
                      Retry Permission Check
                    </button>
                  )}
                </div>

              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => { stopMediaStream(); setScreen("setup"); }}
                  className="flex-1 rounded-xl border border-border bg-muted/40 hover:bg-muted/75 py-3.5 text-xs font-bold text-foreground transition-colors cursor-pointer"
                >
                  Back to Setup
                </button>
                <button
                  onClick={handleStartInterview}
                  disabled={permissionsState !== "granted"}
                  className="flex-[2] flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-violet-600 py-3.5 text-xs font-bold text-white shadow-lg hover:shadow-primary/25 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <Play className="h-4 w-4" /> Accept & Start Interview
                </button>
              </div>
            </motion.div>
          )}

          {/* ─── SCREEN: INTERVIEW ─── */}
          {screen === "interview" && (
            <motion.div
              key="interview"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-6xl mx-auto w-full px-4 flex flex-col justify-between h-[90vh] py-2"
            >
              {/* INTERVIEW HEADER */}
              <div className="flex items-center justify-between border-b border-border bg-card/25 backdrop-blur-md rounded-2xl p-4 mb-4 shadow-sm border border-white/5">
                <div className="flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                  <span className="text-xs uppercase font-extrabold text-foreground tracking-wider">
                    Interviewing for: <span className="text-primary font-black">{targetRole}</span>
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {/* Proctoring Status Pill */}
                  <div className={`hidden sm:flex items-center gap-1.5 text-xs px-3 py-1 rounded-lg border font-semibold transition-all ${
                    violations.length === 0
                      ? proctorAnalysis.phoneDetected
                        ? "bg-red-500/20 border-red-500/50 text-red-400 animate-pulse"
                        : "bg-emerald-500/10 border-emerald-500/25 text-emerald-400"
                      : "bg-amber-500/15 border-amber-500/35 text-amber-400 animate-pulse"
                  }`}>
                    <ShieldAlert className="h-3.5 w-3.5" />
                    <span>
                      {proctorAnalysis.phoneDetected
                        ? "⚠️ PHONE IN VIEW"
                        : violations.length === 0
                        ? "Proctoring: Active"
                        : `1 Strike Issued (${violations.length}/2)`}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono bg-muted/50 border border-border px-3 py-1 rounded-lg">
                    <Clock className="h-3.5 w-3.5 text-primary" /> {formatTime(elapsed)}
                  </div>
                  <button
                    onClick={() => setShowExitConfirm(true)}
                    className="flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 px-3.5 py-1.5 text-xs font-extrabold text-red-400 transition-colors cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 fill-red-400/20" /> End Interview
                  </button>
                </div>
              </div>

              {/* MAIN CONTENT GRID */}
              <div className="grid gap-6 md:grid-cols-2 flex-1 mb-4 min-h-0">
                
                {/* COLUMN 1: AI INTERVIEWER */}
                <div className="card rounded-3xl border border-border bg-card/45 backdrop-blur-lg p-6 flex flex-col justify-between relative overflow-hidden group shadow-md flex-1">
                  
                  {/* Glowing ambient light inside the card */}
                  <div className={`absolute -right-20 -top-20 w-48 h-48 rounded-full blur-[80px] transition-all duration-1000 ${
                    aiStatus === "speaking" ? "bg-primary/20 scale-125" :
                    aiStatus === "listening" ? "bg-emerald-500/20 scale-100" : "bg-primary/10"
                  }`} />

                  {/* AI Status Title */}
                  <div className="flex items-center justify-between mb-4 border-b border-border/50 pb-3 relative z-10">
                    <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider flex items-center gap-1.5">
                      <HelpCircle className="h-3.5 w-3.5 text-primary" /> AI Interviewer
                    </span>
                    <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full border ${
                      aiStatus === "speaking" ? "text-primary border-primary/30 bg-primary/10" :
                      aiStatus === "listening" ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10" :
                      "text-muted-foreground border-border bg-muted/30"
                    }`}>
                      {aiStatus === "speaking" ? "AI Speaking" :
                       aiStatus === "listening" ? "Listening..." : "Thinking..."}
                    </span>
                  </div>

                  {/* Dynamic Voice Visualizer & Avatar */}
                  <div className="flex-1 flex flex-col items-center justify-center relative z-10 py-6">
                    <div className="relative w-36 h-36 rounded-full mb-6 flex items-center justify-center">
                      
                      {/* Pulse rings during Speaking */}
                      <AnimatePresence>
                        {aiStatus === "speaking" && (
                          <>
                            <motion.div
                              className="absolute inset-0 rounded-full border-2 border-primary/40 bg-primary/5"
                              initial={{ scale: 0.9, opacity: 0.8 }}
                              animate={{ scale: 1.5, opacity: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
                            />
                            <motion.div
                              className="absolute inset-0 rounded-full border-2 border-violet-500/30"
                              initial={{ scale: 0.9, opacity: 0.8 }}
                              animate={{ scale: 1.8, opacity: 0 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 2, delay: 0.6, repeat: Infinity, ease: "easeOut" }}
                            />
                          </>
                        )}
                      </AnimatePresence>

                      {/* Quiet ripple during Listening */}
                      <AnimatePresence>
                        {aiStatus === "listening" && (
                          <motion.div
                            className="absolute inset-0 rounded-full border-2 border-emerald-500/30 bg-emerald-500/5"
                            animate={{ scale: [1, 1.1, 1] }}
                            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
                          />
                        )}
                      </AnimatePresence>

                      {/* Main Orb */}
                      <div className={`w-28 h-28 rounded-full bg-gradient-to-br transition-all duration-500 flex items-center justify-center border-4 ${
                        aiStatus === "speaking" ? "from-primary to-violet-600 border-primary/30 shadow-[0_0_35px_rgba(139,92,246,0.35)]" :
                        aiStatus === "listening" ? "from-emerald-500 to-teal-600 border-emerald-500/30 shadow-[0_0_35px_rgba(16,185,129,0.35)]" :
                        "from-muted to-slate-700 border-border shadow-md"
                      }`}>
                        <Sparkles className="h-10 w-10 text-white animate-pulse" />
                      </div>
                    </div>

                    {/* Speech Bar visualizer */}
                    <div className="flex items-center gap-1.5 h-6 mb-2">
                      {[...Array(6)].map((_, i) => (
                        <motion.div
                          key={i}
                          className={`w-1 rounded-full ${
                            aiStatus === "speaking" ? "bg-primary" :
                            aiStatus === "listening" ? "bg-emerald-400" : "bg-muted-foreground/35"
                          }`}
                          style={{ height: "4px" }}
                          animate={
                            aiStatus === "speaking" ? { height: ["4px", "24px", "8px", "20px", "4px"][i % 5] } :
                            aiStatus === "listening" ? { height: ["4px", "10px", "4px", "12px", "4px"][i % 5] } :
                            { height: 4 }
                          }
                          transition={
                            aiStatus !== "idle" && aiStatus !== "thinking" ? {
                              duration: 0.8 + i * 0.1,
                              repeat: Infinity,
                              repeatType: "reverse",
                              ease: "easeInOut"
                            } : undefined
                          }
                        />
                      ))}
                    </div>
                  </div>

                  {/* Question Prompt Display */}
                  <div className="bg-muted/40 border border-border/80 rounded-2xl p-5 relative z-10">
                    {currentQuestion ? (
                      <>
                        <div className="flex items-center gap-2 mb-3">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[9px] font-bold border bg-gradient-to-r ${
                            CATEGORY_STYLES[currentQuestion.category]?.gradient || "from-gray-500/10 to-gray-400/10 border-gray-500/35"
                          } ${CATEGORY_STYLES[currentQuestion.category]?.text || "text-gray-400"}`}>
                            {currentQuestion.category}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            Question {history.length + 1} of {TOTAL_QUESTIONS}
                          </span>
                        </div>
                        
                        <h2 className="text-sm font-bold text-foreground leading-relaxed mb-3">
                          {currentQuestion.question}
                        </h2>

                        <div className="flex gap-1.5 text-[10px] text-muted-foreground bg-black/10 rounded-xl p-3 border border-white/5">
                          <Lightbulb className="h-4 w-4 shrink-0 text-amber-400 mt-0.5" />
                          <div>
                            <strong>Coach Tip:</strong> {currentQuestion.tips}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex py-6 justify-center items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        <span className="text-xs text-muted-foreground">Loading next question...</span>
                      </div>
                    )}
                  </div>

                </div>

                {/* COLUMN 2: CANDIDATE VIEW WITH LIVE FACE HUD & DETECTED BOUNDING BOXES */}
                <div className="flex flex-col gap-6 flex-1 min-h-0">
                  
                  {/* Live Webcam Box with Phone Scanner & Gaze Reticle */}
                  <div className="card rounded-3xl border border-border bg-card/45 backdrop-blur-lg overflow-hidden aspect-video relative shadow-md group">
                    {stream ? (
                      <video
                        ref={attachVideoStream}
                        autoPlay
                        playsInline
                        muted
                        className="w-full h-full object-cover transform -scale-x-100"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col justify-center items-center bg-muted/40">
                        <Camera className="h-8 w-8 text-muted-foreground/60 mb-2" />
                        <p className="text-xs text-muted-foreground">Camera feed unavailable</p>
                      </div>
                    )}
                    
                    {/* Live Detected AI Bounding Boxes (Phones, Items, Faces) */}
                    <div className="absolute inset-0 pointer-events-none overflow-hidden">
                      {proctorAnalysis.detectedObjects.map((obj, i) => {
                        const videoW = videoRef.current?.videoWidth || 640;
                        const videoH = videoRef.current?.videoHeight || 480;
                        // Video is mirrored horizontally (-scale-x-100)
                        const leftPct = 100 - ((obj.bbox[0] + obj.bbox[2]) / videoW) * 100;
                        const topPct = (obj.bbox[1] / videoH) * 100;
                        const widthPct = (obj.bbox[2] / videoW) * 100;
                        const heightPct = (obj.bbox[3] / videoH) * 100;

                        const isThreat = obj.type === "phone" || obj.type === "multiple_persons" || obj.type === "unauthorized_item";

                        return (
                          <div
                            key={i}
                            className={`absolute border-2 transition-all duration-300 rounded-lg ${
                              isThreat
                                ? "border-red-500 bg-red-500/15 shadow-[0_0_15px_rgba(239,68,68,0.5)] animate-pulse"
                                : "border-primary/60 bg-primary/5 shadow-[0_0_10px_rgba(139,92,246,0.3)]"
                            }`}
                            style={{
                              left: `${Math.max(2, Math.min(90, leftPct))}%`,
                              top: `${Math.max(2, Math.min(80, topPct))}%`,
                              width: `${Math.max(8, Math.min(90, widthPct))}%`,
                              height: `${Math.max(8, Math.min(85, heightPct))}%`,
                            }}
                          >
                            <span className={`absolute -top-5 left-0 text-[8px] font-black uppercase px-1.5 py-0.5 rounded shadow-sm whitespace-nowrap ${
                              isThreat ? "bg-red-600 text-white" : "bg-primary text-white"
                            }`}>
                              {obj.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Face Target HUD Reticle (Corner Brackets) */}
                    <div className="absolute inset-6 border border-dashed border-primary/20 rounded-2xl pointer-events-none flex flex-col justify-between p-2">
                      <div className="flex justify-between">
                        <div className="w-4 h-4 border-t-2 border-l-2 border-primary/80 rounded-tl" />
                        <div className="w-4 h-4 border-t-2 border-r-2 border-primary/80 rounded-tr" />
                      </div>
                      <div className="flex justify-between">
                        <div className="w-4 h-4 border-b-2 border-l-2 border-primary/80 rounded-bl" />
                        <div className="w-4 h-4 border-b-2 border-r-2 border-primary/80 rounded-br" />
                      </div>
                    </div>
                    
                    {/* Live Camera Badge */}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 text-[9px] font-bold text-white uppercase tracking-wider backdrop-blur-md border border-white/10 shadow-sm">
                      <span className="h-2 w-2 rounded-full bg-red-500 animate-ping" /> Live Camera
                    </div>

                    {/* Threat & Gaze Status Badge */}
                    <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-black/80 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wider backdrop-blur-md border border-white/10 shadow-sm">
                      {proctorAnalysis.phoneDetected ? (
                        <span className="flex items-center gap-1 text-red-400 font-black animate-bounce">
                          <Smartphone className="h-3 w-3" /> Phone In View!
                        </span>
                      ) : proctorAnalysis.multiplePersonsDetected ? (
                        <span className="flex items-center gap-1 text-red-400 font-black animate-bounce">
                          <Users className="h-3 w-3" /> Multiple People!
                        </span>
                      ) : proctorAnalysis.faceStatus === "detected" ? (
                        <span className="flex items-center gap-1 text-emerald-400">
                          <span className="h-2 w-2 rounded-full bg-emerald-400" /> Eyes On Screen
                        </span>
                      ) : proctorAnalysis.lookingDirection === "down" ? (
                        <span className="flex items-center gap-1 text-amber-400 animate-pulse">
                          <EyeOff className="h-3 w-3" /> Looking Down / Away?
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-amber-400 animate-pulse">
                          <EyeOff className="h-3 w-3" /> Looking Outside Screen
                        </span>
                      )}
                    </div>

                    {/* Bottom Proctoring Status Bar */}
                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[9px] font-mono font-bold text-white/90 bg-black/80 px-3 py-1.5 rounded-xl backdrop-blur-md border border-white/10">
                      <span className="flex items-center gap-1.5">
                        <ShieldAlert className="h-3.5 w-3.5 text-primary" />
                        AI Vision & Cheat Scanner: Active
                      </span>
                      <span className={violations.length > 0 ? "text-amber-400 font-black" : "text-emerald-400 font-bold"}>
                        Strikes: {violations.length}/2
                      </span>
                    </div>
                  </div>

                  {/* Speech to Text Capture */}
                  <div className="card rounded-3xl border border-border bg-card/45 backdrop-blur-lg p-5 flex flex-col justify-between flex-1 relative min-h-0">
                    
                    <div className="flex items-center justify-between mb-3 border-b border-border/50 pb-2">
                      <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
                        <MessageSquare className="h-4 w-4 text-primary" /> Speech-to-Text Response
                      </h3>

                      {speechSupported && (
                        <button
                          onClick={isRecording ? stopRecording : startRecording}
                          disabled={aiStatus === "speaking"}
                          className={`relative flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[10px] font-bold border transition-all cursor-pointer ${
                            isRecording
                              ? "bg-red-500/15 text-red-400 border-red-500/30"
                              : "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                          } disabled:opacity-40 disabled:cursor-not-allowed`}
                        >
                          {isRecording && (
                            <motion.span
                              className="absolute inset-0 rounded-xl border border-red-500/40"
                              animate={{ scale: [1, 1.08, 1], opacity: [0.6, 0.2, 0.6] }}
                              transition={{ duration: 1.5, repeat: Infinity }}
                            />
                          )}
                          {isRecording ? <><Square className="h-3 w-3 fill-red-400/20" /> Pause Mic</> : <><Mic className="h-3 w-3" /> Record Answer</>}
                        </button>
                      )}
                    </div>

                    <textarea
                      value={transcript}
                      onChange={e => setTranscript(e.target.value)}
                      placeholder={speechSupported ? "Double check your mic. When the AI finishes speaking, this box will capture your response automatically. You can also type inside here..." : "Type your answer here..."}
                      className="w-full flex-1 rounded-xl border border-border/60 bg-muted/30 px-3.5 py-3 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-primary/30 resize-none mb-3 min-h-[100px] leading-relaxed transition-all"
                    />

                    {/* Microphone status alert */}
                    {isRecording && (
                      <div className="flex items-center gap-2 text-[10px] text-red-400 font-semibold mb-3">
                        <motion.span
                          className="h-2.5 w-2.5 rounded-full bg-red-500"
                          animate={{ opacity: [1, 0.3, 1] }}
                          transition={{ duration: 1.2, repeat: Infinity }}
                        />
                        Capturing speech... speak clearly into your microphone.
                      </div>
                    )}
                    
                    {!isRecording && speechSupported && aiStatus === "listening" && (
                      <div className="flex items-center gap-1.5 text-[10px] text-amber-400 bg-amber-500/5 border border-amber-500/20 rounded-lg p-2.5 mb-3 leading-snug">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>Microphone is paused. Click <strong>Record Answer</strong> or type to provide your response.</span>
                      </div>
                    )}

                    <button
                      onClick={handleSubmitAnswer}
                      disabled={!transcript.trim() || aiStatus === "speaking"}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-violet-600 px-6 py-3.5 text-xs font-bold text-white shadow-md hover:shadow-primary/25 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Submit Response & Continue <ArrowRight className="h-4 w-4" />
                    </button>

                  </div>

                </div>

              </div>

              {/* PROGRESS BAR */}
              <div className="card border border-border/80 bg-card/25 backdrop-blur-md rounded-2xl p-3.5 shadow-sm">
                <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground mb-1.5">
                  <span>INTERVIEW COMPLETION PROGRESS</span>
                  <span>{Math.round((history.length / TOTAL_QUESTIONS) * 100)}%</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-violet-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${(history.length / TOTAL_QUESTIONS) * 100}%` }}
                    transition={{ duration: 0.5 }}
                  />
                </div>
              </div>

              {/* ─── PROCTORING WARNING MODAL (FIRST INFRACTION) ─── */}
              <AnimatePresence>
                {warningModalOpen && activeWarning && (
                  <div className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 z-50 backdrop-blur-md">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.92, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="bg-card text-foreground border-2 border-amber-500/60 p-6 rounded-3xl w-full max-w-md shadow-[0_0_60px_rgba(245,158,11,0.3)] relative overflow-hidden"
                    >
                      <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-amber-500 via-orange-500 to-red-500" />
                      
                      <div className="flex items-center gap-3 mb-4">
                        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 shrink-0 animate-bounce">
                          {activeWarning.type === "phone" ? (
                            <Smartphone className="h-6 w-6 text-red-400" />
                          ) : activeWarning.type === "multiple_persons" ? (
                            <Users className="h-6 w-6 text-red-400" />
                          ) : (
                            <ShieldAlert className="h-6 w-6 text-amber-400" />
                          )}
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-black tracking-widest text-amber-400 bg-amber-500/15 px-2.5 py-0.5 rounded border border-amber-500/30">
                            ⏸️ Test Paused · Warning 1 of 2
                          </span>
                          <h3 className="text-base font-black text-foreground mt-1">
                            Anti-Cheat Infraction Detected
                          </h3>
                        </div>
                      </div>

                      <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 mb-4 text-xs text-amber-200 leading-relaxed">
                        <p className="font-bold text-amber-300 mb-1 flex items-center gap-1.5">
                          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />
                          {activeWarning.message}
                        </p>
                        <p className="text-[10px] text-muted-foreground mt-1 font-mono">
                          Logged at Elapsed Time: {activeWarning.timestamp}
                        </p>
                      </div>

                      <div className="text-xs text-muted-foreground space-y-2 mb-6">
                        <p className="font-semibold text-foreground">Required Conduct:</p>
                        <ul className="space-y-1.5 text-[11px] list-disc list-inside">
                          <li>Keep your eyes on the screen; do not look down or away.</li>
                          <li>Ensure no mobile phones or other devices are in camera view.</li>
                          <li>Do not switch browser tabs or open external windows.</li>
                          <li className="text-red-400 font-bold">A second infraction will permanently cancel and disqualify this interview.</li>
                        </ul>
                      </div>

                      <button
                        onClick={() => {
                          consecutivePhoneRef.current = 0;
                          consecutiveMultiPersonRef.current = 0;
                          consecutiveAwayRef.current = 0;
                          lastViolationTimeRef.current = Date.now();
                          setWarningModalOpen(false);
                          if (typeof window !== "undefined" && "speechSynthesis" in window) {
                            try { window.speechSynthesis.resume(); } catch { /* ignore resume error */ }
                          }
                        }}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 py-3.5 text-xs font-black text-black uppercase tracking-wider transition-all shadow-lg hover:shadow-amber-500/20 cursor-pointer"
                      >
                        I Understand — Resume Interview
                      </button>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

              {/* EXIT CONFIRMATION MODAL */}
              <AnimatePresence>
                {showExitConfirm && (
                  <div className="fixed inset-0 bg-black/85 flex items-center justify-center p-4 z-50 backdrop-blur-md">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="bg-card text-foreground border border-border p-6 rounded-3xl w-full max-w-sm shadow-[0_0_50px_rgba(0,0,0,0.4)]"
                    >
                      <h3 className="text-base font-black text-foreground mb-2 flex items-center gap-2"><AlertCircle className="w-5 h-5 text-red-400" /> End Mock Interview?</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed mb-5">
                        Are you sure you want to end this interview session? If you exit now, we will evaluate your performance based only on the answers you have submitted so far ({history.length} answered).
                      </p>
                      <div className="flex gap-3">
                        <button
                          onClick={() => setShowExitConfirm(false)}
                          className="flex-1 rounded-xl border border-border hover:bg-muted py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => {
                            setShowExitConfirm(false);
                            if (history.length > 0) {
                              handleFinishInterview(history);
                            } else {
                              handleExitInterview();
                            }
                          }}
                          className="flex-1 rounded-xl bg-red-500 hover:bg-red-600 py-2.5 text-xs font-bold text-white transition-colors cursor-pointer"
                        >
                          Yes, End Interview
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

            </motion.div>
          )}

          {/* ─── SCREEN: CANCELLED / TERMINATED (PROCTORING DISQUALIFICATION) ─── */}
          {screen === "cancelled" && (
            <motion.div
              key="cancelled"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-xl mx-auto w-full py-10 px-4"
            >
              <div className="card rounded-3xl border-2 border-red-500/40 bg-card/60 backdrop-blur-xl p-8 shadow-[0_0_60px_rgba(239,68,68,0.2)] text-center relative overflow-hidden">
                <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-red-600 via-rose-500 to-amber-600" />
                
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 220, damping: 15 }}
                  className="grid h-20 w-20 place-items-center rounded-3xl bg-red-500/15 border-2 border-red-500/30 text-red-500 mx-auto mb-6 shadow-inner"
                >
                  <Ban className="h-10 w-10" />
                </motion.div>

                <div className="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 border border-red-500/30 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-red-400 mb-3">
                  <ShieldAlert className="h-3.5 w-3.5" /> Proctoring Disqualification
                </div>

                <h1 className="text-2xl sm:text-3xl font-black text-foreground mb-3 tracking-tight">
                  Interview Cancelled
                </h1>
                
                <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed mb-6">
                  This mock interview session was automatically terminated due to multiple security and anti-cheat infractions.
                </p>

                {/* Infractions Log */}
                <div className="bg-muted/40 border border-border/80 rounded-2xl p-4 text-left mb-6 space-y-3">
                  <h3 className="text-[11px] font-extrabold text-foreground uppercase tracking-wider flex items-center justify-between">
                    <span>Recorded Violations</span>
                    <span className="text-red-400">{violations.length} Infractions Logged</span>
                  </h3>

                  <div className="space-y-2">
                    {violations.map((v, i) => (
                      <div
                        key={v.id || i}
                        className="flex items-start gap-2.5 bg-background/60 border border-red-500/20 rounded-xl p-3 text-xs"
                      >
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase shrink-0 mt-0.5 ${
                          i === 0 ? "bg-amber-500/15 text-amber-400 border border-amber-500/30" : "bg-red-500/15 text-red-400 border border-red-500/30"
                        }`}>
                          {i === 0 ? "Strike 1 (Warning)" : "Strike 2 (Terminated)"}
                        </span>
                        <div className="flex-1">
                          <p className="text-foreground font-semibold leading-snug">{v.message}</p>
                          <span className="text-[10px] text-muted-foreground font-mono">Logged at: {v.timestamp}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Retake Action */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    onClick={() => {
                      setViolations([]);
                      setScreen("setup");
                    }}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-violet-600 py-3.5 text-xs font-bold text-white shadow-lg hover:shadow-primary/25 transition-all cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" /> Start A New Interview
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ─── SCREEN: EVALUATING ─── */}
          {screen === "evaluating" && (
            <motion.div
              key="evaluating"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid min-h-[60vh] place-items-center"
            >
              <div className="text-center bg-card/45 border border-border/80 backdrop-blur-lg rounded-3xl p-10 max-w-sm shadow-lg">
                <Loader2 className="h-10 w-10 animate-spin text-primary mx-auto mb-5" />
                <h3 className="text-base font-black text-foreground mb-2">Analyzing Responses</h3>
                <p className="text-xs text-muted-foreground leading-relaxed mb-4">
                  The AI is conducting a comprehensive evaluation of your technical depth, behavioral structure, and domain vocabulary. Please wait...
                </p>
                <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-violet-500"
                    animate={{ x: ["-100%", "100%"] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
                    style={{ width: "60%" }}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* ─── SCREEN: RESULTS ─── */}
          {screen === "results" && evaluation && (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-4xl mx-auto w-full py-6 px-4"
            >
              {/* Overall Score Header */}
              <div className="text-center mb-8 bg-card/45 border border-border rounded-3xl p-8 backdrop-blur-lg relative overflow-hidden shadow-md">
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-primary to-violet-500" />
                
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, damping: 15 }}
                  className="inline-flex items-center justify-center h-24 w-24 rounded-full bg-gradient-to-br from-primary/10 to-violet-500/10 border-4 border-primary/20 mb-4 shadow-sm"
                >
                  <span className="text-3xl font-black text-primary">{evaluation.score}</span>
                </motion.div>

                <h1 className="text-2xl font-black text-foreground mb-2">Mock Interview Feedback</h1>
                <p className="text-xs text-muted-foreground max-w-xl mx-auto leading-relaxed">
                  {evaluation.feedback}
                </p>

                {isSavingResult && (
                  <span className="text-[10px] text-muted-foreground flex items-center justify-center gap-1.5 mt-3">
                    <Loader2 className="h-3 w-3 animate-spin" /> Saving report to database...
                  </span>
                )}
              </div>

              {/* Question Breakdown List */}
              <div className="space-y-6 mb-8">
                <h3 className="text-sm font-bold text-foreground tracking-wider uppercase">Detailed Question Breakdown</h3>

                {evaluation.evaluations.map((item, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="card rounded-3xl border border-border bg-card/35 backdrop-blur-md p-6 shadow-sm hover:border-primary/20 transition-all"
                  >
                    {/* Top Row: Category and Score */}
                    <div className="flex items-center justify-between border-b border-border/50 pb-3 mb-4">
                      <div className="flex items-center gap-2">
                        <span className={`shrink-0 inline-flex items-center rounded-lg px-2.5 py-0.5 text-[9px] font-bold bg-gradient-to-r ${
                          CATEGORY_STYLES[item.category]?.gradient || "from-gray-500/15 to-gray-400/15"
                        } ${CATEGORY_STYLES[item.category]?.text || "text-gray-400"}`}>
                          {item.category}
                        </span>
                        <span className="text-[10px] text-muted-foreground">Question {idx + 1}</span>
                      </div>
                      <span className={`text-sm font-black ${
                        item.score >= 8 ? "text-emerald-400" :
                        item.score >= 5 ? "text-amber-400" : "text-red-400"
                      }`}>
                        Score: {item.score}/10
                      </span>
                    </div>

                    {/* Question and Answer */}
                    <div className="space-y-3 mb-4">
                      <div>
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide block mb-1">Question</span>
                        <p className="text-xs text-foreground font-bold">{item.question}</p>
                      </div>
                      <div className="bg-muted/30 border border-border/50 rounded-xl p-3.5">
                        <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wide block mb-1">Your Response</span>
                        <p className="text-xs text-foreground italic leading-relaxed">"{item.answer}"</p>
                      </div>
                    </div>

                    {/* Strengths & Improvements */}
                    <div className="grid gap-4 md:grid-cols-2 mb-4">
                      <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-4">
                        <h4 className="text-[10px] font-extrabold text-emerald-400 flex items-center gap-1.5 mb-2.5 uppercase tracking-wide">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Strengths
                        </h4>
                        <ul className="space-y-1.5">
                          {item.strengths.map((s, i) => (
                            <li key={i} className="text-[11px] text-muted-foreground flex gap-1.5">
                              <span className="text-emerald-400 mt-0.5 shrink-0">•</span>
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="bg-amber-500/5 border border-amber-500/10 rounded-2xl p-4">
                        <h4 className="text-[10px] font-extrabold text-amber-400 flex items-center gap-1.5 mb-2.5 uppercase tracking-wide">
                          <TrendingUp className="h-3.5 w-3.5" /> Suggestions
                        </h4>
                        <ul className="space-y-1.5">
                          {item.improvements.map((imp, i) => (
                            <li key={i} className="text-[11px] text-muted-foreground flex gap-1.5">
                              <span className="text-amber-400 mt-0.5 shrink-0">•</span>
                              <span>{imp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Model Answer */}
                    <div className="bg-primary/5 border border-primary/10 rounded-2xl p-4">
                      <h4 className="text-[10px] font-extrabold text-primary flex items-center gap-1.5 mb-2 uppercase tracking-wide">
                        <Award className="h-3.5 w-3.5" /> Ideal Model Response
                      </h4>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">{item.sampleAnswer}</p>
                    </div>

                  </motion.div>
                ))}
              </div>

              {/* Actions Footer */}
              <button
                onClick={() => setScreen("setup")}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-violet-600 px-6 py-4 text-sm font-bold text-white shadow-lg hover:shadow-primary/25 transition-all cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> Start A New Interview
              </button>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </AppShell>
  );
}
