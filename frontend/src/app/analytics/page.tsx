"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { BarChart3, Clock, Layers, Sparkles, CheckCircle2, Code2, Cpu, Database, Cloud } from "lucide-react";
import { api } from "@/lib/api";

export default function AnalyticsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/api/v1/analytics/resume-stats");
      setData(res.data);
    } catch (err: any) {
      console.error("Failed to load analytics:", err);
      setError("Failed to fetch analytics data. Please check connection or try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, []);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar />
      <main className="flex-1 p-8 space-y-8 overflow-y-auto max-w-6xl">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-neutral-200 to-neutral-400">
            Resume Analytics & Tech Stack Breakdown
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Automated section extraction, experience metrics, programming languages, frameworks, cloud services, and database skills.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center p-12">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              <p className="text-sm text-muted-foreground">Analyzing resume data...</p>
            </div>
          </div>
        ) : error ? (
          <div className="p-8 rounded-3xl bg-destructive/10 border border-destructive/20 text-center space-y-4 max-w-md mx-auto my-8">
            <p className="text-sm text-destructive font-medium">{error}</p>
            <button
              onClick={fetchAnalytics}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold text-xs hover:opacity-90 transition-all"
            >
              Retry Loading Analytics
            </button>
          </div>
        ) : !data || (data.sections_count === 0 && data.total_skills_count === 0) ? (
          <div className="p-12 rounded-3xl bg-card/60 backdrop-blur-xl border border-border/50 text-center space-y-6 max-w-xl mx-auto my-8 shadow-xl">
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mx-auto shadow-inner">
              <BarChart3 className="w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-foreground">No Resume Analytics Available</h2>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-md mx-auto">
                Upload your resume (PDF, DOCX, or TXT) to automatically extract your tech stack, programming languages, frameworks, databases, cloud services, and experience metrics.
              </p>
            </div>
            <a
              href="/upload"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 hover:opacity-95 transition-all"
            >
              Upload Resume Now
            </a>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Highlights Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              <div className="p-6 rounded-2xl bg-card/60 backdrop-blur-xl border border-border/40 space-y-2">
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Years of Experience</p>
                <h3 className="text-3xl font-extrabold text-indigo-400">{data.years_of_experience}</h3>
              </div>
              <div className="p-6 rounded-2xl bg-card/60 backdrop-blur-xl border border-border/40 space-y-2">
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Identified Skills</p>
                <h3 className="text-3xl font-extrabold text-purple-400">{data.total_skills_count}</h3>
              </div>
              <div className="p-6 rounded-2xl bg-card/60 backdrop-blur-xl border border-border/40 space-y-2">
                <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Resume Sections</p>
                <h3 className="text-3xl font-extrabold text-emerald-400">{data.sections_count}</h3>
              </div>
            </div>

            {/* Categorized Skills Chips */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Programming Languages */}
              <div className="p-6 rounded-2xl bg-card/60 backdrop-blur-xl border border-border/40 space-y-4">
                <div className="flex items-center gap-3">
                  <Code2 className="w-5 h-5 text-indigo-400" />
                  <h3 className="font-bold text-base">Programming Languages</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.skills_breakdown?.programming_languages?.length > 0 ? (
                    data.skills_breakdown.programming_languages.map((lang: string) => (
                      <span key={lang} className="px-3 py-1 rounded-xl bg-indigo-500/15 text-indigo-300 font-semibold text-xs border border-indigo-500/20">
                        {lang}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">None detected</p>
                  )}
                </div>
              </div>

              {/* Frameworks */}
              <div className="p-6 rounded-2xl bg-card/60 backdrop-blur-xl border border-border/40 space-y-4">
                <div className="flex items-center gap-3">
                  <Cpu className="w-5 h-5 text-purple-400" />
                  <h3 className="font-bold text-base">Frameworks & Libraries</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.skills_breakdown?.frameworks?.length > 0 ? (
                    data.skills_breakdown.frameworks.map((fw: string) => (
                      <span key={fw} className="px-3 py-1 rounded-xl bg-purple-500/15 text-purple-300 font-semibold text-xs border border-purple-500/20">
                        {fw}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">None detected</p>
                  )}
                </div>
              </div>

              {/* Cloud Services */}
              <div className="p-6 rounded-2xl bg-card/60 backdrop-blur-xl border border-border/40 space-y-4">
                <div className="flex items-center gap-3">
                  <Cloud className="w-5 h-5 text-sky-400" />
                  <h3 className="font-bold text-base">Cloud & DevOps</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.skills_breakdown?.cloud_services?.length > 0 ? (
                    data.skills_breakdown.cloud_services.map((cloud: string) => (
                      <span key={cloud} className="px-3 py-1 rounded-xl bg-sky-500/15 text-sky-300 font-semibold text-xs border border-sky-500/20">
                        {cloud}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">None detected</p>
                  )}
                </div>
              </div>

              {/* Databases */}
              <div className="p-6 rounded-2xl bg-card/60 backdrop-blur-xl border border-border/40 space-y-4">
                <div className="flex items-center gap-3">
                  <Database className="w-5 h-5 text-emerald-400" />
                  <h3 className="font-bold text-base">Databases & Vector Stores</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.skills_breakdown?.databases?.length > 0 ? (
                    data.skills_breakdown.databases.map((db: string) => (
                      <span key={db} className="px-3 py-1 rounded-xl bg-emerald-500/15 text-emerald-300 font-semibold text-xs border border-emerald-500/20">
                        {db}
                      </span>
                    ))
                  ) : (
                    <p className="text-xs text-muted-foreground">None detected</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
