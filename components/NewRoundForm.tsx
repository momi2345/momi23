
import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { Camera, Mic, Save, Loader2, Info, ChevronRight, ChevronLeft, MapPin, Calendar, Wind, MessageSquare, Sparkles, Search, Map as MapIcon, Globe, Navigation, SlidersHorizontal, X, Edit3, Target, Flag, Hash, ListFilter, Square, Users, Plus, Trash2, Check, Filter, Club, Star, ChevronDown, ChevronUp, PlayCircle, RotateCcw, RotateCw } from 'lucide-react';
import { GolfRound, WeatherType, ShotLog, SavedCourse, ActiveRound } from '../types';
import { analyzeGolfPerformance, searchGolfCourses, transcribeAudio, parseRoundInfoFromVoice } from '../services/gemini';
import { searchLocalCourses } from '../data/courses';

interface Props {
  onSave: (round: GolfRound) => void;
  onStartActiveMode?: (activeData: Partial<ActiveRound>) => void;
  savedCourses?: SavedCourse[];
  pastRounds?: GolfRound[];
  initialData?: { course: string, region: string, lat?: number, lng?: number };
  initialRound?: GolfRound; // Add support for editing
  isHighContrast?: boolean;
}

const PREFECTURES = [
  "北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
  "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
  "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県",
  "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県",
  "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県",
  "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県",
  "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"
];

interface CourseSuggestion {
  name: string;
  address: string;
  lat?: number;
  lng?: number;
  rating?: string;
  price?: string;
  difficulty?: string;
  description?: string;
}

const DEFAULT_PARS = [4, 4, 3, 4, 4, 3, 4, 5, 4, 4, 4, 3, 4, 4, 3, 4, 5, 4]; // Total 72

// Undo/Redo Snapshot Type
type FormSnapshot = {
  manualStats: { score: string; putts: string };
  voiceNoteText: string;
  partners: { name: string; score: string }[];
};

