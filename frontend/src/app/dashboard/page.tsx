"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sidebar } from "@/components/layout/Sidebar";
import {
  FileText, Upload, MessageSquare, Sparkles, BarChart3, CheckCircle2,
  Clock, ArrowRight, Zap, Target, FileSearch, ShieldCheck, Layers
} from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { analyticsApi } from "@/lib/api";

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [stats, setStats] = useState<any>(null);
  const [userStats, setUserStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        const [statsRes, userStatsRes] = await Promise.allSettled([
          analyticsApi.getResumeStats(),
          analyticsApi.getUserStats(),
        ]);
        if (statsRes.status === "fulfilled") setStats(statsRes.value.data);
        if (userStatsRes.status === "fulfilled") setUserStats(userStatsRes.value.data);
      } catch (err) {
        console.error("Error loading analytics:", err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, []);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar />
      <main className="flex-1 p-8 space-y-8 overflow-y-auto max-w-6xl">
        {/* Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-neutral-200 to-neutral-400">
              Welcome back, {user?.full_name || user?.username || "Professional"}! 👋
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Enterprise AI Resume Assistant — Grounded RAG, Interview Coaching & Career Intelligence
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              href="/documents"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-brand text-white font-semibold text-sm shadow-lg hover:opacity-95 transition-all glow"
            >
              <Upload className="w-4 h-4" />
              Upload Document
            </Link>
            <Link
              href="/chat"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-card border border-border/60 hover:border-primary/40 text-foreground font-semibold text-sm transition-all"
            >
              <MessageSquare className="w-4 h-4 text-primary" />
              Start Chat
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="p-5 rounded-2xl glass-card border border-border/60 flex items-center justify-between shadow-sm">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Experience</p>
              <h3 className="text-2xl font-bold mt-1 text-foreground">{loading ? "..." : stats?.years_of_experience || "N/A"}</h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
              <Clock className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-2xl glass-card border border-border/60 flex items-center justify-between shadow-sm">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Detected Skills</p>
              <h3 className="text-2xl font-bold mt-1 text-foreground">{loading ? "..." : stats?.total_skills_count || 0}</h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 flex items-center justify-center text-purple-400">
              <BarChart3 className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-2xl glass-card border border-border/60 flex items-center justify-between shadow-sm">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total Conversations</p>
              <h3 className="text-2xl font-bold mt-1 text-foreground">{loading ? "..." : userStats?.total_chats || 0}</h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <MessageSquare className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-2xl glass-card border border-border/60 flex items-center justify-between shadow-sm">
            <div>
              <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Vector Store</p>
              <h3 className="text-2xl font-bold mt-1 text-emerald-400">ChromaDB</h3>
            </div>
            <div className="w-12 h-12 rounded-xl bg-pink-500/10 flex items-center justify-center text-pink-400">
              <ShieldCheck className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Action Modules */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider px-1">AI Career Toolkit</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <Link
              href="/chat"
              className="group p-6 rounded-2xl glass-card border border-border/60 hover:border-primary/40 transition-all space-y-4"
            >
              <div className="w-12 h-12 rounded-xl bg-indigo-500/15 flex items-center justify-center text-indigo-400 group-hover:scale-105 transition-transform">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Interactive RAG Chat</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Chat with your resume with source citations, voice input, and Ctrl+Enter sending.
                </p>
              </div>
              <div className="flex items-center text-xs font-semibold text-primary gap-1 group-hover:translate-x-1 transition-transform">
                Launch Assistant <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <Link
              href="/interview"
              className="group p-6 rounded-2xl glass-card border border-border/60 hover:border-primary/40 transition-all space-y-4"
            >
              <div className="w-12 h-12 rounded-xl bg-yellow-500/15 flex items-center justify-center text-yellow-400 group-hover:scale-105 transition-transform">
                <Zap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">AI Interview Prep</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Mock interviews for FAANG, startups, and service firms with real-time scoring.
                </p>
              </div>
              <div className="flex items-center text-xs font-semibold text-yellow-400 gap-1 group-hover:translate-x-1 transition-transform">
                Start Interview <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <Link
              href="/ats"
              className="group p-6 rounded-2xl glass-card border border-border/60 hover:border-primary/40 transition-all space-y-4"
            >
              <div className="w-12 h-12 rounded-xl bg-orange-500/15 flex items-center justify-center text-orange-400 group-hover:scale-105 transition-transform">
                <Target className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">ATS Score Scanner</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Analyze keyword match %, formatting issues, and before/after bullet rewrites.
                </p>
              </div>
              <div className="flex items-center text-xs font-semibold text-orange-400 gap-1 group-hover:translate-x-1 transition-transform">
                Scan Resume <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <Link
              href="/ats/matcher"
              className="group p-6 rounded-2xl glass-card border border-border/60 hover:border-primary/40 transition-all space-y-4"
            >
              <div className="w-12 h-12 rounded-xl bg-violet-500/15 flex items-center justify-center text-violet-400 group-hover:scale-105 transition-transform">
                <FileSearch className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">JD Match Analyzer</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Compare your resume vs specific job postings and generate tailored summaries.
                </p>
              </div>
              <div className="flex items-center text-xs font-semibold text-violet-400 gap-1 group-hover:translate-x-1 transition-transform">
                Match JD <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <Link
              href="/resume/improve"
              className="group p-6 rounded-2xl glass-card border border-border/60 hover:border-primary/40 transition-all space-y-4"
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400 group-hover:scale-105 transition-transform">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">AI Resume Section Improver</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Rewrite bullet points with strong action verbs and quantified impact metrics.
                </p>
              </div>
              <div className="flex items-center text-xs font-semibold text-emerald-400 gap-1 group-hover:translate-x-1 transition-transform">
                Improve Section <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>

            <Link
              href="/documents"
              className="group p-6 rounded-2xl glass-card border border-border/60 hover:border-primary/40 transition-all space-y-4"
            >
              <div className="w-12 h-12 rounded-xl bg-blue-500/15 flex items-center justify-center text-blue-400 group-hover:scale-105 transition-transform">
                <Layers className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Document Library</h3>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Manage uploaded resume versions, preview text, re-index, and semantic search.
                </p>
              </div>
              <div className="flex items-center text-xs font-semibold text-blue-400 gap-1 group-hover:translate-x-1 transition-transform">
                Manage Documents <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
