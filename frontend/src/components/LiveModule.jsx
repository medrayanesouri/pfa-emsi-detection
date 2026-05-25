import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Video, VideoOff, RefreshCw, Layers, Radio, Shield, ListTodo, Activity, Settings } from 'lucide-react';

export default function LiveModule() {
  const { t } = useTranslation();
  const [isActive, setIsActive] = useState(false);
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [fps, setFps] = useState(0);
  const [latency, setLatency] = useState(0);
  const [activeDetections, setActiveDetections] = useState([]);
  const [isModelFallback, setIsModelFallback] = useState(false);
  const [confThreshold, setConfThreshold] = useState(0.25);

  // Refs to avoid stale closures in WebSocket event listeners and loops
  const isActiveRef = useRef(false);
  const confThresholdRef = useRef(0.25);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const wsRef = useRef(null);
  const streamRef = useRef(null);
  const requestRef = useRef(null);

  // FPS calculation variables
  const lastFrameTimeRef = useRef(performance.now());
  const fpsHistoryRef = useRef([]);

  // Latency History for drawing the live chart
  const latencyHistoryRef = useRef(Array(20).fill(0));
  const chartCanvasRef = useRef(null);

  // List of all classes to display in the live checklist
  const classesList = ["logo_emsi", "personne", "stylo", "cartable", "telephone"];

  const classColors = {
    0: "rgb(244, 180, 26)",  // Gold
    1: "rgb(16, 185, 129)", // Emerald
    2: "rgb(59, 130, 246)",  // Blue
    3: "rgb(139, 92, 246)", // Purple
    4: "rgb(244, 63, 94)",  // Pink
  };

  // Find camera devices
  useEffect(() => {
    const getDevices = async () => {
      try {
        await navigator.mediaDevices.getUserMedia({ video: true }); // Ask permission first to load labels
        const deviceInfos = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = deviceInfos.filter(device => device.kind === 'videoinput');
        setDevices(videoDevices);
        if (videoDevices.length > 0) {
          setSelectedDeviceId(videoDevices[0].deviceId);
        }
      } catch (err) {
        console.error("Error listing camera devices:", err);
      }
    };
    getDevices();
  }, []);

  // Update real-time latency history line graph
  const drawLatencyChart = () => {
    const canvas = chartCanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);

    // Draw background grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (height / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const history = latencyHistoryRef.current;
    const maxVal = Math.max(...history, 100); // Scale chart to max 100ms or current max

    // Draw Line
    ctx.beginPath();
    ctx.strokeStyle = 'rgb(16, 185, 129)'; // Emerald
    ctx.lineWidth = 2;

    const step = width / (history.length - 1);
    for (let i = 0; i < history.length; i++) {
      const x = i * step;
      const y = height - (history[i] / maxVal) * (height - 10) - 5;
      
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();

    // Draw Glowing Area under Line
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.15)');
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = gradient;
    ctx.fill();
  };

  const startCamera = async () => {
    if (isActiveRef.current) return;

    try {
      const constraints = {
        video: selectedDeviceId 
          ? { deviceId: { exact: selectedDeviceId }, width: 640, height: 480 } 
          : { width: 640, height: 480 }
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      isActiveRef.current = true;
      setIsActive(true);
      
      // Initialize WebSocket connection
      connectWebSocket();
    } catch (err) {
      console.error("Error launching webcam stream:", err);
      alert("Erreur lors de l'accès à la caméra. Veuillez vérifier les permissions.");
    }
  };

  const stopCamera = () => {
    if (!isActiveRef.current) return;

    isActiveRef.current = false;
    setIsActive(false);
    setFps(0);
    setLatency(0);
    setActiveDetections([]);

    // Stop WebSocket
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    // Stop Video Track Stream
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (requestRef.current) {
      cancelAnimationFrame(requestRef.current);
      requestRef.current = null;
    }

    // Clear Canvas overlays
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const connectWebSocket = () => {
    const ws = new WebSocket("ws://localhost:8000/detect/stream");
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("Inference WebSocket connected successfully!");
      // Check fallbacks
      fetch('http://localhost:8000/health')
        .then(res => res.json())
        .then(data => setIsModelFallback(!data.model?.is_custom))
        .catch(() => {});

      // Launch core video frames sending loop
      sendFrameLoop();
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.detections) {
        setActiveDetections(data.detections);
        
        // Calculate Frame Latency
        setLatency(data.inference_time_ms);
        
        // Record latency to history
        latencyHistoryRef.current.shift();
        latencyHistoryRef.current.push(data.inference_time_ms);
        drawLatencyChart();

        // Calculate Real-time rendering FPS
        const now = performance.now();
        const delta = now - lastFrameTimeRef.current;
        lastFrameTimeRef.current = now;
        const currentFps = Math.round(1000 / delta);

        fpsHistoryRef.current.push(currentFps);
        if (fpsHistoryRef.current.length > 10) {
          fpsHistoryRef.current.shift();
        }
        const avgFps = Math.round(fpsHistoryRef.current.reduce((a, b) => a + b, 0) / fpsHistoryRef.current.length);
        setFps(avgFps);

        // Draw overlays onto layout canvas
        drawBoundingBoxes(data.detections);
      }

      // **ANTI-LAG PIPELINE TRIGGER**:
      // Send the next frame only after the previous detection frame was fully processed.
      // This achieves maximum speed without filling socket queues.
      if (isActiveRef.current) {
        requestRef.current = requestAnimationFrame(sendFrame);
      }
    };

    ws.onclose = () => {
      console.log("WebSocket stream closed.");
    };

    ws.onerror = (err) => {
      console.error("WebSocket encountered an error:", err);
    };
  };

  const sendFrameLoop = () => {
    if (!isActiveRef.current || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    sendFrame();
  };

  const sendFrame = () => {
    const video = videoRef.current;
    if (!video || !isActiveRef.current) return;

    // **Webcam Warm-up Safe Check**:
    // If the video element is paused or not ready yet, wait 100ms and retry
    // to ensure the WebSocket frame loop launches successfully.
    if (video.paused || video.ended || video.readyState < 2) {
      setTimeout(sendFrame, 100);
      return;
    }

    // Use offscreen canvas to scale and convert frame to compressed JPEG bytes
    const canvas = document.createElement('canvas');
    canvas.width = 480; // Compressed width for higher transmission speed
    canvas.height = 360;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Compress to 0.65 quality JPEG string
    const base64Frame = canvas.toDataURL('image/jpeg', 0.65);
    
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ image: base64Frame, conf: confThresholdRef.current }));
    }
  };

  const drawBoundingBoxes = (detections) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    
    // Resize overlay canvas to perfectly match current visible sizes of video player
    const rect = video.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Compute coordinate scales (Inference frame width was 480, height 360)
    const scaleX = canvas.width / 480;
    const scaleY = canvas.height / 360;

    detections.forEach(det => {
      const [x1, y1, x2, y2] = det.box;
      const clsId = det.class_id;
      const clsName = det.class_name;
      const conf = det.confidence;

      const px1 = x1 * scaleX;
      const py1 = y1 * scaleY;
      const px2 = x2 * scaleX;
      const py2 = y2 * scaleY;
      const pWidth = px2 - px1;
      const pHeight = py2 - py1;

      const color = classColors[clsId] || 'rgb(0, 255, 0)';

      // 1. Draw elegant double-layered neon bounding box
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.strokeRect(px1, py1, pWidth, pHeight);

      // Subtle translucent inner overlay fill
      ctx.fillStyle = color.replace('rgb', 'rgba').replace(')', ', 0.05)');
      ctx.fillRect(px1, py1, pWidth, pHeight);

      // 2. Draw fancy corner brackets for premium sci-fi feel
      const bracketLen = Math.min(20, pWidth / 4, pHeight / 4);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      
      // Top Left Corner
      ctx.beginPath();
      ctx.moveTo(px1 + bracketLen, py1);
      ctx.lineTo(px1, py1);
      ctx.lineTo(px1, py1 + bracketLen);
      ctx.stroke();

      // Bottom Right Corner
      ctx.beginPath();
      ctx.moveTo(px2 - bracketLen, py2);
      ctx.lineTo(px2, py2);
      ctx.lineTo(px2, py2 - bracketLen);
      ctx.stroke();

      // 3. Floating text tag overlay
      ctx.fillStyle = color;
      const text = `${t(`classes.${clsName}`)} ${Math.round(conf * 100)}%`;
      ctx.font = 'bold 11px Plus Jakarta Sans, Outfit, sans-serif';
      
      const labelPadding = 6;
      const textWidth = ctx.measureText(text).width;
      const labelHeight = 18;

      const tx = px1;
      const ty = Math.max(py1 - labelHeight, 0);

      // Draw tag background
      ctx.fillRect(tx, ty, textWidth + labelPadding * 2, labelHeight);

      // Draw tag text (black text for yellow logo_emsi, white for others)
      ctx.fillStyle = clsId === 0 ? '#000000' : '#ffffff';
      ctx.fillText(text, tx + labelPadding, ty + 13);
    });
  };

  useEffect(() => {
    // Make sure we stop camera when the component unmounts
    return () => {
      stopCamera();
    };
  }, []);

  // Check if a class is currently present in the webcam view
  const isClassDetected = (className) => {
    return activeDetections.some(det => det.class_name === className);
  };

  return (
    <div className="space-y-6">
      {/* Module Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Radio size={22} className="text-emerald-500 animate-pulse" />
            {t('live.title')}
          </h2>
          <p className="text-sm text-slate-400 mt-1">{t('live.desc')}</p>
        </div>

        {/* Camera Selector dropdown */}
        {!isActive && devices.length > 0 && (
          <div className="flex items-center gap-2 bg-slate-900/60 p-2 rounded-xl border border-slate-800 text-xs">
            <span className="text-slate-400 font-semibold">{t('live.select_device')}</span>
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded px-2 py-1 text-slate-200 outline-none hover:border-slate-650"
            >
              {devices.map((device, idx) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label || `Camera ${idx + 1}`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Core Live Camera Feed Screen */}
        <div className="lg:col-span-2 space-y-4">
          <div className="glass-panel rounded-2xl p-4 border border-slate-800/80 space-y-4">
            
            {/* Display webcam and local canvas overlay */}
            <div className="bg-slate-950 rounded-xl border border-slate-900 aspect-video flex items-center justify-center relative overflow-hidden">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover transition-opacity duration-500 ${isActive ? 'opacity-100' : 'opacity-10'}`}
              />

              {/* Drawing layer canvas */}
              <canvas
                ref={canvasRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
              />

              {/* Inactive overlay screen */}
              {!isActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <div className="p-4 bg-slate-900/80 border border-slate-800 rounded-full">
                    <VideoOff size={32} className="text-slate-500" />
                  </div>
                  <span className="text-sm font-semibold text-slate-500">{t('live.status_inactive')}</span>
                </div>
              )}

              {/* Floating Live Neon Badge */}
              {isActive && (
                <div className="absolute top-4 left-4 bg-emerald-500/90 text-slate-950 text-[10px] font-bold tracking-widest uppercase px-3 py-1 rounded-full flex items-center gap-1.5 shadow-neon-green animate-pulse">
                  <span className="w-2 h-2 rounded-full bg-slate-950"></span>
                  {t('live.status_active')}
                </div>
              )}
            </div>

            {/* Start/Stop toggles */}
            <div className="flex justify-end">
              {!isActive ? (
                <button
                  onClick={startCamera}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-bold text-sm shadow-neon-green transition-all flex items-center gap-2"
                >
                  <Video size={16} />
                  {t('live.btn_start')}
                </button>
              ) : (
                <button
                  onClick={stopCamera}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-red-500 hover:from-red-500 hover:to-red-400 text-white font-bold text-sm transition-all flex items-center gap-2"
                >
                  <VideoOff size={16} />
                  {t('live.btn_stop')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Real-time Dashboard Analytics */}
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
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setConfThreshold(val);
                  confThresholdRef.current = val;
                }}
                className="w-full accent-amber-500 cursor-pointer h-1 bg-slate-800 rounded-lg appearance-none"
              />
              <p className="text-[10px] text-slate-500 font-medium leading-relaxed">
                Ajustez la sensibilité. Réduisez le seuil si les objets complexes (cartable, téléphone) ne sont pas détectés.
              </p>
            </div>
          </div>

          {/* Digital Telemetry Box (FPS, latency) */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800/80 space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Activity size={16} className="text-emerald-500" />
              Statistiques Live
            </h3>

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-900/40 p-3.5 rounded-xl border border-slate-800/50 flex flex-col justify-between">
                <span className="text-[10px] text-slate-500 uppercase font-bold">{t('live.fps_realtime')}</span>
                <span className={`text-2xl font-extrabold mt-1.5 ${fps >= 25 ? 'text-emerald-400' : fps > 15 ? 'text-amber-400' : 'text-slate-500'}`}>
                  {isActive ? `${fps} FPS` : '--'}
                </span>
              </div>
              <div className="bg-slate-900/40 p-3.5 rounded-xl border border-slate-800/50 flex flex-col justify-between">
                <span className="text-[10px] text-slate-500 uppercase font-bold">{t('live.latency')}</span>
                <span className="text-2xl font-extrabold text-emerald-400 mt-1.5">
                  {isActive ? `${latency} ms` : '--'}
                </span>
              </div>
            </div>

            {/* Embedded Live Latency History Chart Canvas */}
            {isActive && (
              <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-900 space-y-2">
                <div className="flex justify-between items-center text-[10px] text-slate-500 font-semibold uppercase pl-0.5">
                  <span>Historique Latence</span>
                  <span className="text-emerald-500">Live</span>
                </div>
                <canvas
                  ref={chartCanvasRef}
                  width={220}
                  height={50}
                  className="w-full h-[50px]"
                />
              </div>
            )}
          </div>

          {/* Defense Checklist Object Indicator Box */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800/80 flex-1 flex flex-col">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400 mb-3.5 flex items-center gap-2">
              <ListTodo size={16} className="text-amber-500" />
              {t('live.objects_in_scene')}
            </h3>
            
            <p className="text-[10px] text-slate-500 font-medium mb-4 leading-relaxed bg-slate-900/40 p-2 rounded border border-slate-850">
              {t('live.instruction')}
            </p>

            <div className="space-y-2.5 flex-1">
              {classesList.map((className) => {
                const detected = isClassDetected(className);
                return (
                  <div
                    key={className}
                    className={`flex items-center justify-between p-2.5 rounded-xl border transition-all ${
                      detected
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 shadow-sm'
                        : 'bg-slate-950 border-slate-850 text-slate-500'
                    }`}
                  >
                    <span className="text-xs font-bold uppercase tracking-wider pl-1">
                      {t(`classes.${className}`)}
                    </span>
                    
                    {/* Glowing status indicator dot */}
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] uppercase font-bold tracking-wider">
                        {detected ? 'Présent' : 'Absent'}
                      </span>
                      <span className={`w-2.5 h-2.5 rounded-full border transition-all ${
                        detected
                          ? 'bg-emerald-400 border-emerald-300 shadow-neon-green animate-pulse'
                          : 'bg-slate-800 border-slate-700'
                      }`}></span>
                    </div>
                  </div>
                );
              })}
            </div>
            
            {/* Warning about standard weights fallback */}
            {isActive && isModelFallback && (
              <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl p-3 flex items-center gap-2 text-[10px] leading-relaxed mt-4">
                <Shield size={16} className="shrink-0" />
                <span>Standard YOLO weights active. Remapping standard COCO cell phone/backpacks.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
