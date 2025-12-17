import { MusicParameters, MusicalScale, MainInstrument } from '../types';

const NOTES: Record<string, number> = {
  'C2': 65.41, 'C#2': 69.30, 'D2': 73.42, 'D#2': 77.78, 'E2': 82.41, 'F2': 87.31, 'F#2': 92.50, 'G2': 98.00, 'G#2': 103.83, 'A2': 110.00, 'A#2': 116.54, 'B2': 123.47,
  'C3': 130.81, 'C#3': 138.59, 'D3': 146.83, 'D#3': 155.56, 'E3': 164.81, 'F3': 174.61, 'F#3': 185.00, 'G3': 196.00, 'G#3': 207.65, 'A3': 220.00, 'A#3': 233.08, 'B3': 246.94,
  'C4': 261.63, 'C#4': 277.18, 'D4': 293.66, 'D#4': 311.13, 'E4': 329.63, 'F4': 349.23, 'F#4': 369.99, 'G4': 392.00, 'G#4': 415.30, 'A4': 440.00, 'A#4': 466.16, 'B4': 493.88,
  'C5': 523.25, 'C#5': 554.37, 'D5': 587.33, 'D#5': 622.25, 'E5': 659.25, 'F5': 698.46, 'F#5': 739.99, 'G5': 783.99, 'G#5': 830.61, 'A5': 880.00, 'A#5': 932.33, 'B5': 987.77,
};

class AudioEngine {
  private ctx: AudioContext | null = null;
  private isPlaying: boolean = false;
  private currentParams: MusicParameters | null = null;
  private nextNoteTime: number = 0;
  private timerID: number | null = null;
  private lookahead: number = 25.0; 
  private scheduleAheadTime: number = 0.1;
  private beatCount: number = 0;

  // Effects
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private delayNode: DelayNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  constructor() {}

  public async init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.6;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -24;
      this.compressor.knee.value = 30;
      this.compressor.ratio.value = 12;
      this.compressor.attack.value = 0.003;
      this.compressor.release.value = 0.25;

      // Reverb
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = await this.createReverbImpulse(2.5);
      const reverbGain = this.ctx.createGain();
      reverbGain.gain.value = 0.4;

      // Delay
      this.delayNode = this.ctx.createDelay();
      this.delayNode.delayTime.value = 0.3;
      const delayFeedback = this.ctx.createGain();
      delayFeedback.gain.value = 0.3;
      const delayFilter = this.ctx.createBiquadFilter();
      delayFilter.frequency.value = 2000;
      
      this.delayNode.connect(delayFeedback);
      delayFeedback.connect(delayFilter);
      delayFilter.connect(this.delayNode);
      
      const delayWet = this.ctx.createGain();
      delayWet.gain.value = 0.15;

