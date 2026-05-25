import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UploadCloud, Image as ImageIcon, CheckCircle, RefreshCw, Cpu, Award, Zap, Settings } from 'lucide-react';

export default function ImageModule() {
  const { t } = useTranslation();
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [confThreshold, setConfThreshold] = useState(0.25);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith("image/")) {
        processFile(file);
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (file) => {
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setResults(null);
  };

  const runDetection = async () => {
    if (!selectedFile) return;

    setLoading(true);
    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      const response = await fetch(`http://localhost:8000/detect/image?conf=${confThreshold}`, {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        setResults(data);
      } else {
        console.error("Inference request failed with status:", response.status);
      }
    } catch (error) {
      console.error("Error communicating with YOLO API:", error);
    } finally {
      setLoading(false);
    }
  };

  const resetAll = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setResults(null);
    setLoading(false);
  };

  // Helper to color class badges
  const getClassBadgeStyle = (clsId) => {
    const styles = {
      0: "bg-amber-500/10 border-amber-500/30 text-amber-400", // EMSI Logo
      1: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400", // Personne
      2: "bg-blue-500/10 border-blue-500/30 text-blue-400", // Stylo
      3: "bg-purple-500/10 border-purple-500/30 text-purple-400", // Cartable
      4: "bg-pink-500/10 border-pink-500/30 text-pink-400", // Telephone
    };
    return styles[clsId] || "bg-slate-500/10 border-slate-500/30 text-slate-400";
  };

  const getClassBarColor = (clsId) => {
    const colors = {
      0: "bg-amber-500",
      1: "bg-emerald-500",
      2: "bg-blue-500",
      3: "bg-purple-500",
      4: "bg-pink-500",
    };
    return colors[clsId] || "bg-slate-500";
  };

  return (
    <div className="space-y-6">
      {/* Module Title */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white">{t('image.title')}</h2>
        <p className="text-sm text-slate-400 mt-1">{t('image.desc')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Upload Zone & Visual Comparison Panel */}
        <div className="lg:col-span-2 space-y-4">
          {!previewUrl ? (
            /* Upload Drag Box */
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              className={`border-2 border-dashed rounded-2xl p-10 flex flex-col items-center justify-center cursor-pointer transition-all duration-300 min-h-[350px] ${
                dragActive
                  ? 'border-emerald-500 bg-emerald-500/5 shadow-neon-green'
                  : 'border-slate-700 bg-slate-900/20 hover:border-slate-500 hover:bg-slate-900/40'
              }`}
            >
              <input
                type="file"
                id="image-file-input"
                className="hidden"
                accept="image/*"
                onChange={handleFileChange}
              />
              <label htmlFor="image-file-input" className="flex flex-col items-center cursor-pointer w-full text-center">
                <div className="p-4 bg-slate-800/80 rounded-full mb-4 border border-slate-700">
                  <UploadCloud size={32} className="text-slate-400" />
                </div>
                <p className="text-slate-200 font-semibold text-base">{t('image.drag_drop')}</p>
                <p className="text-slate-500 text-xs mt-2">{t('image.supported')}</p>
              </label>
            </div>
          ) : (
            /* Side-by-side or Tabbed Previews */
            <div className="glass-panel rounded-2xl p-4 border border-slate-800/80 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Original Image Card */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider pl-1">
                    {t('image.original')}
                  </span>
                  <div className="bg-slate-950 rounded-xl overflow-hidden border border-slate-800 aspect-[4/3] flex items-center justify-center">
                    <img src={previewUrl} alt="Original input" className="max-h-full max-w-full object-contain" />
                  </div>
                </div>

                {/* Annotated Output Card */}
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider pl-1">
                    {t('image.annotated')}
                  </span>
                  <div className="bg-slate-950 rounded-xl overflow-hidden border border-slate-800 aspect-[4/3] flex items-center justify-center relative">
                    {loading ? (
                      <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
                        <RefreshCw size={24} className="text-emerald-500 animate-spin" />
                        <span className="text-sm font-medium text-slate-300">{t('image.processing')}</span>
                      </div>
                    ) : results ? (
                      <img src={results.annotated_image} alt="YOLO Annotated output" className="max-h-full max-w-full object-contain" />
                    ) : (
                      <div className="text-slate-600 text-sm flex flex-col items-center gap-2">
                        <ImageIcon size={32} />
                        <span>{t('image.btn_detect')}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Trigger Buttons */}
              <div className="flex gap-3 justify-end pt-2 border-t border-slate-800">
                <button
                  onClick={resetAll}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 font-semibold text-sm transition-all"
                >
                  {t('image.btn_reset')}
                </button>
                {!results && (
                  <button
                    onClick={runDetection}
                    disabled={loading}
                    className="px-6 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold text-sm shadow-neon-green disabled:opacity-50 transition-all flex items-center gap-2"
                  >
                    {loading ? <RefreshCw size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                    {t('image.btn_detect')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Inference Stats & Class Detections Panel */}
        <div className="space-y-4">
          {/* Dynamic Configuration Settings */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800/80 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Settings size={16} className="text-amber-500" />
              Configuration
            </h3>
            
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>Seuil de Confiance</span>
                <span className="text-amber-400 font-bold">{Math.round(confThreshold * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.95"
                step="0.05"
                value={confThreshold}
                onChange={(e) => setConfThreshold(parseFloat(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
              />
              <p className="text-[10px] text-slate-500 font-medium leading-relaxed">
                Ajustez la sensibilité. Réduisez le seuil si les objets complexes (cartable, téléphone) ne sont pas détectés.
              </p>
            </div>
          </div>

          {/* Performance Box */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800/80 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Cpu size={16} className="text-emerald-500" />
              {t('image.stats_summary')}
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-800/50">
                <p className="text-[10px] text-slate-500 uppercase font-semibold">{t('image.time_taken')}</p>
                <p className="text-lg font-bold text-emerald-400 mt-1">
                  {results ? `${results.inference_time_ms} ms` : '--'}
                </p>
              </div>
              <div className="bg-slate-900/40 p-3 rounded-xl border border-slate-800/50">
                <p className="text-[10px] text-slate-500 uppercase font-semibold">Dimensions</p>
                <p className="text-lg font-bold text-slate-200 mt-1">
                  {results ? `${results.width}x${results.height}` : '--'}
                </p>
              </div>
            </div>
          </div>

          {/* Detections List Box */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800/80 flex-1 min-h-[250px] flex flex-col">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
              <Award size={16} className="text-amber-500" />
              {t('image.results_title')}
            </h3>

            {!results ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-600 text-sm gap-2">
                <Zap size={24} />
                <span>{t('image.no_detections')}</span>
              </div>
            ) : results.detections.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-500 text-sm gap-2">
                <Zap size={24} />
                <span>{t('image.no_detections')}</span>
              </div>
            ) : (
              <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                {results.detections.map((det, index) => (
                  <div
                    key={index}
                    className="p-3 bg-slate-950 rounded-xl border border-slate-850 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1 w-full">
                      <div className="flex items-center justify-between">
                        <span className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${getClassBadgeStyle(det.class_id)}`}>
                          {t(`classes.${det.class_name}`)}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">
                          {Math.round(det.confidence * 100)}%
                        </span>
                      </div>
                      
                      {/* Confidence Meter Bar */}
                      <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2">
                        <div
                          className={`h-1.5 rounded-full ${getClassBarColor(det.class_id)}`}
                          style={{ width: `${det.confidence * 100}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
