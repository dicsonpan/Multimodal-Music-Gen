import React, { useRef, useState, useEffect, useCallback } from 'react';
import { analyzeVisualForMusic } from '../services/geminiService';
import { MusicParameters } from '../types';

interface CameraModeProps {
  onParamsGenerated: (params: MusicParameters) => void;
  isAnalyzing: boolean;
  setAnalyzing: (val: boolean) => void;
}

const CameraMode: React.FC<CameraModeProps> = ({ onParamsGenerated, isAnalyzing, setAnalyzing }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  const [hasPermission, setHasPermission] = useState<boolean>(false);
  const [isActive, setIsActive] = useState(false);
  const [statusMessage, setStatusMessage] = useState("Live Analysis");
  
  const activeRef = useRef(false);
  // Replaced intervalRef with timeoutRef for dynamic delays
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    activeRef.current = isActive;
  }, [isActive]);

  const getSupportedMimeType = () => {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg'
    ];
    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) return type;
    }
    return ''; 
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setHasPermission(true);
      }
      
      if (typeof MediaRecorder !== 'undefined') {
        const mimeType = getSupportedMimeType();
        if (mimeType) {
            const recorder = new MediaRecorder(stream, { mimeType });
            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunksRef.current.push(e.data);
            };
            mediaRecorderRef.current = recorder;
        }
      }
    } catch (err) {
      console.error("Access denied:", err);
      alert("Please enable camera AND microphone access.");
    }
  };

  const captureAndAnalyze = useCallback(async () => {
    if (!activeRef.current || !videoRef.current || !canvasRef.current || isAnalyzing) {
        // Even if skipped, we must schedule next loop if active
        if (activeRef.current && !isAnalyzing) {
             timeoutRef.current = window.setTimeout(captureAndAnalyze, 1000);
        }
        return;
    }

    // 1. Capture Image - Downscale for speed
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scale = 320 / video.videoWidth;
    canvas.width = 320;
    canvas.height = video.videoHeight * scale;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const base64Image = canvas.toDataURL('image/jpeg', 0.5); 

    // 2. Capture Audio
    let base64Audio = undefined;
    try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            mediaRecorderRef.current.requestData(); 
            mediaRecorderRef.current.stop();
            
            await new Promise(r => setTimeout(r, 50)); 
            
            if (!activeRef.current) return;

            if (chunksRef.current.length > 0) {
                const blob = new Blob(chunksRef.current, { type: mediaRecorderRef.current.mimeType });
                chunksRef.current = [];
                
                if (activeRef.current) mediaRecorderRef.current.start();
                
                base64Audio = await new Promise<string>((resolve) => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result as string);
                    reader.readAsDataURL(blob);
                });
            } else if (activeRef.current) {
                mediaRecorderRef.current.start();
            }
        } else if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'inactive' && activeRef.current) {
            mediaRecorderRef.current.start();
        }
    } catch (err) {
        console.warn("Audio capture warning:", err);
    }

    if (!activeRef.current) return;

    setAnalyzing(true);
    setStatusMessage("Analyzing...");

    try {
      const params = await analyzeVisualForMusic(base64Image, base64Audio);
      if (activeRef.current) {
        onParamsGenerated(params);
        setStatusMessage("Live Analysis");
        // SUCCESS: Schedule next run in 6 seconds (Safe for free tier)
        timeoutRef.current = window.setTimeout(captureAndAnalyze, 6000);
      }
    } catch (e: any) {
      console.error(e);
      if (e.message === "QUOTA_EXCEEDED") {
          setStatusMessage("Quota Limit • Cooling Down (20s)");
          // BACKOFF: Wait 20 seconds before trying again
          if (activeRef.current) {
             timeoutRef.current = window.setTimeout(captureAndAnalyze, 20000);
          }
      } else {
          // General error, retry normally
          setStatusMessage("Retrying...");
          if (activeRef.current) {
             timeoutRef.current = window.setTimeout(captureAndAnalyze, 6000);
          }
      }
    } finally {
      if (activeRef.current) setAnalyzing(false);
      else setAnalyzing(false);
    }
  }, [isAnalyzing, onParamsGenerated, setAnalyzing]);

  const toggleSession = () => {
    if (isActive) {
      setIsActive(false);
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try { mediaRecorderRef.current.stop(); } catch (e) {}
      }
      setStatusMessage("Live Analysis");
    } else {
      setIsActive(true);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'recording') {
          try { mediaRecorderRef.current.start(); } catch(e) {}
      }
      
      // Initial trigger
      setTimeout(() => {
          if (activeRef.current) {
              captureAndAnalyze();
          }
      }, 1000); 
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      if (videoRef.current && videoRef.current.srcObject) {
        (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try { mediaRecorderRef.current.stop(); } catch(e) {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col h-full w-full items-center justify-center p-4">
      <div className="relative w-full max-w-2xl aspect-video bg-black rounded-xl overflow-hidden shadow-2xl border border-slate-700">
        {!hasPermission && (
          <div className="absolute inset-0 flex items-center justify-center text-slate-500">
            Waiting for camera & mic...
          </div>
        )}
        <video 
          ref={videoRef} 
          autoPlay 
          playsInline 
          muted 
          className={`w-full h-full object-cover transform scale-x-[-1] transition-opacity duration-500 ${hasPermission ? 'opacity-100' : 'opacity-0'}`}
        />
        <canvas ref={canvasRef} className="hidden" />
        
        {isActive && (
          <div className="absolute top-4 right-4 flex flex-col gap-2 items-end">
             <div className={`flex items-center gap-2 px-3 py-1 rounded-full border transition-colors duration-500 ${
                 statusMessage.includes("Quota") 
                 ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-200" 
                 : "bg-red-500/20 border-red-500/50 text-red-200"
             }`}>
                <span className={`w-2 h-2 rounded-full ${statusMessage.includes("Quota") ? "bg-yellow-500" : "bg-red-500 animate-pulse"}`} />
                <span className="text-xs font-bold uppercase tracking-wider">{statusMessage}</span>
             </div>
          </div>
        )}

        {/* Legend */}
        <div className="absolute bottom-4 left-4 right-4 flex justify-around bg-black/60 backdrop-blur-md p-2 rounded-lg text-xs text-slate-300">
           <div className="flex items-center gap-1"><span>🎹</span> Piano</div>
           <div className="flex items-center gap-1"><span>🎸</span> Guitar</div>
           <div className="flex items-center gap-1"><span>🎻</span> Strings</div>
           <div className="flex items-center gap-1"><span>👋</span> Gesture</div>
        </div>
      </div>

      <div className="mt-6 flex flex-col items-center gap-2">
        <button
          onClick={toggleSession}
          disabled={!hasPermission}
          className={`
            px-8 py-3 rounded-full font-bold text-lg tracking-wider min-w-[200px]
            transition-all duration-300 transform hover:scale-105
            ${!hasPermission 
              ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
              : isActive 
                ? 'bg-red-600 text-white shadow-lg shadow-red-500/30'
                : 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/30'}
          `}
        >
          {isActive ? 'STOP LIVE SESSION' : 'START REAL-TIME JAM'}
        </button>
        <p className="text-slate-500 text-sm">
          {isActive ? 'Analyzing your moves & voice...' : 'Move and speak to control instruments in real-time.'}
        </p>
      </div>
    </div>
  );
};

export default CameraMode;