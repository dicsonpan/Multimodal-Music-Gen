import React, { useState, useEffect } from 'react';
import { AppMode, MusicParameters } from './types';
import CanvasMode from './components/CanvasMode';
import CameraMode from './components/CameraMode';
import { audioEngine } from './services/audioEngine';

// Icons
const BrushIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6"/><path d="m21.5 21.5-1.4-1.4"/><path d="M21.5 2.5a5.5 5.5 0 0 0-7.78 0L3.72 12.5a.7.7 0 0 0-.22.53v4.25a.7.7 0 0 0 .7.7h4.25a.7.7 0 0 0 .53-.22L19 7.72a5.5 5.5 0 0 0 0-7.78Z"/></svg>
);
const CameraIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
);
const StopIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>
);
const PlayIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>
);

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.CANVAS);
  const [currentParams, setCurrentParams] = useState<MusicParameters | null>(null);
  const [isAnalyzing, setAnalyzing] = useState(false);
  const [audioStarted, setAudioStarted] = useState(false);

  const handleParamsGenerated = (params: MusicParameters) => {
    setCurrentParams(params);
    audioEngine.updateParams(params);
    if (!audioStarted) {
      audioEngine.start();
      setAudioStarted(true);
    }
  };

  const toggleAudio = async () => {
    await audioEngine.init();
    if (audioStarted) {
      audioEngine.stop();
      setAudioStarted(false);
    } else {
      audioEngine.start();
      setAudioStarted(true);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans overflow-hidden relative">
      {/* Background Ambience */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
         <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-purple-900/20 blur-[100px]" />
         <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-blue-900/20 blur-[100px]" />
      </div>

      {/* Header */}
      <header className="relative z-10 p-6 flex justify-between items-center glass-panel mx-4 mt-4 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-tr from-purple-500 to-blue-500 rounded-lg flex items-center justify-center shadow-lg shadow-purple-500/20">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-purple-200 to-blue-200">
              Synesthesia
            </h1>
            <p className="text-xs text-slate-400 font-medium tracking-wider uppercase">Multimodal Music Gen</p>
          </div>
        </div>

        <nav className="flex bg-slate-800/50 p-1 rounded-xl">
          <button
            onClick={() => setMode(AppMode.CANVAS)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              mode === AppMode.CANVAS ? 'bg-slate-700 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <BrushIcon />
            <span>Draw</span>
          </button>
          <button
            onClick={() => setMode(AppMode.CAMERA)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              mode === AppMode.CAMERA ? 'bg-slate-700 text-white shadow-md' : 'text-slate-400 hover:text-white'
            }`}
          >
            <CameraIcon />
            <span>Interactive</span>
          </button>
        </nav>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row gap-6 p-6 overflow-hidden">
        
        {/* Left: Interactive Area */}
        <div className="flex-1 glass-panel rounded-2xl flex flex-col overflow-hidden relative">
          {mode === AppMode.CANVAS && (
            <CanvasMode 
              onParamsGenerated={handleParamsGenerated} 
              isAnalyzing={isAnalyzing}
              setAnalyzing={setAnalyzing}
            />
          )}
          {mode === AppMode.CAMERA && (
            <CameraMode 
              onParamsGenerated={handleParamsGenerated}
              isAnalyzing={isAnalyzing}
              setAnalyzing={setAnalyzing}
            />
          )}
        </div>

        {/* Right: Info & Controls */}
        <aside className="w-full lg:w-96 glass-panel rounded-2xl p-6 flex flex-col gap-6 transition-all duration-500 overflow-y-auto">
          {/* Status Display */}
          <div className="flex-1 flex flex-col gap-4">
            <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest border-b border-slate-700 pb-2">
              Analysis Results
            </h2>

            {currentParams ? (
              <div className="flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
                
                {/* Detected Features */}
                <div className="flex gap-2">
                    <div className="flex-1 p-3 rounded-xl bg-gradient-to-br from-pink-900/50 to-rose-900/50 border border-pink-500/30">
                        <span className="text-xs text-pink-300 font-bold uppercase block mb-1">Emotion</span>
                        <p className="text-lg font-medium text-white capitalize">{currentParams.detectedEmotion || "Neutral"}</p>
                    </div>
                    <div className="flex-1 p-3 rounded-xl bg-gradient-to-br from-blue-900/50 to-cyan-900/50 border border-blue-500/30">
                        <span className="text-xs text-blue-300 font-bold uppercase block mb-1">Gesture</span>
                        <p className="text-lg font-medium text-white capitalize">{currentParams.detectedGesture || "None"}</p>
                    </div>
                </div>

                <div className="p-4 rounded-xl bg-gradient-to-br from-indigo-900/50 to-purple-900/50 border border-indigo-500/30">
                  <span className="text-xs text-indigo-300 font-bold uppercase block mb-1">Main Instrument</span>
                  <p className="text-2xl font-light text-white capitalize">{currentParams.mainInstrument}</p>
                  <p className="text-xs text-indigo-300 mt-1 uppercase">{currentParams.mood}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <span className="text-xs text-slate-400 uppercase block mb-1">Scale</span>
                    <p className="text-sm font-mono text-emerald-300 truncate">{currentParams.scale}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <span className="text-xs text-slate-400 uppercase block mb-1">BPM</span>
                    <p className="text-sm font-mono text-pink-300">{currentParams.bpm}</p>
                  </div>
                   <div className="p-3 rounded-lg bg-slate-800/50 border border-slate-700 col-span-2">
                    <span className="text-xs text-slate-400 uppercase block mb-1">Energy / Intensity</span>
                    <div className="w-full bg-slate-700 h-2 rounded-full mt-2 overflow-hidden">
                      <div 
                        className="h-full bg-yellow-400 transition-all duration-500" 
                        style={{ width: `${currentParams.intensity * 100}%` }} 
                      />
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-800/30 border border-slate-700">
                   <span className="text-xs text-slate-400 uppercase block mb-2">AI Interpretation</span>
                   <p className="text-sm text-slate-300 leading-relaxed italic">
                    "{currentParams.description}"
                   </p>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-600 text-sm text-center px-4 border-2 border-dashed border-slate-800 rounded-xl">
                Draw or use Camera to start analysis...
              </div>
            )}
          </div>

          {/* Master Control */}
          <div className="border-t border-slate-700 pt-6">
            <button
              onClick={toggleAudio}
              className={`w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all duration-300 ${
                audioStarted 
                ? 'bg-slate-800 text-red-400 hover:bg-slate-700' 
                : 'bg-white text-slate-900 hover:bg-slate-200'
              }`}
            >
              {audioStarted ? <><StopIcon /> STOP AUDIO</> : <><PlayIcon /> ENABLE AUDIO</>}
            </button>
            {!audioStarted && <p className="text-center text-xs text-slate-500 mt-2">Click to start the audio engine</p>}
          </div>
        </aside>

      </main>
    </div>
  );
};

export default App;