const NewRoundForm: React.FC<Props> = ({ onSave, onStartActiveMode, savedCourses = [], pastRounds = [], initialData, initialRound, isHighContrast = false }) => {
  const [loading, setLoading] = useState(false);
  const [savingSuccess, setSavingSuccess] = useState(false);
  const [searchingCourses, setSearchingCourses] = useState(false);
  
  // Step 1: Basic Info
  const [course, setCourse] = useState('');
  const [region, setRegion] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [weather, setWeather] = useState<WeatherType>(WeatherType.Sunny);
  const [selectedCoords, setSelectedCoords] = useState<{lat: number, lng: number} | null>(null);
  const [targetScore, setTargetScore] = useState<string>('90'); // New Target Score State
  
  // Voice Setup State
  const [isVoiceSetupRecording, setIsVoiceSetupRecording] = useState(false);
  const [isAnalyzingVoice, setIsAnalyzingVoice] = useState(false);
  const voiceSetupMediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceSetupChunksRef = useRef<Blob[]>([]);

  // Course PAR Info
  const [pars, setPars] = useState<number[]>(DEFAULT_PARS);
  const [showParEditor, setShowParEditor] = useState(false);
  
  // Partners State
  const [partners, setPartners] = useState<{name: string, score: string}[]>([]);
  const [newPartnerName, setNewPartnerName] = useState('');
  
  // New Search Logic State
  const [selectedPrefecture, setSelectedPrefecture] = useState('');
  const [keyword, setKeyword] = useState('');
  const [courseSuggestions, setCourseSuggestions] = useState<CourseSuggestion[]>([]);
  const [showSearchModal, setShowSearchModal] = useState(false);
  
  const [filterRating, setFilterRating] = useState('');
  const [filterPrice, setFilterPrice] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState('');

  // Step 2: Scorecard & Shots
  const [entryMethod, setEntryMethod] = useState<'scan' | 'manual'>('scan');
  const [image, setImage] = useState<string | null>(null);
  const [manualStats, setManualStats] = useState({
    score: '',
    putts: ''
  });
  
  // Step 3: Memo & Voice
  const [voiceNoteText, setVoiceNoteText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  
  const [step, setStep] = useState(1);
  const [analysisStep, setAnalysisStep] = useState(0);

  // Undo/Redo State
  const [history, setHistory] = useState<FormSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<FormSnapshot[]>([]);
  const historyTimeout = useRef<any>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef({ course, region, date, weather, image, voiceNoteText, selectedCoords, entryMethod, manualStats, partners, targetScore });
  stateRef.current = { course, region, date, weather, image, voiceNoteText, selectedCoords, entryMethod, manualStats, partners, targetScore };

  const analysisMessages = [
    "Geminiビジョンがスコアカードをスキャン中...",
    "ホールごとの統計データを抽出中...",
    "スコアとパット数を分析中...",
    "AIコーチによるテクニカルアドバイスを作成中...",
    "パフォーマンスレポートを最終出力中..."
  ];

  // --- Undo/Redo Logic ---
  const saveToHistory = () => {
     const snapshot: FormSnapshot = { 
         manualStats: { ...manualStats }, 
         voiceNoteText, 
         partners: partners.map(p => ({ ...p })) 
     };
     setHistory(prev => [...prev, snapshot]);
     setRedoStack([]);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    const current: FormSnapshot = { 
        manualStats: { ...manualStats }, 
        voiceNoteText, 
        partners: partners.map(p => ({ ...p })) 
    };
    
    setRedoStack(prev => [current, ...prev]);
    setHistory(prev => prev.slice(0, -1));
    
    setManualStats(previous.manualStats);
    setVoiceNoteText(previous.voiceNoteText);
    setPartners(previous.partners);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    const current: FormSnapshot = { 
        manualStats: { ...manualStats }, 
        voiceNoteText, 
        partners: partners.map(p => ({ ...p })) 
    };

    setHistory(prev => [...prev, current]);
    setRedoStack(prev => prev.slice(1));

    setManualStats(next.manualStats);
    setVoiceNoteText(next.voiceNoteText);
    setPartners(next.partners);
  };

  // Wrapper to capture history before changing input
  const handleChangeWithHistory = (updateFn: () => void) => {
      // Capture history on the "leading edge" of a typing session
      if (!historyTimeout.current) {
          saveToHistory();
      }
      // Reset timeout
      if (historyTimeout.current) clearTimeout(historyTimeout.current);
      historyTimeout.current = setTimeout(() => {
          historyTimeout.current = null;
      }, 1000); // 1 second debounce for "session"
      
      updateFn();
  };

  const handleExplicitAction = (actionFn: () => void) => {
      saveToHistory();
      actionFn();
  };

  const updatePar = (index: number, value: number) => {
    const newPars = [...pars];
    newPars[index] = value;
    setPars(newPars);
  };

  // Apply initial data (Auto-detected course or Edit Mode)
  useEffect(() => {
    if (initialRound) {
        setCourse(initialRound.courseName);
        setRegion(initialRound.region);
        setDate(initialRound.date);
        
        // Handle Weather enum
        const weatherVal = Object.values(WeatherType).find(v => v === initialRound.weather);
        if (weatherVal) setWeather(weatherVal);

        if (initialRound.lat && initialRound.lng) {
            setSelectedCoords({ lat: initialRound.lat, lng: initialRound.lng });
        }
        
        if (initialRound.pars) setPars(initialRound.pars);

        if (initialRound.partners) {
            setPartners(initialRound.partners.map(p => ({
                name: p.name,
                score: p.score !== undefined ? String(p.score) : ''
            })));
        }

        if (initialRound.targetScore) {
            setTargetScore(String(initialRound.targetScore));
        }

        // Stats
        if (initialRound.scoreImage) {
            setEntryMethod('scan');
            setImage(initialRound.scoreImage);
        } else {
            setEntryMethod('manual');
            setManualStats({
                score: String(initialRound.totalScore),
                putts: initialRound.putts !== undefined ? String(initialRound.putts) : ''
            });
        }

        if (initialRound.voiceNote) {
            setVoiceNoteText(initialRound.voiceNote);
        }
    } else if (initialData) {
      setCourse(initialData.course);
      setRegion(initialData.region);
      if (initialData.lat && initialData.lng) {
        setSelectedCoords({ lat: initialData.lat, lng: initialData.lng });
      }
    }
  }, [initialData, initialRound]);

  // Calculate frequent partners (Weighted by current course selection)
  const { usualMembers } = useMemo(() => {
    const counts: Record<string, number> = {};
    const courseSpecificPartners = new Set<string>();
    let courseRoundCount = 0;

    pastRounds.forEach(r => {
      const isSameCourse = course && r.courseName === course;
      if (isSameCourse) courseRoundCount++;

      r.partners?.forEach(p => {
        if (p.name) {
          const weight = isSameCourse ? 3 : 1;
          counts[p.name] = (counts[p.name] || 0) + weight;
          if (isSameCourse) courseSpecificPartners.add(p.name);
        }
      });
    });

    let usuals: string[] = [];
    if (course && courseRoundCount >= 2) {
       usuals = Array.from(courseSpecificPartners).filter(name => {
           return (counts[name] || 0) >= (courseRoundCount * 3) * 0.5; 
       });
    }

    return { frequentPartners: [], usualMembers: usuals };
  }, [pastRounds, course]);

  // Auto-fill PARs if course exists in savedCourses
  useEffect(() => {
    if (course) {
      const existingCourse = savedCourses.find(c => c.name === course);
      if (existingCourse && existingCourse.pars.length === 18) {
        // If editing, only update if the course name is different from the original
        // to avoid overwriting specific edits for the current round being edited.
        if (initialRound) {
           if (course !== initialRound.courseName) {
             setPars(existingCourse.pars);
           }
        } else {
           // New Round: Update pars whenever a matching course is found in history
           setPars(existingCourse.pars);
        }
      }
    }
  }, [course, savedCourses, initialRound]);

  const handleStartActiveMode = () => {
    if (!course) {
      alert("コース名を入力してください");
      return;
    }
    
    // Parse target score safely
    const parsedTarget = parseInt(targetScore);
    const safeTarget = !isNaN(parsedTarget) && parsedTarget > 0 ? parsedTarget : undefined;

    if (onStartActiveMode) {
      onStartActiveMode({
        courseName: course,
        region,
        weather,
        pars,
        partners,
        targetScore: safeTarget
      });
    }
  };

  const startVoiceSetup = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceSetupMediaRecorderRef.current = new MediaRecorder(stream);
      voiceSetupChunksRef.current = [];

      voiceSetupMediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) voiceSetupChunksRef.current.push(e.data);
      };

      voiceSetupMediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(voiceSetupChunksRef.current, { type: 'audio/wav' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          setIsAnalyzingVoice(true);
          try {
            const text = await transcribeAudio(reader.result as string);
            if (text) {
              const info = await parseRoundInfoFromVoice(text);
              
              if (info) {
                if (info.courseName) setCourse(info.courseName);
                if (info.date) setDate(info.date);
                if (info.region) setRegion(info.region);
                if (info.weather) {
                  const weatherMap: Record<string, WeatherType> = {
                    "sunny": WeatherType.Sunny,
                    "cloudy": WeatherType.Cloudy,
                    "rainy": WeatherType.Rainy,
                    "windy": WeatherType.Windy,
                    "snowy": WeatherType.Snowy
                  };
                  if (weatherMap[info.weather.toLowerCase()]) {
                    setWeather(weatherMap[info.weather.toLowerCase()]);
                  }
                }
                if (info.partners && Array.isArray(info.partners)) {
                  // Explicitly save history before bulk updating partners
                  saveToHistory();
                  setPartners(prev => {
                    const newPartners = info.partners.map((p: any) => ({
                      name: p.name,
                      score: p.score ? String(p.score) : ''
                    })).filter((np: any) => !prev.some(p => p.name === np.name));
                    return [...prev, ...newPartners];
                  });
                }
                if (info.myScore) {
                  saveToHistory();
                  setManualStats(prev => ({ ...prev, score: String(info.myScore) }));
                  setEntryMethod('manual');
                }
                
                alert("AIが以下の情報をセットしました:\n" +
                      `コース: ${info.courseName || '不明'}\n` +
                      `日付: ${info.date || '不明'}\n` +
                      `天気: ${info.weather || '不明'}\n` +
                      (info.myScore ? `スコア: ${info.myScore}\n` : '') +
                      (info.partners ? `同伴者: ${info.partners.length}名` : ''));
              }
            }
          } catch (err) {
            console.error("Voice setup failed:", err);
            alert("情報の抽出に失敗しました。");
          } finally {
            setIsAnalyzingVoice(false);
          }
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      voiceSetupMediaRecorderRef.current.start();
      setIsVoiceSetupRecording(true);
    } catch (err) {
      console.error("Failed to start voice setup recording:", err);
      alert("マイクへのアクセスが許可されていません。");
    }
  };

  const stopVoiceSetup = () => {
    if (voiceSetupMediaRecorderRef.current && voiceSetupMediaRecorderRef.current.state === 'recording') {
      voiceSetupMediaRecorderRef.current.stop();
      setIsVoiceSetupRecording(false);
    }
  };

  // ... (rest of the file remains same, keeping imports and other logic)
  const handleSearchCourses = async () => {
    if (!selectedPrefecture && !keyword) {
        alert("都道府県を選択するか、キーワードを入力してください。");
        return;
    }

    setSearchingCourses(true);
    setCourseSuggestions([]);
    
    try {
      const localResults = searchLocalCourses(keyword, selectedPrefecture);
      const formattedLocalResults: CourseSuggestion[] = localResults.map(c => ({
        name: c.name,
        address: c.address,
        description: `ホール数: ${c.holes}, 電話: ${c.phone}`,
      }));

      let apiResults: CourseSuggestion[] = [];
      if (keyword) {
        const filters = {
          rating: filterRating,
          price: filterPrice,
          difficulty: filterDifficulty
        };
        const query = `${selectedPrefecture} ${keyword} ゴルフ場`.trim();
        if (formattedLocalResults.length < 5) {
           apiResults = await searchGolfCourses(query, undefined, filters);
        }
      }

      setCourseSuggestions([...formattedLocalResults, ...apiResults]);
    } catch (error) {
      console.error(error);
      alert("ゴルフ場の検索に失敗しました。");
    } finally {
      setSearchingCourses(false);
    }
  };

  const selectCourse = (suggestion: CourseSuggestion) => {
    setCourse(suggestion.name);
    setRegion(suggestion.address);
    if (suggestion.lat && suggestion.lng) {
      setSelectedCoords({ lat: suggestion.lat, lng: suggestion.lng });
    }
    setShowSearchModal(false);
    setKeyword(''); 
  };

  const addPartner = () => {
    if (newPartnerName.trim()) {
      handleExplicitAction(() => {
        setPartners([...partners, { name: newPartnerName.trim(), score: '' }]);
        setNewPartnerName('');
      });
    }
  };

  const removePartner = (index: number) => {
    handleExplicitAction(() => {
      setPartners(partners.filter((_, i) => i !== index));
    });
  };

  const updatePartnerScore = (index: number, score: string) => {
    handleChangeWithHistory(() => {
        const updated = [...partners];
        updated[index].score = score;
        setPartners(updated);
    });
  };
  
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  // --- Main Recording Logic (Step 3) ---
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      chunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/wav' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          setIsTranscribing(true);
          try {
            const text = await transcribeAudio(reader.result as string);
            // Save history before appending voice text
            saveToHistory();
            setVoiceNoteText(prev => prev + (prev ? ' ' : '') + text);
          } catch (err) {
            console.error("Transcription failed:", err);
            alert("文字起こしに失敗しました。");
          } finally {
            setIsTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Failed to start recording:", err);
      alert("マイクへのアクセスが許可されていません。");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleAnalyzeAndSave = useCallback(async () => {
    if (loading) return;
    const { course, region, date, weather, image, voiceNoteText, selectedCoords, entryMethod, manualStats, partners, targetScore } = stateRef.current;
    
    if (!course || !region) {
      alert('コース名と地域を入力してください');
      setStep(1);
      return;
    }

    if (entryMethod === 'manual') {
        if (!manualStats.score || !manualStats.putts) {
            alert('手動入力の場合は、スコアとパット数を入力してください');
            setStep(2);
            return;
        }
    } else {
        if (!image) {
            alert('スコアカードの画像をアップロードするか、手動入力に切り替えてください');
            setStep(2);
            return;
        }
    }
    
    setLoading(true);
    setAnalysisStep(0);
    const progressInterval = setInterval(() => {
      setAnalysisStep(prev => prev < 4 ? prev + 1 : prev);
    }, 2500);

    try {
      const manualDataObj = entryMethod === 'manual' ? {
        score: parseInt(manualStats.score),
        putts: parseInt(manualStats.putts),
      } : undefined;

      const result = await analyzeGolfPerformance(image, voiceNoteText, {
        date,
        region,
        course,
        weather
      }, manualDataObj);
      
      clearInterval(progressInterval);
      setAnalysisStep(4);

      const newRound: GolfRound = {
        id: initialRound?.id || crypto.randomUUID(), // Maintain ID if editing
        date,
        region,
        weather,
        courseName: course,
        scoreImage: image || undefined,
        voiceNote: voiceNoteText || undefined,
        totalScore: result.score || 0,
        targetScore: targetScore ? parseInt(targetScore) : undefined,
        putts: result.putts,
        strokesGained: result.strokesGained,
        strengths: result.strengths,
        weaknesses: result.weaknesses,
        lat: selectedCoords?.lat || initialRound?.lat,
        lng: selectedCoords?.lng || initialRound?.lng,
        partners: partners.map(p => ({
          name: p.name,
          score: p.score ? parseInt(p.score) : undefined
        })),
        analysis: `${result.summary}\n\n【強み】\n${result.strengths.join('\n')}\n\n【改善点】\n${result.weaknesses.join('\n')}\n\n【アドバイス】\n${result.advice}`,
        timestamp: initialRound?.timestamp || Date.now(),
        pars: pars,
        holes: initialRound?.holes // Persist hole data when editing
      };

      setLoading(false);
      setSavingSuccess(true);
      
      setTimeout(() => {
        onSave(newRound);
      }, 1800);

    } catch (error) {
      clearInterval(progressInterval);
      console.error(error);
      alert('分析中にエラーが発生しました。インターネット接続やAPIキーを確認してください。');
      setLoading(false);
    }
  }, [onSave, loading, pars, initialRound]);

  // Style Helpers
  const cardClass = isHighContrast 
    ? "bg-white border-2 border-black rounded-[1.5rem] shadow-none p-6 md:p-8 text-black" 
    : "glass-card p-6 md:p-8 rounded-[2rem] shadow-2xl";
  
  const inputClass = isHighContrast 
    ? "w-full bg-white border-2 border-black rounded-2xl px-5 py-4 focus:outline-none focus:ring-4 focus:ring-black text-black font-bold placeholder:text-zinc-400"
    : "w-full bg-zinc-900 border border-white/5 rounded-2xl px-5 py-4 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all duration-300";

  const buttonPrimaryClass = isHighContrast
    ? "bg-black text-white border-2 border-black font-black hover:bg-zinc-800"
    : "golf-gradient shadow-xl shadow-emerald-500/20";

  const buttonSecondaryClass = isHighContrast
    ? "bg-white text-black border-2 border-black font-black hover:bg-zinc-100"
    : "bg-zinc-900 border border-white/5 hover:bg-zinc-800 text-zinc-300";

  // --- Success Overlay Render ---
  if (savingSuccess) {
    return (
      <div className={`fixed inset-0 z-[100] flex items-center justify-center p-8 animate-in fade-in duration-300 ${isHighContrast ? 'bg-white/90 backdrop-blur-xl' : 'bg-zinc-950/90 backdrop-blur-xl'}`}>
        <div className={`rounded-[2.5rem] p-10 flex flex-col items-center justify-center text-center shadow-2xl animate-scale-up max-w-sm w-full relative overflow-hidden ${isHighContrast ? 'bg-white border-2 border-black' : 'bg-zinc-900 border border-emerald-500/20'}`}>
           <div className={`relative w-24 h-24 rounded-full flex items-center justify-center mb-6 shadow-lg ${isHighContrast ? 'bg-black shadow-none' : 'bg-emerald-500 shadow-emerald-500/30'}`}>
              <svg className="w-12 h-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                 <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" className="animate-check" />
              </svg>
           </div>
           
           <h2 className={`text-2xl font-black tracking-tight mb-2 ${isHighContrast ? 'text-black' : 'text-white'}`}>{initialRound ? 'Updated!' : 'Analysis Complete!'}</h2>
           <p className={`${isHighContrast ? 'text-black font-bold' : 'text-zinc-400 font-medium'}`}>{initialRound ? 'ラウンドデータを更新しました' : '分析データを保存しました'}</p>
        </div>
      </div>
    );
  }

  // Use the same return structure as before, just ensuring imports and closures are correct
  return (
    <div className="relative max-w-2xl mx-auto space-y-6 md:space-y-8">
      {/* Par Editor Modal */}
      {showParEditor && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setShowParEditor(false)} />
          <div className={`relative w-full max-w-2xl rounded-[2rem] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh] ${isHighContrast ? 'bg-white border-2 border-black' : 'bg-zinc-900 border border-white/10'}`}>
            <div className={`p-5 border-b flex justify-between items-center ${isHighContrast ? 'border-black bg-zinc-50' : 'border-white/5 bg-zinc-900'}`}>
                <div className="flex items-center gap-2">
                    <Flag size={20} className={isHighContrast ? 'text-black' : 'text-emerald-500'} />
                    <h3 className={`font-bold text-lg ${isHighContrast ? 'text-black' : 'text-white'}`}>各ホールのPAR設定</h3>
                </div>
                <button onClick={() => setShowParEditor(false)} className={`p-2 rounded-full ${isHighContrast ? 'hover:bg-zinc-200 text-black' : 'hover:bg-white/10 text-zinc-400 hover:text-white'}`}>
                    <X size={24} />
                </button>
            </div>
            
            <div className="p-6 overflow-y-auto custom-scrollbar">
                {/* OUT (1-9) */}
                <div className="mb-8">
                    <div className="flex justify-between items-end mb-3 border-b border-dashed border-zinc-700 pb-1">
                        <h4 className={`text-sm font-black uppercase tracking-widest ${isHighContrast ? 'text-black' : 'text-emerald-400'}`}>OUT (Hole 1-9)</h4>
                        <span className={`text-xs font-bold ${isHighContrast ? 'text-zinc-600' : 'text-zinc-500'}`}>Sub: {pars.slice(0, 9).reduce((a, b) => a + b, 0)}</span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
                        {pars.slice(0, 9).map((p, i) => (
                            <div key={i} className="flex flex-col items-center gap-1.5">
                                <span className={`text-[10px] font-bold ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>{i + 1}H</span>
                                <input
                                    type="number"
                                    min="3" max="6"
                                    value={p}
                                    onChange={(e) => updatePar(i, parseInt(e.target.value) || 4)}
                                    className={`w-full text-center py-3 rounded-xl font-bold text-lg focus:outline-none transition-all ${
                                        isHighContrast 
                                        ? 'bg-zinc-100 border-2 border-transparent focus:border-black text-black' 
                                        : 'bg-black/40 border border-white/10 focus:border-emerald-500 text-white focus:bg-emerald-500/10'
                                    }`}
                                />
                            </div>
                        ))}
                    </div>
                </div>
                
                {/* IN (10-18) */}
                <div>
                    <div className="flex justify-between items-end mb-3 border-b border-dashed border-zinc-700 pb-1">
                        <h4 className={`text-sm font-black uppercase tracking-widest ${isHighContrast ? 'text-black' : 'text-emerald-400'}`}>IN (Hole 10-18)</h4>
                        <span className={`text-xs font-bold ${isHighContrast ? 'text-zinc-600' : 'text-zinc-500'}`}>Sub: {pars.slice(9, 18).reduce((a, b) => a + b, 0)}</span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-9 gap-2">
                        {pars.slice(9, 18).map((p, i) => (
                            <div key={i + 9} className="flex flex-col items-center gap-1.5">
                                <span className={`text-[10px] font-bold ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>{i + 10}H</span>
                                <input
                                    type="number"
                                    min="3" max="6"
                                    value={p}
                                    onChange={(e) => updatePar(i + 9, parseInt(e.target.value) || 4)}
                                    className={`w-full text-center py-3 rounded-xl font-bold text-lg focus:outline-none transition-all ${
                                        isHighContrast 
                                        ? 'bg-zinc-100 border-2 border-transparent focus:border-black text-black' 
                                        : 'bg-black/40 border border-white/10 focus:border-emerald-500 text-white focus:bg-emerald-500/10'
                                    }`}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
            
            <div className={`p-5 border-t flex justify-between items-center ${isHighContrast ? 'border-black bg-zinc-50' : 'border-white/5 bg-zinc-900'}`}>
                <div className="flex items-baseline gap-2">
                    <span className={`text-xs font-bold uppercase ${isHighContrast ? 'text-zinc-600' : 'text-zinc-500'}`}>TOTAL PAR</span>
                    <span className={`font-black text-3xl ${isHighContrast ? 'text-black' : 'text-emerald-400'}`}>{pars.reduce((a, b) => a + b, 0)}</span>
                </div>
                <button
                    onClick={() => setShowParEditor(false)}
                    className={`px-8 py-3 rounded-xl font-bold text-sm shadow-lg transition-transform active:scale-95 ${isHighContrast ? 'bg-black text-white hover:bg-zinc-800' : 'bg-emerald-500 text-black hover:bg-emerald-400'}`}
                >
                    設定完了
                </button>
            </div>
          </div>
        </div>
      )}

      {/* Search Results Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-12 md:pt-24">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={() => setShowSearchModal(false)} />
          <div className={`relative rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl animate-in zoom-in-95 duration-200 overflow-hidden ${isHighContrast ? 'bg-white border-2 border-black text-black' : 'bg-zinc-900 border border-white/10 text-white'}`}>
            <div className={`p-4 border-b sticky top-0 z-10 flex flex-col gap-3 ${isHighContrast ? 'bg-white border-black' : 'bg-zinc-900/95 backdrop-blur-md border-white/5'}`}>
               <div className="flex justify-between items-center">
                  <h3 className={`font-bold text-lg flex items-center gap-2 ${isHighContrast ? 'text-black' : 'text-white'}`}>
                    <Search size={18} className={isHighContrast ? "text-black" : "text-emerald-500"} /> 
                    ゴルフ場を選択
                  </h3>
                  <button onClick={() => setShowSearchModal(false)} className={`p-2 rounded-full transition-colors ${isHighContrast ? 'bg-zinc-200 text-black hover:bg-zinc-300' : 'bg-zinc-800 text-zinc-400 hover:text-white'}`}>
                     <X size={20}/>
                  </button>
               </div>

               <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <div className="relative w-1/3 shrink-0">
                      <select 
                        value={selectedPrefecture}
                        onChange={(e) => setSelectedPrefecture(e.target.value)}
                        className={`w-full h-12 rounded-xl pl-3 pr-8 text-sm outline-none appearance-none transition-colors cursor-pointer ${
                            isHighContrast 
                            ? 'bg-white border-2 border-black text-black focus:ring-2 focus:ring-black' 
                            : 'bg-black/40 border border-white/5 text-zinc-200 focus:border-emerald-500'
                        }`}
                      >
                        <option value="">都道府県</option>
                        {PREFECTURES.map(p => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                      <ChevronRight className={`absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 rotate-90 pointer-events-none ${isHighContrast ? 'text-black' : 'text-zinc-500'}`} />
                    </div>

                    <div className="relative flex-1">
                      <input 
                        type="text" 
                        value={keyword}
                        onChange={(e) => setKeyword(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearchCourses()}
                        placeholder="ゴルフ場名・キーワード"
                        className={`w-full h-12 rounded-xl pl-4 pr-12 text-sm outline-none transition-colors ${
                            isHighContrast 
                            ? 'bg-white border-2 border-black text-black placeholder:text-zinc-500 focus:ring-2 focus:ring-black' 
                            : 'bg-black/40 border border-white/5 text-white placeholder:text-zinc-600 focus:border-emerald-500'
                        }`}
                      />
                      <button 
                        onClick={handleSearchCourses}
                        disabled={searchingCourses}
                        className={`absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg disabled:opacity-50 transition-colors ${
                            isHighContrast ? 'bg-black text-white hover:bg-zinc-800' : 'bg-emerald-500 text-black hover:bg-emerald-400'
                        }`}
                      >
                        {searchingCourses ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                      </button>
                    </div>
                  </div>
               </div>
            </div>

            <div className={`overflow-y-auto p-4 space-y-3 custom-scrollbar flex-1 ${isHighContrast ? 'bg-zinc-50' : 'bg-black/20'}`}>
               {courseSuggestions.length > 0 ? (
                 <>
                   <p className={`text-[10px] uppercase font-bold tracking-wider px-1 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>{courseSuggestions.length}件見つかりました</p>
                   {courseSuggestions.map((suggestion, i) => (
                      <button 
                        key={i} 
                        onClick={() => selectCourse(suggestion)} 
                        className={`w-full text-left p-4 rounded-2xl transition-all group flex flex-col gap-2 ${
                            isHighContrast 
                            ? 'bg-white border-2 border-black hover:bg-zinc-100 text-black' 
                            : 'bg-zinc-900 border border-white/5 hover:bg-emerald-500/10 hover:border-emerald-500/30'
                        }`}
                      >
                         <div className="flex justify-between items-start w-full">
                            <h4 className={`font-bold text-lg transition-colors ${isHighContrast ? 'text-black' : 'text-zinc-100 group-hover:text-emerald-400'}`}>{suggestion.name}</h4>
                            {suggestion.rating && (
                               <span className={`flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full shrink-0 ${
                                   isHighContrast ? 'bg-black text-white' : 'text-yellow-400 bg-yellow-400/10 border border-yellow-400/20'
                               }`}>
                                  <Star size={10} fill="currentColor"/> {suggestion.rating}
                               </span>
                            )}
                         </div>
                         
                         <p className={`text-sm flex items-center gap-1.5 ${isHighContrast ? 'text-zinc-700' : 'text-zinc-400'}`}><MapPin size={12} className={isHighContrast ? "text-black" : "text-zinc-500"}/> {suggestion.address}</p>
                         
                         <div className="flex flex-wrap gap-2 mt-1">
                            {suggestion.price && <span className={`px-2 py-0.5 rounded-lg text-[10px] ${isHighContrast ? 'bg-zinc-200 text-black border border-black' : 'bg-white/5 text-zinc-300 border border-white/5'}`}>{suggestion.price}</span>}
                            {suggestion.difficulty && <span className={`px-2 py-0.5 rounded-lg text-[10px] ${isHighContrast ? 'bg-zinc-200 text-black border border-black' : 'bg-white/5 text-zinc-300 border border-white/5'}`}>{suggestion.difficulty}</span>}
                         </div>
                      </button>
                   ))}
                 </>
               ) : (
                  <div className={`text-center py-12 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                     {searchingCourses ? (
                       <div className="flex flex-col items-center">
                         <Loader2 size={32} className="animate-spin mb-2 opacity-50"/>
                         <p>検索中...</p>
                       </div>
                     ) : (
                       <>
                         <Search size={32} className="mx-auto mb-2 opacity-30"/>
                         <p>条件を入力して検索してください</p>
                       </>
                     )}
                  </div>
               )}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between px-2">
        <div className="flex flex-col">
          <div className="flex items-center gap-3">
            <h1 className={`text-2xl md:text-3xl font-bold ${isHighContrast ? 'text-black' : 'text-white'}`}>{initialRound ? 'ラウンド編集' : '新規ラウンド登録'}</h1>
          </div>
          <p className={`${isHighContrast ? 'text-zinc-600 font-bold' : 'text-zinc-500'} text-sm mt-1`}>
            ステップ {step} / 3: {step === 1 ? '基本情報' : step === 2 ? 'スコア' : '状況・メモ'}
          </p>
        </div>
        <div className="flex gap-1.5">
            {[1, 2, 3].map(i => (
                <div key={i} className={`h-1.5 rounded-full transition-all duration-300 ${
                    step === i 
                    ? (isHighContrast ? 'w-8 bg-black' : 'w-8 bg-emerald-500') 
                    : (isHighContrast ? 'w-3 bg-zinc-300' : 'w-3 bg-zinc-800')
                }`} />
            ))}
        </div>
      </div>

      <div key={step} className="animate-in fade-in slide-in-from-right-4 duration-500 relative">
      
      {/* Undo/Redo Controls */}
      <div className="absolute top-0 right-0 z-10 flex gap-2 -mt-10 md:-mt-12">
         <button 
           onClick={handleUndo} 
           disabled={history.length === 0}
           className={`p-2 rounded-full transition-all disabled:opacity-30 ${isHighContrast ? 'bg-white border border-black hover:bg-zinc-100 text-black' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-white/10'}`}
           title="元に戻す"
         >
            <RotateCcw size={16} />
         </button>
         <button 
           onClick={handleRedo} 
           disabled={redoStack.length === 0}
           className={`p-2 rounded-full transition-all disabled:opacity-30 ${isHighContrast ? 'bg-white border border-black hover:bg-zinc-100 text-black' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-white/10'}`}
           title="やり直す"
         >
            <RotateCw size={16} />
         </button>
      </div>

      {step === 1 && (
        <div className={`${cardClass} space-y-6`}>
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${isHighContrast ? 'bg-black text-white' : 'bg-emerald-500/10 text-emerald-500'}`}><Info size={20}/></div>
              <h2 className={`text-lg font-bold ${isHighContrast ? 'text-black' : 'text-white'}`}>ラウンド基本情報</h2>
            </div>
          </div>

          {!initialRound && (
            <div className={`rounded-2xl p-4 flex items-center justify-between relative overflow-hidden group ${isHighContrast ? 'bg-zinc-100 border-2 border-black' : 'bg-emerald-500/5 border border-emerald-500/20'}`}>
               <div className={`absolute inset-0 transition-colors ${isHighContrast ? '' : 'bg-emerald-500/5 group-hover:bg-emerald-500/10'}`} />
               <div className="relative flex items-center gap-3">
                 <div className={`p-3 rounded-full transition-colors duration-300 ${
                     isVoiceSetupRecording 
                     ? 'bg-red-500 text-white' 
                     : (isHighContrast ? 'bg-black text-white' : 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20')
                 }`}>
                   {isAnalyzingVoice ? <Loader2 size={20} className="animate-spin" /> : <Mic size={20} />}
                 </div>
                 <div>
                   <h3 className={`font-bold text-sm ${isHighContrast ? 'text-black' : 'text-zinc-100'}`}>AIで一括入力</h3>
                   <p className={`text-xs ${isHighContrast ? 'text-zinc-600' : 'text-zinc-400'}`}>「昨日、成田GCで85でした」と話すだけ</p>
                 </div>
               </div>
               <button 
                 onClick={isVoiceSetupRecording ? stopVoiceSetup : startVoiceSetup}
                 disabled={isAnalyzingVoice}
                 className={`relative px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                   isVoiceSetupRecording 
                     ? (isHighContrast ? 'bg-red-600 text-white border-2 border-black' : 'bg-red-500 text-white shadow-lg shadow-red-500/30') 
                     : (isHighContrast ? 'bg-white text-black border-2 border-black hover:bg-zinc-100' : 'bg-white/10 text-white border border-white/10 hover:bg-white/20')
                 }`}
               >
                 {isAnalyzingVoice ? '解析中...' : isVoiceSetupRecording ? (
                    <div className="flex items-center gap-2">
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                        </span>
                        <span>録音停止</span>
                    </div>
                 ) : 'スタート'}
               </button>
            </div>
          )}
          
          <div className="space-y-6">
            <div className="space-y-3 relative z-20">
              <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-2 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                <Search size={14}/> ゴルフ場検索
              </label>
              
              <button 
                onClick={() => setShowSearchModal(true)}
                className={`w-full p-4 rounded-2xl flex items-center justify-between group transition-all ${
                    isHighContrast 
                    ? 'bg-white border-2 border-black hover:bg-zinc-50' 
                    : 'bg-zinc-900 border border-white/10 hover:border-emerald-500/50'
                }`}
              >
                <div className="flex items-center gap-3">
                    <div className={`p-3 rounded-xl transition-colors ${
                        isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 group-hover:bg-emerald-500/20 group-hover:text-emerald-400'
                    }`}>
                        <Search size={20} />
                    </div>
                    <div className="text-left">
                        <span className={`block text-sm font-bold ${isHighContrast ? 'text-black' : 'text-zinc-200'}`}>ゴルフ場を検索・選択</span>
                        <span className={`block text-xs ${isHighContrast ? 'text-zinc-600' : 'text-zinc-500'}`}>エリアやキーワードから探す</span>
                    </div>
                </div>
                <ChevronRight size={18} className={isHighContrast ? "text-black" : "text-zinc-600 group-hover:text-zinc-300"} />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
               <div className="space-y-2 col-span-1 md:col-span-2">
                 <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>ゴルフ場名 (確定)</label>
                 <input 
                   type="text" 
                   value={course} 
                   onChange={e => setCourse(e.target.value)}
                   placeholder="検索結果から自動入力、または手動入力"
                   className={`${inputClass} text-lg font-medium`}
                 />
               </div>
               
              <div className="space-y-2">
                <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-1.5 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                   <MapPin size={12}/> 地域・住所
                </label>
                <input 
                  type="text" 
                  value={region} 
                  onChange={e => setRegion(e.target.value)}
                  placeholder="例: 東京都狭山市"
                  className={inputClass}
                />
              </div>
              <div className="space-y-2">
                <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-1.5 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                   <Calendar size={12}/> 日付
                </label>
                <input 
                  type="date" 
                  value={date} 
                  onChange={(e) => setDate(e.target.value)}
                  className={`${inputClass} ${isHighContrast ? '' : 'text-white scheme-dark'}`}
                />
              </div>
            </div>

            {/* Target Score Input */}
            <div className="space-y-2">
                <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-1.5 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                   <Target size={12}/> 目標スコア
                </label>
                <input 
                  type="number" 
                  value={targetScore} 
                  onChange={(e) => setTargetScore(e.target.value)}
                  placeholder="90"
                  className={`${inputClass} text-center font-bold text-lg`}
                />
            </div>

            {/* PAR Config Trigger */}
            <div className={`flex items-center justify-between p-4 rounded-2xl border transition-all hover:scale-[1.01] ${isHighContrast ? 'bg-zinc-50 border-black' : 'bg-white/5 border-white/5'}`}>
                <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-emerald-500'}`}>
                        <Flag size={18} />
                    </div>
                    <div>
                        <span className={`block text-sm font-bold ${isHighContrast ? 'text-black' : 'text-zinc-200'}`}>コースPAR設定</span>
                        <span className={`block text-[10px] ${isHighContrast ? 'text-zinc-600' : 'text-zinc-500'}`}>Total Par: {pars.reduce((a, b) => a + b, 0)}</span>
                    </div>
                </div>
                <button
                    onClick={() => setShowParEditor(true)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${isHighContrast ? 'bg-black text-white hover:bg-zinc-800' : 'bg-zinc-800 text-emerald-400 hover:bg-zinc-700 border border-white/5'}`}
                >
                    詳細設定
                </button>
            </div>

            <div className="space-y-3">
              <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-1.5 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                 <Wind size={12}/> 天候
              </label>
              <div className="flex flex-wrap gap-2">
                {Object.values(WeatherType).map(type => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setWeather(type)}
                    className={`px-4 py-2.5 rounded-xl border text-sm font-semibold transition-all btn-interaction ${
                      weather === type 
                      ? (isHighContrast ? 'bg-black text-white border-black' : 'bg-emerald-500/10 border-emerald-500 text-emerald-400')
                      : (isHighContrast ? 'bg-white text-black border-black hover:bg-zinc-100' : 'bg-zinc-900 border-white/5 text-zinc-500 hover:border-white/10')
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
               <div className="flex justify-between items-center">
                   <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-1.5 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                      <Users size={12}/> 同伴者 (パートナー)
                   </label>
               </div>

               <div className={`border rounded-2xl p-4 space-y-3 ${isHighContrast ? 'bg-white border-2 border-black' : 'bg-black/20 border-white/5'}`}>
                  {partners.map((partner, index) => (
                    <div key={index} className={`flex items-center justify-between p-3 rounded-xl border transition-all shadow-sm ${
                        isHighContrast ? 'bg-zinc-100 border-black' : 'bg-zinc-900 border-white/5 hover:border-emerald-500/30'
                    }`}>
                       <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-bold text-sm shadow-inner ${
                              isHighContrast ? 'bg-black text-white' : 'bg-gradient-to-br from-emerald-500/20 to-emerald-500/5 text-emerald-400 border border-emerald-500/10'
                          }`}>
                             {partner.name.charAt(0)}
                          </div>
                          <div className="truncate">
                             <span className={`font-bold block text-sm truncate ${isHighContrast ? 'text-black' : 'text-zinc-100'}`}>{partner.name}</span>
                             <span className={`text-[10px] block ${isHighContrast ? 'text-zinc-600' : 'text-zinc-500'}`}>パートナー</span>
                          </div>
                       </div>
                       
                       <div className="flex items-center gap-3 shrink-0 ml-2">
                           <div className={`flex items-center rounded-lg border p-1 pl-3 gap-2 transition-all ${
                               isHighContrast ? 'bg-white border-black' : 'bg-black/40 border-white/10 focus-within:border-emerald-500/50'
                           }`}>
                              <span className={`text-[9px] font-bold uppercase tracking-widest ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>Score</span>
                              <input 
                                type="number" 
                                placeholder="-" 
                                value={partner.score} 
                                onChange={(e) => updatePartnerScore(index, e.target.value)}
                                className={`w-12 bg-transparent border-l pl-2 text-center text-lg font-bold focus:outline-none ${
                                    isHighContrast ? 'border-black text-black placeholder:text-zinc-400' : 'border-white/5 text-emerald-400 placeholder:text-zinc-700'
                                }`}
                              />
                           </div>

                           <button 
                             onClick={() => removePartner(index)}
                             className={`w-8 h-8 flex items-center justify-center rounded-full transition-colors ${
                                 isHighContrast ? 'text-black hover:bg-zinc-200' : 'text-zinc-600 hover:text-red-400 hover:bg-red-500/10'
                             }`}
                           >
                              <Trash2 size={16} />
                           </button>
                       </div>
                    </div>
                  ))}
                  
                  <div className={`flex items-center gap-2 mt-2 p-1.5 rounded-xl border border-dashed ${isHighContrast ? 'bg-white border-black' : 'bg-zinc-900/50 border-white/5'}`}>
                     <div className={`w-8 h-8 rounded-full flex items-center justify-center ${isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-zinc-500'}`}>
                        <Plus size={14} />
                     </div>
                     <input 
                       type="text" 
                       value={newPartnerName}
                       onChange={(e) => setNewPartnerName(e.target.value)}
                       onKeyDown={(e) => e.key === 'Enter' && addPartner()}
                       placeholder="新しいパートナーを追加..."
                       className={`flex-[2] bg-transparent border-none px-2 py-2 text-sm focus:outline-none ${isHighContrast ? 'text-black placeholder:text-zinc-500' : 'text-white placeholder:text-zinc-600'}`}
                     />
                     <button 
                       onClick={addPartner}
                       disabled={!newPartnerName.trim()}
                       className={`px-4 py-1.5 rounded-lg text-xs font-bold disabled:opacity-50 transition-colors ${
                           isHighContrast ? 'bg-black text-white hover:bg-zinc-800' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                       }`}
                     >
                        追加
                     </button>
                  </div>
               </div>
            </div>
          </div>

          <div className="space-y-4">
            <button 
              onClick={() => setStep(2)}
              disabled={!course || !region}
              className={`w-full py-5 rounded-2xl font-bold flex items-center justify-center gap-2 group btn-interaction ${buttonPrimaryClass}`}
            >
              次へ進む (スコア入力)
              <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
            </button>

            {onStartActiveMode && !initialRound && (
              <button 
                onClick={handleStartActiveMode}
                disabled={!course}
                className={`w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-500/10 ${
                    isHighContrast 
                    ? 'bg-white text-black border-2 border-black' 
                    : 'bg-zinc-800 border border-emerald-500/30 text-emerald-400'
                }`}
              >
                <PlayCircle size={18} />
                今からラウンドを開始 (アクティブモード)
              </button>
            )}
          </div>
        </div>
      )}

      {/* Steps 2 and 3 remain unchanged from the previous code block provided in context */}
      {step === 2 && (
        <div className="space-y-6">
          <div className={`${cardClass} space-y-6`}>
            <div className="text-center space-y-2 mb-4">
              <div className="flex items-center gap-3 justify-center mb-2">
                <div className={`p-2 rounded-lg ${isHighContrast ? 'bg-black text-white' : 'bg-emerald-500/10 text-emerald-500'}`}><Edit3 size={20}/></div>
                <h2 className={`text-lg font-bold ${isHighContrast ? 'text-black' : 'text-white'}`}>スコア入力</h2>
              </div>
              <p className={`text-sm ${isHighContrast ? 'text-zinc-600' : 'text-zinc-400'}`}>スコアカードをスキャンするか、数値を手動で入力してください。</p>
            </div>

            <div className={`p-1.5 rounded-xl flex gap-2 ${isHighContrast ? 'bg-zinc-100 border border-black' : 'bg-black/20'}`}>
              <button
                onClick={() => setEntryMethod('scan')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all ${
                  entryMethod === 'scan' 
                  ? (isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-white shadow-lg')
                  : (isHighContrast ? 'text-black hover:bg-zinc-200' : 'text-zinc-500 hover:text-zinc-300')
                }`}
              >
                <Camera size={16} />
                カメラスキャン
              </button>
              <button
                onClick={() => setEntryMethod('manual')}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-sm font-bold transition-all ${
                  entryMethod === 'manual' 
                  ? (isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-white shadow-lg')
                  : (isHighContrast ? 'text-black hover:bg-zinc-200' : 'text-zinc-500 hover:text-zinc-300')
                }`}
              >
                <Edit3 size={16} />
                手動入力
              </button>
            </div>
            
            {entryMethod === 'scan' ? (
              <div 
                onClick={() => fileInputRef.current?.click()}
                className={`relative aspect-[4/3] md:aspect-video rounded-[2rem] border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all group overflow-hidden ${
                    isHighContrast ? 'bg-zinc-50 border-black hover:bg-zinc-100' : 'bg-zinc-900 border-white/10 hover:bg-white/5'
                }`}
              >
                {image ? (
                  <img src={image} className="w-full h-full object-cover" alt="スコアプレビュー" />
                ) : (
                  <>
                    <div className={`p-5 rounded-3xl mb-4 group-hover:scale-110 transition-all duration-300 ${
                        isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-emerald-500 group-hover:bg-emerald-500/20'
                    }`}>
                      <Camera className="w-10 h-10" />
                    </div>
                    <span className={`font-bold ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>タップして撮影または選択</span>
                  </>
                )}
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  className="hidden" 
                  accept="image/*" 
                  capture="environment"
                  onChange={handleImageChange} 
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 animate-in fade-in zoom-in duration-300">
                 <div className="space-y-2 col-span-2 md:col-span-1">
                   <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-1.5 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                     <Hash size={12}/> 合計スコア
                   </label>
                   <input 
                     type="number" 
                     value={manualStats.score}
                     onChange={e => handleChangeWithHistory(() => setManualStats({...manualStats, score: e.target.value}))}
                     placeholder="85"
                     className={`${inputClass} text-xl font-bold text-center`}
                   />
                 </div>
                 <div className="space-y-2 col-span-2 md:col-span-1">
                   <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-1.5 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                     <Target size={12}/> パット数
                   </label>
                   <input 
                     type="number" 
                     value={manualStats.putts}
                     onChange={e => handleChangeWithHistory(() => setManualStats({...manualStats, putts: e.target.value}))}
                     placeholder="32"
                     className={`${inputClass} text-xl font-bold text-center`}
                   />
                 </div>
              </div>
            )}
          </div>
          
          <div className="flex gap-4 pt-2">
            <button 
              onClick={() => setStep(1)}
              className={`flex-1 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 btn-interaction ${buttonSecondaryClass}`}
            >
              <ChevronLeft size={18}/> 戻る
            </button>
            <button 
              onClick={() => setStep(3)}
              className={`flex-1 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 btn-interaction ${buttonPrimaryClass}`}
            >
              {image || (manualStats.score && manualStats.putts) ? '次へ進む' : 'スキップして次へ'}
              <ChevronRight size={18}/>
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className={`${cardClass} space-y-6 text-center`}>
          <div className="flex items-center gap-3 mb-2 text-left">
            <div className={`p-2 rounded-lg ${isHighContrast ? 'bg-black text-white' : 'bg-emerald-500/10 text-emerald-500'}`}><Mic size={20}/></div>
            <h2 className={`text-lg font-bold ${isHighContrast ? 'text-black' : 'text-white'}`}>状況メモと分析</h2>
          </div>
          
          <p className={`text-sm px-4 ${isHighContrast ? 'text-zinc-600' : 'text-zinc-400'}`}>
            ミスした方向や特定の状況（「右にミスが多かった」「パットは絶好調だった」など）を話すと、AIがより正確な分析を行います。
          </p>
          
          <div className="space-y-3 text-left">
            <div className="flex justify-between items-end">
                <label className={`text-[11px] font-bold uppercase tracking-widest ml-1 flex items-center gap-1.5 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>
                   <MessageSquare size={12}/> ラウンドの状況メモ
                </label>
                <button
                    onClick={isRecording ? stopRecording : startRecording}
                    disabled={isTranscribing}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    isRecording 
                        ? 'bg-red-500 text-white ring-2 ring-red-500/40' 
                        : isTranscribing
                        ? 'bg-zinc-800 text-zinc-400 cursor-wait'
                        : (isHighContrast ? 'bg-black text-white hover:bg-zinc-800' : 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20')
                    }`}
                >
                    {isTranscribing ? (
                        <>
                            <Loader2 size={12} className="animate-spin"/>
                            <span>変換中...</span>
                        </>
                    ) : isRecording ? (
                        <>
                            <span className="relative flex h-3 w-3">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
                            </span>
                            <span>録音停止</span>
                        </>
                    ) : (
                        <>
                            <Mic size={12}/>
                            <span>音声入力</span>
                        </>
                    )}
                </button>
            </div>
            <textarea
              value={voiceNoteText}
              onChange={(e) => handleChangeWithHistory(() => setVoiceNoteText(e.target.value))}
              placeholder="例: フェアウェイを右に外すことが多かったが、バンカーショットは安定していた。"
              className={`w-full rounded-2xl px-5 py-4 focus:outline-none min-h-[100px] resize-none transition-all duration-300 ${
                  isHighContrast 
                  ? 'bg-white border-2 border-black text-black placeholder:text-zinc-400 focus:ring-4 focus:ring-black' 
                  : 'bg-zinc-900/50 border border-white/5 focus:ring-2 focus:ring-emerald-500/50 text-zinc-200 placeholder:text-zinc-700'
              }`}
            />
          </div>

          <div className="flex gap-4 pt-4">
            <button 
              onClick={() => setStep(2)}
              className={`flex-1 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 btn-interaction ${buttonSecondaryClass}`}
            >
              <ChevronLeft size={18}/> 戻る
            </button>
            <button 
              onClick={handleAnalyzeAndSave}
              disabled={loading}
              className={`flex-[1.5] py-4 rounded-2xl font-bold flex items-center justify-center gap-3 disabled:opacity-70 transition-all hover:scale-[1.02] btn-interaction ${buttonPrimaryClass}`}
            >
              <Save className="w-5 h-5" />
              {initialRound ? '更新して保存' : '分析して保存'}
            </button>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};

export default NewRoundForm;
