"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ChatSession, Message } from "@/types";
import { chatApi } from "@/lib/api";
import { parseSSELine } from "@/lib/utils";

interface SourceChunk {
  text: string;
  source: string;
  section: string;
  doc_name: string;
  doc_type: string;
  score: number;
  chunk_index: number;
}

interface ChatState {
  sessions: ChatSession[];
  currentSessionId: string | null;
  messages: Message[];
  isLoading: boolean;
  isStreaming: boolean;
  streamingContent: string;
  streamingSources: SourceChunk[];

  // Draft persistence per session
  drafts: Record<string, string>;

  // Search / sort state
  searchQuery: string;
  sortBy: "updated" | "created" | "alpha" | "messages";
  showArchived: boolean;

  // Abort controller for stop generation
  abortController: AbortController | null;

  fetchSessions: () => Promise<void>;
  createSession: (title?: string) => Promise<ChatSession>;
  selectSession: (id: string) => Promise<void>;
  deleteSession: (id: string) => Promise<void>;
  updateSession: (id: string, updates: Partial<Pick<ChatSession, "title" | "is_pinned" | "is_archived" | "is_favorite">>) => Promise<void>;
  duplicateSession: (id: string) => Promise<ChatSession>;
  sendMessage: (content: string) => Promise<void>;
  stopStreaming: () => void;
  regenerateLastMessage: () => Promise<void>;
  setCurrentSession: (id: string | null) => void;

  // Draft management
  saveDraft: (sessionId: string, text: string) => void;
  getDraft: (sessionId: string) => string;
  clearDraft: (sessionId: string) => void;

  // UI state
  setSearchQuery: (q: string) => void;
  setSortBy: (sort: "updated" | "created" | "alpha" | "messages") => void;
  setShowArchived: (show: boolean) => void;

  // Computed (getters)
  getFilteredSessions: () => ChatSession[];
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      sessions: [],
      currentSessionId: null,
      messages: [],
      isLoading: false,
      isStreaming: false,
      streamingContent: "",
      streamingSources: [],
      drafts: {},
      searchQuery: "",
      sortBy: "updated",
      showArchived: false,
      abortController: null,

      fetchSessions: async () => {
        const { searchQuery, sortBy, showArchived } = get();
        const params = new URLSearchParams();
        if (searchQuery) params.set("search", searchQuery);
        if (sortBy) params.set("sort", sortBy);
        if (showArchived) params.set("include_archived", "true");
        const res = await chatApi.listSessions(params);
        set({ sessions: res.data });
      },

      createSession: async (title) => {
        const res = await chatApi.createSession(title);
        const session: ChatSession = res.data;
        set((s) => ({ sessions: [session, ...s.sessions], currentSessionId: session.id, messages: [] }));
        return session;
      },

      selectSession: async (id) => {
        // Save current draft before switching
        const { currentSessionId } = get();
        set({ isLoading: true, currentSessionId: id });
        try {
          const res = await chatApi.getMessages(id);
          set({ messages: res.data, streamingContent: "", streamingSources: [] });
        } finally {
          set({ isLoading: false });
        }
      },

      deleteSession: async (id) => {
        await chatApi.delete(id);
        const { currentSessionId, sessions } = get();
        const newSessions = sessions.filter((s) => s.id !== id);
        set({
          sessions: newSessions,
          currentSessionId: currentSessionId === id ? (newSessions[0]?.id || null) : currentSessionId,
          messages: currentSessionId === id ? [] : get().messages,
        });
      },

      updateSession: async (id, updates) => {
        await chatApi.updateSession(id, updates);
        set((s) => ({
          sessions: s.sessions.map((sess) =>
            sess.id === id ? { ...sess, ...updates } : sess
          ),
        }));
      },

      duplicateSession: async (id) => {
        const res = await chatApi.duplicate(id);
        const session: ChatSession = res.data;
        set((s) => ({ sessions: [session, ...s.sessions] }));
        return session;
      },

