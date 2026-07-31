"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles, ArrowLeft, Copy, Check, Target, Building2, Briefcase, Loader2,
  RefreshCw, Award, BookOpen, Layers, CheckCircle2
} from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import { coachApi } from "@/lib/api";
import { cn, copyToClipboard, getScoreColor } from "@/lib/utils";

const TARGET_STYLES = [
  { id: "faang", title: "FAANG / Big Tech", desc: "Heavy emphasis on scale, algorithms, system architecture, and quantifiable business impact.", icon: Building2, color: "blue" },
  { id: "startup", title: "High-Growth Startup", desc: "Emphasizes velocity, zero-to-one product ownership, full-stack capability, and agility.", icon: Sparkles, color: "purple" },
  { id: "corporate", title: "Enterprise Corporate", desc: "Focuses on compliance, stakeholder management, process optimization, SLAs, and security.", icon: Briefcase, color: "emerald" },
  { id: "research", title: "AI / ML Research", desc: "Focuses on SOTA benchmarks, novel model architectures, paper publications, and experimentation.", icon: Award, color: "orange" },
  { id: "academic", title: "Academic & PhD", desc: "Highlights theoretical foundations, publications, teaching, methodology, and peer reviews.", icon: BookOpen, color: "pink" },
];

export default function ResumeCoachPage() {
  const [targetStyle, setTargetStyle] = useState("faang");
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const handleEvaluate = async () => {
    setIsEvaluating(true);
    try {
      const res = await coachApi.coach(targetStyle);
      setResult(res.data);
      toast.success(`Evaluated for ${targetStyle.toUpperCase()} style!`);
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Coach evaluation failed. Please upload your resume first.");
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleCopySummary = async () => {
    if (!result?.suggested_summary) return;
    await copyToClipboard(result.suggested_summary);
    setCopiedSummary(true);
    toast.success("Suggested summary copied!");
    setTimeout(() => setCopiedSummary(false), 2000);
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
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/20 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-indigo-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">AI Resume Coach</h1>
              <p className="text-sm text-muted-foreground">Strategic resume positioning & style-tailored variations (FAANG, Startup, Academic, Corporate)</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Target style selector */}
          <div className="space-y-5">
            <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-4">
              <h2 className="text-sm font-semibold text-foreground">Target Resume Style</h2>
              <div className="space-y-2.5">
                {TARGET_STYLES.map(({ id, title, desc, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => setTargetStyle(id)}
                    className={cn(
                      "w-full flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all",
                      targetStyle === id
                        ? "bg-primary/10 border-primary/40 text-foreground ring-1 ring-primary/40"
                        : "bg-secondary/20 border-border/50 text-muted-foreground hover:border-border hover:text-foreground"
                    )}
                  >
                    <div className="p-2 rounded-lg bg-card border border-border/40 flex-shrink-0 mt-0.5">
                      <Icon className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold">{title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                    </div>
                  </button>
                ))}
              </div>

              <button
                onClick={handleEvaluate}
                disabled={isEvaluating}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-brand text-white font-semibold text-sm hover:opacity-90 transition-all disabled:opacity-50 glow"
              >
                {isEvaluating ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Evaluating Resume Style...</>
                ) : (
                  <><Sparkles className="w-4 h-4" /> Run Coach Evaluation</>
                )}
              </button>
            </div>
          </div>

          {/* Results panel */}
          <div className="space-y-5">
            <AnimatePresence mode="wait">
              {!result && !isEvaluating && (
                <div className="glass-card rounded-2xl border border-border/60 p-8 flex flex-col items-center justify-center text-center h-full min-h-[400px]">
                  <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 flex items-center justify-center mb-4">
                    <Sparkles className="w-8 h-8 text-indigo-400" />
                  </div>
                  <h3 className="text-base font-semibold text-foreground mb-2">Coach Evaluation Output</h3>
                  <p className="text-xs text-muted-foreground max-w-sm">
                    Select a target resume style on the left and click evaluate to see strategic critiques, positioning headlines, and tailored summaries.
                  </p>
                </div>
              )}

              {isEvaluating && (
                <div className="glass-card rounded-2xl border border-border/60 p-8 flex flex-col items-center justify-center text-center h-full min-h-[400px]">
                  <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4 animate-pulse">
                    <Sparkles className="w-8 h-8 text-primary" />
                  </div>
                  <p className="text-sm text-muted-foreground">Evaluating your resume for {targetStyle.toUpperCase()} style...</p>
                </div>
              )}

              {result && !isEvaluating && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
                  {/* Style Fit Score */}
                  <div className="glass-card rounded-2xl border border-border/60 p-5 flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">Target Style Fit</p>
                      <h3 className="text-lg font-bold text-foreground capitalize mt-0.5">{result.style}</h3>
                      <p className="text-xs text-muted-foreground italic mt-1">{result.headline}</p>
                    </div>
                    <div className="text-center">
                      <span className={cn("text-3xl font-bold", getScoreColor(result.score))}>{Math.round(result.score)}%</span>
                      <span className="text-[10px] text-muted-foreground block">Fit Score</span>
                    </div>
                  </div>

                  {/* Strategic Critique */}
                  {result.critique?.length > 0 && (
                    <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-3">
                      <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Strategic Critiques</h3>
                      <ul className="space-y-2">
                        {result.critique.map((point: string, i: number) => (
                          <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                            <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 mt-1.5 flex-shrink-0" />
                            {point}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Suggested Summary */}
                  {result.suggested_summary && (
                    <div className="glass-card rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider">Tailored Summary</h3>
                        <button onClick={handleCopySummary} className="flex items-center gap-1 text-xs text-indigo-400 hover:underline">
                          {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {copiedSummary ? "Copied" : "Copy"}
                        </button>
                      </div>
                      <p className="text-xs text-foreground leading-relaxed">{result.suggested_summary}</p>
                    </div>
                  )}

                  {/* Suggested Bullet Points */}
                  {result.suggested_bullet_points?.length > 0 && (
                    <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-3">
                      <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider">Rewritten High-Impact Bullets</h3>
                      <div className="space-y-2">
                        {result.suggested_bullet_points.map((bullet: string, i: number) => (
                          <div key={i} className="p-3 rounded-xl bg-secondary/30 border border-border/30 text-xs text-foreground flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                            <span>{bullet}</span>
                          </div>
                        ))}
                      </div>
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
