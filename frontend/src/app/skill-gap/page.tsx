"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BarChart3, ArrowLeft, Target, CheckCircle2, XCircle, Zap, Award,
  BookOpen, Clock, Loader2, ArrowRight, Layers
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { skillGapApi } from "@/lib/api";
import { SkillGapResponse } from "@/types";
import { cn, getScoreColor } from "@/lib/utils";

const TARGET_ROLES = [
  "AI Engineer",
  "Backend Engineer",
  "ML Engineer",
  "Cloud Engineer",
  "DevOps Engineer",
  "Full Stack Engineer",
  "Data Scientist",
];

export default function SkillGapPage() {
  const [targetRole, setTargetRole] = useState("AI Engineer");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<SkillGapResponse | null>(null);

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    try {
      const res = await skillGapApi.analyze(targetRole);
      setResult(res.data);
      toast.success(`Skill gap analysis complete for ${targetRole}!`);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Skill gap analysis failed. Upload your resume first.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm mb-4 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/20 flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Skill Gap Analysis & Roadmap</h1>
              <p className="text-sm text-muted-foreground">Compare your resume against industry standards and generate a 90-day learning plan</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Target Role Selector */}
          <div className="space-y-4">
            <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-foreground">Target Career Role</h2>
              <div className="space-y-2">
                {TARGET_ROLES.map((role) => (
                  <button
                    key={role}
                    onClick={() => setTargetRole(role)}
                    className={cn(
                      "w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-all text-left flex items-center justify-between",
                      targetRole === role
                        ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                        : "bg-secondary/20 border-border/50 text-muted-foreground hover:text-foreground hover:border-border"
                    )}
                  >
                    <span>{role}</span>
                    {targetRole === role && <Target className="w-3.5 h-3.5" />}
                  </button>
                ))}
              </div>

              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-brand text-white font-semibold text-xs hover:opacity-90 transition-all disabled:opacity-50 glow"
              >
                {isAnalyzing ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing Gap...</> : <><Zap className="w-4 h-4" /> Run Skill Gap Analysis</>}
              </button>
            </div>
          </div>

          {/* Results panel */}
          <div className="lg:col-span-2 space-y-5">
            {!result && !isAnalyzing && (
              <div className="glass-card rounded-2xl border border-border/60 p-12 text-center h-full min-h-[400px] flex flex-col items-center justify-center space-y-3">
                <BarChart3 className="w-12 h-12 text-muted-foreground/30" />
                <h3 className="text-base font-semibold text-foreground">Select a Target Role</h3>
                <p className="text-xs text-muted-foreground max-w-sm">
                  Choose a target career track on the left to compare your resume's skills against industry standards.
                </p>
              </div>
            )}

            {isAnalyzing && (
              <div className="glass-card rounded-2xl border border-border/60 p-12 text-center h-full min-h-[400px] flex flex-col items-center justify-center space-y-3">
                <div className="w-12 h-12 rounded-full border-4 border-primary/30 border-t-primary animate-spin" />
                <p className="text-xs text-muted-foreground">Evaluating skill alignment for {targetRole}...</p>
              </div>
            )}

            {result && !isAnalyzing && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
                {/* Score */}
                <div className="glass-card rounded-2xl border border-border/60 p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Role Alignment</span>
                    <h3 className="text-xl font-bold text-foreground">{result.target_role}</h3>
                  </div>
                  <div className="text-center">
                    <span className={cn("text-3xl font-bold", getScoreColor(result.current_match_score))}>
                      {Math.round(result.current_match_score)}%
                    </span>
                    <span className="text-[10px] text-muted-foreground block">Match Score</span>
                  </div>
                </div>

                {/* Skills Breakdown */}
                <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground">Skills Matrix</h3>
                  {result.matched_skills.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-emerald-400 mb-2 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Matched ({result.matched_skills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {result.matched_skills.map((s) => (
                          <span key={s} className="px-2.5 py-1 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-emerald-400 text-xs font-medium">{s}</span>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.missing_skills.length > 0 && (
                    <div>
                      <p className="text-xs font-medium text-rose-400 mb-2 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Missing Skills ({result.missing_skills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {result.missing_skills.map((s) => (
                          <span key={s} className="px-2.5 py-1 rounded-lg bg-rose-400/10 border border-rose-400/20 text-rose-400 text-xs font-medium">{s}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Roadmap Phases */}
                {result.roadmap?.length > 0 && (
                  <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-primary" /> Phased Learning Roadmap
                    </h3>
                    <div className="space-y-3">
                      {result.roadmap.map((phase, i) => (
                        <div key={i} className="p-4 rounded-xl bg-secondary/30 border border-border/40 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold text-foreground">
                            <span>{phase.phase}</span>
                            <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px]">{phase.duration}</span>
                          </div>
                          <ul className="space-y-1">
                            {phase.actions.map((act, j) => (
                              <li key={j} className="text-xs text-muted-foreground flex items-start gap-2">
                                <ArrowRight className="w-3 h-3 text-primary flex-shrink-0 mt-0.5" />
                                <span>{act}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