      // Routing
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);
      
      this.masterGain.connect(this.reverbNode);
      this.reverbNode.connect(reverbGain);
      reverbGain.connect(this.compressor);

      this.masterGain.connect(this.delayNode);
      this.delayNode.connect(delayWet);
      delayWet.connect(this.compressor);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  private async createReverbImpulse(duration: number): Promise<AudioBuffer> {
    if (!this.ctx) throw new Error("No Context");
    const rate = this.ctx.sampleRate;
    const length = rate * duration;
    const impulse = this.ctx.createBuffer(2, length, rate);
    const left = impulse.getChannelData(0);
    const right = impulse.getChannelData(1);
    for (let i = 0; i < length; i++) {
      const n = i;
      const val = (Math.random() * 2 - 1) * Math.pow(1 - n / length, 2);
      left[i] = val;
      right[i] = val;
    }
    return impulse;
  }

  public updateParams(params: MusicParameters) {
    this.currentParams = params;
    if (this.delayNode && this.ctx) {
        const bps = params.bpm / 60;
        this.delayNode.delayTime.setTargetAtTime(0.75 / bps, this.ctx.currentTime, 0.2);
    }
  }

  public start() {
    if (!this.ctx) this.init();
    if (this.isPlaying) return;

    this.isPlaying = true;
    this.nextNoteTime = this.ctx!.currentTime + 0.1;
    this.beatCount = 0;
    this.scheduler();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerID !== null) {
      window.clearTimeout(this.timerID);
      this.timerID = null;
    }
  }

  private scheduler() {
    if (!this.ctx || !this.isPlaying) return;
    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      this.scheduleStep(this.nextNoteTime);
      this.advanceStep();
    }
    this.timerID = window.setTimeout(() => this.scheduler(), this.lookahead);
  }

  private advanceStep() {
    if (!this.currentParams) {
        this.nextNoteTime += 0.25;
        return;
    }
    const secondsPerBeat = 60.0 / this.currentParams.bpm;
    this.nextNoteTime += 0.25 * secondsPerBeat; 
    this.beatCount++;
  }

  // --- NEW INSTRUMENT SYNTHESIS ---

  private playPiano(freq: number, time: number, intensity: number) {
    if (!this.ctx || !this.masterGain) return;
    
    // 3 Oscillators for richness
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const osc3 = this.ctx.createOscillator();
    
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc3.type = 'triangle';

    osc1.frequency.value = freq;
    osc2.frequency.value = freq;
    osc3.frequency.value = freq / 2; // Sub-harmonic

    const gain = this.ctx.createGain();
    
    // Perussive envelope
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.5 * intensity, time + 0.02); // Attack
    gain.gain.exponentialRampToValueAtTime(0.01, time + 1.5); // Decay

    osc1.connect(gain);
    osc2.connect(gain);
    osc3.connect(gain);
    gain.connect(this.masterGain);

    osc1.start(time);
    osc2.start(time);
    osc3.start(time);
    const stopTime = time + 1.5;
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    osc3.stop(stopTime);
  }

  private playGuitar(freq: number, time: number, intensity: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3000, time);
    filter.frequency.exponentialRampToValueAtTime(100, time + 0.3); // Pluck effect

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.4 * intensity, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 1.0);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 1.0);
  }

  private playStrings(freq: number, time: number, intensity: number, isCello: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;

    // Vibrato
    const vibOsc = this.ctx.createOscillator();
    vibOsc.frequency.value = 6; 
    const vibGain = this.ctx.createGain();
    vibGain.gain.value = 5; 
    vibOsc.connect(vibGain);
    vibGain.connect(osc.frequency);
    vibOsc.start(time);
    vibOsc.stop(time + 1.5);

    const filter = this.ctx.createBiquadFilter();
    filter.type = isCello ? 'lowpass' : 'bandpass';
    filter.frequency.value = isCello ? 800 : 2000;

    const gain = this.ctx.createGain();
    // Slow attack (bowing)
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.3 * intensity, time + 0.3); 
    gain.gain.linearRampToValueAtTime(0, time + 1.5);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 1.5);
  }

  private playBassGuitar(freq: number, time: number, intensity: number) {
     if (!this.ctx || !this.masterGain) return;
     const osc = this.ctx.createOscillator();
     osc.type = 'square'; // Punchier
     osc.frequency.value = freq;

     const filter = this.ctx.createBiquadFilter();
     filter.type = 'lowpass';
     filter.frequency.setValueAtTime(800, time);
     filter.frequency.exponentialRampToValueAtTime(100, time + 0.3);

     const gain = this.ctx.createGain();
     gain.gain.setValueAtTime(0.6 * intensity, time);
     gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);

     osc.connect(filter);
     filter.connect(gain);
     gain.connect(this.masterGain);
     
     osc.start(time);
     osc.stop(time + 0.5);
  }

  // --- EXISTING DRUMS & SYNTH ---

  private playKick(time: number, intensity: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(0.01, time + 0.5);
    gain.gain.setValueAtTime(0.8 * intensity, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + 0.5);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.5);
  }

  private playSnare(time: number, intensity: number) {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = this.ctx.sampleRate * 0.2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 1000;
    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.3 * intensity, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(time);
  }

  private playHiHat(time: number, open: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const bufferSize = this.ctx.sampleRate * (open ? 0.3 : 0.05);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5000;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.15, time);
    gain.gain.exponentialRampToValueAtTime(0.01, time + (open ? 0.2 : 0.05));
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
  }

  private playPolyPad(freqs: number[], time: number, intensity: number) {
    if (!this.ctx || !this.masterGain) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.15 * intensity;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 800;
    gain.connect(filter);
    filter.connect(this.masterGain);

    freqs.forEach(freq => {
        const osc = this.ctx!.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = freq;
        osc.connect(gain);
        osc.start(time);
        osc.stop(time + 2.0);
    });

    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(0.2 * intensity, time + 0.5);
    gain.gain.linearRampToValueAtTime(0, time + 2.0);
  }

  // --- SCHEDULING LOGIC ---

  private scheduleStep(time: number) {
    if (!this.currentParams) return;
    const { instrumentation, intensity, rootNote, scale, mainInstrument } = this.currentParams;
    const step = this.beatCount % 16;
    
    const intervals = this.getIntervalsForScale(scale);
    const getFreq = (intervalOffset: number, octaveOffset: number) => {
        return this.getNoteFreq(rootNote, intervals[intervalOffset % intervals.length], octaveOffset);
    };

    // 1. DRUMS
    if (instrumentation.useDrums) {
        if (step % 4 === 0) this.playKick(time, intensity);
        if (step % 8 === 4) this.playSnare(time, intensity);
        if (step % 2 === 0) this.playHiHat(time, step % 4 !== 0);
    }

    // 2. BASS
    if (instrumentation.useBass) {
        if (step % 4 === 0 || (Math.random() < intensity && step % 2 === 0)) {
            const interval = Math.random() > 0.7 ? 4 : 0;
            const freq = getFreq(interval, -2);
            // Use BassGuitar synth if main instrument is acoustic
            if (mainInstrument === 'BassGuitar' || mainInstrument === 'Guitar') {
                this.playBassGuitar(freq, time, intensity);
            } else {
                this.playBassGuitar(freq, time, intensity); // Use BassGuitar mostly for better sound
            }
        }
    }

    // 3. PADS
    if (instrumentation.usePad && (step % 16 === 0 || step % 16 === 8)) {
        const rootIdx = Math.floor(Math.random() * intervals.length);
        const freq1 = getFreq(rootIdx, -1);
        const freq2 = getFreq((rootIdx + 2), -1);
        const freq3 = getFreq((rootIdx + 4), -1);
        this.playPolyPad([freq1, freq2, freq3], time, intensity);
    }

    // 4. MAIN MELODY / INSTRUMENT
    // Scale probability with intensity
    let prob = intensity * 0.5;
    if (this.currentParams.detectedGesture !== 'None') prob = 0.8;

    if (step % 2 === 0 && Math.random() < prob) {
         const idx = Math.floor(Math.random() * intervals.length);
         const freq = getFreq(idx, 0);

         switch (mainInstrument) {
            case 'Piano':
                this.playPiano(freq, time, intensity);
                break;
            case 'Guitar':
                this.playGuitar(freq, time, intensity);
                break;
            case 'Violin':
                this.playStrings(freq, time, intensity, false);
                break;
            case 'Cello':
                this.playStrings(getFreq(idx, -1), time, intensity, true); // Octave down
                break;
            case 'Synth':
            default:
                 // Use a simple square lead for synth
                this.playGuitar(freq, time, intensity); // Fallback to guitar-ish sound for now or implement playLead
                break;
         }
    }
  }

  // Helpers
  private getIntervalsForScale(scale: MusicalScale): number[] {
     switch (scale) {
      case MusicalScale.MAJOR: return [0, 2, 4, 5, 7, 9, 11];
      case MusicalScale.MINOR: return [0, 2, 3, 5, 7, 8, 10];
      case MusicalScale.PENTATONIC_MAJOR: return [0, 2, 4, 7, 9];
      case MusicalScale.PENTATONIC_MINOR: return [0, 3, 5, 7, 10];
      case MusicalScale.DORIAN: return [0, 2, 3, 5, 7, 9, 10];
      case MusicalScale.LYDIAN: return [0, 2, 4, 6, 7, 9, 11];
      default: return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    }
  }

  private getNoteFreq(root: string, interval: number, octaveOffset: number): number {
    const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const regex = /([A-G]#?)(\d)/;
    const match = root.match(regex);
    if (!match) return 440;
    let currentNote = match[1];
    let octave = parseInt(match[2]);
    let noteIndex = noteNames.indexOf(currentNote);
    let targetIndex = noteIndex + interval;
    let targetOctave = octave + octaveOffset;
    while (targetIndex >= 12) { targetIndex -= 12; targetOctave++; }
    while (targetIndex < 0) { targetIndex += 12; targetOctave--; }
    const targetNoteName = noteNames[targetIndex] + targetOctave;
    return NOTES[targetNoteName] || 440;
  }
}

export const audioEngine = new AudioEngine();