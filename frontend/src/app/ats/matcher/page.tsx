"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target, ArrowLeft, Loader2, Check, Copy, ChevronUp, ChevronDown,
  Building2, Briefcase, FileSearch, Zap, TrendingUp, AlertCircle,
  CheckCircle2, XCircle, ArrowRight,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { resumeApi } from "@/lib/api";
import { JDMatchResponse, COMPANY_PRESETS, ROLE_PRESETS } from "@/types";
import { cn, getScoreColor, copyToClipboard } from "@/lib/utils";

function CircularScore({ score, size = 80 }: { score: number; size?: number }) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashoffset = circumference * (1 - score / 100);
  const colorClass = score >= 80 ? "#22c55e" : score >= 60 ? "#f59e0b" : "#ef4444";

  return (
    <svg width={size} height={size} className="-rotate-90">
      <circle cx={size / 2} cy={size / 2} r={radius} className="stroke-muted/30" strokeWidth={6} fill="none" />
      <circle
        cx={size / 2} cy={size / 2} r={radius}
        stroke={colorClass} strokeWidth={6} fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={dashoffset}
        strokeLinecap="round"
        style={{ transition: "stroke-dashoffset 0.8s ease" }}
      />
    </svg>
  );
}

function ScoreCard({ label, score }: { label: string; score: number }) {
  return (
    <div className="flex flex-col items-center gap-2 p-4 glass-card rounded-xl border border-border/40">
      <div className="relative">
        <CircularScore score={Math.round(score)} size={60} />
        <span className={cn("absolute inset-0 flex items-center justify-center text-sm font-bold", getScoreColor(score))}>
          {Math.round(score)}
        </span>
      </div>
      <span className="text-[11px] text-muted-foreground text-center">{label}</span>
    </div>
  );
}

