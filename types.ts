export enum AppMode {
  CANVAS = 'CANVAS',
  CAMERA = 'CAMERA',
  CHAT = 'CHAT'
}

export enum MusicalScale {
  MAJOR = 'Major',
  MINOR = 'Minor',
  PENTATONIC_MAJOR = 'Pentatonic Major',
  PENTATONIC_MINOR = 'Pentatonic Minor',
  CHROMATIC = 'Chromatic',
  DORIAN = 'Dorian',
  LYDIAN = 'Lydian'
}

export type MainInstrument = 'Synth' | 'Piano' | 'Guitar' | 'Violin' | 'Cello' | 'BassGuitar';

export interface MusicParameters {
  bpm: number;
  rootNote: string; // e.g., "C4"
  scale: MusicalScale;
  mood: string;
  detectedGesture?: string; 
  detectedEmotion?: string; 
  intensity: number; // 0.0 to 1.0
  mainInstrument: MainInstrument; // New field
  instrumentation: {
    usePad: boolean;
    useBass: boolean;
    useDrums: boolean;
  };
  description: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  image?: string;
  isThinking?: boolean;
}
