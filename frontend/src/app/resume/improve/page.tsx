"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, ArrowLeft, Copy, Check, TrendingUp, ChevronDown, Loader2,
  Target, Briefcase, Building2, RefreshCw, ArrowUpRight,
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { resumeApi } from "@/lib/api";
import { ResumeImproveResponse, ROLE_PRESETS, COMPANY_PRESETS } from "@/types";
import { cn, copyToClipboard, getScoreColor } from "@/lib/utils";

const SECTION_TYPES = [
  { value: "summary", label: "Professional Summary", description: "Your career narrative and value proposition" },
  { value: "experience", label: "Work Experience", description: "Job descriptions and bullet points" },
  { value: "projects", label: "Projects", description: "Project descriptions and achievements" },
  { value: "skills", label: "Skills Section", description: "Technical and soft skills list" },
  { value: "achievements", label: "Achievements", description: "Awards, certifications, accomplishments" },
  { value: "education", label: "Education", description: "Degrees and academic achievements" },
];

export default function ResumeImproverPage() {
  const [sectionType, setSectionType] = useState("experience");
  const [originalText, setOriginalText] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [targetCompany, setTargetCompany] = useState("");
  const [isImproving, setIsImproving] = useState(false);
  const [result, setResult] = useState<ResumeImproveResponse | null>(null);
  const [copiedImproved, setCopiedImproved] = useState(false);

  const handleImprove = async () => {
    if (!originalText.trim()) return toast.error("Please paste your resume section text.");
    if (originalText.trim().length < 10) return toast.error("Text is too short to improve.");

    setIsImproving(true);
    try {
      const res = await resumeApi.improve({
        section_type: sectionType,
        original_text: originalText.trim(),
        target_role: targetRole || undefined,
        target_company: targetCompany || undefined,
      });
      setResult(res.data);
    } catch (err: unknown) {
      toast.error(
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Failed to improve text. Please try again."
      );
    } finally {
      setIsImproving(false);
    }
  };

  const handleCopyImproved = async () => {
    if (!result?.improved_text) return;
    await copyToClipboard(result.improved_text);
    setCopiedImproved(true);
    toast.success("Improved text copied!");
    setTimeout(() => setCopiedImproved(false), 2000);
  };

  const scoreDelta = result ? result.score_after - result.score_before : 0;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm mb-4 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/20 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">AI Resume Improver</h1>
              <p className="text-sm text-muted-foreground">Rewrite your resume sections with stronger language, action verbs, and quantified impact</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input Panel */}
          <div className="space-y-5">
            {/* Section type */}
            <div className="glass-card rounded-2xl border border-border/60 p-5">
              <h2 className="text-sm font-semibold text-foreground mb-3">Resume Section</h2>
              <div className="grid grid-cols-2 gap-2">
                {SECTION_TYPES.map(({ value, label }) => (
                  <button
                    key={value}
                    onClick={() => setSectionType(value)}
                    className={cn(
                      "px-3 py-2 rounded-xl text-xs font-medium border transition-all text-left",
                      sectionType === value
                        ? "bg-primary/10 border-primary/30 text-primary"
                        : "border-border text-muted-foreground hover:border-border/80 hover:text-foreground bg-secondary/20"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                {SECTION_TYPES.find((s) => s.value === sectionType)?.description}
              </p>
            </div>

            {/* Targeting */}
            <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-3">
              <h2 className="text-sm font-semibold text-foreground">Targeting (Optional)</h2>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground flex items-center gap-1 mb-1.5">
                    <Briefcase className="w-3 h-3" /> Target Role
                  </label>
                  <select
                    value={targetRole}
                    onChange={(e) => setTargetRole(e.target.value)}
                    className="w-full bg-input border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="">Any role</option>
                    {ROLE_PRESETS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground flex items-center gap-1 mb-1.5">
                    <Building2 className="w-3 h-3" /> Target Company
                  </label>
                  <select
                    value={targetCompany}
                    onChange={(e) => setTargetCompany(e.target.value)}
                    className="w-full bg-input border border-border rounded-xl px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="">Any company</option>
                    {COMPANY_PRESETS.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
              </div>
            </div>

            {/* Original text */}
            <div className="glass-card rounded-2xl border border-border/60 p-5">
              <h2 className="text-sm font-semibold text-foreground mb-3">Original Text</h2>
              <textarea
                value={originalText}
                onChange={(e) => setOriginalText(e.target.value)}
                placeholder={`Paste your resume ${SECTION_TYPES.find(s => s.value === sectionType)?.label || "section"} here...\n\nExample:\n• Worked on backend development\n• Helped with database optimization\n• Was responsible for API integration`}
                rows={10}
                className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
              />
              <div className="flex items-center justify-between mt-2">
                <p className="text-xs text-muted-foreground">{originalText.length} chars</p>
              </div>
            </div>

            {/* Improve button */}
            <button
              onClick={handleImprove}
              disabled={isImproving || !originalText.trim()}
              className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-brand text-white font-semibold text-sm hover:opacity-90 transition-all disabled:opacity-50 glow"
            >
              {isImproving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Improving with AI...</>
              ) : (
                <><Sparkles className="w-4 h-4" /> Improve My Resume Section</>
              )}
            </button>
          </div>

          {/* Output Panel */}
          <div className="space-y-5">
            <AnimatePresence mode="wait">
              {!result && !isImproving && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="glass-card rounded-2xl border border-border/60 p-8 flex flex-col items-center justify-center text-center h-full min-h-[400px]"
                >
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-4">
                    <Sparkles className="w-8 h-8 text-emerald-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">AI Improvements Will Appear Here</h3>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    Paste your resume section on the left and click "Improve" to see the AI-powered rewrite with stronger action verbs and quantified impact.
                  </p>
                  <div className="mt-6 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    {["Stronger action verbs", "Quantified impact", "ATS optimization", "Professional tone"].map((tip) => (
                      <div key={tip} className="flex items-center gap-1.5 bg-secondary/30 rounded-lg px-2.5 py-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400/60" />
                        {tip}
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}

              {isImproving && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="glass-card rounded-2xl border border-border/60 p-8 flex flex-col items-center justify-center text-center h-full min-h-[400px]"
                >
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4 animate-pulse">
                    <Sparkles className="w-8 h-8 text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">AI is rewriting your resume section...</p>
                  <div className="mt-4 flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="w-2 h-2 rounded-full bg-primary/60 animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
                  </div>
                </motion.div>
              )}

              {result && !isImproving && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-5"
                >
                  {/* Score comparison */}
                  <div className="glass-card rounded-2xl border border-border/60 p-5">
                    <h2 className="text-sm font-semibold text-foreground mb-4">ATS Score Impact</h2>
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Before</p>
                        <p className={cn("text-2xl font-bold", getScoreColor(result.score_before))}>
                          {Math.round(result.score_before)}
                        </p>
                        <p className="text-xs text-muted-foreground">/ 100</p>
                      </div>
                      <div className="flex items-center justify-center">
                        <div className={cn(
                          "flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-bold border",
                          scoreDelta > 0 ? "bg-emerald-400/10 border-emerald-400/20 text-emerald-400" : "bg-red-400/10 border-red-400/20 text-red-400"
                        )}>
                          <ArrowUpRight className="w-4 h-4" />
                          +{Math.round(scoreDelta)}
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">After</p>
                        <p className={cn("text-2xl font-bold", getScoreColor(result.score_after))}>
                          {Math.round(result.score_after)}
                        </p>
                        <p className="text-xs text-muted-foreground">/ 100</p>
                      </div>
                    </div>
                  </div>

                  {/* Changes summary */}
                  {result.changes_summary.length > 0 && (
                    <div className="glass-card rounded-2xl border border-border/60 p-5">
                      <h2 className="text-sm font-semibold text-foreground mb-3">What Changed</h2>
                      <ul className="space-y-2">
                        {result.changes_summary.map((change, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400/70 mt-2 flex-shrink-0" />
                            {change}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Improved text */}
                  <div className="glass-card rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h2 className="text-sm font-semibold text-emerald-400">Improved Version</h2>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setOriginalText(result.improved_text)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-all border border-border/50"
                          title="Use this as new input for another round"
                        >
                          <RefreshCw className="w-3 h-3" /> Iterate
                        </button>
                        <button
                          onClick={handleCopyImproved}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20 transition-all"
                        >
                          {copiedImproved ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          {copiedImproved ? "Copied!" : "Copy"}
                        </button>
                      </div>
                    </div>
                    <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                      {result.improved_text}
                    </p>
                  </div>

                  {/* Try again */}
                  <button
                    onClick={() => { setResult(null); setOriginalText(""); }}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm text-muted-foreground hover:text-foreground hover:bg-secondary/50 border border-border transition-all"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Improve Another Section
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
