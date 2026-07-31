"use client";

import { useState, useCallback } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  Layers,
} from "lucide-react";
import { useDropzone } from "react-dropzone";
import { toast } from "react-hot-toast";
import { api } from "@/lib/api";
import Link from "next/link";

export default function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [docType, setDocType] = useState("resume");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [successResult, setSuccessResult] = useState<any>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
      setSuccessResult(null);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "text/plain": [".txt"],
    },
    maxFiles: 1,
  });

  const handleUpload = async () => {
    if (!file) return toast.error("Please select a file to upload.");

    setUploading(true);
    setProgress(20);

    const formData = new FormData();
    formData.append("file", file);
    formData.append("doc_type", docType);

    try {
      setProgress(50);
      const res = await api.post("/api/v1/documents/upload", formData, {
        headers: { "Content-Type": undefined },
      });
      setProgress(100);
      setSuccessResult(res.data);
      toast.success("Document uploaded & processed successfully!");
    } catch (err: any) {
      toast.error(err.response?.data?.detail || "Failed to process document.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <Sidebar />
      <main className="flex-1 p-8 space-y-8 overflow-y-auto max-w-5xl">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-white via-neutral-200 to-neutral-400">
            Upload Resume & Documents
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Automatic text extraction, section detection, section-aware smart chunking, and ChromaDB vector indexing.
          </p>
        </div>

        {/* Upload Container */}
        <div className="p-8 rounded-3xl bg-card/60 backdrop-blur-xl border border-border/50 shadow-xl space-y-6">
          {/* Document Type Selector */}
          <div className="flex flex-wrap gap-3">
            {[
              { id: "resume", label: "Resume / CV" },
              { id: "projects", label: "Project Details" },
              { id: "certificate", label: "Certificate" },
              { id: "portfolio", label: "Portfolio / Cover Letter" },
            ].map((type) => (
              <button
                key={type.id}
                onClick={() => setDocType(type.id)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  docType === type.id
                    ? "bg-primary text-primary-foreground shadow-md shadow-primary/20"
                    : "bg-muted/40 text-muted-foreground hover:bg-muted/80"
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>

          {/* Drag and Drop Zone */}
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200 ${
              isDragActive
                ? "border-primary bg-primary/10 scale-[1.01]"
                : file
                ? "border-emerald-500/50 bg-emerald-500/5"
                : "border-border/60 hover:border-primary/40 bg-muted/20"
            }`}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center text-primary">
                <Upload className="w-7 h-7" />
              </div>
              {file ? (
                <div>
                  <p className="text-sm font-bold text-foreground">{file.name}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB • Ready for processing
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Drag & Drop your resume here, or <span className="text-primary underline">browse</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Supports PDF (.pdf), Word (.docx), and Plain Text (.txt)
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Upload Progress Bar */}
          {uploading && (
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-medium text-muted-foreground">
                <span>Extracting sections & indexing vectors...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full bg-muted/40 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-gradient-to-r from-indigo-500 to-purple-600 h-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* Process Action Button */}
          <button
            onClick={handleUpload}
            disabled={!file || uploading}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white font-bold text-sm shadow-lg shadow-indigo-500/25 hover:opacity-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
          >
            {uploading ? (
              <span>Processing Resume...</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Process & Index Document
              </>
            )}
          </button>
        </div>

        {/* Success Card */}
        {successResult && (
          <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 space-y-4 animate-in fade-in slide-in-from-bottom-2">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400" />
              <div>
                <h3 className="font-bold text-base text-foreground">Automatic Ingestion Complete!</h3>
                <p className="text-xs text-emerald-300/80">
                  {successResult.chunk_count} section chunks processed into ChromaDB in {successResult.duration_ms}ms.
                </p>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Link
                href="/chat"
                className="px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold text-xs flex items-center gap-1.5 shadow-md"
              >
                Start Chatting <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/analytics"
                className="px-4 py-2 rounded-xl bg-card border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center gap-1.5"
              >
                View Analytics
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
