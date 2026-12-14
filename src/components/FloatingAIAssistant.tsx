// src/components/FloatingAIAssistant.tsx
import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useServerFn } from "@tanstack/react-start";
import { useLocation } from "@tanstack/react-router";
import { askChatbot } from "@/lib/analysis.functions";
import {
  Sparkles,
  X,
  Send,
  Bot,
  TrendingUp,
  FolderOpen,
  Map,
  HelpCircle,
  Lightbulb,
  Loader2,
  User,
  Clock,
  ArrowLeft,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  Maximize2,
  Minimize2,
  Plus,
  Mic,
  MicOff,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  reaction?: "up" | "down";
}

interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  lastUpdated: number;
}

const QUICK_CHIPS = [
  { id: "ats_check", icon: TrendingUp, label: "Check Project ATS", prompt: "", color: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20" },
  { id: "skills", icon: Lightbulb, label: "Analyze My Skill Gaps", prompt: "Based on my latest resume analysis, what are my top skill gaps and how should I close them?", color: "text-cyan-400 bg-cyan-400/10 border-cyan-400/20" },
  { id: "projects", icon: FolderOpen, label: "Suggest Projects", prompt: "Suggest 3 impactful portfolio projects tailored to my target role and current skills.", color: "text-blue-400 bg-blue-400/10 border-blue-400/20" },
  { id: "roadmap", icon: Map, label: "4-Week Roadmap", prompt: "Build me a focused 4-week study and practice roadmap for my target role.", color: "text-purple-400 bg-purple-400/10 border-purple-400/20" },
  { id: "interview", icon: HelpCircle, label: "Practice Interview Qs", prompt: "Ask me 3 realistic technical and behavioral interview questions for my target role.", color: "text-amber-400 bg-amber-400/10 border-amber-400/20" },
];

function getFollowUpSuggestions(lastAssistantMsg: string): string[] {
  const lower = lastAssistantMsg.toLowerCase();
  if (lower.includes("interview") || lower.includes("question")) {
    return ["Give me model answers", "Ask me a harder question", "How do I structure STAR answers?"];
  }
  if (lower.includes("project") || lower.includes("portfolio")) {
    return ["Write resume bullet points for this", "What tech stack should I use?", "How long will this take?"];
  }
  if (lower.includes("ats") || lower.includes("resume")) {
    return ["Rewrite my summary section", "Which keywords matter most?", "Review my missing skills"];
  }
  return ["Give me a step-by-step plan", "Quiz me on this topic", "Suggest resources to learn"];
}

function generateOfflineFallback(input: string): string {
  const lower = input.toLowerCase();
  if (lower.includes("ats") || lower.includes("resume")) {
    return `Here are practical ways to improve your **ATS Score**:\n\n• **Match Job Keywords**: Place exact role keywords (e.g. React, TypeScript, SQL) in your Skills and Experience sections.\n• **Quantify Impact**: Use metrics like *"Improved API latency by 35%"* instead of generic descriptions.\n• **Clean Single-Column PDF**: Avoid tables, icons, or multi-column layouts that confuse parsers.\n\nWould you like me to rewrite a specific project bullet point for you?`;
  }
  if (lower.includes("interview")) {
    return `Here are 3 high-signal **Interview Questions** to practice:\n\n1. **Technical**: Walk me through a challenging bug or performance bottleneck you solved.\n2. **Architecture**: How would you design a scalable notification or caching system?\n3. **Behavioral**: Tell me about a time you learned a new technology under a tight deadline.\n\nReply with your answer to any of these and I'll critique it!`;
  }
  if (lower.includes("project")) {
    return `High-impact **Portfolio Projects** to stand out:\n\n• **Full-Stack SaaS App**: Auth, role-based access, real-time updates, and deployed CI/CD.\n• **AI Workflow Tool**: Document parser or semantic search with clean evaluation metrics.\n• **Data / System Tool**: Interactive analytics dashboard with caching and automated tests.\n\nTell me your target role and I'll tailor a specific project spec!`;
  }
  return `I'm currently in offline backup mode, so live AI generation is temporarily unavailable. Here's how I can still help:\n\n• Upload your PDF resume on the **Dashboard** for full skill-gap & ATS scoring\n• Use **Company Career Explorer** to match your skills to live openings\n• Practice with **Quiz AI**, **Lab Evaluator**, and **Mock Interview**\n\nPlease try your question again in a moment!`;
}

let msgIdCounter = 0;
function newMsgId() {
  return `msg-${Date.now()}-${++msgIdCounter}`;
}

function createWelcomeMessage(): ChatMessage {
  return {
    id: "welcome",
    role: "assistant",
    content:
      "Hi! 👋 I'm your **Disha AI** career mentor. I know your resume analysis & profile context—ask me anything about skills, projects, coding, ATS, or interviews!",
    timestamp: new Date().toISOString(),
  };
}

export function FloatingAIAssistant() {
  const askAIFn = useServerFn(askChatbot);
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([createWelcomeMessage()]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);

  const [currentSessionId, setCurrentSessionId] = useState<string>(() => `session-${Date.now()}`);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [view, setView] = useState<"chat" | "history">("chat");
  const [pendingFlow, setPendingFlow] = useState<null | "ats_project">(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  const saveSession = useCallback((sessionMessages: ChatMessage[], sessionId: string) => {
    if (sessionMessages.length <= 1 && sessionMessages[0]?.id === "welcome") return;

    setSessions((prev) => {
      const idx = prev.findIndex((s) => s.id === sessionId);
      let title = prev[idx]?.title || "";
      if (!title) {
        const firstUserMsg = sessionMessages.find((m) => m.role === "user");
        title = firstUserMsg ? firstUserMsg.content.slice(0, 42) : "New Chat";
      }

      const updatedSession: ChatSession = {
        id: sessionId,
        title,
        messages: sessionMessages,
        lastUpdated: Date.now(),
      };

      const newSessions = [...prev];
      if (idx >= 0) newSessions[idx] = updatedSession;
      else newSessions.unshift(updatedSession);

      newSessions.sort((a, b) => b.lastUpdated - a.lastUpdated);
      try {
        localStorage.setItem("disha_chatbot_sessions", JSON.stringify(newSessions.slice(0, 20)));
      } catch {
        // ignore storage quota
      }
      return newSessions;
    });
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("disha_chatbot_sessions");
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as ChatSession[];
        setSessions(parsed);
        if (parsed.length > 0) {
          const sorted = [...parsed].sort((a, b) => b.lastUpdated - a.lastUpdated);
          setCurrentSessionId(sorted[0].id);
          setMessages(sorted[0].messages);
        }
      } catch {
        // ignore malformed history
      }
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping, scrollToBottom, view]);

  useEffect(() => {
    if (open && view === "chat") {
      setTimeout(() => inputRef.current?.focus(), 220);
    }
  }, [open, view]);

  async function sendToAI(userText: string, baseMessages: ChatMessage[]) {
    setIsTyping(true);
    try {
      let promptToSend = userText;
      if (pendingFlow === "ats_project") {
        setPendingFlow(null);
        promptToSend = `Evaluate the ATS compatibility of this project and rewrite it into 3 strong, quantified resume bullet points with relevant keywords: "${userText}"`;
      }

      const historyPayload = baseMessages
        .filter((m) => m.id !== "welcome")
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const aiResponse = await askAIFn({
        data: {
          message: promptToSend,
          currentRoute: location.pathname,
          history: historyPayload,
        },
      });

      const assistantMsg: ChatMessage = {
        id: newMsgId(),
        role: "assistant",
        content: aiResponse,
        timestamp: new Date().toISOString(),
      };

      const finalMessages = [...baseMessages, assistantMsg];
      setMessages(finalMessages);
      saveSession(finalMessages, currentSessionId);
    } catch (err) {
      console.error("AI chatbot query failed:", err);
      const fallbackMsg: ChatMessage = {
        id: newMsgId(),
        role: "assistant",
        content: generateOfflineFallback(userText),
        timestamp: new Date().toISOString(),
      };
      const finalMessages = [...baseMessages, fallbackMsg];
      setMessages(finalMessages);
      saveSession(finalMessages, currentSessionId);
    } finally {
      setIsTyping(false);
    }
  }

  async function handleSend(text?: string) {
    const msg = (text ?? inputValue).trim();
    if (!msg || isTyping) return;

    const userMsg: ChatMessage = {
      id: newMsgId(),
      role: "user",
      content: msg,
      timestamp: new Date().toISOString(),
    };

    const updated = [...messages, userMsg];
    setMessages(updated);
    saveSession(updated, currentSessionId);
    setInputValue("");

    await sendToAI(msg, updated);
  }

  async function handleRegenerate() {
    if (isTyping || messages.length < 2) return;
    const lastUserIdx = [...messages].reverse().findIndex((m) => m.role === "user");
    if (lastUserIdx === -1) return;
    const actualIdx = messages.length - 1 - lastUserIdx;
    const trimmed = messages.slice(0, actualIdx + 1);
    const lastUserText = trimmed[actualIdx].content;
    setMessages(trimmed);
    await sendToAI(lastUserText, trimmed);
  }

  function handleQuickChip(chip: (typeof QUICK_CHIPS)[number]) {
    if (chip.id === "ats_check") {
      const promptMsg: ChatMessage = {
        id: newMsgId(),
        role: "assistant",
        content:
          "Sure! Paste a **project name or short description** (e.g., *E-commerce app in React & Node.js*) and I'll evaluate its ATS fit and write quantified resume bullets for you.",
        timestamp: new Date().toISOString(),
      };
      const updated = [...messages, promptMsg];
      setMessages(updated);
      setPendingFlow("ats_project");
      inputRef.current?.focus();
      return;
    }
    handleSend(chip.prompt || chip.label);
  }

  function handleCopy(id: string, content: string) {
    navigator.clipboard?.writeText(content).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    });
  }

  function handleReaction(id: string, reaction: "up" | "down") {
    setMessages((prev) => {
      const next = prev.map((m) =>
        m.id === id ? { ...m, reaction: m.reaction === reaction ? undefined : reaction } : m
      );
      saveSession(next, currentSessionId);
      return next;
    });
  }

  function toggleVoiceInput() {
    if (typeof window === "undefined") return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || "";
      if (transcript) {
        setInputValue((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  function handleStartNewChat() {
    const newId = `session-${Date.now()}`;
    setCurrentSessionId(newId);
    setMessages([createWelcomeMessage()]);
    setPendingFlow(null);
    setView("chat");
  }

  function handleSelectSession(session: ChatSession) {
    setCurrentSessionId(session.id);
    setMessages(session.messages);
    setPendingFlow(null);
    setView("chat");
  }

  function handleDeleteSession(sessionId: string) {
    setSessions((prev) => {
      const filtered = prev.filter((s) => s.id !== sessionId);
      localStorage.setItem("disha_chatbot_sessions", JSON.stringify(filtered));
      if (sessionId === currentSessionId) {
        if (filtered.length > 0) {
          setCurrentSessionId(filtered[0].id);
          setMessages(filtered[0].messages);
        } else {
          setCurrentSessionId(`session-${Date.now()}`);
          setMessages([createWelcomeMessage()]);
        }
      }
      return filtered;
    });
  }

  function renderInline(text: string) {
    const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((tok, i) => {
      if (tok.startsWith("**") && tok.endsWith("**")) {
        return (
          <strong key={i} className="font-bold text-foreground">
            {tok.slice(2, -2)}
          </strong>
        );
      }
      if (tok.startsWith("`") && tok.endsWith("`")) {
        return (
          <code key={i} className="px-1.5 py-0.5 rounded bg-background/80 border border-border font-mono text-[11px] text-primary">
            {tok.slice(1, -1)}
          </code>
        );
      }
      return <span key={i}>{tok}</span>;
    });
  }

  function formatContent(content: string) {
    const blocks = content.split(/(```[\s\S]*?```)/g);
    return blocks.map((block, bIdx) => {
      if (block.startsWith("```") && block.endsWith("```")) {
        const codeText = block.replace(/^```[^\n]*\n?/, "").replace(/```$/, "");
        return (
          <pre
            key={bIdx}
            className="my-2 overflow-x-auto rounded-xl bg-slate-950 text-slate-100 p-3 text-[11px] font-mono border border-white/10"
          >
            <code>{codeText}</code>
          </pre>
        );
      }
      return block.split("\n").map((line, lIdx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={`${bIdx}-${lIdx}`} className="h-1.5" />;
        if (trimmed.startsWith("### ") || trimmed.startsWith("## ")) {
          return (
            <div key={`${bIdx}-${lIdx}`} className="font-bold text-foreground mt-1.5 mb-0.5 text-[12px]">
              {renderInline(trimmed.replace(/^#{2,3}\s+/, ""))}
            </div>
          );
        }
        return (
          <div key={`${bIdx}-${lIdx}`} className="leading-relaxed">
            {renderInline(line)}
          </div>
        );
      });
    });
  }

  const lastMessage = messages[messages.length - 1];
  const showFollowUps =
    !isTyping && !pendingFlow && lastMessage?.role === "assistant" && messages.length > 1;
  const followUps = showFollowUps ? getFollowUpSuggestions(lastMessage.content) : [];
  const hasSpeechSupport =
    typeof window !== "undefined" &&
    Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);

  return (
    <div className="fixed bottom-6 right-6 z-50">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 18 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className={`absolute bottom-16 right-0 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden flex flex-col transition-all duration-200 ${
              expanded ? "w-[92vw] sm:w-[540px]" : "w-[90vw] sm:w-[410px]"
            }`}
            style={{
              boxShadow: "0 20px 60px rgba(109,94,247,0.28)",
              maxHeight: expanded ? "min(700px, calc(100vh - 100px))" : "min(600px, calc(100vh - 120px))",
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-3 shrink-0"
              style={{ background: "linear-gradient(135deg, #6D5EF7, #4F8CFF)" }}
            >
              <div className="flex items-center gap-2.5">
                {view === "history" ? (
                  <button
                    onClick={() => setView("chat")}
                    className="h-8 w-8 rounded-lg flex items-center justify-center bg-white/15 text-white hover:bg-white/25 transition-colors cursor-pointer"
                    title="Back to Chat"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
                    <Bot className="h-4.5 w-4.5 text-white" />
                  </div>
                )}
                <div>
                  <p className="text-sm font-bold text-white">
                    {view === "history" ? "Chat History" : "Disha AI Mentor"}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                    <p className="text-[10px] text-white/80">
                      {view === "history" ? `${sessions.length} Saved Chats` : "Context-Aware • Ready"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                {view === "chat" && (
                  <>
                    <button
                      onClick={handleStartNewChat}
                      className="h-7 w-7 rounded-lg flex items-center justify-center bg-white/10 text-white/85 hover:bg-white/20 transition-colors cursor-pointer"
                      title="New Chat"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setView("history")}
                      className="h-7 w-7 rounded-lg flex items-center justify-center bg-white/10 text-white/85 hover:bg-white/20 transition-colors cursor-pointer"
                      title="Chat History"
                    >
                      <Clock className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  onClick={() => setExpanded((v) => !v)}
                  className="hidden sm:flex h-7 w-7 rounded-lg items-center justify-center bg-white/10 text-white/85 hover:bg-white/20 transition-colors cursor-pointer"
                  title={expanded ? "Compact size" : "Expand size"}
                >
                  {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="h-7 w-7 rounded-lg flex items-center justify-center bg-white/10 text-white/85 hover:bg-white/20 transition-colors cursor-pointer"
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {view === "history" ? (
              <div className="flex-1 overflow-y-auto px-4 py-3 flex flex-col min-h-0 bg-background/50">
                <div className="flex justify-between items-center pb-2 mb-2 border-b border-border">
                  <span className="text-[10px] font-bold text-muted-foreground uppercase">Past Conversations</span>
                  <button onClick={handleStartNewChat} className="text-[10px] text-primary hover:underline font-bold cursor-pointer">
                    + New Chat
                  </button>
                </div>

                {sessions.length === 0 ? (
                  <div className="text-center py-16 text-xs text-muted-foreground">No saved conversations yet.</div>
                ) : (
                  <div className="space-y-2 flex-1 overflow-y-auto pr-1">
                    {sessions.map((session) => (
                      <div
                        key={session.id}
                        className={`group flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                          session.id === currentSessionId
                            ? "bg-primary/10 border-primary/30"
                            : "bg-muted/30 border-border hover:bg-muted/50"
                        }`}
                        onClick={() => handleSelectSession(session)}
                      >
                        <div className="flex-1 min-w-0 pr-2">
                          <p className="text-xs font-semibold truncate text-foreground">{session.title || "Untitled Chat"}</p>
                          <span className="text-[9px] text-muted-foreground">
                            {new Date(session.lastUpdated).toLocaleString(undefined, {
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSession(session.id);
                          }}
                          className="h-6 w-6 rounded-md flex items-center justify-center hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors shrink-0 cursor-pointer"
                          title="Delete Session"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0">
                  {messages.map((msg, idx) => {
                    const isLastAssistant = msg.role === "assistant" && idx === messages.length - 1 && msg.id !== "welcome";
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`flex gap-2 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
                      >
                        <div
                          className={`shrink-0 h-6 w-6 rounded-full flex items-center justify-center mt-0.5 ${
                            msg.role === "assistant"
                              ? "bg-gradient-to-br from-primary to-secondary text-white"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {msg.role === "assistant" ? <Bot className="h-3.5 w-3.5" /> : <User className="h-3.5 w-3.5" />}
                        </div>

                        <div className={`max-w-[84%] space-y-1 ${msg.role === "user" ? "items-end" : ""}`}>
                          <div
                            className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                              msg.role === "assistant"
                                ? "bg-muted/60 border border-border/60 text-foreground rounded-bl-md"
                                : "bg-primary text-white rounded-br-md"
                            }`}
                          >
                            {msg.role === "assistant" ? formatContent(msg.content) : msg.content}
                          </div>

                          {/* Message Actions for Assistant */}
                          {msg.role === "assistant" && msg.id !== "welcome" && (
                            <div className="flex items-center gap-1.5 px-1 text-[10px] text-muted-foreground">
                              <button
                                type="button"
                                onClick={() => handleCopy(msg.id, msg.content)}
                                className="hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                                title="Copy response"
                              >
                                {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReaction(msg.id, "up")}
                                className={`hover:text-emerald-500 cursor-pointer ${msg.reaction === "up" ? "text-emerald-500" : ""}`}
                                title="Helpful"
                              >
                                <ThumbsUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleReaction(msg.id, "down")}
                                className={`hover:text-red-400 cursor-pointer ${msg.reaction === "down" ? "text-red-400" : ""}`}
                                title="Not helpful"
                              >
                                <ThumbsDown className="w-3 h-3" />
                              </button>
                              {isLastAssistant && !isTyping && (
                                <button
                                  type="button"
                                  onClick={handleRegenerate}
                                  className="hover:text-primary inline-flex items-center gap-0.5 ml-1 cursor-pointer"
                                  title="Regenerate answer"
                                >
                                  <RefreshCw className="w-3 h-3" /> Retry
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}

                  {isTyping && (
                    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2">
                      <div className="shrink-0 h-6 w-6 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center">
                        <Bot className="h-3.5 w-3.5 text-white" />
                      </div>
                      <div className="bg-muted/60 border border-border/60 rounded-2xl rounded-bl-md px-3.5 py-2.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                        <span>Thinking...</span>
                      </div>
                    </motion.div>
                  )}

                  {/* Dynamic Follow-up Suggestion Chips */}
                  {followUps.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1 pl-8">
                      {followUps.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => handleSend(q)}
                          className="text-[10px] font-semibold px-2.5 py-1 rounded-full border border-primary/25 bg-primary/8 text-primary hover:bg-primary/15 transition-colors cursor-pointer"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                {/* Starter Quick Chips */}
                {messages.length <= 2 && !pendingFlow && (
                  <div className="px-4 pb-2 shrink-0">
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_CHIPS.map((chip) => {
                        const Icon = chip.icon;
                        return (
                          <button
                            key={chip.id}
                            onClick={() => handleQuickChip(chip)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-semibold transition-all hover:opacity-85 cursor-pointer ${chip.color}`}
                          >
                            <Icon className="h-3 w-3" />
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {pendingFlow === "ats_project" && (
                  <div className="px-4 py-2 bg-primary/10 border-t border-b border-primary/20 flex items-center justify-between shrink-0">
                    <span className="text-[10px] text-primary font-semibold flex items-center gap-1.5">
                      <Bot className="h-3.5 w-3.5" /> Paste your project description below
                    </span>
                    <button
                      onClick={() => setPendingFlow(null)}
                      className="text-[10px] font-bold text-muted-foreground hover:text-foreground px-2 py-0.5 rounded bg-muted border border-border cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* Input Area */}
                <div className="px-3 pb-3 pt-2 border-t border-border shrink-0">
                  <div className="flex items-center gap-1.5 bg-muted/40 rounded-xl border border-border focus-within:border-primary/60 focus-within:ring-1 focus-within:ring-primary/20 transition-all px-2.5 py-1">
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSend();
                        }
                      }}
                      placeholder={pendingFlow === "ats_project" ? "Describe your project..." : "Ask anything about skills, resume, code, or interviews..."}
                      className="flex-1 bg-transparent text-xs text-foreground placeholder:text-muted-foreground outline-none py-2 px-1"
                      disabled={isTyping}
                    />
                    {hasSpeechSupport && (
                      <button
                        type="button"
                        onClick={toggleVoiceInput}
                        disabled={isTyping}
                        className={`shrink-0 h-7 w-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                          listening ? "bg-red-500 text-white animate-pulse" : "text-muted-foreground hover:text-foreground hover:bg-muted"
                        }`}
                        title={listening ? "Stop listening" : "Voice input"}
                      >
                        {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      </button>
                    )}
                    <button
                      onClick={() => handleSend()}
                      disabled={!inputValue.trim() || isTyping}
                      className="shrink-0 h-7 w-7 rounded-lg flex items-center justify-center bg-primary text-white disabled:opacity-30 disabled:cursor-not-allowed hover:bg-primary/90 transition-all cursor-pointer"
                    >
                      {isTyping ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toggle Button */}
      <motion.button
        id="ai-assistant-toggle"
        onClick={() => setOpen((v) => !v)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        className="relative flex items-center gap-2 px-4 py-2.5 rounded-full font-bold text-sm text-white shadow-lg cursor-pointer"
        style={{
          background: "linear-gradient(135deg, #6D5EF7, #4F8CFF)",
          boxShadow: "0 8px 32px rgba(109,94,247,0.4)",
        }}
        aria-label="Open AI Assistant"
      >
        <motion.div animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.3 }}>
          {open ? <X className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        </motion.div>
        <span className="hidden sm:block">{open ? "Close" : "Disha AI"}</span>
      </motion.button>
    </div>
  );
}
