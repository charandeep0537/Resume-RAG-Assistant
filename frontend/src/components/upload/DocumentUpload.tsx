"use client";
import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "framer-motion";
import { Upload, File, X, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import toast from "react-hot-toast";
import { documentsApi } from "@/lib/api";
import { cn, formatFileSize } from "@/lib/utils";

const DOC_TYPES = [
  { value: "resume", label: "Resume" },
  { value: "project", label: "Projects" },
  { value: "certificate", label: "Certificate" },
  { value: "experience", label: "Experience" },
];

interface DocumentUploadProps {
  onSuccess?: () => void;
}

interface UploadFile {
  file: File;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
  docType: string;
}

export function DocumentUpload({ onSuccess }: DocumentUploadProps) {
  const [files, setFiles] = useState<UploadFile[]>([]);
  const [uploading, setUploading] = useState(false);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newFiles = acceptedFiles.map((file) => ({
      file,
      status: "pending" as const,
      docType: "resume",
    }));
    setFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "text/plain": [".txt"],
    },
    maxSize: 10 * 1024 * 1024,
    onDropRejected: (rejections) => {
      rejections.forEach((r) => toast.error(`${r.file.name}: ${r.errors[0]?.message}`));
    },
  });

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const updateDocType = (index: number, docType: string) => {
    setFiles((prev) => prev.map((f, i) => (i === index ? { ...f, docType } : f)));
  };

  const uploadAll = async () => {
    const pending = files.filter((f) => f.status === "pending");
    if (!pending.length) return;
    setUploading(true);

    for (let i = 0; i < files.length; i++) {
      if (files[i].status !== "pending") continue;

      setFiles((prev) => prev.map((f, idx) => (idx === i ? { ...f, status: "uploading" } : f)));

      try {
        const formData = new FormData();
        formData.append("file", files[i].file);
        formData.append("doc_type", files[i].docType);
        await documentsApi.upload(formData);
        setFiles((prev) => prev.map((f, idx) => (idx === i ? { ...f, status: "done" } : f)));
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || "Upload failed";
        setFiles((prev) => prev.map((f, idx) => (idx === i ? { ...f, status: "error", error: msg } : f)));
      }
    }

    setUploading(false);
    const done = files.filter((f) => f.status === "done").length;
    if (done > 0) {
      toast.success(`${done} document${done > 1 ? "s" : ""} indexed successfully!`);
      onSuccess?.();
    }
  };

  const pendingCount = files.filter((f) => f.status === "pending").length;

  return (
    <div className="space-y-4">
      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={cn(
          "border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200",
          isDragActive
            ? "border-primary bg-primary/10"
            : "border-border hover:border-primary/50 hover:bg-secondary/30"
        )}
      >
        <input {...getInputProps()} />
        <motion.div animate={isDragActive ? { scale: 1.05 } : { scale: 1 }}>
          <Upload className={cn("w-10 h-10 mx-auto mb-3", isDragActive ? "text-primary" : "text-muted-foreground")} />
          <p className="text-sm font-medium text-foreground mb-1">
            {isDragActive ? "Drop files here..." : "Drag & drop documents"}
          </p>
          <p className="text-xs text-muted-foreground">
            PDF, DOCX, TXT • Max 10MB per file
          </p>
        </motion.div>
      </div>

      {/* File list */}
      <AnimatePresence>
        {files.map((item, index) => (
          <motion.div
            key={`${item.file.name}-${index}`}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="glass-card rounded-xl p-3 border border-border/60"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <File className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{item.file.name}</p>
                <p className="text-xs text-muted-foreground">{formatFileSize(item.file.size)}</p>
              </div>

              {item.status === "pending" && (
                <select
                  value={item.docType}
                  onChange={(e) => updateDocType(index, e.target.value)}
                  className="text-xs bg-input border border-border rounded-lg px-2 py-1 text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {DOC_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              )}

              {item.status === "uploading" && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
              {item.status === "done" && <CheckCircle className="w-4 h-4 text-green-400" />}
              {item.status === "error" && <AlertCircle className="w-4 h-4 text-destructive" />}

              {item.status === "pending" && (
                <button onClick={() => removeFile(index)} className="text-muted-foreground hover:text-destructive transition-colors">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {item.error && <p className="text-xs text-destructive mt-1 pl-12">{item.error}</p>}
          </motion.div>
        ))}
      </AnimatePresence>

      {/* Upload button */}
      {pendingCount > 0 && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={uploadAll}
          disabled={uploading}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-brand text-white text-sm font-medium hover:opacity-90 transition-all disabled:opacity-50"
        >
          {uploading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
          ) : (
            <><Upload className="w-4 h-4" /> Upload & Index {pendingCount} file{pendingCount > 1 ? "s" : ""}</>
          )}
        </motion.button>
      )}
    </div>
  );
}
