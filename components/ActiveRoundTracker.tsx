
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { ActiveRound, HoleLog, GolfRound } from '../types';
import { ChevronLeft, ChevronRight, Save, Flag, Target, Mic, RotateCcw, RotateCw, Trash2, MessageSquare, Users, Loader2, StopCircle, Trophy, Sparkles, ChevronUp, ChevronDown, Bot } from 'lucide-react';
import { parseHoleVoiceLog, transcribeAudio } from '../services/gemini';

interface Props {
  initialRound: ActiveRound;
  pastRounds?: GolfRound[]; // Added past rounds for history
  onUpdate: (round: ActiveRound) => void;
  onSaveAndFinish: (round: ActiveRound) => void;
  onCancel: () => void;
  isHighContrast: boolean;
}

const CelebrationOverlay = ({ score, target, isHighContrast }: { score: number, target: number, isHighContrast: boolean }) => (
    <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-black/80 backdrop-blur-md animate-in fade-in duration-500">
        <div className="relative mb-8 animate-in zoom-in spin-in-3 duration-700">
            <Trophy size={120} className={isHighContrast ? 'text-yellow-400' : 'text-yellow-400 drop-shadow-[0_0_30px_rgba(250,204,21,0.6)]'} />
            <Sparkles size={60} className="absolute -top-4 -right-4 text-white animate-pulse" />
            <Sparkles size={40} className="absolute -bottom-2 -left-6 text-white animate-pulse delay-300" />
        </div>
        <h2 className="text-4xl font-black text-white mb-2 tracking-widest animate-in slide-in-from-bottom-4 duration-700 delay-200">
            GOAL ACHIEVED!
        </h2>
        <p className="text-xl text-zinc-300 font-bold mb-6 animate-in slide-in-from-bottom-4 duration-700 delay-300">
            目標 {target} をクリア！ ({score})
        </p>
        <div className="flex gap-2">
            {[...Array(5)].map((_, i) => (
                <div key={i} className="w-2 h-2 rounded-full bg-white animate-bounce" style={{ animationDelay: `${i * 100}ms` }} />
            ))}
        </div>
    </div>
);

