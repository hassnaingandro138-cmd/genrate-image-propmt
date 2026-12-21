/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Upload,
  Copy,
  Check,
  RefreshCw,
  Download,
  Trash2,
  Clock,
  Star,
  Sliders,
  Maximize2,
  Cpu,
  Layers,
  Image as ImageIcon,
  ChevronRight,
  HelpCircle,
  FileText,
  AlertCircle,
  Eye,
  CheckCircle2,
  FolderOpen,
  ArrowRight,
  ShieldCheck,
  Zap,
  Gauge,
  Lock,
  Ban,
  CheckSquare,
  XCircle,
  FileCheck
} from "lucide-react";

interface PromptAnalysis {
  subjectDescription: string;
  compositionAndFraming: string;
  cameraAndPerspective: string;
  backgroundReconstruction: string;
  lightingAndShadows: string;
  colorsAndGrading: string;
  materialsAndTextures: string;
  spatialRelationships: string;
  ocrTextDetected?: string[];
  negativeInstructions: string[];
  strictReconstructionPrompt: string;
  photographicReplicationPrompt: string;
  geminiReferencePrompt: string;
  qualityScore: number;
  analysisNotes: string[];
}

interface HistoryItem {
  id: string;
  timestamp: number;
  imageThumbnail: string;
  imageFull?: string;
  mode: string;
  analysis: PromptAnalysis;
  isFavorite: boolean;
}

interface MatchComparisonResult {
  matchScore: number;
  categoryScores?: {
    composition?: number;
    subjects?: number;
    pose?: number;
    background?: number;
    objects?: number;
    colors?: number;
    text?: number;
    texture?: number;
  };
  differences: string[];
  suggestions: string[];
  improvedPrompt: string;
}

