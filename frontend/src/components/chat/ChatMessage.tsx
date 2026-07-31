"use client";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import {
  Copy, Check, Bot, User, ChevronDown, FileText, ThumbsUp, ThumbsDown,
  ExternalLink, Bug, Code, Cpu, Database, Layers, ShieldCheck, Activity
} from "lucide-react";
import { useState } from "react";
import { Message, RetrievedChunk } from "@/types";
import { cn, copyToClipboard } from "@/lib/utils";
import { MermaidDiagram } from "./MermaidDiagram";

interface ChatMessageProps {
  message: Message;
  isStreaming?: boolean;
  devMode?: boolean;
}

export function ChatMessage({ message, isStreaming, devMode = false }: ChatMessageProps) {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [feedback, setFeedback] = useState<"up" | "down" | null>(null);

  const sources = (message.retrieved_chunks || []) as RetrievedChunk[];
  const hasSources = sources.length > 0;

  const handleCopy = async () => {
    await copyToClipboard(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className={cn("flex gap-3 group", isUser ? "justify-end" : "justify-start")}
    >
      {/* Avatar — assistant only */}
      {!isUser && (
        <div className="w-8 h-8 rounded-xl bg-gradient-brand flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
          <Bot className="w-4 h-4 text-white" />
        </div>
      )}

      {/* Message bubble */}
      <div className={cn("max-w-[85%] flex flex-col gap-1", isUser && "items-end")}>
        <div
          className={cn(
            "px-4 py-3 rounded-2xl text-sm leading-relaxed",
            isUser
              ? "bg-gradient-brand text-white rounded-tr-sm"
              : "glass-card border border-border/60 rounded-tl-sm text-foreground shadow-sm"
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <div className="prose prose-sm max-w-none prose-invert">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  code({ node, className, children, ref, ...props }: any) {
                    const match = /language-(\w+)/.exec(className || "");
                    const isInline = !match;
                    const lang = match?.[1] || "";

                    if (lang === "mermaid") {
                      return <MermaidDiagram chart={String(children).replace(/\n$/, "")} />;
                    }

                    return isInline ? (
                      <code className="px-1.5 py-0.5 bg-primary/20 text-primary rounded text-[13px] font-mono" {...props}>
                        {children}
                      </code>
                    ) : (
                      <div className="relative group/code my-3">
                        <div className="flex items-center justify-between px-4 py-2 bg-black/40 rounded-t-xl border-b border-white/10">
                          <span className="text-xs text-muted-foreground font-mono">{lang}</span>
                          <CopyCodeButton code={String(children)} />
                        </div>
                        <SyntaxHighlighter
                          style={oneDark as any}
                          language={lang}
                          PreTag="div"
                          customStyle={{
                            margin: 0,
                            borderRadius: "0 0 12px 12px",
                            background: "rgba(0,0,0,0.4)",
                            fontSize: "13px",
                          }}
                        >
                          {String(children).replace(/\n$/, "")}
                        </SyntaxHighlighter>
                      </div>
                    );
                  },
                  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                  ul: ({ children }) => <ul className="list-disc list-inside space-y-1 mb-2">{children}</ul>,
                  ol: ({ children }) => <ol className="list-decimal list-inside space-y-1 mb-2">{children}</ol>,
                  li: ({ children }) => <li className="text-sm">{children}</li>,
                  h1: ({ children }) => <h1 className="text-base font-bold mb-2">{children}</h1>,
                  h2: ({ children }) => <h2 className="text-sm font-semibold mb-1.5">{children}</h2>,
                  h3: ({ children }) => <h3 className="text-sm font-medium mb-1">{children}</h3>,
                  blockquote: ({ children }) => (
                    <blockquote className="border-l-2 border-primary/40 pl-3 italic text-muted-foreground my-2">{children}</blockquote>
                  ),
                  table: ({ children }) => (
                    <div className="overflow-x-auto my-2">
                      <table className="w-full text-xs border-collapse">{children}</table>
                    </div>
                  ),
                  th: ({ children }) => <th className="border border-border px-2 py-1 bg-muted font-medium text-left">{children}</th>,
                  td: ({ children }) => <td className="border border-border px-2 py-1">{children}</td>,
                  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                  a: ({ href, children }) => (
                    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline inline-flex items-center gap-0.5">
                      {children}<ExternalLink className="w-3 h-3" />
                    </a>
                  ),
                }}
              >
                {message.content}
              </ReactMarkdown>
              {isStreaming && (
                <span className="inline-block w-0.5 h-4 bg-primary ml-0.5 animate-typing-blink" />
              )}
            </div>
          )}
        </div>

        {/* Meta info row */}
        <div className={cn("flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity px-1", isUser && "flex-row-reverse")}>
          {!isUser && (
            <>
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
              >
                {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                {copied ? "Copied" : "Copy"}
              </button>

              <button
                onClick={() => setFeedback(feedback === "up" ? null : "up")}
                className={cn("text-[11px] transition-colors flex items-center gap-0.5", feedback === "up" ? "text-green-400" : "text-muted-foreground hover:text-green-400")}
              >
                <ThumbsUp className="w-3 h-3" />
              </button>
              <button
                onClick={() => setFeedback(feedback === "down" ? null : "down")}
                className={cn("text-[11px] transition-colors flex items-center gap-0.5", feedback === "down" ? "text-destructive" : "text-muted-foreground hover:text-destructive")}
              >
                <ThumbsDown className="w-3 h-3" />
              </button>

              {/* Dev mode debug toggle */}
              <button
                onClick={() => setShowDebug(!showDebug)}
                className={cn(
                  "flex items-center gap-1 text-[11px] transition-colors",
                  showDebug ? "text-yellow-400 font-semibold" : "text-muted-foreground hover:text-yellow-400"
                )}
                title="RAG Debug Panel"
              >
                <Bug className="w-3 h-3" /> Debug
              </button>
            </>
          )}

          {message.latency_ms && (
            <span className="text-[11px] text-muted-foreground">{Math.round(message.latency_ms)}ms</span>
          )}

          {/* Sources toggle */}
          {hasSources && !isUser && (
            <button
              onClick={() => setShowSources(!showSources)}
              className="flex items-center gap-1 text-[11px] text-primary/70 hover:text-primary transition-colors"
            >
              <FileText className="w-3 h-3" />
              {sources.length} source{sources.length > 1 ? "s" : ""}
              <ChevronDown className={cn("w-3 h-3 transition-transform", showSources && "rotate-180")} />
            </button>
          )}
        </div>

        {/* Source citations panel */}
        <AnimatePresence>
          {showSources && hasSources && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="w-full overflow-hidden"
            >
              <div className="glass-card border border-border/40 rounded-xl p-3 space-y-2 mt-1">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                  Retrieved Sources
                </p>
                {sources.map((chunk, i) => (
                  <div key={i} className="flex gap-2 p-2 rounded-lg bg-secondary/30 border border-border/30">
                    <div className="flex-shrink-0 mt-0.5">
                      <div className="w-5 h-5 rounded bg-primary/10 flex items-center justify-center">
                        <FileText className="w-3 h-3 text-primary" />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-medium text-foreground truncate">{chunk.doc_name || chunk.source}</span>
                        {chunk.section && chunk.section !== "General" && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-primary/10 text-primary rounded">{chunk.section}</span>
                        )}
                        <span className="text-[10px] text-muted-foreground ml-auto">
                          {Math.round((chunk.score || 0) * 100)}% match
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                        {chunk.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* RAG Debug Panel (Developer Mode) */}
        <AnimatePresence>
          {showDebug && !isUser && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="w-full overflow-hidden"
            >
              <div className="glass-card border border-yellow-500/30 rounded-xl p-3 space-y-3 mt-1 text-xs">
                <div className="flex items-center justify-between border-b border-border/40 pb-2">
                  <span className="font-bold text-yellow-400 flex items-center gap-1.5">
                    <Bug className="w-3.5 h-3.5" /> RAG Retrieval & Inference Debug Info
                  </span>
                  <span className="text-[10px] text-muted-foreground font-mono">ID: {message.id}</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px]">
                  <div className="p-2 rounded bg-secondary/30 border border-border/30">
                    <span className="text-muted-foreground block text-[10px]">Latency</span>
                    <span className="text-foreground font-bold">{message.latency_ms ? `${Math.round(message.latency_ms)}ms` : "N/A"}</span>
                  </div>
                  <div className="p-2 rounded bg-secondary/30 border border-border/30">
                    <span className="text-muted-foreground block text-[10px]">LLM Provider</span>
                    <span className="text-foreground font-bold">Groq Llama-3</span>
                  </div>
                  <div className="p-2 rounded bg-secondary/30 border border-border/30">
                    <span className="text-muted-foreground block text-[10px]">Vector Store</span>
                    <span className="text-emerald-400 font-bold">ChromaDB</span>
                  </div>
                  <div className="p-2 rounded bg-secondary/30 border border-border/30">
                    <span className="text-muted-foreground block text-[10px]">Retrieval Type</span>
                    <span className="text-purple-400 font-bold">Dense + BM25</span>
                  </div>
                </div>

                {/* Retrived Chunks Detail */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                    Candidate Chunks ({sources.length})
                  </p>
                  {sources.map((c, i) => (
                    <div key={i} className="p-2 rounded bg-black/40 font-mono text-[10px] space-y-1">
                      <div className="flex justify-between text-muted-foreground">
                        <span className="text-primary font-semibold">[{i + 1}] {c.doc_name || c.source}</span>
                        <span>Score: {(c.score || 0).toFixed(4)}</span>
                      </div>
                      <p className="text-muted-foreground/90 line-clamp-2">{c.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* User avatar */}
      {isUser && (
        <div className="w-8 h-8 rounded-xl bg-secondary border border-border flex items-center justify-center flex-shrink-0 mt-1 shadow-sm">
          <User className="w-4 h-4 text-muted-foreground" />
        </div>
      )}
    </motion.div>
  );
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await copyToClipboard(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
      {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
