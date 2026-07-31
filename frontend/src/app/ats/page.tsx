"use client";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Target, Upload, Loader2, ChevronDown, ChevronUp, CheckCircle, XCircle,
  AlertCircle, Lightbulb, TrendingUp, TrendingDown, BarChart3, ArrowLeft,
  Sparkles, ArrowRight, FileSearch, Zap, FileText
} from "lucide-react";
import toast from "react-hot-toast";
import Link from "next/link";
import { atsApi, documentsApi } from "@/lib/api";
import { ATSReport, BeforeAfterExample, ActionVerbSuggestion } from "@/types";
import { cn, getScoreColor, getScoreLabel } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";

function ScoreRing({ score, size = 120 }: { score: number; size?: number }) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (score / 100) * circumference;
  const color = score >= 80 ? "#10b981" : score >= 60 ? "#f59e0b" : score >= 40 ? "#f97316" : "#ef4444";

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={radius}
          fill="none" stroke={color} strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-foreground">{Math.round(score)}</span>
        <span className="text-xs text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}

function ScoreBar({ label, score }: { label: string; score: number }) {
  const color = score >= 80 ? "bg-green-400" : score >= 60 ? "bg-yellow-400" : score >= 40 ? "bg-orange-400" : "bg-red-400";
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn("font-medium", getScoreColor(score))}>{Math.round(score)}%</span>
      </div>
      <div className="h-2 bg-secondary rounded-full overflow-hidden">
        <motion.div
          className={cn("h-full rounded-full", color)}
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