const ActiveRoundTracker: React.FC<Props> = ({ initialRound, pastRounds = [], onUpdate, onSaveAndFinish, onCancel, isHighContrast }) => {
  const [round, setRound] = useState<ActiveRound>(initialRound);
  const [currentHoleNum, setCurrentHoleNum] = useState(1);
  const [showCelebration, setShowCelebration] = useState(false);
  const [showDetails, setShowDetails] = useState(false); // Toggle for Partners/Notes
  
  // Voice State
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // History for Undo/Redo
  const [history, setHistory] = useState<ActiveRound[]>([]);
  const [redoStack, setRedoStack] = useState<ActiveRound[]>([]);
  const historyTimeout = useRef<any>(null);

  // Caddie State
  const [caddieMessage, setCaddieMessage] = useState<string>('');

  const saveHistory = () => {
    setHistory(prev => [...prev, JSON.parse(JSON.stringify(round))]);
    setRedoStack([]);
  };

  const undo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack(prevStack => [round, ...prevStack]);
    setRound(prev);
    setHistory(prevHist => prevHist.slice(0, -1));
    onUpdate(prev);
  };

  const redo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[0];
    setHistory(prev => [...prev, round]);
    setRound(next);
    setRedoStack(prev => prev.slice(1));
    onUpdate(next);
  };

  // Debounced history save for text inputs
  const handleChangeWithHistory = (updateFn: () => void) => {
      if (!historyTimeout.current) {
          saveHistory();
      }
      if (historyTimeout.current) clearTimeout(historyTimeout.current);
      historyTimeout.current = setTimeout(() => {
          historyTimeout.current = null;
      }, 1000);
      
      updateFn();
  };

  // Ensure current hole data exists or find it
  const currentHoleLog = round.holes.find(h => h.holeNumber === currentHoleNum);
  const currentPar = round.pars[currentHoleNum - 1];
  
  // Update Caddie Message on Hole Change or Score Update
  useEffect(() => {
    generateCaddieAdvice();
  }, [currentHoleNum, round.holes, round.targetScore]);

  const generateCaddieAdvice = () => {
    const currentTotal = round.holes.reduce((sum, h) => sum + h.score, 0);
    const playedHoles = round.holes.length;
    
    // 1. End of Round Evaluation (New)
    if (playedHoles === 18) {
         if (round.targetScore) {
            if (currentTotal <= round.targetScore) {
                setCaddieMessage(`🎊 目標達成おめでとうございます！(${currentTotal}) 素晴らしいラウンドでした。お疲れ様でした！`);
            } else {
                const diff = currentTotal - round.targetScore;
                setCaddieMessage(`🏁 18ホールお疲れ様でした。目標まであと${diff}打でしたね。次回は達成しましょう！`);
            }
        } else {
            setCaddieMessage(`🏁 18ホール完走お疲れ様でした！トータルスコアは${currentTotal}です。ゆっくり休んでください。`);
        }
        return;
    }

    // 2. History Analysis (Matching Course & Hole)
    const history = pastRounds.filter(r => r.courseName === round.courseName && r.holes);
    let avgScoreOnHole = null;
    let historyCount = 0;

    if (history.length > 0) {
        let totalStrokes = 0;
        history.forEach(r => {
            const h = r.holes?.find(h => h.holeNumber === currentHoleNum);
            if (h) {
                totalStrokes += h.score;
                historyCount++;
            }
        });
        if (historyCount > 0) {
            avgScoreOnHole = totalStrokes / historyCount;
        }
    }

    // 3. Pace Analysis
    let paceMsg = "";
    if (round.targetScore) {
        const targetPace = (round.targetScore / 18) * playedHoles;
        const diff = currentTotal - targetPace;
        if (playedHoles > 0) {
            if (diff <= -2) paceMsg = "素晴らしいペースです！安全運転でいきましょう。";
            else if (diff > 3) paceMsg = "少し遅れ気味ですが、焦らずボギーペースで。";
            else paceMsg = "目標スコアに向けて順調なペースです。";
        } else {
            paceMsg = `今日の目標は${round.targetScore}です。リラックスして！`;
        }
    }

    // 4. Construct Message
    let msg = "";
    if (avgScoreOnHole) {
        const diff = avgScoreOnHole - currentPar;
        if (diff > 1.5) {
            msg = `ここは過去平均${avgScoreOnHole.toFixed(1)}と苦手なホールです。無理せずボギー狙いで堅実に。`;
        } else if (diff < 0.5) {
            msg = `過去平均${avgScoreOnHole.toFixed(1)}の得意ホール！自信を持って攻めましょう。`;
        } else {
            msg = `ここはいつも通りのプレーで。${paceMsg}`;
        }
    } else {
        // Generic Advice based on Par
        if (currentPar === 3) msg = `風を確認して。グリーンセンター狙いが安全です。${paceMsg}`;
        else if (currentPar === 5) msg = `3打目勝負でOK。無理な2オンは避けましょう。${paceMsg}`;
        else msg = paceMsg || "さあ、集中していきましょう！";
    }

    setCaddieMessage(msg);
  };

  const updateHoleData = (updates: Partial<HoleLog>, useDebounce = false) => {
    const updateLogic = () => {
        const newHoles = [...round.holes];
        const index = newHoles.findIndex(h => h.holeNumber === currentHoleNum);
        
        const baseLog: HoleLog = currentHoleLog || {
          holeNumber: currentHoleNum,
          par: currentPar,
          score: currentPar,
          putts: 2,
          note: '',
          timestamp: Date.now()
        };

        if (index >= 0) {
          newHoles[index] = { ...newHoles[index], ...updates };
        } else {
          newHoles.push({ ...baseLog, ...updates });
        }
        
        newHoles.sort((a, b) => a.holeNumber - b.holeNumber);
        const newRound = { ...round, holes: newHoles };
        setRound(newRound);
        onUpdate(newRound);
    };

    if (useDebounce) {
        handleChangeWithHistory(updateLogic);
    } else {
        saveHistory();
        updateLogic();
    }
  };

  const updatePar = (newPar: number) => {
    saveHistory();
    const updatedPars = [...round.pars];
    updatedPars[currentHoleNum - 1] = newPar;

    let updatedHoles = [...round.holes];
    const logIdx = updatedHoles.findIndex(h => h.holeNumber === currentHoleNum);
    
    const existingPutts = logIdx >= 0 ? updatedHoles[logIdx].putts : 2;
    const existingNote = logIdx >= 0 ? updatedHoles[logIdx].note : '';

    const newLog: HoleLog = {
      holeNumber: currentHoleNum,
      par: newPar,
      score: newPar, 
      putts: existingPutts,
      note: existingNote,
      timestamp: Date.now()
    };

    if (logIdx >= 0) {
       updatedHoles[logIdx] = newLog;
    } else {
       updatedHoles.push(newLog);
    }
    updatedHoles.sort((a, b) => a.holeNumber - b.holeNumber);

    const updatedRound = { ...round, pars: updatedPars, holes: updatedHoles };
    setRound(updatedRound);
    onUpdate(updatedRound);
  };

  const updatePartnerScore = (index: number, newScore: string) => {
      saveHistory();
      const newPartners = [...round.partners];
      newPartners[index] = { ...newPartners[index], score: newScore };
      const updatedRound = { ...round, partners: newPartners };
      setRound(updatedRound);
      onUpdate(updatedRound);
  };

  // Voice Functions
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
            if (text) {
                const voiceData = await parseHoleVoiceLog(text);
                
                saveHistory();
                let updates: Partial<HoleLog> = {};
                
                const existingNote = currentHoleLog?.note || '';
                const newNote = voiceData.note || text; 
                updates.note = existingNote ? `${existingNote}\n${newNote}` : newNote;

                if (voiceData.strokes !== undefined && voiceData.strokes !== null) {
                    updates.score = voiceData.strokes;
                } else if (voiceData.relativeScore !== undefined && voiceData.relativeScore !== null) {
                    updates.score = currentPar + voiceData.relativeScore;
                }

                if (voiceData.putts !== undefined && voiceData.putts !== null) {
                    updates.putts = voiceData.putts;
                }

                const newHoles = [...round.holes];
                const index = newHoles.findIndex(h => h.holeNumber === currentHoleNum);
                const baseLog: HoleLog = currentHoleLog || {
                    holeNumber: currentHoleNum,
                    par: currentPar,
                    score: currentPar,
                    putts: 2,
                    note: '',
                    timestamp: Date.now()
                };

                if (index >= 0) {
                    newHoles[index] = { ...newHoles[index], ...updates };
                } else {
                    newHoles.push({ ...baseLog, ...updates });
                }
                newHoles.sort((a, b) => a.holeNumber - b.holeNumber);
                
                const newRound = { ...round, holes: newHoles };
                setRound(newRound);
                onUpdate(newRound);
            }
          } catch (err) {
            console.error("Transcription failed:", err);
            alert("音声認識に失敗しました");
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

  const handleFinish = () => {
      const totalScore = round.holes.reduce((acc, h) => acc + h.score, 0);
      if (round.targetScore && totalScore <= round.targetScore) {
          setShowCelebration(true);
          setTimeout(() => {
              onSaveAndFinish(round);
          }, 3500);
      } else {
          onSaveAndFinish(round);
      }
  };

  // Navigate holes
  const nextHole = () => {
    if (currentHoleNum < 18) setCurrentHoleNum(c => c + 1);
  };
  const prevHole = () => {
    if (currentHoleNum > 1) setCurrentHoleNum(c => c - 1);
  };

  // Calculate totals
  const totalScore = round.holes.reduce((acc, h) => acc + h.score, 0);
  const totalPars = round.holes.reduce((acc, h) => acc + (round.pars[h.holeNumber - 1] || 4), 0);
  const relativeScore = totalScore - totalPars;
  const remainingToTarget = round.targetScore ? round.targetScore - totalScore : null;

  const cardClass = isHighContrast 
    ? "bg-white border-2 border-black rounded-xl shadow-none p-3 text-black" 
    : "glass-card p-3 rounded-2xl shadow-xl";
    
  const buttonClass = isHighContrast
    ? "bg-white border-2 border-black text-black hover:bg-zinc-100"
    : "bg-zinc-800 border border-white/10 text-white hover:bg-zinc-700";

  // Score Shape Renderer
  const renderScoreWithShape = (score: number | undefined, par: number) => {
    if (score === undefined) return <span className="text-8xl font-black text-zinc-300">-</span>;
    
    const diff = score - par;
    const sizeClasses = "w-32 h-32 flex items-center justify-center text-7xl font-black transition-all duration-300";

    // Birdie or better
    if (diff <= -1) {
      return (
        <div className={`${sizeClasses} rounded-full border-[8px] ${isHighContrast ? 'border-orange-500 text-orange-600 bg-orange-50' : 'border-yellow-400 text-yellow-400 bg-yellow-400/10 shadow-[0_0_20px_rgba(250,204,21,0.3)]'}`}>
          {score}
        </div>
      );
    }

    // Par
    if (diff === 0) {
      return (
        <div className={`${sizeClasses} ${isHighContrast ? 'text-black' : 'text-white'}`}>
          {score}
        </div>
      );
    }

    // Bogey
    if (diff === 1) {
      return (
        <div className={`${sizeClasses} relative`}>
           <svg viewBox="0 0 100 100" className={`absolute inset-0 w-full h-full drop-shadow-lg ${isHighContrast ? 'text-blue-600' : 'text-blue-400'}`} fill="none" stroke="currentColor" strokeWidth="3">
             <path d="M50 5 L95 90 L5 90 Z" strokeLinejoin="round" />
           </svg>
           <span className={`relative z-10 pt-4 ${isHighContrast ? 'text-blue-800' : 'text-blue-400'}`}>{score}</span>
        </div>
      );
    }

    // Double Bogey or worse
    if (diff >= 2) {
      return (
        <div className={`${sizeClasses} border-[8px] ${isHighContrast ? 'border-red-600 text-red-600 bg-red-50' : 'border-red-500 text-red-500 bg-red-500/10 shadow-[0_0_20px_rgba(239,68,68,0.3)]'}`}>
          {score}
        </div>
      );
    }
  };

  // Adjust container height to fit screen without scrolling if possible
  return (
    <div className="flex flex-col h-[calc(100vh-140px)] md:h-auto gap-3 max-w-lg mx-auto">
      {showCelebration && <CelebrationOverlay score={totalScore} target={round.targetScore || 0} isHighContrast={isHighContrast} />}
      
      {/* 1. Header Info (Compact) */}
      <div className={`${cardClass} shrink-0 flex items-center justify-between py-2 px-4`}>
         <div className="overflow-hidden">
             <h2 className="text-sm font-bold truncate">{round.courseName}</h2>
             <div className="flex items-center gap-2 text-[10px] opacity-70">
                <span>{round.region}</span>
                <span>•</span>
                <span>{round.weather}</span>
             </div>
         </div>
         <div className="flex items-center gap-3 shrink-0">
             <div className="text-right">
                <div className="text-[10px] font-bold uppercase tracking-widest opacity-60">Total</div>
                <div className="text-xl font-black leading-none">
                    {totalScore > 0 ? totalScore : '-'} 
                    <span className={`text-xs ml-1 ${relativeScore > 0 ? 'text-red-500' : relativeScore < 0 ? 'text-emerald-500' : ''}`}>
                    ({relativeScore > 0 ? '+' : ''}{relativeScore === 0 ? 'E' : relativeScore})
                    </span>
                </div>
             </div>
             {remainingToTarget !== null && (
                <div className={`flex flex-col items-center px-2 py-1 rounded border ${isHighContrast ? 'bg-zinc-100 border-black' : 'bg-white/5 border-white/10'}`}>
                    <span className="text-[8px] uppercase opacity-60">Target {round.targetScore}</span>
                    <span className={`text-xs font-black ${remainingToTarget < 0 ? 'text-red-500' : (isHighContrast ? 'text-black' : 'text-emerald-400')}`}>
                        {remainingToTarget >= 0 ? 'あと' : 'Over'} {Math.abs(remainingToTarget)}
                    </span>
                </div>
             )}
         </div>
      </div>

      {/* AI Caddie Message */}
      <div className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl border animate-in slide-in-from-top-1 ${isHighContrast ? 'bg-zinc-50 border-black text-black' : 'bg-indigo-900/30 border-indigo-500/30 text-indigo-100'}`}>
         <div className={`p-1.5 rounded-full ${isHighContrast ? 'bg-black text-white' : 'bg-indigo-500 text-white'}`}>
            <Bot size={14} />
         </div>
         <p className="text-xs font-medium leading-tight">
            {caddieMessage}
         </p>
      </div>
      
      {/* 2. Navigation & Par (Combined Row) */}
      <div className={`shrink-0 flex items-center justify-between ${isHighContrast ? 'bg-zinc-100 border-2 border-black' : 'bg-black/20 border border-white/5'} rounded-xl p-1.5`}>
          {/* Hole Nav */}
          <div className="flex items-center gap-1">
              <button onClick={prevHole} disabled={currentHoleNum === 1} className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-black/10 disabled:opacity-30 transition-colors active:scale-95">
                  <ChevronLeft size={24} strokeWidth={3} />
              </button>
              <div className="text-center w-16">
                  <div className="text-[10px] font-bold uppercase opacity-60">Hole</div>
                  <div className="text-2xl font-black leading-none">{currentHoleNum}</div>
              </div>
              <button onClick={nextHole} disabled={currentHoleNum === 18} className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-black/10 disabled:opacity-30 transition-colors active:scale-95">
                  <ChevronRight size={24} strokeWidth={3} />
              </button>
          </div>

          <div className="w-px h-8 bg-black/10 dark:bg-white/10 mx-1"></div>

          {/* Par Control (Small) */}
          <div className="flex items-center gap-2 pr-1">
              <span className="text-xs font-bold uppercase opacity-60 ml-1">Par</span>
              <div className={`flex items-center rounded-lg border ${isHighContrast ? 'bg-white border-black' : 'bg-white/5 border-white/10'}`}>
                  <button onClick={() => updatePar(Math.max(3, currentPar - 1))} className="w-8 h-8 flex items-center justify-center hover:bg-black/10 text-lg font-bold">-</button>
                  <span className="text-xl font-black w-8 text-center">{currentPar}</span>
                  <button onClick={() => updatePar(Math.min(6, currentPar + 1))} className="w-8 h-8 flex items-center justify-center hover:bg-black/10 text-lg font-bold">+</button>
              </div>
          </div>
      </div>

      {/* 3. Main Input Area (Expanded) */}
      <div className="flex-1 flex flex-col gap-2 min-h-0">
          
          {/* Score Input (Center Stage) */}
          <div className={`flex-1 flex flex-col relative rounded-2xl border-2 ${isHighContrast ? 'bg-white border-black' : 'bg-zinc-900/50 border-white/10'}`}>
              <div className="absolute top-2 left-0 w-full text-center">
                  <span className="text-xs font-bold uppercase tracking-[0.2em] opacity-50 flex items-center justify-center gap-1">
                      <Target size={12}/> SCORE
                  </span>
              </div>
              
              <div className="flex-1 flex items-center justify-between px-2 md:px-8">
                  <button 
                    onClick={() => updateHoleData({ score: Math.max(1, (currentHoleLog?.score || currentPar) - 1) })} 
                    className={`h-3/4 w-16 md:w-20 rounded-xl flex items-center justify-center text-4xl font-black transition-all active:scale-95 ${isHighContrast ? 'bg-zinc-100 hover:bg-zinc-200 text-black' : 'bg-white/5 hover:bg-white/10 text-zinc-300'}`}
                  >
                    -
                  </button>
                  
                  <div className="flex items-center justify-center">
                      {renderScoreWithShape(currentHoleLog?.score, currentPar)}
                  </div>
                  
                  <button 
                    onClick={() => updateHoleData({ score: (currentHoleLog?.score || currentPar) + 1 })} 
                    className={`h-3/4 w-16 md:w-20 rounded-xl flex items-center justify-center text-4xl font-black transition-all active:scale-95 ${isHighContrast ? 'bg-zinc-100 hover:bg-zinc-200 text-black' : 'bg-white/5 hover:bg-white/10 text-zinc-300'}`}
                  >
                    +
                  </button>
              </div>
          </div>

          {/* Putts Input (Compact Bar) */}
          <div className={`h-20 shrink-0 flex items-center justify-between px-4 rounded-2xl border-2 ${isHighContrast ? 'bg-white border-black' : 'bg-zinc-900/50 border-white/10'}`}>
             <span className="text-sm font-bold uppercase opacity-60 tracking-widest">PUTTS</span>
             <div className="flex items-center gap-4">
                <button 
                   onClick={() => updateHoleData({ putts: Math.max(0, (currentHoleLog?.putts || 2) - 1) })}
                   className={`w-14 h-14 rounded-full border-2 border-transparent flex items-center justify-center text-2xl font-bold active:scale-95 transition-all ${isHighContrast ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'}`}
                >-</button>
                <span className="text-4xl font-black w-12 text-center">{currentHoleLog?.putts !== undefined ? currentHoleLog.putts : '-'}</span>
                <button 
                   onClick={() => updateHoleData({ putts: (currentHoleLog?.putts || 2) + 1 })}
                   className={`w-14 h-14 rounded-full border-2 border-transparent flex items-center justify-center text-2xl font-bold active:scale-95 transition-all ${isHighContrast ? 'bg-zinc-100 hover:bg-zinc-200' : 'bg-white/5 hover:bg-white/10'}`}
                >+</button>
             </div>
          </div>
      </div>

      {/* 4. Footer Actions & Tools */}
      <div className="shrink-0 flex flex-col gap-2 pt-1 pb-2">
         {/* Tools Row */}
         <div className="flex justify-center items-center gap-4">
             <button onClick={undo} disabled={history.length === 0} className={`p-3 rounded-full ${buttonClass} disabled:opacity-30 active:scale-95 transition-transform`}><RotateCcw size={20}/></button>
             
             {/* Voice Button - Floating effect */}
             <button 
                onClick={isRecording ? stopRecording : startRecording}
                disabled={isTranscribing}
                className={`p-5 rounded-full transition-all active:scale-95 shadow-xl relative overflow-visible ${
                    isRecording 
                    ? 'bg-red-500 text-white' 
                    : isTranscribing 
                    ? 'bg-zinc-700 text-zinc-400'
                    : (isHighContrast ? 'bg-black text-white' : 'bg-emerald-500 text-white')
                }`}
             >
                {isRecording && <span className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-75"></span>}
                <div className="relative z-10">
                  {isTranscribing ? <Loader2 size={24} className="animate-spin" /> : isRecording ? <StopCircle size={24} /> : <Mic size={24} />}
                </div>
             </button>

             <button 
                onClick={() => setShowDetails(!showDetails)} 
                className={`p-3 rounded-full ${buttonClass} active:scale-95 transition-transform ${showDetails ? 'bg-emerald-500 text-white border-emerald-500' : ''}`}
                title="詳細・メモ"
             >
                {showDetails ? <ChevronDown size={20}/> : <MessageSquare size={20}/>}
             </button>
         </div>

         {(isRecording || isTranscribing) && (
            <div className="text-center h-4">
                <p className="text-[10px] opacity-70 truncate px-4">
                    {isTranscribing ? '解析中...' : '「スコア5、パット2、バンカーからナイスアウト」'}
                </p>
            </div>
         )}

         {/* Details Panel (Expandable) */}
         {showDetails && (
             <div className={`animate-in slide-in-from-bottom-2 fade-in duration-200 rounded-xl p-3 border ${isHighContrast ? 'bg-zinc-50 border-black' : 'bg-black/40 border-white/10'} space-y-3`}>
                 {/* Partners */}
                 {round.partners.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center gap-2 opacity-70 text-xs font-bold uppercase"><Users size={12}/> Partners</div>
                        {round.partners.map((p, i) => (
                            <div key={i} className="flex items-center justify-between">
                                <span className="text-xs font-bold truncate max-w-[80px]">{p.name}</span>
                                <div className="flex items-center gap-2">
                                    <button onClick={() => updatePartnerScore(i, String(Math.max(0, (parseInt(p.score) || 0) - 1)))} className="w-6 h-6 rounded bg-black/10 flex items-center justify-center font-bold text-sm">-</button>
                                    <span className="w-6 text-center font-bold">{p.score || '0'}</span>
                                    <button onClick={() => updatePartnerScore(i, String((parseInt(p.score) || 0) + 1))} className="w-6 h-6 rounded bg-black/10 flex items-center justify-center font-bold text-sm">+</button>
                                </div>
                            </div>
                        ))}
                    </div>
                 )}
                 {/* Note */}
                 <div>
                    <div className="flex items-center gap-2 opacity-70 text-xs font-bold uppercase mb-1"><MessageSquare size={12}/> Note</div>
                    <textarea 
                        value={currentHoleLog?.note || ''}
                        onChange={(e) => updateHoleData({ note: e.target.value }, true)}
                        placeholder="状況やメモを入力..."
                        className={`w-full h-16 rounded-lg p-2 text-xs bg-transparent border resize-none focus:outline-none focus:ring-1 ${isHighContrast ? 'border-black focus:ring-black' : 'border-white/20 focus:ring-emerald-500'}`}
                    />
                 </div>
             </div>
         )}

         {/* Main Actions */}
         <div className="flex gap-3 mt-1">
            <button onClick={onCancel} className="flex-1 py-3.5 rounded-xl font-bold bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors text-sm active:scale-95 border border-red-500/20">
               中断
            </button>
            <button onClick={handleFinish} className={`flex-[2] py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 text-sm active:scale-95 transition-transform ${isHighContrast ? 'bg-black text-white' : 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'}`}>
               <Save size={16} /> ラウンド終了
            </button>
         </div>
      </div>
    </div>
  );
};

export default ActiveRoundTracker;
