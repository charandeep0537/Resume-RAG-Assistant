"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, MessageSquare, Trash2, Edit3, Check, X, Brain, FileText, Zap, Target,
  Send, Mic, MicOff, ChevronRight, LogOut, Upload, BarChart3, Pin, Archive,
  Heart, Copy, MoreVertical, Search, SortAsc, RefreshCw, Square, Star,
  ChevronDown, Sparkles, Clock, Hash,
} from "lucide-react";
import { useChatStore } from "@/stores/chatStore";
import { useAuthStore } from "@/stores/authStore";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { TypingIndicator } from "@/components/chat/TypingIndicator";
import { DocumentUpload } from "@/components/upload/DocumentUpload";
import { cn, formatRelativeTime } from "@/lib/utils";
import Link from "next/link";
import toast from "react-hot-toast";

export default function ChatPage() {
  const {
    sessions, currentSessionId, messages, isStreaming, streamingContent, streamingSources,
    fetchSessions, createSession, selectSession, deleteSession, updateSession, duplicateSession,
    sendMessage, stopStreaming, regenerateLastMessage, getDraft, saveDraft, clearDraft,
    searchQuery, setSearchQuery, sortBy, setSortBy, showArchived, setShowArchived,
    getFilteredSessions,
  } = useChatStore();
  const { user, logout } = useAuthStore();

  const [input, setInput] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeContextMenu, setActiveContextMenu] = useState<string | null>(null);
  const [showSortMenu, setShowSortMenu] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<any>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Load sessions on mount
  useEffect(() => { fetchSessions(); }, []);

  // Reload sessions when search/sort changes
  useEffect(() => { fetchSessions(); }, [searchQuery, sortBy, showArchived]);

  // Auto-scroll to newest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + "px";
    }
  }, [input]);

  // Restore draft when session changes
  useEffect(() => {
    if (currentSessionId) {
      const draft = getDraft(currentSessionId);
      setInput(draft);
    } else {
      setInput("");
    }
    // Auto-focus input after session switch
    setTimeout(() => textareaRef.current?.focus(), 100);
  }, [currentSessionId]);

  // Save draft whenever input changes
  useEffect(() => {
    if (currentSessionId) {
      if (input) saveDraft(currentSessionId, input);
      else clearDraft(currentSessionId);
    }
  }, [input, currentSessionId]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Ctrl+K — focus search
      if (e.ctrlKey && e.key === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      // Ctrl+N — new chat
      if (e.ctrlKey && e.key === "n") {
        e.preventDefault();
        handleNewChat();
      }
      // Ctrl+Shift+U — toggle upload
      if (e.ctrlKey && e.shiftKey && e.key === "U") {
        e.preventDefault();
        setShowUpload((v) => !v);
      }
      // Escape — close menus
      if (e.key === "Escape") {
        setActiveContextMenu(null);
        setShowSortMenu(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleNewChat = async () => {
    await createSession();
    setTimeout(() => textareaRef.current?.focus(), 100);
  };

  const handleSend = useCallback(async () => {
    if (!input.trim() || isStreaming) return;
    if (!currentSessionId) {
      await createSession();
    }
    const msg = input.trim();
    setInput("");
    if (currentSessionId) clearDraft(currentSessionId);
    await sendMessage(msg);
    // Auto-focus after response
    setTimeout(() => textareaRef.current?.focus(), 100);
  }, [input, isStreaming, currentSessionId]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey) {
      e.preventDefault();
      if (!isStreaming) handleSend();
    }
    if (e.key === "Enter" && e.ctrlKey) {
      e.preventDefault();
      if (!isStreaming) handleSend();
    }
  };

  const handleRename = async (id: string) => {
    if (!editTitle.trim()) return;
    await updateSession(id, { title: editTitle.trim() });
    setEditingId(null);
    toast.success("Renamed.");
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this chat?")) return;
    await deleteSession(id);
    toast.success("Chat deleted.");
  };

  const handlePin = async (id: string, is_pinned: boolean) => {
    await updateSession(id, { is_pinned: !is_pinned });
    toast.success(is_pinned ? "Unpinned." : "Pinned.");
    setActiveContextMenu(null);
  };

  const handleFavorite = async (id: string, is_favorite: boolean) => {
    await updateSession(id, { is_favorite: !is_favorite });
    toast.success(is_favorite ? "Removed from favorites." : "Added to favorites ♥");
    setActiveContextMenu(null);
  };

  const handleArchive = async (id: string, is_archived: boolean) => {
    await updateSession(id, { is_archived: !is_archived });
    toast.success(is_archived ? "Unarchived." : "Archived.");
    setActiveContextMenu(null);
  };

  const handleDuplicate = async (id: string) => {
    const session = await duplicateSession(id);
    toast.success(`Duplicated as "${session.title}"`);
    setActiveContextMenu(null);
  };

  // Voice input
  const toggleVoice = () => {
    const win = typeof window !== "undefined" ? (window as any) : {};
    if (!win.webkitSpeechRecognition && !win.SpeechRecognition) {
      return toast.error("Speech recognition not supported in this browser.");
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.onresult = (e: any) => {
      setInput((prev) => prev + e.results[0][0].transcript);
      setIsListening(false);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  };

  const navLinks = [
    { href: "/chat", icon: MessageSquare, label: "Chat", active: true },
    { href: "/resume", icon: FileText, label: "Documents" },
    { href: "/ats", icon: Target, label: "ATS Analyzer" },
    { href: "/interview", icon: Zap, label: "Interview Prep" },
    { href: "/dashboard", icon: BarChart3, label: "Dashboard" },
  ];

  const suggestedQuestions = [
    "What are my technical skills?",
    "What projects have I built?",
    "Generate interview questions for me",
    "Analyze my resume for a Software Engineer role",
    "What certifications do I have?",
    "Create a career roadmap to become an AI Engineer",
  ];

  const sortOptions = [
    { value: "updated", label: "Last Updated", icon: Clock },
    { value: "created", label: "Created Date", icon: Clock },
    { value: "alpha", label: "Alphabetical", icon: SortAsc },
    { value: "messages", label: "Most Active", icon: Hash },
  ] as const;

  const filteredSessions = getFilteredSessions();

  // Group pinned vs regular
  const pinnedSessions = filteredSessions.filter((s) => s.is_pinned);
  const regularSessions = filteredSessions.filter((s) => !s.is_pinned);

  return (
    <div className="h-screen flex overflow-hidden bg-background">
      {/* Sidebar */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.aside
            initial={{ x: -300, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -300, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 200 }}
            className="w-72 flex flex-col border-r border-border bg-card/50 backdrop-blur-xl flex-shrink-0"
          >
            {/* Logo */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-brand flex items-center justify-center flex-shrink-0">
                  <Brain className="w-5 h-5 text-white" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-foreground">AI Resume RAG</p>
                  <p className="text-xs text-muted-foreground">Assistant</p>
                </div>
              </div>
            </div>

            {/* New chat button */}
            <div className="p-3 pb-1">
              <button
                onClick={handleNewChat}
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 transition-all text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                New Chat
                <span className="ml-auto text-[10px] text-primary/50 font-normal">Ctrl+N</span>
              </button>
            </div>

            {/* Navigation */}
            <nav className="px-3 pb-2">
              <p className="text-xs font-medium text-muted-foreground/60 uppercase tracking-wider px-1 mb-2">Navigation</p>
              {navLinks.map(({ href, icon: Icon, label, active }) => (
                <Link key={href} href={href}>
                  <div className={cn("sidebar-item", active && "active")}>
                    <Icon className="w-4 h-4" />
                    {label}
                  </div>
                </Link>
              ))}
            </nav>

            {/* Search + Sort */}
            <div className="px-3 pb-2 space-y-1.5">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input
                  ref={searchInputRef}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chats… Ctrl+K"
                  className="w-full bg-input border border-border rounded-lg pl-8 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </div>
              {/* Sort + Archive toggle */}
              <div className="flex items-center gap-1">
                <div className="relative flex-1">
                  <button
                    onClick={() => setShowSortMenu((v) => !v)}
                    className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all border border-transparent hover:border-border"
                  >
                    <SortAsc className="w-3 h-3" />
                    {sortOptions.find((o) => o.value === sortBy)?.label || "Sort"}
                    <ChevronDown className="w-3 h-3 ml-auto" />
                  </button>
                  <AnimatePresence>
                    {showSortMenu && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="absolute top-full left-0 mt-1 w-40 glass-card border border-border rounded-xl shadow-xl z-50 overflow-hidden"
                      >
                        {sortOptions.map((opt) => (
                          <button
                            key={opt.value}
                            onClick={() => { setSortBy(opt.value); setShowSortMenu(false); }}
                            className={cn(
                              "w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors",
                              sortBy === opt.value
                                ? "bg-primary/10 text-primary"
                                : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                            )}
                          >
                            <opt.icon className="w-3 h-3" />
                            {opt.label}
                          </button>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                <button
                  onClick={() => setShowArchived(!showArchived)}
                  title={showArchived ? "Hide archived" : "Show archived"}
                  className={cn(
                    "p-1.5 rounded-lg transition-all border text-xs",
                    showArchived
                      ? "bg-primary/10 border-primary/20 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                  )}
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Chat history */}
            <div className="flex-1 overflow-y-auto px-3 scrollbar-hide" onClick={() => setActiveContextMenu(null)}>
              {/* Pinned section */}
              {pinnedSessions.length > 0 && (
                <>
                  <p className="text-[10px] font-medium text-muted-foreground/50 uppercase tracking-widest px-1 mb-1 flex items-center gap-1">
                    <Pin className="w-2.5 h-2.5" /> Pinned
                  </p>
                  <AnimatePresence>
                    {pinnedSessions.map((session) => (
                      <SessionItem
                        key={session.id}
                        session={session}
                        isActive={currentSessionId === session.id}
                        isEditing={editingId === session.id}
                        editTitle={editTitle}
                        activeContextMenu={activeContextMenu}
                        onSelect={() => selectSession(session.id)}
                        onSetEditing={(id) => { setEditingId(id); setEditTitle(session.title); }}
                        onCancelEditing={() => setEditingId(null)}
                        onEditTitleChange={setEditTitle}
                        onRename={handleRename}
                        onDelete={handleDelete}
                        onPin={handlePin}
                        onFavorite={handleFavorite}
                        onArchive={handleArchive}
                        onDuplicate={handleDuplicate}
                        onContextMenu={setActiveContextMenu}
                      />
                    ))}
                  </AnimatePresence>
                </>
              )}

              {/* Regular sessions */}
              <p className="text-[10px] font-medium text-muted-foreground/50 uppercase tracking-widest px-1 mb-1 mt-2">
                Recent Chats
              </p>
              <AnimatePresence>
                {regularSessions.map((session) => (
                  <SessionItem
                    key={session.id}
                    session={session}
                    isActive={currentSessionId === session.id}
                    isEditing={editingId === session.id}
                    editTitle={editTitle}
                    activeContextMenu={activeContextMenu}
                    onSelect={() => selectSession(session.id)}
                    onSetEditing={(id) => { setEditingId(id); setEditTitle(session.title); }}
                    onCancelEditing={() => setEditingId(null)}
                    onEditTitleChange={setEditTitle}
                    onRename={handleRename}
                    onDelete={handleDelete}
                    onPin={handlePin}
                    onFavorite={handleFavorite}
                    onArchive={handleArchive}
                    onDuplicate={handleDuplicate}
                    onContextMenu={setActiveContextMenu}
                  />
                ))}
              </AnimatePresence>
              {filteredSessions.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-8">
                  {searchQuery ? "No chats match your search." : "No chats yet. Start a conversation!"}
                </p>
              )}
            </div>

            {/* User section */}
            <div className="p-3 border-t border-border">
              <div className="flex items-center gap-3 p-2 rounded-xl hover:bg-secondary/60 transition-all cursor-pointer group">
                <div className="w-8 h-8 rounded-full bg-gradient-brand flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {user?.full_name?.[0] || user?.username?.[0] || "U"}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{user?.full_name || user?.username}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
                </div>
                <button onClick={logout} className="text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100" title="Sign out">
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0" onClick={() => { setActiveContextMenu(null); setShowSortMenu(false); }}>
        {/* Header */}
        <div className="h-14 border-b border-border flex items-center px-4 gap-3 flex-shrink-0">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronRight className={cn("w-5 h-5 transition-transform", sidebarOpen && "rotate-180")} />
          </button>
          <div className="flex-1">
            <p className="text-sm font-medium text-foreground">
              {currentSessionId ? sessions.find((s) => s.id === currentSessionId)?.title || "Chat" : "AI Resume Assistant"}
            </p>
            {currentSessionId && (
              <p className="text-[10px] text-muted-foreground">
                {sessions.find((s) => s.id === currentSessionId)?.message_count || 0} messages
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Regenerate button */}
            {messages.length > 0 && !isStreaming && (
              <button
                onClick={regenerateLastMessage}
                title="Regenerate last response"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-muted-foreground hover:text-foreground hover:bg-secondary/50 transition-all border border-transparent hover:border-border"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Regen
              </button>
            )}
            {/* Upload button */}
            <button
              onClick={() => setShowUpload(!showUpload)}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all",
                showUpload ? "bg-primary text-white" : "bg-secondary text-muted-foreground hover:text-foreground"
              )}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Doc
              <span className="text-[10px] opacity-60">Ctrl+⇧+U</span>
            </button>
          </div>
        </div>

        {/* Upload area */}
        <AnimatePresence>
          {showUpload && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-b border-border overflow-hidden"
            >
              <div className="p-4">
                <DocumentUpload onSuccess={() => { setShowUpload(false); toast.success("Document indexed successfully!"); }} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-6">
          {messages.length === 0 && !isStreaming && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center justify-center h-full text-center"
            >
              <div className="w-20 h-20 rounded-3xl bg-gradient-brand flex items-center justify-center mb-6 glow">
                <Brain className="w-10 h-10 text-white" />
              </div>
              <h2 className="text-2xl font-bold gradient-text mb-2">How can I help you today?</h2>
              <p className="text-muted-foreground text-sm mb-8 max-w-md">
                Ask me anything about your resume, projects, skills, or interview preparation.
                Upload your documents to get started.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-2xl">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    onClick={() => { setInput(q); textareaRef.current?.focus(); }}
                    className="text-left px-4 py-3 glass-card rounded-xl text-sm text-muted-foreground hover:text-foreground transition-all group border"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-primary/50 group-hover:bg-primary transition-colors flex-shrink-0" />
                      {q}
                    </div>
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground/40 mt-6">
                Shortcuts: Ctrl+K (search) • Ctrl+N (new chat) • Ctrl+⇧+U (upload)
              </p>
            </motion.div>
          )}

          <AnimatePresence initial={false}>
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
          </AnimatePresence>

          {isStreaming && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {streamingContent ? (
                <ChatMessage
                  message={{
                    id: "streaming",
                    session_id: currentSessionId || "",
                    role: "assistant",
                    content: streamingContent,
                    tokens_used: 0,
                    latency_ms: null,
                    retrieved_chunks: streamingSources,
                    created_at: new Date().toISOString(),
                  }}
                  isStreaming
                />
              ) : (
                <TypingIndicator />
              )}
            </motion.div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="border-t border-border p-4">
          <div className="max-w-4xl mx-auto">
            <div className="glass-card rounded-2xl border border-border/80 focus-within:border-primary/50 transition-all">
              <div className="flex items-end gap-2 p-3">
                <textarea
                  ref={textareaRef}
                  id="chat-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Ask about your resume, projects, skills…"
                  rows={1}
                  disabled={false}
                  className="flex-1 bg-transparent resize-none text-sm text-foreground placeholder:text-muted-foreground focus:outline-none py-1 max-h-48"
                  style={{ scrollbarWidth: "none" }}
                />
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  {/* Voice input */}
                  <button
                    onClick={toggleVoice}
                    className={cn(
                      "p-2 rounded-xl transition-all",
                      isListening ? "bg-destructive text-white animate-pulse" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                    )}
                    title="Voice input"
                  >
                    {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>

                  {/* Stop / Send button */}
                  {isStreaming ? (
                    <button
                      onClick={stopStreaming}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive hover:bg-destructive/20 transition-all text-xs font-medium"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      Stop
                    </button>
                  ) : (
                    <button
                      onClick={handleSend}
                      disabled={!input.trim() || isStreaming}
                      className={cn(
                        "p-2.5 rounded-xl transition-all",
                        input.trim() && !isStreaming
                          ? "bg-gradient-brand text-white hover:opacity-90"
                          : "bg-secondary text-muted-foreground cursor-not-allowed"
                      )}
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
            <p className="text-center text-xs text-muted-foreground/50 mt-2">
              AI answers are grounded in your uploaded documents • Enter to send • Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Session item component
// ---------------------------------------------------------------------------
interface SessionItemProps {
  session: any;
  isActive: boolean;
  isEditing: boolean;
  editTitle: string;
  activeContextMenu: string | null;
  onSelect: () => void;
  onSetEditing: (id: string) => void;
  onCancelEditing: () => void;
  onEditTitleChange: (t: string) => void;
  onRename: (id: string) => void;
  onDelete: (id: string) => void;
  onPin: (id: string, current: boolean) => void;
  onFavorite: (id: string, current: boolean) => void;
  onArchive: (id: string, current: boolean) => void;
  onDuplicate: (id: string) => void;
  onContextMenu: (id: string | null) => void;
}

function SessionItem({
  session, isActive, isEditing, editTitle, activeContextMenu,
  onSelect, onSetEditing, onCancelEditing, onEditTitleChange, onRename,
  onDelete, onPin, onFavorite, onArchive, onDuplicate, onContextMenu,
}: SessionItemProps) {
  const showMenu = activeContextMenu === session.id;

  return (
    <motion.div
      key={session.id}
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -10 }}
      className="relative"
    >
      <div
        className={cn(
          "group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-200 mb-1",
          isActive ? "bg-primary/10 border border-primary/20" : "hover:bg-secondary/60",
          session.is_archived && "opacity-60"
        )}
        onClick={onSelect}
      >
        {isEditing ? (
          <div className="flex-1 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            <input
              value={editTitle}
              onChange={(e) => onEditTitleChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onRename(session.id);
                if (e.key === "Escape") onCancelEditing();
              }}
              className="flex-1 bg-input border border-border rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
              autoFocus
            />
            <button onClick={() => onRename(session.id)} className="text-primary hover:text-primary/80">
              <Check className="w-3.5 h-3.5" />
            </button>
            <button onClick={onCancelEditing} className="text-muted-foreground hover:text-foreground">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1 flex-shrink-0">
              {session.is_favorite && <Heart className="w-3 h-3 text-rose-400 fill-current" />}
              {session.is_pinned && !session.is_favorite && <Pin className="w-3 h-3 text-primary" />}
              {!session.is_pinned && !session.is_favorite && <MessageSquare className="w-3.5 h-3.5 text-muted-foreground" />}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-foreground truncate">{session.title}</p>
              <div className="flex items-center gap-2">
                <p className="text-[10px] text-muted-foreground">{formatRelativeTime(session.updated_at)}</p>
                {session.message_count > 0 && (
                  <p className="text-[10px] text-muted-foreground/60">{session.message_count} msgs</p>
                )}
              </div>
            </div>
            {/* Context menu trigger */}
            <button
              onClick={(e) => { e.stopPropagation(); onContextMenu(showMenu ? null : session.id); }}
              className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground p-1 rounded transition-all"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Context menu */}
      <AnimatePresence>
        {showMenu && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            className="absolute right-0 top-full mt-1 w-44 glass-card border border-border rounded-xl shadow-2xl z-50 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {[
              {
                icon: Edit3, label: "Rename", action: () => { onSetEditing(session.id); onContextMenu(null); },
              },
              {
                icon: Pin, label: session.is_pinned ? "Unpin" : "Pin", action: () => onPin(session.id, session.is_pinned),
              },
              {
                icon: Heart, label: session.is_favorite ? "Unfavorite" : "Favorite", action: () => onFavorite(session.id, session.is_favorite),
              },
              {
                icon: Copy, label: "Duplicate", action: () => onDuplicate(session.id),
              },
              {
                icon: Archive, label: session.is_archived ? "Unarchive" : "Archive", action: () => onArchive(session.id, session.is_archived),
              },
              {
                icon: Trash2, label: "Delete", action: () => { onContextMenu(null); onDelete(session.id); }, danger: true,
              },
            ].map(({ icon: Icon, label, action, danger }) => (
              <button
                key={label}
                onClick={action}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors",
                  danger
                    ? "text-destructive hover:bg-destructive/10"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
