import React, { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, Video, Play, RefreshCw, Layers, CheckCircle, BarChart3, AlertCircle, Settings } from 'lucide-react';

export default function VideoModule() {
  const { t } = useTranslation();
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [progressPercent, setProgressPercent] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [confThreshold, setConfThreshold] = useState(0.25);
  
  const videoInputRef = useRef(null);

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
      if (file.type.startsWith("video/")) {
        setSelectedFile(file);
        setResults(null);
        setErrorMessage('');
      } else {
        setErrorMessage('Format de fichier non supporté. Veuillez téléverser une vidéo (MP4/AVI/MOV).');
      }
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setResults(null);
      setErrorMessage('');
    }
  };

  const startAnalysis = async () => {
    if (!selectedFile) return;

    setLoading(true);
    setErrorMessage('');
    setProgressPercent(10); // Fake starter progress, then wait for FastAPI response

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      // Simulate progress growth while backend works
      const interval = setInterval(() => {
        setProgressPercent((prev) => {
          if (prev >= 90) {
            clearInterval(interval);
            return 90;
          }
          return prev + 5;
        });
      }, 1000);

      const response = await fetch(`http://localhost:8000/detect/video?conf=${confThreshold}`, {
        method: "POST",
        body: formData,
      });

      clearInterval(interval);

      if (response.ok) {
        setProgressPercent(100);
        const data = await response.json();
        setResults(data);
      } else {
        const errData = await response.json();
        setErrorMessage(errData.detail || "Le traitement du fichier vidéo a échoué.");
      }
    } catch (error) {
      console.error("Error communicating with YOLO Video API:", error);
      setErrorMessage("Impossible de se connecter au serveur backend. Veuillez vérifier son exécution.");
    } finally {
      setLoading(false);
    }
  };

  const resetAll = () => {
    setSelectedFile(null);
    setResults(null);
    setLoading(false);
    setProgressPercent(0);
    setErrorMessage('');
  };

  const getClassBadgeStyle = (clsName) => {
    const styles = {
      "logo_emsi": "bg-amber-500/10 border-amber-500/30 text-amber-400",
      "personne": "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
      "stylo": "bg-blue-500/10 border-blue-500/30 text-blue-400",
      "cartable": "bg-purple-500/10 border-purple-500/30 text-purple-400",
      "telephone": "bg-pink-500/10 border-pink-500/30 text-pink-400",
    };
    return styles[clsName] || "bg-slate-500/10 border-slate-500/30 text-slate-400";
  };

  return (
    <div className="space-y-6">
      {/* Module Title */}
      <div>
        <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white">{t('video.title')}</h2>
        <p className="text-sm text-slate-400 mt-1">{t('video.desc')}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Drag & Drop Input and Video Screen */}
        <div className="lg:col-span-2 space-y-4">
          {errorMessage && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl p-4 flex items-center gap-3 text-sm">
              <AlertCircle size={18} className="shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {!selectedFile ? (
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
                ref={videoInputRef}
                className="hidden"
                accept="video/*"
                onChange={handleFileChange}
              />
              <button
                onClick={() => videoInputRef.current.click()}
                className="flex flex-col items-center w-full text-center"
              >
                <div className="p-4 bg-slate-800/80 rounded-full mb-4 border border-slate-700">
                  <Upload size={32} className="text-slate-400" />
                </div>
                <p className="text-slate-200 font-semibold text-base">{t('video.drag_drop')}</p>
                <p className="text-slate-500 text-xs mt-2">{t('video.supported')}</p>
              </button>
            </div>
          ) : (
            /* Display Video Video Processing Screens */
            <div className="glass-panel rounded-2xl p-5 border border-slate-800/80 space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Video size={18} className="text-emerald-500" />
                  <span className="text-sm font-semibold text-slate-200 truncate max-w-[200px] md:max-w-md">
                    {selectedFile.name}
                  </span>
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  {Math.round(selectedFile.size / 1024 / 1024 * 100) / 100} MB
                </span>
              </div>

              {/* Central Player Screen */}
              <div className="bg-slate-950 rounded-xl border border-slate-850 aspect-video flex items-center justify-center relative overflow-hidden">
                {loading ? (
                  /* Loading Progress Bar Panel */
                  <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 gap-4">
                    <RefreshCw size={28} className="text-emerald-500 animate-spin" />
                    <p className="text-sm font-semibold text-slate-200 text-center max-w-sm">
                      {t('video.processing')}
                    </p>
                    
                    {/* Glowing Progress Slider */}
                    <div className="w-full max-w-xs bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700/50">
                      <div
                        className="bg-gradient-to-r from-emerald-500 to-teal-400 h-2 rounded-full transition-all duration-500 shadow-neon-green"
                        style={{ width: `${progressPercent}%` }}
                      ></div>
                    </div>
                    <span className="text-xs font-bold text-emerald-400">{progressPercent}%</span>
                  </div>
                ) : results ? (
                  /* Play Annotated Video Output */
                  <video
                    src={`http://localhost:8000${results.video_url}`}
                    controls
                    autoPlay
                    loop
                    className="w-full h-full object-contain"
                  />
                ) : (
                  /* Trigger Player Pre-play Screen */
                  <div className="text-center space-y-3">
                    <div className="p-4 bg-slate-900 border border-slate-800 rounded-full inline-block">
                      <Video size={24} className="text-slate-500" />
                    </div>
                    <p className="text-slate-400 text-sm">{t('video.btn_process')}</p>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 justify-end pt-2">
                <button
                  onClick={resetAll}
                  className="px-4 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 font-semibold text-sm transition-all animate-fade"
                >
                  {t('video.btn_reset')}
                </button>
                {!results && (
                  <button
                    onClick={startAnalysis}
                    disabled={loading}
                    className="px-6 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold text-sm shadow-neon-green disabled:opacity-50 transition-all flex items-center gap-2"
                  >
                    {loading ? <RefreshCw size={16} className="animate-spin" /> : <Play size={16} />}
                    {t('video.btn_process')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Video Summary Stats Dashboard */}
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

          {/* Overall Performance Info */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800/80 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Layers size={16} className="text-emerald-500" />
              {t('image.stats_summary')}
            </h3>

            <div className="space-y-3">
              <div className="flex justify-between items-center py-2 border-b border-slate-900">
                <span className="text-xs text-slate-500 font-semibold uppercase">{t('video.total_frames')}</span>
                <span className="text-sm font-bold text-slate-200">{results ? results.frames_processed : '--'}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-slate-900">
                <span className="text-xs text-slate-500 font-semibold uppercase">{t('video.original_fps')}</span>
                <span className="text-sm font-bold text-slate-200">{results ? Math.round(results.fps) : '--'} FPS</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-xs text-slate-500 font-semibold uppercase">{t('video.average_latency')}</span>
                <span className="text-sm font-bold text-emerald-400">
                  {results ? `${results.average_inference_time_ms} ms` : '--'}
                </span>
              </div>
            </div>
          </div>

          {/* Cumulative presence statistics per class */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800/80 min-h-[220px] flex flex-col">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
              <BarChart3 size={16} className="text-amber-500" />
              {t('video.stats_title')}
            </h3>

            {!results ? (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-600 text-sm gap-2">
                <Layers size={20} />
                <span>{t('image.no_detections')}</span>
              </div>
            ) : (
              <div className="space-y-3 flex-1 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                      <th className="pb-2">{t('video.stat_class')}</th>
                      <th className="pb-2 text-right">{t('video.stat_max')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900">
                    {Object.entries(results.global_max_counts).map(([name, count]) => (
                      <tr key={name} className="hover:bg-slate-900/10">
                        <td className="py-2.5">
                          <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold uppercase ${getClassBadgeStyle(name)}`}>
                            {t(`classes.${name}`)}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-bold text-slate-200 text-sm pr-1">
                          {count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