const SAMPLE_IMAGES = [
  {
    name: "WhatsApp Status Scene",
    url: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=800&q=80",
    description: "Complex scene with architectural background, seating, and natural outdoor lighting."
  },
  {
    name: "Cyberpunk Neon Samurai",
    url: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=800&q=80",
    description: "Futuristic samurai warrior in neon-lit Tokyo rain with intricate armor."
  },
  {
    name: "Ethereal Portrait",
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
    description: "Studio portrait with dramatic chiaroscuro lighting and shallow depth of field."
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<"workspace" | "comparison" | "history">("workspace");
  const [image, setImage] = useState<string | null>(null);
  const [mode, setMode] = useState<"strict" | "photographic" | "gemini">("strict");
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PromptAnalysis | null>(null);
  const [copied, setCopied] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [refinementInput, setRefinementInput] = useState("");
  const [refining, setRefining] = useState(false);

  // Comparison state
  const [generatedResultImage, setGeneratedResultImage] = useState<string | null>(null);
  const [comparing, setComparing] = useState(false);
  const [comparisonResult, setComparisonResult] = useState<MatchComparisonResult | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("pixelmind_history_v5");
    if (saved) {
      try {
        setHistory(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load history", e);
      }
    }
  }, []);

  const saveHistoryItem = (newAnalysis: PromptAnalysis, img: string, currentMode: string) => {
    const newItem: HistoryItem = {
      id: Date.now().toString(),
      timestamp: Date.now(),
      imageThumbnail: img.substring(0, 150),
      imageFull: img,
      mode: currentMode,
      analysis: newAnalysis,
      isFavorite: false,
    };

    const updated = [newItem, ...history.filter(h => h.imageFull !== img).slice(0, 29)];
    setHistory(updated);
    localStorage.setItem("pixelmind_history_v5", JSON.stringify(updated));
  };

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = history.map((item) =>
      item.id === id ? { ...item, isFavorite: !item.isFavorite } : item
    );
    setHistory(updated);
    localStorage.setItem("pixelmind_history_v5", JSON.stringify(updated));
  };

  const deleteHistoryItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = history.filter((item) => item.id !== id);
    setHistory(updated);
    localStorage.setItem("pixelmind_history_v5", JSON.stringify(updated));
  };

  const clearHistory = () => {
    if (window.confirm("Are you sure you want to clear all history?")) {
      setHistory([]);
      localStorage.removeItem("pixelmind_history_v5");
    }
  };

  const processAndResizeImage = (fileOrUrl: string | File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        const maxDim = 1024;

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(typeof fileOrUrl === "string" ? fileOrUrl : "");
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);

      if (typeof fileOrUrl === "string") {
        img.src = fileOrUrl;
      } else {
        const reader = new FileReader();
        reader.onload = (e) => {
          img.src = e.target?.result as string;
        };
        reader.readAsDataURL(fileOrUrl);
      }
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLoading(true);
      setLoadingStep("Reading image and executing 100-word prompt distillation...");
      try {
        const optimizedDataUrl = await processAndResizeImage(file);
        setImage(optimizedDataUrl);
        setAnalysis(null);
        setComparisonResult(null);
        setGeneratedResultImage(null);
        await runAnalysis(optimizedDataUrl, mode);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setLoading(true);
      setLoadingStep("Reading image and executing 100-word prompt distillation...");
      try {
        const optimizedDataUrl = await processAndResizeImage(file);
        setImage(optimizedDataUrl);
        setAnalysis(null);
        setComparisonResult(null);
        setGeneratedResultImage(null);
        await runAnalysis(optimizedDataUrl, mode);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
  };

  const loadSampleImage = async (url: string) => {
    setLoading(true);
    setLoadingStep("Loading sample reference...");
    try {
      const optimizedDataUrl = await processAndResizeImage(url);
      setImage(optimizedDataUrl);
      setAnalysis(null);
      setComparisonResult(null);
      setGeneratedResultImage(null);
      await runAnalysis(optimizedDataUrl, mode);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const runAnalysis = async (customImage?: string, customMode?: string) => {
    const targetImage = customImage || image;
    const targetMode = customMode || mode;
    if (!targetImage) return;

    const cacheKey = `pixelmind_v5_${targetImage.length}_${targetImage.substring(30, 80)}_${targetMode}`;
    const cachedResult = localStorage.getItem(cacheKey);
    if (cachedResult && !customImage) {
      try {
        setAnalysis(JSON.parse(cachedResult));
        return;
      } catch (e) {}
    }

    setLoading(true);
    setError(null);

    const steps = [
      "Performing internal visual analysis...",
      "Mapping composition, subjects & background...",
      "Distilling details into smart 100-word prompt...",
      "Validating word count & zero invention...",
    ];

    let stepIdx = 0;
    setLoadingStep(steps[0]);
    const interval = setInterval(() => {
      stepIdx = (stepIdx + 1) % steps.length;
      setLoadingStep(steps[stepIdx]);
    }, 700);

    try {
      const res = await fetch("/api/analyze-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: targetImage, mode: targetMode }),
      });

      clearInterval(interval);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to analyze image");
      }

      setAnalysis(data);
      localStorage.setItem(cacheKey, JSON.stringify(data));
      saveHistoryItem(data, targetImage, targetMode);
    } catch (err: any) {
      clearInterval(interval);
      setError(err.message || "An error occurred during AI analysis.");
    } finally {
      setLoading(false);
    }
  };

  const handleRefinePrompt = async () => {
    if (!analysis || !refinementInput.trim()) return;
    setRefining(true);
    try {
      const currentActivePrompt =
        mode === "strict"
          ? analysis.strictReconstructionPrompt
          : mode === "photographic"
          ? analysis.photographicReplicationPrompt
          : analysis.geminiReferencePrompt;

      const res = await fetch("/api/refine-prompt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPrompt: currentActivePrompt,
          refinementInstruction: refinementInput,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const updated = { ...analysis };
      if (mode === "strict") updated.strictReconstructionPrompt = data.refinedPrompt;
      else if (mode === "photographic") updated.photographicReplicationPrompt = data.refinedPrompt;
      else updated.geminiReferencePrompt = data.refinedPrompt;

      setAnalysis(updated);
      setRefinementInput("");
    } catch (err: any) {
      alert("Refinement failed: " + err.message);
    } finally {
      setRefining(false);
    }
  };

  const handleRunComparison = async () => {
    if (!image || !generatedResultImage || !analysis) return;
    setComparing(true);
    try {
      const currentActivePrompt =
        mode === "strict"
          ? analysis.strictReconstructionPrompt
          : mode === "photographic"
          ? analysis.photographicReplicationPrompt
          : analysis.geminiReferencePrompt;

      const res = await fetch("/api/compare-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalImage: image,
          generatedImage: generatedResultImage,
          currentPrompt: currentActivePrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setComparisonResult(data);
    } catch (err: any) {
      alert("Comparison failed: " + err.message);
    } finally {
      setComparing(false);
    }
  };

  const getActivePrompt = () => {
    if (!analysis) return "";
    if (mode === "strict") return analysis.strictReconstructionPrompt;
    if (mode === "photographic") return analysis.photographicReplicationPrompt;
    return analysis.geminiReferencePrompt;
  };

  const getWordCount = (text: string) => {
    if (!text) return 0;
    return text.trim().split(/\s+/).length;
  };

  const handleCopyPrompt = () => {
    const text = getActivePrompt();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    const text = getActivePrompt();
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pixelmind-100w-prompt-${mode}-${Date.now()}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getMatchLabel = (score: number) => {
    if (score < 40) return { label: "Poor Match", color: "text-rose-400 bg-rose-500/10 border-rose-500/30" };
    if (score < 60) return { label: "Low Match", color: "text-amber-400 bg-amber-500/10 border-amber-500/30" };
    if (score < 75) return { label: "Moderate Match", color: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30" };
    if (score < 90) return { label: "Good Match", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" };
    return { label: "Very High Match", color: "text-cyan-400 bg-cyan-500/10 border-cyan-500/30" };
  };

  return (
    <div className="min-h-screen bg-[#090a0f] text-slate-100 flex flex-col selection:bg-purple-600 selection:text-white">
      {/* Background ambient glow effects */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-[20%] -left-[10%] w-[50vw] h-[50vw] rounded-full bg-purple-900/10 blur-[120px]" />
        <div className="absolute top-[40%] -right-[10%] w-[45vw] h-[45vw] rounded-full bg-blue-900/10 blur-[140px]" />
      </div>

      {/* Top Navbar */}
      <header className="relative z-10 border-b border-slate-800/80 bg-[#090a0f]/80 backdrop-blur-xl sticky top-0 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-cyan-400 p-[1px] shadow-lg shadow-purple-500/20">
            <div className="w-full h-full bg-[#0d0f17] rounded-xl flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-cyan-400 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-wider bg-gradient-to-r from-white via-slate-200 to-purple-300 bg-clip-text text-transparent">
                PIXELMIND AI
              </h1>
              <span className="text-[10px] font-semibold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded-full uppercase tracking-widest flex items-center gap-1">
                <FileCheck className="w-2.5 h-2.5" /> Smart 100-Word Engine
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium">
              Precision Image-to-Prompt Reconstruction Platform
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 bg-[#12141c] border border-slate-800 p-1 rounded-xl shadow-inner">
          <button
            onClick={() => setActiveTab("workspace")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "workspace"
                ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-900/40"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50"
            }`}
          >
            <Cpu className="w-4 h-4" />
            Workspace
          </button>
          <button
            onClick={() => setActiveTab("comparison")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "comparison"
                ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-900/40"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50"
            }`}
          >
            <Eye className="w-4 h-4" />
            Visual Match Test
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "history"
                ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-900/40"
                : "text-slate-400 hover:text-white hover:bg-slate-800/50"
            }`}
          >
            <Clock className="w-4 h-4" />
            History ({history.length})
          </button>
        </div>

        {/* Status indicator */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-slate-300 bg-slate-900/80 border border-slate-800 px-3 py-1.5 rounded-full">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          <span>70–95 Word Limit Enforced</span>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto p-6 flex flex-col">
        {activeTab === "workspace" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
            {/* LEFT SIDE: Image Upload & Preview */}
            <div className="lg:col-span-5 flex flex-col gap-6">
              <div className="bg-[#12141c]/90 border border-slate-800/80 rounded-2xl p-5 shadow-2xl backdrop-blur-xl flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-purple-400" />
                    Reference Image
                  </h2>
                  {image && (
                    <button
                      onClick={() => {
                        setImage(null);
                        setAnalysis(null);
                      }}
                      className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  )}
                </div>

                {image ? (
                  <div className="relative group rounded-xl overflow-hidden border border-slate-800 bg-black/40 aspect-[4/3] flex items-center justify-center">
                    <img
                      src={image}
                      alt="Reference"
                      className="w-full h-full object-contain"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4">
                      <label className="cursor-pointer bg-slate-900/90 hover:bg-slate-800 text-slate-200 text-xs px-3 py-1.5 rounded-lg border border-slate-700 flex items-center gap-1.5 transition-all shadow-lg">
                        <Upload className="w-3.5 h-3.5" /> Replace Image
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={handleFileUpload}
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    className="border-2 border-dashed border-slate-700 hover:border-purple-500/60 rounded-xl p-8 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-900/30 hover:bg-purple-950/10 transition-all group aspect-[4/3]"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-purple-600/10 border border-purple-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                      <Upload className="w-6 h-6 text-purple-400" />
                    </div>
                    <p className="text-sm font-semibold text-slate-200 mb-1">
                      Drag & drop your reference image
                    </p>
                    <p className="text-xs text-slate-400 mb-4">
                      Max 100-word precision reconstruction
                    </p>
                    <label className="cursor-pointer bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-lg shadow-purple-600/30 transition-all">
                      Browse Files
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </label>
                  </div>
                )}

                {/* Accuracy Modes */}
                <div className="flex flex-col gap-2 mt-2">
                  <label className="text-xs font-semibold text-slate-300">
                    Prompt Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      onClick={() => {
                        setMode("strict");
                        if (image) runAnalysis(image, "strict");
                      }}
                      className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                        mode === "strict"
                          ? "bg-purple-600/20 border-purple-500 text-purple-200 shadow-md shadow-purple-900/30"
                          : "bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <span className="text-[11px] font-bold tracking-tight">Strict Replica</span>
                      <span className="text-[9px] opacity-75">Max visual fidelity</span>
                    </button>
                    <button
                      onClick={() => {
                        setMode("photographic");
                        if (image) runAnalysis(image, "photographic");
                      }}
                      className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                        mode === "photographic"
                          ? "bg-purple-600/20 border-purple-500 text-purple-200 shadow-md shadow-purple-900/30"
                          : "bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <span className="text-[11px] font-bold tracking-tight">Photographic</span>
                      <span className="text-[9px] opacity-75">Natural smartphone</span>
                    </button>
                    <button
                      onClick={() => {
                        setMode("gemini");
                        if (image) runAnalysis(image, "gemini");
                      }}
                      className={`p-2.5 rounded-xl border text-left flex flex-col gap-1 transition-all cursor-pointer ${
                        mode === "gemini"
                          ? "bg-purple-600/20 border-purple-500 text-purple-200 shadow-md shadow-purple-900/30"
                          : "bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700"
                      }`}
                    >
                      <span className="text-[11px] font-bold tracking-tight">Gemini Ref</span>
                      <span className="text-[9px] opacity-75">Primary ref mode</span>
                    </button>
                  </div>
                </div>

                <button
                  disabled={!image || loading}
                  onClick={() => runAnalysis()}
                  className={`w-full py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl transition-all ${
                    !image || loading
                      ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                      : "bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white shadow-purple-600/30 cursor-pointer"
                  }`}
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Distilling Prompt...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate 100-Word Prompt
                    </>
                  )}
                </button>
              </div>

              {/* Sample Images Quick Launcher */}
              <div className="bg-[#12141c]/90 border border-slate-800/80 rounded-2xl p-5 shadow-xl backdrop-blur-xl">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Star className="w-3.5 h-3.5 text-amber-400" /> Reference Test Scenes
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  {SAMPLE_IMAGES.map((sample, idx) => (
                    <button
                      key={idx}
                      onClick={() => loadSampleImage(sample.url)}
                      className="group relative rounded-xl overflow-hidden border border-slate-800 hover:border-purple-500/60 aspect-square transition-all cursor-pointer"
                    >
                      <img src={sample.url} alt={sample.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent p-2 flex flex-col justify-end">
                        <span className="text-[10px] font-bold text-white truncate">{sample.name}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT SIDE: Analysis Results & Prompt Generator */}
            <div className="lg:col-span-7 flex flex-col gap-6">
              {loading ? (
                <div className="flex-1 bg-[#12141c]/90 border border-slate-800/80 rounded-2xl p-12 flex flex-col items-center justify-center text-center shadow-2xl backdrop-blur-xl min-h-[400px]">
                  <div className="relative w-20 h-20 mb-6">
                    <div className="absolute inset-0 rounded-full border-4 border-cyan-500/20 animate-pulse" />
                    <div className="absolute inset-0 rounded-full border-4 border-cyan-400 border-t-transparent animate-spin" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <FileCheck className="w-8 h-8 text-cyan-400 animate-pulse" />
                    </div>
                  </div>
                  <h3 className="text-base font-bold text-white mb-2">
                    Smart 100-Word Engine Active
                  </h3>
                  <p className="text-xs text-cyan-300 font-medium animate-pulse mb-6">
                    {loadingStep}
                  </p>
                  <div className="w-64 bg-slate-900 rounded-full h-2 overflow-hidden border border-slate-800">
                    <div className="bg-gradient-to-r from-purple-500 to-cyan-400 h-full w-4/5 animate-pulse rounded-full" />
                  </div>
                </div>
              ) : analysis ? (
                <div className="flex-1 bg-[#12141c]/90 border border-slate-800/80 rounded-2xl p-6 flex flex-col gap-6 shadow-2xl backdrop-blur-xl">
                  {/* Top Bar with Word Count & Actions */}
                  <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
                    <div className="flex items-center gap-3">
                      <div className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 ${
                        getWordCount(getActivePrompt()) <= 100
                          ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                          : "bg-rose-500/10 border-rose-500/30 text-rose-300"
                      }`}>
                        <FileCheck className="w-4 h-4" />
                        <span className="text-xs font-bold">
                          Word Count: {getWordCount(getActivePrompt())} / 100 words
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 hidden sm:inline">
                        Mode: <strong className="text-slate-200 uppercase">{mode}</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={handleCopyPrompt}
                        className="bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-lg shadow-purple-600/30 transition-all cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? "Copied!" : "Copy Prompt"}
                      </button>
                      <button
                        onClick={handleDownloadTxt}
                        className="bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" /> TXT
                      </button>
                      <button
                        onClick={() => runAnalysis()}
                        className="bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-700 flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Regenerate
                      </button>
                    </div>
                  </div>

                  {/* Ready-to-Copy Active Prompt Box */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-slate-200 flex items-center gap-1.5 uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> 100-Word Precision Prompt
                      </label>
                      <span className="text-[10px] text-cyan-400 font-semibold bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/30">
                        Max 100 words enforced
                      </span>
                    </div>
                    <div className="relative group">
                      <textarea
                        readOnly
                        value={getActivePrompt()}
                        rows={5}
                        className="w-full bg-[#090a0f] border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 leading-relaxed focus:outline-none focus:border-purple-500 transition-all resize-none shadow-inner"
                      />
                    </div>
                  </div>

                  {/* Smart Prompt Refinement Bar */}
                  <div className="bg-slate-900/60 border border-slate-800/80 p-3.5 rounded-xl flex flex-col gap-2">
                    <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-amber-400" /> Corrective Prompt Refinement
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="e.g., Make sure chair on right is included..."
                        value={refinementInput}
                        onChange={(e) => setRefinementInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleRefinePrompt()}
                        className="flex-1 bg-[#090a0f] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-purple-500"
                      />
                      <button
                        disabled={refining || !refinementInput.trim()}
                        onClick={handleRefinePrompt}
                        className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:text-slate-600 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-all flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        {refining ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
                        Refine
                      </button>
                    </div>
                  </div>

                  {/* Negative Instructions & Details Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
                    <div className="bg-slate-900/40 border border-slate-800/80 p-3.5 rounded-xl flex flex-col gap-2">
                      <span className="text-[11px] font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1">
                        <Ban className="w-3.5 h-3.5" /> Zero Invention Constraints
                      </span>
                      <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
                        {analysis.negativeInstructions.map((neg, i) => (
                          <li key={i} className="truncate">{neg}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="bg-slate-900/40 border border-slate-800/80 p-3.5 rounded-xl flex flex-col gap-2">
                      <span className="text-[11px] font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1">
                        <Layers className="w-3.5 h-3.5" /> Composition Summary
                      </span>
                      <p className="text-xs text-slate-300 line-clamp-3">
                        {analysis.compositionAndFraming}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 bg-[#12141c]/90 border border-slate-800/80 rounded-2xl p-12 flex flex-col items-center justify-center text-center shadow-2xl backdrop-blur-xl min-h-[400px]">
                  <div className="w-16 h-16 rounded-2xl bg-cyan-600/10 border border-cyan-500/20 flex items-center justify-center mb-4">
                    <FileCheck className="w-8 h-8 text-cyan-400" />
                  </div>
                  <h3 className="text-base font-bold text-white mb-2">
                    Ready for Smart 100-Word Distillation
                  </h3>
                  <p className="text-xs text-slate-400 max-w-sm mb-6">
                    Upload a reference image to generate a precise, high-accuracy reconstruction prompt capped at 100 words.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* COMPARISON TAB */}
        {activeTab === "comparison" && (
          <div className="flex-1 flex flex-col gap-6">
            <div className="bg-[#12141c]/90 border border-slate-800/80 rounded-2xl p-6 shadow-2xl backdrop-blur-xl">
              <div className="max-w-3xl mb-6">
                <h2 className="text-lg font-extrabold text-white mb-1">Visual Match Test</h2>
                <p className="text-xs text-slate-400">
                  Compare your original reference image against your generated result using evidence-based evaluation.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="flex flex-col gap-3">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-purple-400" /> Original Reference Image (Ground Truth)
                  </label>
                  {image ? (
                    <div className="rounded-xl border border-slate-800 bg-black/40 aspect-[4/3] flex items-center justify-center overflow-hidden">
                      <img src={image} alt="Original" className="w-full h-full object-contain" />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-800 aspect-[4/3] flex items-center justify-center text-xs text-slate-500 p-6 text-center">
                      Please upload or select a reference image in the Workspace first.
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-3">
                  <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-cyan-400" /> Generated Result Image
                  </label>
                  {generatedResultImage ? (
                    <div className="relative group rounded-xl border border-slate-800 bg-black/40 aspect-[4/3] flex items-center justify-center overflow-hidden">
                      <img src={generatedResultImage} alt="Generated Result" className="w-full h-full object-contain" />
                      <button
                        onClick={() => setGeneratedResultImage(null)}
                        className="absolute top-2 right-2 bg-rose-600 text-white p-1.5 rounded-lg text-xs cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <label className="rounded-xl border border-dashed border-slate-700 hover:border-cyan-500/60 aspect-[4/3] flex flex-col items-center justify-center cursor-pointer bg-slate-900/30 hover:bg-cyan-950/10 transition-all p-6 text-center">
                      <Upload className="w-6 h-6 text-cyan-400 mb-2" />
                      <span className="text-xs font-semibold text-slate-200 mb-1">
                        Upload Generated Result Image
                      </span>
                      <span className="text-[10px] text-slate-400">
                        PNG, JPG, or WEBP
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onload = () => setGeneratedResultImage(reader.result as string);
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="flex justify-center mb-6">
                <button
                  disabled={!image || !generatedResultImage || comparing}
                  onClick={handleRunComparison}
                  className={`px-8 py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-xl transition-all ${
                    !image || !generatedResultImage || comparing
                      ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                      : "bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white shadow-cyan-500/20 cursor-pointer"
                  }`}
                >
                  {comparing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Evaluating Evidence...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      Run Visual Comparison
                    </>
                  )}
                </button>
              </div>

              {comparisonResult && (
                <div className="border border-slate-800 bg-[#090a0f] rounded-2xl p-6 flex flex-col gap-6">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between border-b border-slate-800 pb-4 gap-4">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-cyan-400" /> Evidence-Based Evaluation Report
                    </h3>
                    <div className="flex items-center gap-3">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${getMatchLabel(comparisonResult.matchScore).color}`}>
                        {getMatchLabel(comparisonResult.matchScore).label} ({comparisonResult.matchScore}%)
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="flex flex-col gap-2">
                      <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Discrepancies
                      </h4>
                      <ul className="list-disc list-inside text-xs text-slate-300 space-y-1 bg-slate-900/40 p-4 rounded-xl border border-slate-800">
                        {comparisonResult.differences.map((diff, i) => (
                          <li key={i}>{diff}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="flex flex-col gap-2">
                      <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                        <CheckSquare className="w-3.5 h-3.5" /> Recommendations
                      </h4>
                      <ul className="list-disc list-inside text-xs text-slate-300 space-y-1 bg-slate-900/40 p-4 rounded-xl border border-slate-800">
                        {comparisonResult.suggestions.map((sug, i) => (
                          <li key={i}>{sug}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-purple-400 uppercase tracking-wider">Corrective 100-Word Prompt</h4>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(comparisonResult.improvedPrompt);
                          alert("Corrective prompt copied to clipboard!");
                        }}
                        className="text-xs text-purple-300 hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy Prompt
                      </button>
                    </div>
                    <textarea
                      readOnly
                      value={comparisonResult.improvedPrompt}
                      rows={4}
                      className="w-full bg-[#12141c] border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === "history" && (
          <div className="flex-1 flex flex-col gap-6">
            <div className="bg-[#12141c]/90 border border-slate-800/80 rounded-2xl p-6 shadow-2xl backdrop-blur-xl flex-1 flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
                <div>
                  <h2 className="text-lg font-extrabold text-white">Prompt History</h2>
                  <p className="text-xs text-slate-400">
                    Access your previously analyzed reference images and 100-word prompts stored locally.
                  </p>
                </div>
                {history.length > 0 && (
                  <button
                    onClick={clearHistory}
                    className="bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Clear All History
                  </button>
                )}
              </div>

              {history.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-16">
                  <Clock className="w-12 h-12 text-slate-600 mb-3" />
                  <p className="text-sm font-semibold text-slate-300 mb-1">No history yet</p>
                  <p className="text-xs text-slate-500">
                    Images and prompts will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto max-h-[600px] pr-2">
                  {history.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setImage(item.imageFull || item.imageThumbnail);
                        setAnalysis(item.analysis);
                        setMode(item.mode as any);
                        setActiveTab("workspace");
                      }}
                      className="bg-slate-900/60 border border-slate-800 hover:border-purple-500/60 rounded-2xl p-4 flex flex-col gap-3 cursor-pointer group transition-all shadow-lg"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider bg-purple-600/20 text-purple-300 px-2 py-0.5 rounded-md border border-purple-500/30">
                          {item.mode} mode
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={(e) => toggleFavorite(item.id, e)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              item.isFavorite
                                ? "text-amber-400 bg-amber-400/10"
                                : "text-slate-500 hover:text-slate-300"
                            }`}
                          >
                            <Star className="w-3.5 h-3.5 fill-current" />
                          </button>
                          <button
                            onClick={(e) => deleteHistoryItem(item.id, e)}
                            className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-xs text-slate-200 font-medium line-clamp-2">
                        {item.analysis.subjectDescription}
                      </p>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-2 border-t border-slate-800/80">
                        <span>{new Date(item.timestamp).toLocaleDateString()}</span>
                        <span className="text-cyan-400 font-bold">
                          Fidelity: {item.analysis.qualityScore}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