function KeywordBadge({ word, matched }: { word: string; matched?: boolean }) {
  return (
    <span className={cn(
      "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border",
      matched
        ? "bg-green-400/10 border-green-400/20 text-green-400"
        : "bg-red-400/10 border-red-400/20 text-red-400"
    )}>
      {matched ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
      {word}
    </span>
  );
}

function Section({ title, icon: Icon, children, defaultOpen = true }: { title: string; icon: React.ElementType; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="glass-card rounded-xl border border-border/60 overflow-hidden">
      <button className="w-full flex items-center justify-between px-5 py-4 text-sm font-semibold text-foreground hover:bg-secondary/20 transition-colors" onClick={() => setOpen(!open)}>
        <div className="flex items-center gap-2.5"><Icon className="w-4 h-4 text-primary" />{title}</div>
        {open ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
            <div className="px-5 pb-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ATSPage() {
  const [jobDescription, setJobDescription] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [selectedDocId, setSelectedDocId] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [report, setReport] = useState<ATSReport | null>(null);

  const { data: documents = [] } = useQuery({
    queryKey: ["documents"],
    queryFn: () => documentsApi.list().then((r) => r.data),
  });

  // Auto-select first document when documents load
  useEffect(() => {
    if (documents.length > 0 && !selectedDocId) {
      setSelectedDocId(documents[0].id);
    }
  }, [documents]);

  const analyze = async () => {
    if (!jobDescription.trim()) return toast.error("Please enter a job description.");
    setIsAnalyzing(true);
    try {
      const res = await atsApi.analyze({
        job_description: jobDescription.trim(),
        document_id: selectedDocId || undefined,
        job_title: jobTitle.trim() || undefined,
        company: company.trim() || undefined,
      });
      setReport(res.data);
      toast.success("Analysis complete!");
    } catch (err: any) {
      const errorMsg = err.response?.data?.detail || err.message || "Analysis failed.";
      toast.error(errorMsg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link href="/chat" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm mb-4 transition-colors">
              <ArrowLeft className="w-4 h-4" /> Back to Chat
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/20 flex items-center justify-center">
                <Target className="w-6 h-6 text-orange-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-foreground">ATS Analyzer</h1>
                <p className="text-sm text-muted-foreground">Score your resume against any job description & get actionable improvements</p>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Link
              href="/ats/matcher"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 text-xs font-semibold hover:bg-violet-500/20 transition-all"
            >
              <FileSearch className="w-4 h-4" /> JD Matcher
            </Link>
            <Link
              href="/resume/improve"
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold hover:bg-emerald-500/20 transition-all"
            >
              <Sparkles className="w-4 h-4" /> Resume Improver
            </Link>
          </div>
        </div>

        {/* Missing resume alert */}
        {documents.length === 0 && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold text-foreground">No Resume Documents Uploaded</p>
                <p className="text-xs text-muted-foreground">Upload a PDF or DOCX resume to start scoring against job descriptions.</p>
              </div>
            </div>
            <Link href="/documents" className="px-3.5 py-1.5 rounded-xl bg-amber-500 text-black font-semibold text-xs flex-shrink-0 hover:opacity-90">
              Upload Resume
            </Link>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Input panel */}
          <div className="space-y-4">
            <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-foreground">Job Details</h2>
              {documents.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs text-muted-foreground">Select Target Resume</label>
                  <select
                    value={selectedDocId}
                    onChange={(e) => setSelectedDocId(e.target.value)}
                    className="w-full bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    {documents.map((doc: any) => (
                      <option key={doc.id} value={doc.id}>{doc.name} ({doc.doc_type})</option>
                    ))}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Job Title</label>
                  <input
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="e.g. Software Engineer"
                    className="w-full bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">Company</label>
                  <input
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. Google"
                    className="w-full bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Job Description <span className="text-destructive">*</span></label>
                <textarea
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the full job description here..."
                  rows={12}
                  className="w-full bg-input border border-border rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
                />
              </div>
              <button
                onClick={analyze}
                disabled={isAnalyzing || !jobDescription.trim()}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-brand text-white font-medium text-sm hover:opacity-90 transition-all disabled:opacity-50"
              >
                {isAnalyzing ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing...</> : <><Target className="w-4 h-4" /> Analyze Resume</>}
              </button>
            </div>
          </div>

          {/* Results panel */}
          <div className="space-y-4">
            {!report && !isAnalyzing && (
              <div className="glass-card rounded-2xl border border-border/60 p-12 flex flex-col items-center justify-center text-center h-full min-h-[400px]">
                <BarChart3 className="w-16 h-16 text-muted-foreground/30 mb-4" />
                <p className="text-sm font-semibold text-foreground">ATS Score Analysis</p>
                <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                  Paste a job description and click "Analyze Resume" to calculate your ATS match score and keyword analysis.
                </p>
              </div>
            )}

            {isAnalyzing && (
              <div className="glass-card rounded-2xl border border-border/60 p-12 flex flex-col items-center justify-center gap-4 min-h-[400px]">
                <div className="w-16 h-16 rounded-full border-4 border-primary/30 border-t-primary animate-spin" />
                <div className="text-center">
                  <p className="text-sm font-medium text-foreground">Analyzing your resume...</p>
                  <p className="text-xs text-muted-foreground mt-1">Checking keywords, formatting, action verbs, and impact metrics</p>
                </div>
              </div>
            )}

            {report && !isAnalyzing && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                {/* Overall score */}
                <div className="glass-card rounded-2xl border border-border/60 p-6">
                  <div className="flex items-center gap-6">
                    <ScoreRing score={report.overall_score} />
                    <div>
                      <p className="text-2xl font-bold text-foreground">{getScoreLabel(report.overall_score)}</p>
                      <p className="text-sm text-muted-foreground mb-3">
                        {jobTitle && <><span className="text-primary">{jobTitle}</span>{company && ` at ${company}`}</>}
                      </p>
                      <div className="flex gap-2">
                        {[
                          { label: "Keywords", score: report.keyword_score },
                          { label: "Skills", score: report.skills_score },
                          { label: "Format", score: report.formatting_score },
                        ].map(({ label, score }) => (
                          <div key={label} className={cn("px-2 py-1 rounded-lg text-xs font-medium border", getScoreColor(score) + " " + (score >= 80 ? "bg-green-400/10 border-green-400/20" : score >= 60 ? "bg-yellow-400/10 border-yellow-400/20" : "bg-red-400/10 border-red-400/20"))}>
                            {label}: {Math.round(score)}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Score breakdown */}
                <Section title="Score Breakdown" icon={BarChart3}>
                  <div className="space-y-3">
                    {[
                      { label: "Keyword Match", score: report.keyword_score },
                      { label: "Skills Alignment", score: report.skills_score },
                      { label: "Experience Relevance", score: report.experience_score },
                      { label: "Formatting Quality", score: report.formatting_score },
                    ].map(({ label, score }) => (
                      <ScoreBar key={label} label={label} score={score} />
                    ))}
                  </div>
                </Section>

                {/* Before / After Suggestions */}
                {report.before_after_examples && report.before_after_examples.length > 0 && (
                  <Section title="Before vs After Rewrites" icon={Sparkles}>
                    <div className="space-y-3">
                      {report.before_after_examples.map((ex: BeforeAfterExample, i: number) => (
                        <div key={i} className="p-3 rounded-xl bg-secondary/30 border border-border/40 space-y-2">
                          <div className="flex items-start gap-2 text-xs">
                            <span className="px-1.5 py-0.5 rounded bg-red-400/10 text-red-400 font-semibold flex-shrink-0">BEFORE</span>
                            <p className="text-muted-foreground line-through">{ex.before}</p>
                          </div>
                          <div className="flex items-start gap-2 text-xs">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-400/10 text-emerald-400 font-semibold flex-shrink-0">AFTER</span>
                            <p className="text-foreground font-medium">{ex.after}</p>
                          </div>
                          {ex.reason && (
                            <p className="text-[11px] text-muted-foreground/70 italic pl-1 border-l border-primary/30">
                              Why: {ex.reason}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </Section>
                )}

                {/* Action Verbs Suggestions */}
                {report.action_verb_suggestions && report.action_verb_suggestions.length > 0 && (
                  <Section title="Action Verb Upgrades" icon={Zap} defaultOpen={false}>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {report.action_verb_suggestions.map((v: ActionVerbSuggestion, i: number) => (
                        <div key={i} className="p-2.5 rounded-xl bg-secondary/30 border border-border/40 flex items-center justify-between text-xs">
                          <span className="text-muted-foreground line-through">{v.original}</span>
                          <ArrowRight className="w-3 h-3 text-primary" />
                          <span className="text-emerald-400 font-semibold">{v.improved}</span>
                        </div>
                      ))}
                    </div>
                  </Section>
                )}

                {/* Keywords */}
                <Section title="Keywords Analysis" icon={Target}>
                  {report.matched_keywords.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs font-medium text-green-400 mb-2">✓ Matched ({report.matched_keywords.length})</p>
                      <div className="flex flex-wrap gap-2">
                        {report.matched_keywords.map((kw) => <KeywordBadge key={kw} word={kw} matched />)}
                      </div>
                    </div>
                  )}
                  {report.missing_keywords.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-red-400 mb-2">✗ Missing ({report.missing_keywords.length})</p>
                      <div className="flex flex-wrap gap-2">
                        {report.missing_keywords.map((kw) => <KeywordBadge key={kw} word={kw} />)}
                      </div>
                    </div>
                  )}
                </Section>

                {/* Strengths & Weaknesses */}
                <Section title="Strengths & Improvements" icon={TrendingUp} defaultOpen={false}>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs font-medium text-green-400 mb-2">Strengths</p>
                      <ul className="space-y-1.5">
                        {(report.strengths || []).map((s, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                            <CheckCircle className="w-3 h-3 text-green-400 mt-0.5 flex-shrink-0" />
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-red-400 mb-2">Improvements</p>
                      <ul className="space-y-1.5">
                        {(report.weaknesses || []).map((w, i) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                            <TrendingDown className="w-3 h-3 text-red-400 mt-0.5 flex-shrink-0" />
                            {w}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Section>

                {/* Recommendations */}
                <Section title="Recommendations" icon={Lightbulb} defaultOpen={false}>
                  <ul className="space-y-2">
                    {(report.recommendations || []).map((r, i) => (
                      <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span className="w-5 h-5 rounded-full bg-primary/10 text-primary text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                        {r}
                      </li>
                    ))}
                  </ul>
                </Section>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
