import React, { useRef, useState, useEffect } from 'react';
import { analyzeVisualForMusic } from '../services/geminiService';
import { MusicParameters } from '../types';

interface CanvasModeProps {
  onParamsGenerated: (params: MusicParameters) => void;
  isAnalyzing: boolean;
  setAnalyzing: (val: boolean) => void;
}

const CanvasMode: React.FC<CanvasModeProps> = ({ onParamsGenerated, isAnalyzing, setAnalyzing }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState('#3b82f6'); // Default blue
  const [brushSize, setBrushSize] = useState(5);

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const { offsetX, offsetY } = getCoordinates(e, canvas);
    ctx.beginPath();
    ctx.moveTo(offsetX, offsetY);
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { offsetX, offsetY } = getCoordinates(e, canvas);
    ctx.lineTo(offsetX, offsetY);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
  };

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    if ('touches' in e) {
      const rect = canvas.getBoundingClientRect();
      return {
        offsetX: e.touches[0].clientX - rect.left,
        offsetY: e.touches[0].clientY - rect.top
      };
    } else {
      return {
        offsetX: (e as React.MouseEvent).nativeEvent.offsetX,
        offsetY: (e as React.MouseEvent).nativeEvent.offsetY
      };
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0f172a'; // Match bg
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  };

  const handleSynthesize = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    setAnalyzing(true);
    try {
      const base64 = canvas.toDataURL('image/png');
      const params = await analyzeVisualForMusic(base64);
      onParamsGenerated(params);
    } catch (e) {
      console.error(e);
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    clearCanvas();
  }, []);

  return (
    <div className="flex flex-col h-full w-full items-center justify-center p-4">
      <div className="relative group w-full max-w-2xl aspect-video bg-slate-900 rounded-xl overflow-hidden shadow-2xl border border-slate-700">
        <canvas
          ref={canvasRef}
          width={800}
          height={450}
          className="w-full h-full cursor-crosshair touch-none"
          onMouseDown={startDrawing}
          onMouseMove={draw}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={draw}
          onTouchEnd={stopDrawing}
        />
        
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 p-2 rounded-full glass-panel opacity-100 transition-opacity">
          <input 
            type="color" 
            value={color} 
            onChange={(e) => setColor(e.target.value)}
            className="w-8 h-8 rounded-full border-none cursor-pointer bg-transparent"
          />
          <input 
            type="range" 
            min="1" 
            max="20" 
            value={brushSize} 
            onChange={(e) => setBrushSize(Number(e.target.value))}
            className="w-24 accent-purple-500"
          />
          <button 
            onClick={clearCanvas}
            className="px-3 py-1 text-xs font-bold text-slate-300 hover:text-white bg-slate-700 hover:bg-slate-600 rounded-full"
          >
            CLEAR
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-col items-center gap-2">
        <button
          onClick={handleSynthesize}
          disabled={isAnalyzing}
          className={`
            px-8 py-3 rounded-full font-bold text-lg tracking-wider
            transition-all duration-300 transform hover:scale-105
            ${isAnalyzing 
              ? 'bg-slate-700 text-slate-400 cursor-not-allowed' 
              : 'bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50'}
          `}
        >
          {isAnalyzing ? 'LISTENING TO COLORS...' : 'SYNTHESIZE'}
        </button>
        <p className="text-slate-500 text-sm">Draw something to hear its sound</p>
      </div>
    </div>
  );
};

export default CanvasMode;