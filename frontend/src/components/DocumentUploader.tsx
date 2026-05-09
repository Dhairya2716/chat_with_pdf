"use client";

import { useState, useRef, DragEvent } from "react";
import axios from "axios";
import { Upload, FileText, Loader2, Plus, X, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

interface DocumentUploaderProps {
  onScanComplete: (docId: string, data: any) => void;
}

export default function DocumentUploader({ onScanComplete }: DocumentUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [statusText, setStatusText] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { token } = useAuth();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      await uploadFile(selectedFile);
    }
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile && droppedFile.name.endsWith(".pdf")) {
      setFile(droppedFile);
      await uploadFile(droppedFile);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const uploadFile = async (selectedFile: File) => {
    setLoading(true);
    setStatusText("Uploading...");
    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const { data } = await axios.post("http://localhost:8000/api/upload", formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const docId = data.document_id;
      setStatusText("Analyzing document...");

      const interval = setInterval(async () => {
        try {
          const res = await axios.get(`http://localhost:8000/api/status/${docId}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.data) {
            if (res.data.status === "completed") {
              clearInterval(interval);
              setLoading(false);
              setStatusText("Ready");
              onScanComplete(docId, res.data);
            } else if (res.data.status === "failed") {
              clearInterval(interval);
              setLoading(false);
              setFile(null);
              setStatusText("");
              alert(`Error: ${res.data.error}`);
            } else {
              setStatusText("Processing...");
            }
          }
        } catch (err) {
          console.error(err);
        }
      }, 2000);
    } catch {
      setLoading(false);
      setFile(null);
      setStatusText("");
      alert("Upload failed. Please try again.");
    }
  };

  const clearFile = () => {
    setFile(null);
    setStatusText("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="w-full">
      <input
        type="file"
        accept=".pdf"
        className="hidden"
        ref={fileInputRef}
        onChange={handleFileChange}
        disabled={loading}
      />

      {!file ? (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
          className={`
            w-full py-3 px-3 flex items-center gap-3
            border border-[var(--color-border)] rounded-lg cursor-pointer
            text-sm transition-all duration-200
            hover:bg-[var(--color-surface-hover)] hover:border-[var(--color-border-hover)]
            ${isDragging ? "drag-highlight" : "bg-[var(--color-surface)]"}
          `}
        >
          <div className="w-8 h-8 rounded-lg bg-[var(--color-accent-subtle)] flex items-center justify-center flex-shrink-0">
            <Plus size={16} className="text-[var(--color-accent)]" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-[var(--color-text)] font-medium block text-sm">New document</span>
            <span className="text-[var(--color-text-muted)] text-xs">Drop PDF or click to browse</span>
          </div>
        </div>
      ) : (
        <div className="w-full py-2.5 px-3 flex items-center justify-between bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg text-sm">
          <div className="flex items-center gap-3 min-w-0 pr-2">
            {loading ? (
              <Loader2 size={16} className="text-[var(--color-accent)] animate-spin flex-shrink-0" />
            ) : (
              <CheckCircle2 size={16} className="text-[var(--color-success)] flex-shrink-0" />
            )}
            <div className="min-w-0">
              <span className="text-[var(--color-text)] block truncate text-sm">{file.name}</span>
              {statusText && (
                <span className="text-[var(--color-text-muted)] text-xs">{statusText}</span>
              )}
            </div>
          </div>
          {!loading && (
            <button
              onClick={clearFile}
              className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors p-1 rounded hover:bg-[var(--color-surface-hover)]"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
