"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import {
  FileText, Trash2, RefreshCw, Layers, ShieldCheck, Search, Edit3, Eye,
  Upload, Check, X, Sparkles, Filter, AlertCircle, FileSearch, ArrowRight
} from "lucide-react";
import { documentsApi } from "@/lib/api";
import { Document, DocumentSearchResult } from "@/types";
import { cn, formatFileSize, formatRelativeTime, getDocTypeIcon, getDocTypeLabel } from "@/lib/utils";
import { toast } from "react-hot-toast";
import { motion, AnimatePresence } from "framer-motion";
import { DocumentUpload } from "@/components/upload/DocumentUpload";

const DOC_TYPES = ["all", "resume", "project", "certificate", "experience", "other"];

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [showUpload, setShowUpload] = useState(false);

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<DocumentSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  // Preview state
  const [previewDoc, setPreviewDoc] = useState<{ id: string; name: string; preview: string; truncated: boolean } | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);

  // Re-indexing state
  const [reindexingId, setReindexingId] = useState<string | null>(null);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const res = await documentsApi.list(activeTab === "all" ? undefined : activeTab);
      setDocuments(res.data);
    } catch (err) {
      toast.error("Failed to load documents.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [activeTab]);

  const handleDelete = async (docId: string) => {
    if (!confirm("Are you sure you want to delete this document? It will be removed from your vector index.")) return;
    try {
      await documentsApi.delete(docId);
      toast.success("Document deleted.");
      fetchDocuments();
    } catch (err) {
      toast.error("Failed to delete document.");
    }
  };

  const handleRename = async (docId: string) => {
    if (!editName.trim()) return;
    try {
      await documentsApi.update(docId, { name: editName.trim() });
      toast.success("Document renamed.");
      setEditingId(null);
      fetchDocuments();
    } catch (err) {
      toast.error("Failed to rename document.");
    }
  };

  const handleReindex = async (docId: string) => {
    setReindexingId(docId);
    try {
      const res = await documentsApi.reindex(docId);
      toast.success(`Re-indexed successfully! ${res.data.chunk_count} chunks created.`);
      fetchDocuments();
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Re-indexing failed.");
    } finally {
      setReindexingId(null);
    }
  };

  const handlePreview = async (doc: Document) => {
    setIsPreviewLoading(true);
    try {
      const res = await documentsApi.preview(doc.id, 3000);
      setPreviewDoc(res.data);
    } catch (err) {
      toast.error("Failed to fetch preview.");
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    setIsSearching(true);
    try {
      const res = await documentsApi.search(searchQuery.trim(), activeTab === "all" ? undefined : activeTab);
      setSearchResults(res.data);
    } catch (err) {
      toast.error("Search failed.");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar />
      <main className="flex-1 p-8 space-y-8 overflow-y-auto max-w-6xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-neutral-200 to-neutral-400">
              Document Library & Knowledge Base
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Manage, search, preview, and re-index uploaded resumes, project files, and certificates.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowUpload(!showUpload)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-brand text-white text-xs font-semibold hover:opacity-90 transition-all glow"
            >
              <Upload className="w-4 h-4" />
              Upload Document
            </button>
            <button
              onClick={fetchDocuments}
              className="p-2.5 rounded-xl bg-card border border-border/60 hover:bg-muted/40 transition-colors"
              title="Refresh"
            >
              <RefreshCw className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Upload Modal Drawer */}
        <AnimatePresence>
          {showUpload && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="glass-card rounded-2xl border border-border/60 p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Upload className="w-4 h-4 text-primary" /> Upload New File
                </h3>
                <button onClick={() => setShowUpload(false)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <DocumentUpload onSuccess={() => { setShowUpload(false); fetchDocuments(); }} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Search & Tabs */}
        <div className="space-y-4">
          {/* Semantic Search Bar */}
          <form onSubmit={handleSearch} className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (!e.target.value.trim()) setSearchResults([]);
              }}
              placeholder="Semantic search across all uploaded document contents..."
              className="w-full bg-card border border-border/60 rounded-xl pl-10 pr-24 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <button
              type="submit"
              disabled={isSearching || !searchQuery.trim()}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-primary/20 text-primary text-xs font-medium hover:bg-primary/30 transition-colors disabled:opacity-50"
            >
              {isSearching ? "Searching..." : "Search"}
            </button>
          </form>

          {/* Search Results Display */}
          {searchResults.length > 0 && (
            <div className="glass-card rounded-2xl border border-border/60 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <FileSearch className="w-3.5 h-3.5" /> Semantic Search Results ({searchResults.length})
                </h3>
                <button onClick={() => { setSearchQuery(""); setSearchResults([]); }} className="text-xs text-muted-foreground hover:text-foreground">
                  Clear
                </button>
              </div>
              <div className="space-y-2">
                {searchResults.map((res, i) => (
                  <div key={i} className="p-3 rounded-xl bg-secondary/30 border border-border/40 space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-foreground">{res.document_name}</span>
                      <span className="text-[10px] text-muted-foreground">{Math.round(res.score * 100)}% match</span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{res.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Doc type Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {DOC_TYPES.map((type) => (
              <button
                key={type}
                onClick={() => setActiveTab(type)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-medium capitalize transition-all border flex items-center gap-1.5 flex-shrink-0",
                  activeTab === type
                    ? "bg-primary/15 border-primary/30 text-primary"
                    : "bg-card border-border/50 text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                )}
              >
                <span>{getDocTypeIcon(type)}</span>
                {type === "all" ? "All Documents" : getDocTypeLabel(type)}
              </button>
            ))}
          </div>
        </div>

        {/* Documents Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-card/40 border border-border/40 animate-pulse" />
            ))}
          </div>
        ) : documents.length === 0 ? (
          <div className="p-12 rounded-3xl bg-card/40 border border-border/40 text-center space-y-3">
            <FileText className="w-10 h-10 text-muted-foreground mx-auto" />
            <h3 className="font-bold text-base">No Documents Found</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              {activeTab === "all"
                ? "Upload your resume in PDF, DOCX, or TXT format to populate your RAG knowledge base."
                : `No documents categorized as '${activeTab}' yet.`}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {documents.map((doc) => (
              <motion.div
                key={doc.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-5 rounded-2xl glass-card border border-border/60 hover:border-primary/40 transition-all space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  {/* Top bar */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-primary font-semibold text-[11px] uppercase tracking-wider flex items-center gap-1">
                      <span>{getDocTypeIcon(doc.doc_type)}</span>
                      {getDocTypeLabel(doc.doc_type)}
                    </span>
                    <span className="text-[11px] text-muted-foreground font-mono">
                      {formatFileSize(doc.file_size)}
                    </span>
                  </div>

                  {/* Name (editable) */}
                  {editingId === doc.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 bg-input border border-border rounded-lg px-2 py-1 text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-primary"
                        autoFocus
                      />
                      <button onClick={() => handleRename(doc.id)} className="p-1 text-primary hover:bg-primary/10 rounded">
                        <Check className="w-4 h-4" />
                      </button>
                      <button onClick={() => setEditingId(null)} className="p-1 text-muted-foreground hover:bg-secondary rounded">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between group">
                      <h3 className="font-bold text-base text-foreground truncate pr-2" title={doc.name}>
                        {doc.name}
                      </h3>
                      <button
                        onClick={() => { setEditingId(doc.id); setEditName(doc.name); }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-muted-foreground hover:text-foreground transition-all"
                        title="Rename"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {/* Metadata */}
                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{doc.chunk_count} section chunks</span>
                      </span>
                      <span className="text-[10px]">{formatRelativeTime(doc.created_at)}</span>
                    </div>
                    {doc.description && (
                      <p className="text-xs text-muted-foreground/80 line-clamp-2">{doc.description}</p>
                    )}
                  </div>
                </div>

                {/* Bottom actions */}
                <div className="pt-3 border-t border-border/40 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    {/* Preview button */}
                    <button
                      onClick={() => handlePreview(doc)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors flex items-center gap-1 text-xs"
                      title="Preview extracted text"
                    >
                      <Eye className="w-3.5 h-3.5" /> Preview
                    </button>
                    {/* Re-index button */}
                    <button
                      onClick={() => handleReindex(doc.id)}
                      disabled={reindexingId === doc.id}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors flex items-center gap-1 text-xs disabled:opacity-50"
                      title="Re-run chunking and vector indexing"
                    >
                      <RefreshCw className={cn("w-3.5 h-3.5", reindexingId === doc.id && "animate-spin text-primary")} /> Re-index
                    </button>
                  </div>

                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 transition-colors"
                    title="Delete document"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </main>

      {/* Text Preview Modal */}
      <AnimatePresence>
        {previewDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl border border-border/80 w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl overflow-hidden"
            >
              <div className="p-4 border-b border-border/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" />
                  <h3 className="font-semibold text-sm text-foreground truncate">{previewDoc.name} — Extracted Text</h3>
                </div>
                <button onClick={() => setPreviewDoc(null)} className="text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto flex-1 font-mono text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed">
                {previewDoc.preview || "No text content extracted."}
              </div>
              {previewDoc.truncated && (
                <div className="p-3 bg-muted/40 border-t border-border text-[11px] text-muted-foreground text-center">
                  Preview truncated to first 3,000 characters. Full text is indexed in ChromaDB.
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
