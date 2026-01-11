
export interface GolfRound {
  id: string;
  date: string;
  region: string;
  weather: string;
  courseName: string;
  scoreImage?: string;
  voiceNote?: string; // Base64 or Text transcription
  totalScore: number;
  targetScore?: number; // New field
  fairwaysHit?: number; // Out of 14 (typical)
  greensInRegulation?: number; // Out of 18
  putts?: number;
  // Strokes Gained Data (Estimated)
  strokesGained?: {
    total: number;
    tee: number;      // Off-the-Tee
    approach: number; // Approach-the-Green
    around: number;   // Around-the-Green
    putting: number;  // Putting
  };
  // Dispersion data
  fairwayStats?: {
    left: number;
    center: number; // Hits
    right: number;
  };
  greenStats?: {
    hit: number;
    left: number;
    right: number;
    long: number;
    short: number;
  };
  // Key Shot Logs
  shotLogs?: ShotLog[];
  strengths?: string[];
  weaknesses?: string[];
  analysis: string;
  timestamp: number;
  lat?: number;
  lng?: number;
  partners?: {
    name: string;
    score?: number;
  }[];
  pars?: number[];
  holes?: HoleLog[]; // Added for historical analysis
}

export interface SavedCourse {
  name: string;
  region: string;
  pars: number[];
  lastPlayed: number;
  lat?: number;
  lng?: number;
}

export interface ShotLog {
  id: string;
  club: string;
  result: 'Good' | 'Left' | 'Right' | 'Short' | 'Long' | 'Duff' | 'Top' | 'Bunker';
  distance?: number;
}

export enum WeatherType {
  Sunny = '晴れ',
  Cloudy = '曇り',
  Rainy = '雨',
  Windy = '強風',
  Snowy = '雪'
}

export interface AnalysisResponse {
  score: number;
  fairwaysHit?: number;
  greensInRegulation?: number;
  putts?: number;
  fairwayStats?: { left: number; center: number; right: number };
  greenStats?: { hit: number; left: number; right: number; long: number; short: number };
  strokesGained?: {
    total: number;
    tee: number;
    approach: number;
    around: number;
    putting: number;
  };
  summary: string;
  strengths: string[];
  weaknesses: string[];
  advice: string;
}

// Active Round Mode Types
export interface HoleLog {
  holeNumber: number;
  par: number;
  score: number;
  putts: number;
  note: string;
  timestamp: number;
}

export interface ActiveRound {
  startTime: number;
  courseName: string;
  region: string;
  weather: WeatherType;
  pars: number[]; // 18 holes
  holes: HoleLog[];
  partners: { name: string, score: string }[];
  targetScore?: number; // New field
}
