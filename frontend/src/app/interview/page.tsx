"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Zap, Target, Users, Code, FolderOpen, MessageSquare, Loader2,
  ArrowLeft, ArrowRight, Star, Building2, Briefcase, ChevronDown,
  Search, X,
} from "lucide-react";
import toast from "react-hot-toast";
import Link from "next/link";
import { interviewApi } from "@/lib/api";
import { InterviewType, Difficulty, COMPANY_PRESETS, ROLE_PRESETS } from "@/types";
import { cn } from "@/lib/utils";

const SESSION_TYPES = [
  { value: "technical", label: "Technical", icon: Code, description: "DSA, system design, coding problems", color: "blue" },
  { value: "hr", label: "HR", icon: Users, description: "Culture fit, motivation, teamwork", color: "purple" },
  { value: "behavioral", label: "Behavioral", icon: MessageSquare, description: "STAR format, past experiences", color: "green" },
  { value: "project", label: "Project Deep-Dive", icon: FolderOpen, description: "Your projects and technical decisions", color: "orange" },
  { value: "coding", label: "Coding", icon: Target, description: "Live coding, algorithms, optimization", color: "red" },
];

const DIFFICULTIES = [
  { value: "easy", label: "Easy", desc: "Entry-level, straightforward questions", stars: 1 },
  { value: "medium", label: "Medium", desc: "Mid-level, requires thought and structure", stars: 2 },
  { value: "hard", label: "Hard", desc: "Senior-level, complex and in-depth", stars: 3 },
];

const COLOR_MAP: Record<string, string> = {
  blue: "from-blue-500/20 to-blue-600/10 border-blue-500/20 text-blue-400",
  purple: "from-purple-500/20 to-purple-600/10 border-purple-500/20 text-purple-400",
  green: "from-green-500/20 to-green-600/10 border-green-500/20 text-green-400",
  orange: "from-orange-500/20 to-orange-600/10 border-orange-500/20 text-orange-400",
  red: "from-red-500/20 to-red-600/10 border-red-500/20 text-red-400",
};

const CATEGORY_LABELS: Record<string, string> = {
  faang: "FAANG+",
  product: "Product-Based",
  finance: "Finance",
  service: "Service-Based",
  startup: "Startups",
};

