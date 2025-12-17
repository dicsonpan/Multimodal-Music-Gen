import { GoogleGenAI, Type, Schema } from "@google/genai";
import { MusicParameters, MusicalScale } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const MUSIC_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    bpm: { type: Type.NUMBER, description: "Tempo (70-160)" },
    rootNote: { type: Type.STRING, description: "Root note e.g. C4, G3" },
    scale: { type: Type.STRING, enum: ['Major', 'Minor', 'Pentatonic Major', 'Pentatonic Minor', 'Dorian'] },
    mood: { type: Type.STRING },
    detectedGesture: { type: Type.STRING },
    detectedEmotion: { type: Type.STRING },
    intensity: { type: Type.NUMBER },
    mainInstrument: { 
        type: Type.STRING, 
        enum: ['Synth', 'Piano', 'Guitar', 'Violin', 'Cello', 'BassGuitar'],
        description: "Best instrument for the vibe"
    },
    instrumentation: {
      type: Type.OBJECT,
      properties: {
        usePad: { type: Type.BOOLEAN },
        useBass: { type: Type.BOOLEAN },
        useDrums: { type: Type.BOOLEAN }
      },
      required: ["usePad", "useBass", "useDrums"]
    },
    description: { type: Type.STRING }
  },
  required: ["bpm", "rootNote", "scale", "mood", "intensity", "mainInstrument", "instrumentation", "description"]
};

export const analyzeVisualForMusic = async (base64Image: string, base64Audio?: string): Promise<MusicParameters> => {
  const cleanImage = base64Image.replace(/^data:image\/(png|jpeg|webp);base64,/, "");
  
  const parts: any[] = [
    { inlineData: { mimeType: "image/jpeg", data: cleanImage } }
  ];

  if (base64Audio) {
    const cleanAudio = base64Audio.replace(/^data:audio\/[a-z0-9]+;base64,/, "");
    parts.push({ inlineData: { mimeType: "audio/wav", data: cleanAudio } });
  }

  const prompt = `
    Analyze for real-time generative music. 
    Map visual/audio cues to:
    1. Gesture/Movement -> BPM & Intensity.
    2. Emotion/Colors -> Scale & Root Note.
    3. Vibe -> Instrument.
    
    Rules:
    - Sad/Deep -> Cello/Piano.
    - Happy/Bright -> Guitar/Synth/Piano.
    - Intense/Angry -> Violin/BassGuitar.
    - Calm -> Piano/Pad.
    
    Return JSON only.
  `;

  parts.push({ text: prompt });

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: { parts },
      config: {
        responseMimeType: "application/json",
        responseSchema: MUSIC_SCHEMA,
      }
    });

    let text = response.text || "{}";
    const firstBrace = text.indexOf('{');
    const lastBrace = text.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        text = text.substring(firstBrace, lastBrace + 1);
    } else {
        text = text.replace(/^```json\s*/, "").replace(/```$/, "").trim();
    }

    return JSON.parse(text) as MusicParameters;
  } catch (error: any) {
    console.error("Gemini Analysis Error:", error);

    // CRITICAL: Throw on Rate Limit so UI can backoff
    if (
        error.status === 429 || 
        error.status === 'RESOURCE_EXHAUSTED' || 
        (error.message && error.message.includes('429')) ||
        (error.message && error.message.includes('quota'))
    ) {
        throw new Error("QUOTA_EXCEEDED");
    }

    // Fallback for other errors (parsing, network blip)
    return {
      bpm: 100,
      rootNote: 'C4',
      scale: MusicalScale.MAJOR,
      mood: 'Connection Error',
      intensity: 0.5,
      mainInstrument: 'Piano',
      detectedGesture: "None",
      detectedEmotion: "Neutral",
      instrumentation: { usePad: true, useBass: true, useDrums: true },
      description: "Fallback due to connection error."
    };
  }
};