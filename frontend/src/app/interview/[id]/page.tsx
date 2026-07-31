"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle, XCircle, ChevronRight, Trophy, Loader2, Send, ArrowLeft, Star } from "lucide-react";
import toast from "react-hot-toast";
import { interviewApi } from "@/lib/api";
import { InterviewSession, InterviewQA } from "@/types";
import { cn, getScoreColor } from "@/lib/utils";

export default function InterviewSessionPage() {
  const { id } = useParams();
  const router = useRouter();
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [questions, setQuestions] = useState<InterviewQA[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [showFeedback, setShowFeedback] = useState<InterviewQA | null>(null);

  useEffect(() => {
    const load = async () => {
      const [sessionRes, questionsRes] = await Promise.all([
        interviewApi.getSession(id as string),
        interviewApi.getQuestions(id as string),
      ]);
      setSession(sessionRes.data);
      setQuestions(questionsRes.data);
    };
    load();
  }, [id]);

  const currentQuestion = questions[currentIndex];
  const answeredCount = questions.filter((q) => q.user_answer).length;
  const progress = questions.length > 0 ? (answeredCount / questions.length) * 100 : 0;

  const submitAnswer = async () => {
    if (!answer.trim() || !currentQuestion) return;
    setIsSubmitting(true);
    try {
      const res = await interviewApi.submitAnswer(id as string, currentQuestion.id, answer);
      const updatedQA: InterviewQA = res.data;
      setQuestions((prev) => prev.map((q) => (q.id === currentQuestion.id ? updatedQA : q)));
      setShowFeedback(updatedQA);
      setAnswer("");
    } catch {
      toast.error("Failed to submit answer.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextQuestion = () => {
    setShowFeedback(null);
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  };

  const complete = async () => {
    setIsCompleting(true);
    try {
      const res = await interviewApi.complete(id as string);
      setSession(res.data);
      toast.success("Interview completed!");
    } catch {
      toast.error("Failed to complete session.");
    } finally {
      setIsCompleting(false);
    }
  };

  if (!session || questions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Completed state
  if (session.status === "completed") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="max-w-lg w-full text-center">
          <div className="w-24 h-24 rounded-full bg-gradient-brand flex items-center justify-center mx-auto mb-6 glow">
            <Trophy className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-3xl font-bold gradient-text mb-2">Interview Complete!</h1>
          <p className="text-muted-foreground mb-8">Here's how you performed</p>

          <div className="glass-card rounded-2xl border border-border/60 p-6 mb-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Overall", score: session.overall_score },
                { label: "Technical", score: session.technical_score },
                { label: "Communication", score: session.communication_score },
                { label: "Confidence", score: session.confidence_score },
              ].map(({ label, score }) => score !== null && (
                <div key={label} className="glass-card rounded-xl border border-border/40 p-4 text-center">
                  <div className={cn("text-2xl font-bold", getScoreColor(score ?? 0))}>{Math.round(score ?? 0)}</div>
                  <div className="text-xs text-muted-foreground mt-1">{label}</div>
                  <div className="flex justify-center mt-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className={cn("w-3 h-3", i < Math.round((score ?? 0) / 20) ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/20")} />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {session.ai_feedback && (
              <div className="text-left p-4 bg-primary/5 border border-primary/20 rounded-xl">
                <p className="text-xs font-medium text-primary mb-1">AI Feedback</p>
                <p className="text-sm text-muted-foreground">{session.ai_feedback}</p>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button onClick={() => router.push("/interview")} className="flex-1 py-3 rounded-xl border border-border text-sm hover:bg-secondary transition-all">
              New Session
            </button>
            <button onClick={() => router.push("/chat")} className="flex-1 py-3 rounded-xl bg-gradient-brand text-white text-sm hover:opacity-90 transition-all">
              Back to Chat
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => router.push("/interview")} className="text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="text-muted-foreground capitalize">{session.session_type} Interview • {session.difficulty}</span>
              <span className="text-muted-foreground">{answeredCount}/{questions.length}</span>
            </div>
            <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-gradient-brand rounded-full"
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.5 }}
              />
            </div>
          </div>
        </div>

        {/* Question tabs */}
        <div className="flex gap-1.5 mb-6 overflow-x-auto pb-1 scrollbar-hide">
          {questions.map((q, i) => (
            <button
              key={q.id}
              onClick={() => { setShowFeedback(null); setCurrentIndex(i); }}
              className={cn(
                "w-8 h-8 rounded-lg text-xs font-medium flex-shrink-0 transition-all border",
                i === currentIndex ? "bg-primary border-primary text-white" :
                q.user_answer ? "bg-green-400/10 border-green-400/20 text-green-400" :
                "bg-secondary border-border text-muted-foreground"
              )}
            >
              {i + 1}
            </button>
          ))}
        </div>

        {/* Question card */}
        <AnimatePresence mode="wait">
          <motion.div key={currentIndex} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <div className="glass-card rounded-2xl border border-border/60 p-6 mb-4">
              <div className="flex items-start gap-3 mb-4">
                <span className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-xs font-bold text-primary flex-shrink-0">
                  {currentIndex + 1}
                </span>
                <p className="text-base text-foreground leading-relaxed">{currentQuestion?.question}</p>
              </div>

              {!showFeedback && !currentQuestion?.user_answer && (
                <div className="space-y-3">
                  <textarea
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Type your answer here... Be specific and use examples."
                    rows={6}
                    className="w-full bg-input border border-border rounded-xl px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
                  />
                  <button
                    onClick={submitAnswer}
                    disabled={!answer.trim() || isSubmitting}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-brand text-white font-medium text-sm hover:opacity-90 transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? <><Loader2 className="w-4 h-4 animate-spin" /> Getting feedback...</> : <><Send className="w-4 h-4" /> Submit Answer</>}
                  </button>
                </div>
              )}

              {currentQuestion?.user_answer && !showFeedback && (
                <div className="space-y-3">
                  <div className="p-3 bg-primary/5 border border-primary/20 rounded-xl">
                    <p className="text-xs font-medium text-primary mb-1">Your Answer</p>
                    <p className="text-sm text-muted-foreground">{currentQuestion.user_answer}</p>
                  </div>
                  {currentQuestion.score !== null && (
                    <div className="flex items-center gap-3 p-3 bg-secondary/30 rounded-xl">
                      <div className={cn("text-2xl font-bold", getScoreColor(currentQuestion.score ?? 0))}>{Math.round(currentQuestion.score ?? 0)}</div>
                      <div>
                        <p className="text-xs text-muted-foreground">Score</p>
                        <p className="text-xs text-foreground">{currentQuestion.ai_feedback?.slice(0, 100)}...</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Feedback panel */}
            <AnimatePresence>
              {showFeedback && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-card rounded-2xl border border-green-400/20 p-6 mb-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <CheckCircle className="w-4 h-4 text-green-400" /> AI Feedback
                    </h3>
                    <div className={cn("text-xl font-bold", getScoreColor(showFeedback.score ?? 0))}>
                      {Math.round(showFeedback.score ?? 0)}/100
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">{showFeedback.ai_feedback}</p>
                  {showFeedback.ideal_answer && (
                    <div className="p-3 bg-primary/5 border border-primary/20 rounded-xl">
                      <p className="text-xs font-medium text-primary mb-1">Suggested Better Answer</p>
                      <p className="text-xs text-muted-foreground">{showFeedback.ideal_answer}</p>
                    </div>
                  )}
                  <button
                    onClick={nextQuestion}
                    className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-border text-sm hover:bg-secondary/60 transition-all"
                  >
                    {currentIndex < questions.length - 1 ? (<>Next Question <ChevronRight className="w-4 h-4" /></>) : "View Summary"}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </AnimatePresence>

        {/* Complete button */}
        {answeredCount === questions.length && session.status === "active" && (
          <button
            onClick={complete}
            disabled={isCompleting}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-brand text-white font-medium hover:opacity-90 transition-all disabled:opacity-50 mt-4"
          >
            {isCompleting ? <><Loader2 className="w-4 h-4 animate-spin" /> Finalizing...</> : <><Trophy className="w-4 h-4" /> Complete & Get Final Score</>}
          </button>
        )}
      </div>
    </div>
  );
}
