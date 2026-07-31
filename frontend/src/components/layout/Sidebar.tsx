"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MessageSquare,
  FileText,
  BarChart3,
  Sparkles,
  Zap,
  Target,
  FileSearch,
  Bot,
  Globe,
  Code,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

const navigationItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "RAG Assistant", href: "/chat", icon: MessageSquare },
  { name: "Document Library", href: "/documents", icon: FileText },
  { name: "ATS Analyzer", href: "/ats", icon: Target },
  { name: "JD Matcher", href: "/ats/matcher", icon: FileSearch },
  { name: "Resume Improver", href: "/resume/improve", icon: Sparkles },
  { name: "AI Resume Coach", href: "/resume/coach", icon: Sparkles },
  { name: "Skill Gap Roadmap", href: "/skill-gap", icon: BarChart3 },
  { name: "Interview Prep", href: "/interview", icon: Zap },
];



export function Sidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuthStore();

  return (
    <aside className="w-64 bg-card/60 backdrop-blur-xl border-r border-border/40 flex flex-col justify-between p-4 h-screen sticky top-0 flex-shrink-0">
      <div>
        {/* Brand Header */}
        <Link href="/dashboard" className="flex items-center gap-3 px-3 py-2 mb-4">
          <div className="w-10 h-10 rounded-xl bg-gradient-brand flex items-center justify-center shadow-lg shadow-primary/20 glow">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-base bg-clip-text text-transparent bg-gradient-to-r from-white to-neutral-400">
              Resume RAG
            </h1>
            <p className="text-xs text-muted-foreground font-medium">Enterprise AI Platform</p>
          </div>
        </Link>

        {/* Navigation Items */}
        <nav className="space-y-1 max-h-[calc(100vh-180px)] overflow-y-auto pr-1 scrollbar-hide">
          {navigationItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200",
                  isActive
                    ? "bg-primary/15 text-primary shadow-sm border border-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                )}
              >
                <Icon className={cn("w-4 h-4", isActive ? "text-primary" : "text-muted-foreground")} />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* User Footer */}
      <div className="pt-3 border-t border-border/40 space-y-2">
        {user && (
          <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-secondary/30 border border-border/40">
            <div className="w-8 h-8 rounded-lg bg-gradient-brand flex items-center justify-center text-white font-bold text-xs">
              {user.username ? user.username.charAt(0).toUpperCase() : "U"}
            </div>
            <div className="flex-1 truncate">
              <p className="text-xs font-semibold truncate text-foreground">{user.full_name || user.username}</p>
              <p className="text-[10px] text-muted-foreground truncate">{user.email}</p>
            </div>
          </div>
        )}
        <button
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Log Out
        </button>
      </div>
    </aside>
  );
}