export default function JDMatcherPage() {
  const [jobDescription, setJobDescription] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [isMatching, setIsMatching] = useState(false);
  const [result, setResult] = useState<JDMatchResponse | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const handleMatch = async () => {
    if (!jobDescription.trim()) return toast.error("Please paste a job description.");
    if (jobDescription.trim().length < 50) return toast.error("Job description is too short. Please paste the full JD.");

    setIsMatching(true);
    try {
      const res = await resumeApi.matchJD({
        job_description: jobDescription.trim(),
        job_title: jobTitle || undefined,
        company: company || undefined,
      });
      setResult(res.data);
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to analyze match. Please upload your resume first."
      );
    } finally {
      setIsMatching(false);
    }
  };

  const handleCopySummary = async () => {
    if (!result?.optimized_summary) return;
    await copyToClipboard(result.optimized_summary);
    setCopiedSummary(true);
    toast.success("Optimized summary copied!");
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link href="/ats" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm mb-4 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to ATS Analyzer
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 border border-violet-500/20 flex items-center justify-center">
              <FileSearch className="w-6 h-6 text-violet-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">JD Match Analyzer</h1>
              <p className="text-sm text-muted-foreground">See how well your resume matches a specific job description</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input */}
          <div className="space-y-5">
            {/* Job details */}
            <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-foreground">Job Details (Optional)</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground flex items-center gap-1 mb-1.5">
                    <Briefcase className="w-3 h-3" /> Job Title
                  </label>
                  <select
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    className="w-full bg-input border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="">Select or type below</option>
                    {ROLE_PRESETS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground flex items-center gap-1 mb-1.5">
                    <Building2 className="w-3 h-3" /> Company
                  </label>
                  <select
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    className="w-full bg-input border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="">Any company</option>
                    {COMPANY_PRESETS.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* JD input */}
            <div className="glass-card rounded-2xl border border-border/60 p-5">
              <h2 className="text-sm font-semibold text-foreground mb-3">Job Description</h2>
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the full job description here...

Example:
We are looking for a Senior Software Engineer with 5+ years of experience in:
• React, Node.js, TypeScript
• AWS/GCP cloud services
• Microservices architecture
• Team leadership and mentoring"
                rows={14}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
              />
              <p className="text-xs text-muted-foreground mt-2">{jobDescription.length} chars</p>
            </div>

            {/* Analyze button */}
            <button
              onClick={handleMatch}
              disabled={isMatching || !jobDescription.trim()}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-brand text-white font-semibold text-sm hover:opacity-90 transition-all disabled:opacity-50 glow"
            >
              {isMatching ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing match...</>
              ) : (
                <><Target className="w-4 h-4" /> Analyze JD Match <ArrowRight className="w-4 h-4" /></>
              )}
            </button>
          </div>

          {/* Results */}
          <div className="space-y-5">
            <AnimatePresence mode="wait">
              {!result && !isMatching && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="glass-card rounded-2xl border border-border/60 p-8 flex flex-col items-center justify-center text-center min-h-[500px]"
                >
                  <div className="w-16 h-16 rounded-2xl bg-violet-500/10 flex items-center justify-center mb-4">
                    <FileSearch className="w-8 h-8 text-violet-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">Match Analysis</h3>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    Paste a job description to see how well your resume matches. You'll get match scores, missing skills, and an optimized summary.
                  </p>
                  <div className="mt-6 grid grid-cols-2 gap-2 text-xs">
                    {["Overall match %", "Skills analysis", "Keyword alignment", "Optimized summary"].map((f) => (
                      <div key={f} className="flex items-center gap-1.5 bg-secondary/30 rounded-lg px-2.5 py-1.5 text-muted-foreground">
                        <div className="w-1.5 h-1.5 rounded-full bg-violet-400/60" />
                        {f}
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {isMatching && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="glass-card rounded-2xl border border-border/60 p-8 flex flex-col items-center justify-center text-center min-h-[500px]"
                >
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4 animate-pulse">
                    <Target className="w-8 h-8 text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">Comparing your resume against the JD...</p>
                  <div className="mt-4 flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
                    ))}
                  </div>
                </motion.div>
              )}

              {result && !isMatching && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-5"
                >
                  {/* Overall score */}
                  <div className="glass-card rounded-2xl border border-border/60 p-5 text-center">
                    <div className="relative inline-block">
                      <CircularScore score={Math.round(result.overall_match)} size={100} />
                      <span className={cn("absolute inset-0 flex items-center justify-center text-2xl font-bold", getScoreColor(result.overall_match))}>
                        {Math.round(result.overall_match)}%
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-foreground mt-2">Overall JD Match</p>
                    <p className="text-xs text-muted-foreground">
                      {result.overall_match >= 80 ? "Excellent match! Apply with confidence." :
                        result.overall_match >= 60 ? "Good match with room to improve." :
                          "Consider addressing the missing requirements."}
                    </p>
                  </div>

                  {/* Score breakdown */}
                  <div className="glass-card rounded-2xl border border-border/60 p-5">
                    <h2 className="text-sm font-semibold text-foreground mb-4">Score Breakdown</h2>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: "Skills", score: result.skill_match },
                        { label: "Keywords", score: result.keyword_match },
                        { label: "Experience", score: result.experience_match },
                        { label: "Education", score: result.education_match },
                      ].map((s) => <ScoreCard key={s.label} {...s} />)}
                    </div>
                  </div>

                  {/* Skills breakdown */}
                  <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-4">
                    <h2 className="text-sm font-semibold text-foreground">Skills Analysis</h2>
                    {result.matched_skills.length > 0 && (
                      <div>
                        <p className="text-xs text-emerald-400 font-medium flex items-center gap-1 mb-2">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Matched ({result.matched_skills.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {result.matched_skills.map((s) => (
                            <span key={s} className="px-2 py-0.5 text-xs bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 rounded-full">{s}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {result.missing_skills.length > 0 && (
                      <div>
                        <p className="text-xs text-red-400 font-medium flex items-center gap-1 mb-2">
                          <XCircle className="w-3.5 h-3.5" /> Missing ({result.missing_skills.length})
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {result.missing_skills.map((s) => (
                            <span key={s} className="px-2 py-0.5 text-xs bg-red-400/10 border border-red-400/20 text-red-400 rounded-full">{s}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Recommendations */}
                  {result.recommendations.length > 0 && (
                    <div className="glass-card rounded-2xl border border-border/60 p-5">
                      <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                        <Zap className="w-4 h-4 text-yellow-400" /> Recommendations
                      </h2>
                      <ul className="space-y-2">
                        {result.recommendations.map((rec, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                            <ArrowRight className="w-3.5 h-3.5 text-primary mt-0.5 flex-shrink-0" />
                            {rec}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Optimized summary */}
                  {result.optimized_summary && (
                    <div className="glass-card rounded-2xl border border-violet-500/20 bg-violet-500/5 p-5">
                      <div className="flex items-center justify-between mb-3">
                        <h2 className="text-sm font-semibold text-violet-400">Optimized Summary for This Role</h2>
                        <button
                          onClick={handleCopySummary}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-violet-500/10 border border-violet-500/20 text-violet-400 hover:bg-violet-500/20 transition-all"
                        >
                          {copiedSummary ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedSummary ? "Copied!" : "Copy"}
                        </button>
                      </div>
                      <p className="text-sm text-foreground leading-relaxed">{result.optimized_summary}</p>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