export default function InterviewPage() {
  const router = useRouter();
  const [sessionType, setSessionType] = useState<InterviewType>("technical");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [company, setCompany] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [showCompanyDropdown, setShowCompanyDropdown] = useState(false);
  const [role, setRole] = useState("");
  const [roleSearch, setRoleSearch] = useState("");
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [numQuestions, setNumQuestions] = useState(5);
  const [isStarting, setIsStarting] = useState(false);

  const start = async () => {
    setIsStarting(true);
    try {
      const res = await interviewApi.createSession({
        session_type: sessionType,
        difficulty,
        company: company || undefined,
        role: role || undefined,
        num_questions: numQuestions,
      });
      toast.success("Interview session started!");
      router.push(`/interview/${res.data.id}`);
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to start session. Please upload your resume first."
      );
    } finally {
      setIsStarting(false);
    }
  };

  const filteredCompanies = COMPANY_PRESETS.filter(
    (c) => !companySearch || c.name.toLowerCase().includes(companySearch.toLowerCase())
  );

  const filteredRoles = ROLE_PRESETS.filter(
    (r) => !roleSearch || r.toLowerCase().includes(roleSearch.toLowerCase())
  );

  // Group companies by category
  const groupedCompanies = filteredCompanies.reduce((acc, c) => {
    if (!acc[c.category]) acc[c.category] = [];
    acc[c.category].push(c);
    return acc;
  }, {} as Record<string, typeof COMPANY_PRESETS>);

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link href="/chat" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm mb-4 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Chat
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-yellow-500/20 to-orange-500/20 border border-yellow-500/20 flex items-center justify-center">
              <Zap className="w-6 h-6 text-yellow-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Interview Prep</h1>
              <p className="text-sm text-muted-foreground">AI-powered mock interviews tailored to your resume</p>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {/* Session type */}
          <div className="glass-card rounded-2xl border border-border/60 p-6">
            <h2 className="text-sm font-semibold text-foreground mb-4">Interview Type</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {SESSION_TYPES.map(({ value, label, icon: Icon, description, color }) => (
                <button
                  key={value}
                  onClick={() => setSessionType(value as InterviewType)}
                  className={cn(
                    "relative flex flex-col items-center gap-2 p-4 rounded-xl border bg-gradient-to-br transition-all text-center",
                    sessionType === value
                      ? `${COLOR_MAP[color]} ring-1 ring-current/30`
                      : "from-secondary/30 to-secondary/10 border-border text-muted-foreground hover:border-border/80 hover:text-foreground"
                  )}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-xs font-medium">{label}</span>
                  {sessionType === value && (
                    <motion.div
                      layoutId="session-type-indicator"
                      className="absolute inset-0 rounded-xl ring-2 ring-current/40 pointer-events-none"
                    />
                  )}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              {SESSION_TYPES.find((t) => t.value === sessionType)?.description}
            </p>
          </div>

          {/* Difficulty */}
          <div className="glass-card rounded-2xl border border-border/60 p-6">
            <h2 className="text-sm font-semibold text-foreground mb-4">Difficulty Level</h2>
            <div className="grid grid-cols-3 gap-3">
              {DIFFICULTIES.map(({ value, label, desc, stars }) => (
                <button
                  key={value}
                  onClick={() => setDifficulty(value as Difficulty)}
                  className={cn(
                    "flex flex-col gap-2 p-4 rounded-xl border transition-all text-left",
                    difficulty === value
                      ? "bg-primary/10 border-primary/30 text-primary"
                      : "bg-secondary/30 border-border text-muted-foreground hover:border-border/80 hover:text-foreground"
                  )}
                >
                  <div className="flex gap-0.5">
                    {[...Array(3)].map((_, i) => (
                      <Star key={i} className={cn("w-3.5 h-3.5", i < stars ? "fill-current" : "opacity-20")} />
                    ))}
                  </div>
                  <span className="text-sm font-medium">{label}</span>
                  <span className="text-xs opacity-70">{desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Session Details */}
          <div className="glass-card rounded-2xl border border-border/60 p-6">
            <h2 className="text-sm font-semibold text-foreground mb-4">Session Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* Company selector */}
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> Target Company
                </label>
                <div className="relative">
                  <div
                    className="w-full bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-foreground flex items-center gap-2 cursor-pointer hover:border-border/80 transition-colors"
                    onClick={() => setShowCompanyDropdown(!showCompanyDropdown)}
                  >
                    <span className={cn("flex-1 truncate", !company && "text-muted-foreground")}>
                      {company || "Select or type..."}
                    </span>
                    {company ? (
                      <X className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" onClick={(e) => { e.stopPropagation(); setCompany(""); setCompanySearch(""); }} />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                  </div>
                  <AnimatePresence>
                    {showCompanyDropdown && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="absolute top-full left-0 right-0 mt-1 glass-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden"
                      >
                        <div className="p-2 border-b border-border">
                          <div className="relative">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                            <input
                              autoFocus
                              value={companySearch}
                              onChange={(e) => setCompanySearch(e.target.value)}
                              placeholder="Search companies..."
                              className="w-full bg-transparent pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="max-h-48 overflow-y-auto">
                          {/* Custom company input */}
                          {companySearch && !COMPANY_PRESETS.some(c => c.name.toLowerCase() === companySearch.toLowerCase()) && (
                            <button
                              onClick={() => { setCompany(companySearch); setShowCompanyDropdown(false); setCompanySearch(""); }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-primary hover:bg-primary/10 transition-colors"
                            >
                              <span className="font-medium">+ Use "{companySearch}"</span>
                            </button>
                          )}
                          {Object.entries(groupedCompanies).map(([cat, companies]) => (
                            <div key={cat}>
                              <p className="px-3 py-1 text-[10px] font-medium text-muted-foreground/50 uppercase tracking-wider">
                                {CATEGORY_LABELS[cat] || cat}
                              </p>
                              {companies.map((c) => (
                                <button
                                  key={c.id}
                                  onClick={() => { setCompany(c.name); setShowCompanyDropdown(false); setCompanySearch(""); }}
                                  className={cn(
                                    "w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors",
                                    company === c.name ? "bg-primary/10 text-primary" : "text-foreground hover:bg-secondary/60"
                                  )}
                                >
                                  {c.name}
                                </button>
                              ))}
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Role selector */}
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground flex items-center gap-1">
                  <Briefcase className="w-3 h-3" /> Target Role
                </label>
                <div className="relative">
                  <div
                    className="w-full bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-foreground flex items-center gap-2 cursor-pointer hover:border-border/80 transition-colors"
                    onClick={() => setShowRoleDropdown(!showRoleDropdown)}
                  >
                    <span className={cn("flex-1 truncate text-sm", !role && "text-muted-foreground")}>
                      {role || "Select or type..."}
                    </span>
                    {role ? (
                      <X className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" onClick={(e) => { e.stopPropagation(); setRole(""); setRoleSearch(""); }} />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                  </div>
                  <AnimatePresence>
                    {showRoleDropdown && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="absolute top-full left-0 right-0 mt-1 glass-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden"
                      >
                        <div className="p-2 border-b border-border">
                          <div className="relative">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                            <input
                              autoFocus
                              value={roleSearch}
                              onChange={(e) => setRoleSearch(e.target.value)}
                              placeholder="Search roles..."
                              className="w-full bg-transparent pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="max-h-48 overflow-y-auto">
                          {roleSearch && !ROLE_PRESETS.some(r => r.toLowerCase() === roleSearch.toLowerCase()) && (
                            <button
                              onClick={() => { setRole(roleSearch); setShowRoleDropdown(false); setRoleSearch(""); }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-primary hover:bg-primary/10 transition-colors"
                            >
                              <span className="font-medium">+ Use "{roleSearch}"</span>
                            </button>
                          )}
                          {filteredRoles.map((r) => (
                            <button
                              key={r}
                              onClick={() => { setRole(r); setShowRoleDropdown(false); setRoleSearch(""); }}
                              className={cn(
                                "w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors text-left",
                                role === r ? "bg-primary/10 text-primary" : "text-foreground hover:bg-secondary/60"
                              )}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Number of questions */}
              <div className="space-y-2">
                <label className="text-xs text-muted-foreground">Number of Questions ({numQuestions})</label>
                <input
                  type="range"
                  min={3}
                  max={15}
                  value={numQuestions}
                  onChange={(e) => setNumQuestions(Number(e.target.value))}
                  className="w-full accent-primary mt-3"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>3</span><span>15</span>
                </div>
              </div>
            </div>

            {/* Context chips */}
            {(company || role) && (
              <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-border/40">
                <span className="text-xs text-muted-foreground">Tailored for:</span>
                {company && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs">
                    <Building2 className="w-3 h-3" /> {company}
                  </span>
                )}
                {role && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs">
                    <Briefcase className="w-3 h-3" /> {role}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Start button */}
          <button
            onClick={start}
            disabled={isStarting}
            className="w-full flex items-center justify-center gap-3 py-4 rounded-2xl bg-gradient-brand text-white font-semibold text-base hover:opacity-90 transition-all disabled:opacity-50 glow"
          >
            {isStarting ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Generating personalized questions...</>
            ) : (
              <><Zap className="w-5 h-5" /> Start Interview Session <ArrowRight className="w-5 h-5" /></>
            )}
          </button>
          <p className="text-center text-xs text-muted-foreground">
            Questions are generated specifically from your uploaded resume
          </p>
        </div>
      </div>
    </div>
  );
}