      sendMessage: async (content) => {
        const { currentSessionId } = get();
        if (!currentSessionId) return;

        // Abort any previous stream
        get().stopStreaming();
        const abortController = new AbortController();
        set({ abortController });

        // Optimistically add user message
        const userMsg: Message = {
          id: `temp-${Date.now()}`,
          session_id: currentSessionId,
          role: "user",
          content,
          tokens_used: 0,
          latency_ms: null,
          created_at: new Date().toISOString(),
        };
        set((s) => ({
          messages: [...s.messages, userMsg],
          isStreaming: true,
          streamingContent: "",
          streamingSources: [],
        }));

        try {
          const response = await chatApi.sendMessage(currentSessionId, content, abortController.signal);
          const reader = response.body?.getReader();
          if (!reader) throw new Error("No response body");

          const decoder = new TextDecoder();
          let buffer = "";
          let fullContent = "";
          let sources: SourceChunk[] = [];

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const event = parseSSELine(line);
              if (!event) continue;

              if (event.type === "title_updated" && event.title && event.session_id) {
                set((s) => ({
                  sessions: s.sessions.map((sess) =>
                    sess.id === event.session_id ? { ...sess, title: event.title as string, updated_at: new Date().toISOString() } : sess
                  ),
                }));
              } else if (event.type === "sources" && event.chunks) {
                sources = event.chunks as SourceChunk[];
                set({ streamingSources: sources });
              } else if (event.type === "token" && event.data) {
                fullContent += event.data as string;
                set({ streamingContent: fullContent });
              } else if (event.type === "done") {
                const assistantMsg: Message = {
                  id: `temp-assistant-${Date.now()}`,
                  session_id: currentSessionId,
                  role: "assistant",
                  content: fullContent,
                  tokens_used: 0,
                  latency_ms: (event.latency_ms as number) || null,
                  retrieved_chunks: sources,
                  created_at: new Date().toISOString(),
                };
                set((s) => ({ messages: [...s.messages, assistantMsg] }));
              }
            }
          }
        } catch (err: unknown) {
          if ((err as Error)?.name === "AbortError") {
            // Stream aborted intentionally — leave partial content as-is
          } else {
            throw err;
          }
        } finally {
          set({ isStreaming: false, streamingContent: "", abortController: null });
          // Refresh session list to update title and message count
          get().fetchSessions();
        }
      },

      stopStreaming: () => {
        const { abortController } = get();
        if (abortController) {
          abortController.abort();
          set({ isStreaming: false, streamingContent: "", abortController: null });
        }
      },

      regenerateLastMessage: async () => {
        const { currentSessionId, messages } = get();
        if (!currentSessionId || get().isStreaming) return;

        // Remove last assistant message from local state
        const newMessages = [...messages];
        for (let i = newMessages.length - 1; i >= 0; i--) {
          if (newMessages[i].role === "assistant") {
            newMessages.splice(i, 1);
            break;
          }
        }

        const abortController = new AbortController();
        set({ messages: newMessages, isStreaming: true, streamingContent: "", streamingSources: [], abortController });

        try {
          const response = await chatApi.regenerate(currentSessionId, abortController.signal);
          const reader = response.body?.getReader();
          if (!reader) throw new Error("No response body");

          const decoder = new TextDecoder();
          let buffer = "";
          let fullContent = "";
          let sources: SourceChunk[] = [];

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const event = parseSSELine(line);
              if (!event) continue;
              if (event.type === "sources" && event.chunks) {
                sources = event.chunks as SourceChunk[];
                set({ streamingSources: sources });
              } else if (event.type === "token" && event.data) {
                fullContent += event.data as string;
                set({ streamingContent: fullContent });
              } else if (event.type === "done") {
                const assistantMsg: Message = {
                  id: `regen-${Date.now()}`,
                  session_id: currentSessionId,
                  role: "assistant",
                  content: fullContent,
                  tokens_used: 0,
                  latency_ms: (event.latency_ms as number) || null,
                  retrieved_chunks: sources,
                  created_at: new Date().toISOString(),
                };
                set((s) => ({ messages: [...s.messages, assistantMsg] }));
              }
            }
          }
        } catch (err: unknown) {
          if ((err as Error)?.name !== "AbortError") throw err;
        } finally {
          set({ isStreaming: false, streamingContent: "", abortController: null });
        }
      },

      setCurrentSession: (id) => set({ currentSessionId: id }),

      // Draft management
      saveDraft: (sessionId, text) => {
        set((s) => ({ drafts: { ...s.drafts, [sessionId]: text } }));
      },
      getDraft: (sessionId) => get().drafts[sessionId] || "",
      clearDraft: (sessionId) => {
        set((s) => {
          const drafts = { ...s.drafts };
          delete drafts[sessionId];
          return { drafts };
        });
      },

      // UI state
      setSearchQuery: (q) => set({ searchQuery: q }),
      setSortBy: (sort) => set({ sortBy: sort }),
      setShowArchived: (show) => set({ showArchived: show }),

      getFilteredSessions: () => {
        const { sessions, searchQuery, showArchived } = get();
        let filtered = sessions;
        if (!showArchived) filtered = filtered.filter((s) => !s.is_archived);
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          filtered = filtered.filter((s) => s.title.toLowerCase().includes(q));
        }
        return filtered;
      },
    }),
    {
      name: "chat-store",
      // Only persist drafts and UI preferences, not session data
      partialize: (state) => ({
        drafts: state.drafts,
        sortBy: state.sortBy,
        showArchived: state.showArchived,
      }),
    }
  )
);
