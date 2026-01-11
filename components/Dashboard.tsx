
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { GolfRound, WeatherType } from '../types';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, BarChart, Bar, Cell, ReferenceLine } from 'recharts';
import { TrendingDown, Target, Activity, Map as MapIcon, MessageSquare, Calendar, ChevronRight, CheckCircle2, AlertTriangle, MapPin, Beaker, Trash2, Download, Upload, Sparkles, BrainCircuit, Settings, FileText, Database, Info, X, ExternalLink, Flag, BarChart2, Share2, Wand2, List, LayoutGrid, History as HistoryIcon, Sun, HelpCircle, Edit3, Mic, Camera, Play, ArrowRight, Search, Filter, Users, Trophy } from 'lucide-react';
import CourseMap from './CourseMap';
import Skeleton from './Skeleton';
import WhatIfSimulator from './WhatIfSimulator';
import CalendarView from './CalendarView';
import TutorialModal from './TutorialModal';

interface Props {
  rounds: GolfRound[];
  onAddDummyData: () => void;
  onClearData: () => void;
  onExportData: () => void;
  onImportData: (file: File) => void;
  onEditRound?: (round: GolfRound) => void;
  onDeleteRound: (id: string) => void;
  isHighContrast: boolean;
  toggleHighContrast: () => void;
  selectedRoundIds: string[];
  onToggleSelection: (id: string) => void;
}

// Track if the title animation has been played in this session
let titleAnimationPlayed = false;

const Dashboard: React.FC<Props> = ({ rounds, onAddDummyData, onClearData, onExportData, onImportData, onEditRound, onDeleteRound, isHighContrast, toggleHighContrast, selectedRoundIds, onToggleSelection }) => {
  const [isInitializing, setIsInitializing] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showAboutModal, setShowAboutModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showSimulator, setShowSimulator] = useState(false);
  const [historyViewMode, setHistoryViewMode] = useState<'list' | 'calendar'>('list');
  const [highlightedRoundId, setHighlightedRoundId] = useState<string | null>(null); // New state for navigation highlight
  
  // Filtering State
  const [filterText, setFilterText] = useState('');
  const [filterWeather, setFilterWeather] = useState<string>('');
  const [showFilters, setShowFilters] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Increase duration to let the animation play out
    const timer = setTimeout(() => setIsInitializing(false), 2600);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isInitializing && !titleAnimationPlayed) {
      // Mark animation as played after first render
      titleAnimationPlayed = true;
    }
  }, [isInitializing]);

  // Filtered Rounds Logic
  const filteredRounds = useMemo(() => {
    return rounds.filter(r => {
      // Keyword Search (Course, Region, Partners)
      const searchLower = filterText.toLowerCase();
      const matchesKeyword = !filterText || 
        r.courseName.toLowerCase().includes(searchLower) ||
        r.region.toLowerCase().includes(searchLower) ||
        r.partners?.some(p => p.name.toLowerCase().includes(searchLower));

      // Weather Filter
      const matchesWeather = !filterWeather || r.weather === filterWeather;

      return matchesKeyword && matchesWeather;
    });
  }, [rounds, filterText, filterWeather]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportData(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setShowSettings(false);
  };

  // Handle navigation from Calendar to List
  const handleRoundSelectFromCalendar = (id: string) => {
    setHistoryViewMode('list');
    setHighlightedRoundId(id);
    
    // Wait for list to render
    setTimeout(() => {
      const element = document.getElementById(`round-card-${id}`);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);

    // Remove highlight after animation
    setTimeout(() => {
        setHighlightedRoundId(null);
    }, 2500);
  };

  // Chart Data based on filtered rounds
  // Ensure chronological order for the trend graph regardless of list order
  const chartData = [...filteredRounds]
    .sort((a, b) => a.timestamp - b.timestamp)
    .map(r => ({
      date: r.date.split('-').slice(1).join('/'),
      score: r.totalScore
    })).filter(d => d.score > 0);

  // Statistics based on filtered rounds
  const bestScore = filteredRounds.length > 0 ? Math.min(...filteredRounds.map(r => r.totalScore).filter(s => s > 0)) : 0;
  const avgScore = filteredRounds.length > 0 ? (filteredRounds.reduce((acc, r) => acc + r.totalScore, 0) / filteredRounds.length).toFixed(1) : 0;
  
  const roundsWithPutts = filteredRounds.filter(r => r.putts !== undefined);
  const avgPutts = roundsWithPutts.length > 0 
    ? (roundsWithPutts.reduce((acc, r) => acc + (r.putts || 0), 0) / roundsWithPutts.length).toFixed(1)
    : '-';

  const recentRounds = filteredRounds.slice(0, 3);

  // Simplified SG display (Total only if available)
  const sgRounds = filteredRounds.filter(r => r.strokesGained);
  const avgSGTotal = sgRounds.length > 0 ? (sgRounds.reduce((acc, r) => acc + (r.strokesGained?.total || 0), 0) / sgRounds.length).toFixed(1) : null;

  const getOneLineSummary = (analysis: string) => {
    if (!analysis) return "分析データがありません";
    const firstLine = analysis.split('\n')[0];
    return firstLine.replace(/^["']|["']$/g, '').trim();
  };

  const handleShare = async (round: GolfRound) => {
    const summary = getOneLineSummary(round.analysis);
    const strengths = round.strengths?.slice(0, 3).map(s => `・${s}`).join('\n') || '';
    const weaknesses = round.weaknesses?.slice(0, 3).map(w => `・${w}`).join('\n') || '';

    const shareText = `⛳ EagleEye Golf Analysis\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `📍 ${round.courseName}\n` +
      `📅 ${round.date} | ☁️ ${round.weather}\n` +
      `🏆 Score: ${round.totalScore} ${round.putts ? `(Putts: ${round.putts})` : ''}\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `🤖 AI Summary:\n${summary}\n\n` +
      (strengths ? `💪 Good:\n${strengths}\n\n` : '') +
      (weaknesses ? `⚠️ Focus:\n${weaknesses}\n` : '') +
      `\n#EagleEyeGolf #GolfAnalytics`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: `EagleEye Analysis: ${round.courseName}`,
          text: shareText,
        });
      } catch (err) {
        console.debug('Share cancelled');
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareText);
        alert('分析結果をクリップボードにコピーしました！');
      } catch (err) {
        alert('コピーに失敗しました。');
      }
    }
  };

  // Common Style Helpers
  const cardClass = isHighContrast 
    ? "bg-white border-2 border-black rounded-[1.5rem] shadow-none p-6 md:p-8" 
    : "glass-card p-6 md:p-8 rounded-[2rem] border-emerald-500/10 shadow-2xl";
  
  const textTitleClass = isHighContrast ? "text-black font-black" : "text-xl font-bold";
  const textSubClass = isHighContrast ? "text-zinc-600 font-bold" : "text-xs text-zinc-500 font-medium";
  const iconBgClass = isHighContrast ? "bg-black text-white" : "bg-emerald-500/10 text-emerald-500";

  if (isInitializing) {
    return (
      <div className={`fixed inset-0 z-50 flex flex-col items-center justify-center pt-48 md:pt-20 transition-all duration-700 ${isHighContrast ? 'bg-white' : 'bg-[#050505]'}`}>
         <div className="relative mb-10">
            {/* Spinning Loading Ring */}
            <div className={`absolute inset-[-24px] rounded-full border-2 border-dashed animate-spin-slow pointer-events-none opacity-40 ${isHighContrast ? 'border-black' : 'border-emerald-500'}`}></div>
            <div className={`absolute inset-[-12px] rounded-full border border-dotted animate-spin-slow pointer-events-none opacity-20 ${isHighContrast ? 'border-zinc-400' : 'border-white'}`} style={{ animationDirection: 'reverse' }}></div>

            {/* Green Cup Ring */}
            <div className={`w-32 h-32 rounded-full border-4 flex items-center justify-center animate-cup-pulse ${isHighContrast ? 'border-zinc-200 bg-zinc-50' : 'border-white/5 bg-white/5'}`}>
               {/* The "Hole" */}
               <div className="w-16 h-16 bg-black/40 rounded-full shadow-inner relative overflow-hidden">
                  <div className="absolute inset-0 bg-black/60 shadow-[inset_0_4px_10px_rgba(0,0,0,0.8)]" />
               </div>
            </div>
            
            {/* The Ball */}
            <div className="absolute top-0 left-0 w-full h-full flex items-center justify-center">
               <div className={`w-10 h-10 rounded-full shadow-xl animate-ball-drop z-10 flex items-center justify-center overflow-hidden ${isHighContrast ? 'bg-black border border-white' : 'bg-white'}`}>
                  {/* Dimples texture simulation */}
                  <div className={`absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] ${isHighContrast ? 'from-white/20 to-transparent' : 'from-black/20 to-transparent'} [background-size:2px_2px] [mask-image:radial-gradient(circle,white,transparent)]`}></div>
               </div>
            </div>
         </div>
         
         <div className="text-center space-y-2 relative z-10">
            <h1 className="text-3xl font-black tracking-[0.4em] animate-in slide-in-from-bottom-4 fade-in duration-1000 delay-500 fill-mode-both">
              <span className={isHighContrast ? 'text-black' : 'text-emerald-500'}>EAGLE</span> 
              <span className={isHighContrast ? 'text-zinc-400' : 'text-white'}> EYE</span>
            </h1>
            <div className="flex items-center justify-center gap-2 animate-in fade-in duration-1000 delay-700 fill-mode-both">
               <span className={`w-1 h-1 rounded-full animate-bounce ${isHighContrast ? 'bg-black' : 'bg-emerald-500'}`} style={{ animationDelay: '0s' }}></span>
               <span className={`w-1 h-1 rounded-full animate-bounce ${isHighContrast ? 'bg-black' : 'bg-emerald-500'}`} style={{ animationDelay: '0.1s' }}></span>
               <span className={`w-1 h-1 rounded-full animate-bounce ${isHighContrast ? 'bg-black' : 'bg-emerald-500'}`} style={{ animationDelay: '0.2s' }}></span>
            </div>
         </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <style>{`
        @keyframes title-emphasis {
          0% { opacity: 0; transform: translateY(25px) scale(0.95); filter: blur(5px); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
        .title-animate {
          animation: title-emphasis 1s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>
      
      {/* What-If Simulator Modal */}
      {createPortal(
        <WhatIfSimulator 
          isOpen={showSimulator} 
          onClose={() => setShowSimulator(false)} 
          rounds={rounds} 
        />,
        document.body
      )}

      {/* Tutorial Modal */}
      {createPortal(
        <TutorialModal 
          isOpen={showHelpModal} 
          onClose={() => setShowHelpModal(false)}
          isHighContrast={isHighContrast}
        />,
        document.body
      )}

      {/* About Modal */}
      {showAboutModal && createPortal(
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-24 p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setShowAboutModal(false)}>
          <div className={`w-full max-w-sm rounded-[2rem] p-8 shadow-2xl flex flex-col items-center text-center animate-scale-up ${isHighContrast ? 'bg-white border-2 border-black' : 'bg-zinc-900 border border-white/10'}`} onClick={e => e.stopPropagation()}>
             <div className="mb-4 relative">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg ${isHighContrast ? 'bg-black text-white' : 'bg-emerald-500 text-black shadow-emerald-500/30'}`}>
                   <Target size={32} />
                </div>
                {!isHighContrast && <div className="absolute inset-0 bg-emerald-500/30 rounded-full blur-xl animate-pulse -z-10" />}
             </div>
             <h2 className={`text-2xl font-black tracking-tight mb-1 ${isHighContrast ? 'text-black' : 'text-white'}`}>Eagle Eye</h2>
             <p className={`text-xs font-bold uppercase tracking-[0.2em] mb-6 ${isHighContrast ? 'text-zinc-500' : 'text-emerald-500'}`}>Golf Analytics AI</p>
             
             <div className={`space-y-3 mb-8 w-full ${isHighContrast ? 'text-zinc-700' : 'text-zinc-400'}`}>
                <p className="text-sm">バージョン 2.1.0</p>
                <div className={`h-px w-full ${isHighContrast ? 'bg-black/10' : 'bg-white/10'}`} />
                <p className="text-xs leading-relaxed">
                   Gemini 2.0 Flashを搭載。<br/>
                   スコアカード解析、音声入力、<br/>
                   そして高度なスイング分析をこれひとつで。
                </p>
                
                {/* Credits Section */}
                <div className={`mt-4 pt-4 border-t ${isHighContrast ? 'border-black/10' : 'border-white/10'} space-y-1.5`}>
                    <p className={`text-xs font-bold ${isHighContrast ? 'text-black' : 'text-zinc-200'}`}>Special Thanks: Ihashi-san</p>
                    <div className="text-[10px] opacity-70">
                        <p>Copyright(C) momi23 All rights reserved.</p>
                        <a href="https://shikumi-ya.blogspot.com/" target="_blank" rel="noopener noreferrer" className="hover:underline hover:opacity-100 transition-opacity block mt-0.5">https://shikumi-ya.blogspot.com/</a>
                    </div>
                </div>
             </div>
             
             <button 
                onClick={() => setShowAboutModal(false)}
                className={`w-full py-3.5 rounded-xl font-bold text-sm transition-transform active:scale-95 ${isHighContrast ? 'bg-black text-white hover:bg-zinc-800' : 'bg-zinc-800 text-white hover:bg-zinc-700 border border-white/5'}`}
             >
                閉じる
             </button>
          </div>
        </div>,
        document.body
      )}

      {/* Hidden File Input for Import */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        accept=".csv" 
        className="hidden" 
      />

      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 relative z-20">
        <div>
          <p className={`font-semibold tracking-widest uppercase text-xs mb-1 animate-in slide-in-from-left-2 fade-in duration-700 delay-100 fill-mode-both ${isHighContrast ? 'text-black' : 'text-emerald-500'}`}>パフォーマンス概要</p>
          <h1 className={`text-4xl font-extrabold tracking-tight ${!titleAnimationPlayed ? 'title-animate' : ''}`}>
            <span className={isHighContrast ? "text-black" : "text-transparent bg-clip-text bg-gradient-to-r from-white via-emerald-100 to-zinc-400"}>Eagle Eye</span>
          </h1>
        </div>
        
        {/* データ管理アクション */}
        <div className="flex items-center gap-2">
          {/* Contrast Toggle */}
          <button 
            onClick={toggleHighContrast}
            className={`p-2.5 rounded-xl border transition-all duration-300 btn-interaction ${
              isHighContrast 
                ? 'bg-black text-white border-black' 
                : 'bg-zinc-900 border-white/10 text-yellow-400 hover:bg-zinc-800'
            }`}
            title="高コントラストモード切替"
          >
            <Sun size={20} fill={isHighContrast ? "white" : "currentColor"} />
          </button>

          {/* Simulator Button */}
          <button 
            onClick={() => setShowSimulator(true)}
            disabled={rounds.length === 0}
            className={`p-2.5 rounded-xl border transition-colors btn-interaction flex items-center gap-2 disabled:opacity-50 ${
                isHighContrast
                ? 'bg-white border-black text-black hover:bg-zinc-100 font-bold'
                : 'bg-indigo-500/10 border-indigo-500/50 text-indigo-400 hover:bg-indigo-500/20'
            }`}
            title="たら・ればシミュレーター"
          >
            <Wand2 size={20} />
            <span className="hidden md:inline text-xs font-bold">What-If?</span>
          </button>

          {/* インポートボタン */}
          <button 
            onClick={() => fileInputRef.current?.click()}
            className={`p-2.5 rounded-xl border transition-colors btn-interaction ${
                isHighContrast
                ? 'bg-white border-black text-black hover:bg-zinc-100'
                : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-emerald-400 hover:bg-zinc-800'
            }`}
            title="CSVをインポート"
          >
            <Upload size={20} />
          </button>

          {/* エクスポートボタン */}
          <button 
            onClick={onExportData}
            disabled={rounds.length === 0}
            className={`p-2.5 rounded-xl border transition-colors btn-interaction disabled:opacity-30 disabled:cursor-not-allowed ${
                isHighContrast
                ? 'bg-white border-black text-black hover:bg-zinc-100'
                : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-emerald-400 hover:bg-zinc-800'
            }`}
            title="CSVをエクスポート"
          >
            <Download size={20} />
          </button>

          {/* 設定メニュー */}
          <div className="relative">
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2.5 rounded-xl border transition-all duration-300 btn-interaction ${
                showSettings 
                  ? (isHighContrast ? 'bg-black text-white border-black' : 'bg-emerald-500/10 border-emerald-500 text-emerald-400')
                  : (isHighContrast ? 'bg-white border-black text-black hover:bg-zinc-100' : 'bg-zinc-900 border-white/10 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800')
              }`}
            >
              <Settings size={20} />
            </button>

            {showSettings && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowSettings(false)} />
                <div className={`absolute left-0 md:left-auto md:right-0 top-full mt-2 w-56 rounded-xl shadow-2xl z-40 overflow-hidden animate-in slide-in-from-top-2 fade-in duration-200 border ${
                    isHighContrast ? 'bg-white border-black' : 'bg-zinc-900/95 backdrop-blur-xl border-white/10'
                }`}>
                  <div className={`px-3 py-2 border-b ${isHighContrast ? 'bg-zinc-100 border-black' : 'bg-white/5 border-white/5'}`}>
                    <span className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 ${isHighContrast ? 'text-black' : 'text-zinc-400'}`}>
                      <Settings size={10} /> 設定メニュー
                    </span>
                  </div>
                  
                  <div className="p-1.5 space-y-0.5">
                     <button 
                      onClick={() => { setShowHelpModal(true); setShowSettings(false); }}
                      className={`w-full text-left px-3 py-2.5 text-xs font-medium rounded-lg flex items-center gap-3 transition-colors ${
                          isHighContrast ? 'text-black hover:bg-zinc-100' : 'text-zinc-300 hover:bg-emerald-500/10 hover:text-emerald-400'
                      }`}
                    >
                      <HelpCircle size={14} /> ヘルプ / 使い方
                    </button>

                    <div className={`my-1 border-t ${isHighContrast ? 'border-black' : 'border-white/5'}`} />

                     <button 
                      onClick={() => { setShowAboutModal(true); setShowSettings(false); }}
                      className={`w-full text-left px-3 py-2.5 text-xs font-medium rounded-lg flex items-center gap-3 transition-colors ${
                          isHighContrast ? 'text-black hover:bg-zinc-100' : 'text-zinc-300 hover:bg-emerald-500/10 hover:text-emerald-400'
                      }`}
                    >
                      <Info size={14} /> バージョン情報
                    </button>

                    <div className={`my-1 border-t ${isHighContrast ? 'border-black' : 'border-white/5'}`} />

                    <button 
                      onClick={() => { setShowSettings(false); onAddDummyData(); }}
                      className={`w-full text-left px-3 py-2.5 text-xs font-medium rounded-lg flex items-center gap-3 transition-colors ${
                          isHighContrast ? 'text-black hover:bg-zinc-100' : 'text-emerald-400 hover:bg-emerald-500/10'
                      }`}
                    >
                      <Beaker size={14} /> デモデータを追加
                    </button>

                    {rounds.length > 0 ? (
                      <button 
                        onClick={() => { setShowSettings(false); onClearData(); }}
                        className={`w-full text-left px-3 py-2.5 text-xs font-medium rounded-lg flex items-center gap-3 transition-colors ${
                            isHighContrast ? 'text-red-600 hover:bg-red-50' : 'text-red-400 hover:bg-red-500/10'
                        }`}
                      >
                        <Trash2 size={14} /> データを全削除
                      </button>
                    ) : (
                      <span className="block px-3 py-2 text-[10px] text-zinc-600 text-center">
                        データなし
                      </span>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard isHighContrast={isHighContrast} label="ラウンド数" value={filteredRounds.length.toString()} icon={<Activity size={14}/>} />
        <StatCard isHighContrast={isHighContrast} label="ベストスコア" value={bestScore ? bestScore.toString() : '-'} icon={<TrendingDown size={14}/>} />
        <StatCard isHighContrast={isHighContrast} label="平均スコア" value={avgScore.toString()} icon={<Target size={14}/>} />
        <StatCard isHighContrast={isHighContrast} label="平均パット数" value={avgPutts.toString()} icon={<TrendingDown size={14}/>} />
      </div>

      {/* コースマップ表示 */}
      {filteredRounds.some(r => r.lat && r.lng) && (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="flex items-center gap-3 mb-6">
            <div className={`p-2 rounded-xl ${iconBgClass}`}><MapPin size={24}/></div>
            <div>
              <h2 className={textTitleClass}>コース履歴マップ</h2>
              <p className={textSubClass}>これまでに訪れたゴルフ場</p>
            </div>
          </div>
          <CourseMap rounds={filteredRounds} className={`rounded-2xl ${isHighContrast ? 'border border-black' : 'border border-white/5'}`} />
        </div>
      )}
      
      {rounds.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 最新のAI分析インサイト */}
          <div className={`${cardClass} flex flex-col`}>
            <div className="flex items-center gap-3 mb-6">
               <div className={`p-2 rounded-xl ${isHighContrast ? 'bg-black text-white' : 'bg-indigo-500/10 text-indigo-400'}`}><BrainCircuit size={24}/></div>
               <div>
                 <h2 className={textTitleClass}>最新のAI分析インサイト</h2>
                 <p className={textSubClass}>直近ラウンドの振り返り</p>
               </div>
            </div>
            
            <div className="space-y-4 flex-1 overflow-y-auto max-h-[400px] pr-2 custom-scrollbar">
              {recentRounds.map((round) => {
                const holeNotes = round.holes?.filter(h => h.note && h.note.trim().length > 0).sort((a, b) => a.holeNumber - b.holeNumber);
                
                return (
                <div key={round.id} className={`group p-5 rounded-2xl transition-all duration-300 btn-interaction relative ${
                    isHighContrast 
                    ? 'bg-zinc-100 border-2 border-black hover:bg-zinc-200' 
                    : 'bg-white/5 hover:bg-white/[0.07] border border-white/5'
                }`}>
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className={`font-bold flex items-center gap-2 ${isHighContrast ? 'text-black' : 'text-zinc-100'}`}>
                        {round.courseName}
                        {round.totalScore < 90 && <Sparkles size={12} className={isHighContrast ? "text-black" : "text-yellow-500"} />}
                      </h3>
                      <div className={`flex items-center gap-3 text-[10px] font-medium mt-1 uppercase tracking-wide ${isHighContrast ? 'text-zinc-600' : 'text-zinc-500'}`}>
                        <span className="flex items-center gap-1"><Calendar size={10}/> {round.date}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col items-end">
                        <span className={`text-2xl font-black leading-none ${isHighContrast ? 'text-black' : 'text-emerald-400'}`}>{round.totalScore}</span>
                        <span className={`text-[9px] uppercase font-bold tracking-wider mt-1 ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>SCORE</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <button 
                            onClick={() => handleShare(round)}
                            className={`p-2 rounded-lg transition-colors ml-1 ${isHighContrast ? 'bg-black text-white' : 'bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500/20'}`}
                            title="分析結果をシェア"
                        >
                            <Share2 size={16} />
                        </button>
                        {onEditRound && (
                            <button 
                                onClick={(e) => { e.stopPropagation(); onEditRound(round); }}
                                className={`p-2 rounded-lg transition-colors ml-1 ${isHighContrast ? 'bg-zinc-200 text-black' : 'bg-zinc-800 text-zinc-400 hover:text-white'}`}
                                title="編集"
                            >
                                <Edit3 size={16} />
                            </button>
                        )}
                        <button
                            onClick={(e) => { e.stopPropagation(); onDeleteRound(round.id); }}
                            className={`p-2 rounded-lg transition-colors ml-1 ${isHighContrast ? 'bg-red-100 text-red-900 hover:bg-red-200' : 'bg-zinc-800 text-zinc-400 hover:text-red-400 hover:bg-red-900/20'}`}
                            title="削除"
                        >
                            <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  <div className={`relative pl-3 border-l-2 ${isHighContrast ? 'border-black' : 'border-indigo-500/30'}`}>
                    <p className={`text-sm italic leading-relaxed ${isHighContrast ? 'text-black font-medium' : 'text-zinc-300'}`}>
                      "{getOneLineSummary(round.analysis)}"
                    </p>
                  </div>
                </div>
              )})}
              {recentRounds.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-zinc-500 p-8">
                  <p>分析データがまだありません</p>
                </div>
              )}
            </div>
          </div>
          
           {/* スコア推移 */}
          <div className={`${cardClass} overflow-hidden`}>
            <h2 className={`${textTitleClass} mb-6`}>スコア推移</h2>
            <div className="h-64 w-full">
              {chartData.length > 1 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={isHighContrast ? "#000" : "#10b981"} stopOpacity={0.3}/>
                        <stop offset="95%" stopColor={isHighContrast ? "#000" : "#10b981"} stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={isHighContrast ? "#00000020" : "#ffffff0a"} vertical={false} />
                    <XAxis dataKey="date" stroke={isHighContrast ? "#000" : "#52525b"} fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis reversed domain={['auto', 'auto']} stroke={isHighContrast ? "#000" : "#52525b"} fontSize={12} tickLine={false} axisLine={false} />
                    <Tooltip 
                      labelFormatter={(v) => `日付: ${v}`}
                      contentStyle={{ 
                          backgroundColor: isHighContrast ? '#fff' : '#09090b', 
                          border: isHighContrast ? '2px solid #000' : '1px solid #27272a', 
                          borderRadius: '12px' 
                      }}
                      itemStyle={{ color: isHighContrast ? '#000' : '#10b981' }}
                    />
                    <Area type="monotone" dataKey="score" stroke={isHighContrast ? "#000" : "#10b981"} strokeWidth={3} fillOpacity={1} fill="url(#colorScore)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-zinc-600 italic">
                  記録が増えると上達の推移がグラフ化されます
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rounds List or Calendar */}
      {rounds.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-2">
             <div className="flex items-center gap-2">
                <HistoryIcon size={16} className={isHighContrast ? "text-black" : "text-zinc-500"}/>
                <h2 className={`text-sm font-bold uppercase tracking-widest ${isHighContrast ? "text-black" : "text-zinc-500"}`}>ラウンド履歴 (編集可)</h2>
             </div>
             
             <div className="flex gap-2">
                {/* Filter Toggle */}
                <button 
                  onClick={() => setShowFilters(!showFilters)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      isHighContrast 
                      ? (showFilters ? 'bg-black text-white' : 'bg-zinc-200 text-black hover:bg-zinc-300')
                      : (showFilters ? 'bg-emerald-500 text-black' : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700')
                  }`}
                >
                  {showFilters ? <X size={14} /> : <Filter size={14} />}
                  絞り込み
                </button>

                {/* View Toggle */}
                <div className={`rounded-lg p-1 flex gap-1 ${isHighContrast ? 'bg-zinc-200 border border-black' : 'bg-zinc-900 border border-white/5'}`}>
                    <button 
                      onClick={() => setHistoryViewMode('list')}
                      className={`p-1.5 rounded-md transition-all ${
                        historyViewMode === 'list' 
                          ? (isHighContrast ? 'bg-white text-black shadow-sm border border-black' : 'bg-zinc-800 text-emerald-400 shadow-sm')
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                      title="リスト表示"
                    >
                      <List size={16} />
                    </button>
                    <button 
                      onClick={() => setHistoryViewMode('calendar')}
                      className={`p-1.5 rounded-md transition-all ${
                        historyViewMode === 'calendar' 
                          ? (isHighContrast ? 'bg-white text-black shadow-sm border border-black' : 'bg-zinc-800 text-emerald-400 shadow-sm')
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                      title="カレンダー表示"
                    >
                      <Calendar size={16} />
                    </button>
                </div>
             </div>
          </div>

          {/* Filter Controls */}
          {showFilters && (
            <div className={`p-4 rounded-2xl space-y-4 animate-in slide-in-from-top-2 duration-300 ${
                isHighContrast ? 'bg-zinc-100 border border-black' : 'bg-zinc-900 border border-white/10'
            }`}>
                <div className="flex flex-col md:flex-row gap-4">
                  {/* Search Input */}
                  <div className="flex-1 relative">
                      <Search size={16} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isHighContrast ? 'text-zinc-500' : 'text-zinc-400'}`} />
                      <input 
                        type="text" 
                        value={filterText}
                        onChange={(e) => setFilterText(e.target.value)}
                        placeholder="コース名、地域、同伴者名で検索..."
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl text-sm outline-none transition-colors ${
                            isHighContrast 
                            ? 'bg-white border border-zinc-300 focus:border-black text-black' 
                            : 'bg-black/40 border border-white/10 focus:border-emerald-500 text-white'
                        }`}
                      />
                  </div>
                  
                  {/* Weather Select */}
                  <select
                    value={filterWeather}
                    onChange={(e) => setFilterWeather(e.target.value)}
                    className={`px-4 py-2.5 rounded-xl text-sm outline-none appearance-none cursor-pointer ${
                        isHighContrast 
                        ? 'bg-white border border-zinc-300 focus:border-black text-black' 
                        : 'bg-black/40 border border-white/10 focus:border-emerald-500 text-white'
                    }`}
                  >
                      <option value="">全ての天気</option>
                      {Object.values(WeatherType).map(w => (
                        <option key={w} value={w}>{w}</option>
                      ))}
                  </select>
                </div>
                <div className={`text-[10px] text-right ${isHighContrast ? 'text-zinc-500' : 'text-zinc-600'}`}>
                  {filteredRounds.length} 件表示中
                </div>
            </div>
          )}
          
          {historyViewMode === 'calendar' ? (
            <CalendarView rounds={filteredRounds} onSelectRound={handleRoundSelectFromCalendar} />
          ) : (
            <div className="grid gap-4">
              {filteredRounds.map(r => {
                const mapUrl = r.lat && r.lng ? `https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(r.courseName + ' ' + r.region)}`;
                const isSelected = selectedRoundIds.includes(r.id);
                const isHighlighted = highlightedRoundId === r.id;
                const isGoalAchieved = r.targetScore && r.totalScore <= r.targetScore;
                
                // Get Hole Notes
                const holeNotes = r.holes?.filter(h => h.note && h.note.trim().length > 0).sort((a, b) => a.holeNumber - b.holeNumber);

                return (
                  <div 
                    key={r.id} 
                    id={`round-card-${r.id}`}
                    onClick={() => onToggleSelection(r.id)}
                    className={`${cardClass} flex flex-col md:flex-row gap-6 cursor-pointer transition-all border-l-4 shadow-xl ${
                        isHighlighted 
                          ? (isHighContrast ? 'border-black ring-4 ring-black transform scale-[1.02] z-10' : 'border-l-emerald-400 ring-2 ring-emerald-400 shadow-[0_0_30px_rgba(52,211,153,0.3)] transform scale-[1.02] bg-zinc-900 z-10')
                          : isSelected 
                            ? (isHighContrast ? 'border-2 border-black bg-white ring-4 ring-black ring-offset-2' : 'bg-zinc-900/90 border-l-emerald-500 ring-1 ring-emerald-500/20 shadow-emerald-500/5 relative overflow-hidden')
                            : (isHighContrast ? 'border-2 border-black hover:bg-zinc-50' : 'border-l-zinc-800 hover:border-l-emerald-500/50 hover:bg-zinc-900/80')
                    } btn-interaction group`}
                  >
                    {isSelected && !isHighContrast && !isHighlighted && (
                       <div className="absolute inset-0 bg-emerald-500/5 pointer-events-none" />
                    )}
                    <div className="flex-1 relative z-10">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-3">
                          <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                            isHighContrast 
                              ? (isSelected ? 'bg-black border-black text-white' : 'border-black')
                              : (isSelected ? 'bg-emerald-500 border-emerald-500' : 'border-zinc-700')
                          }`}>
                            {isSelected && <CheckCircle2 size={14} className={isHighContrast ? "text-white" : "text-black"} />}
                          </div>
                          <h3 className={`text-xl font-bold ${isHighContrast ? 'text-black' : 'text-zinc-100'}`}>{r.courseName}</h3>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${isHighContrast ? 'bg-black text-white border border-black' : 'bg-emerald-500/10 text-emerald-400 shadow-inner'}`}>スコア: {r.totalScore}</span>
                            {onEditRound && (
                                <button 
                                    onClick={(e) => { e.stopPropagation(); onEditRound(r); }}
                                    className={`p-2 rounded-full transition-all opacity-100 md:opacity-0 group-hover:opacity-100 ${isHighContrast ? 'bg-zinc-200 hover:bg-zinc-300 text-black' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white'}`}
                                    title="編集"
                                >
                                    <Edit3 size={16} />
                                </button>
                            )}
                            <button 
                                onClick={(e) => { e.stopPropagation(); onDeleteRound(r.id); }}
                                className={`p-2 rounded-full transition-all opacity-100 md:opacity-0 group-hover:opacity-100 ${isHighContrast ? 'bg-red-100 hover:bg-red-200 text-red-700' : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-red-400 hover:bg-red-900/20'}`}
                                title="削除"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                      </div>
                      
                      <div className={`flex flex-wrap gap-x-4 gap-y-1 mb-4 text-sm ${isHighContrast ? 'text-black font-medium' : 'text-zinc-400'}`}>
                        <span className="flex items-center gap-1"><Calendar size={12}/> {r.date}</span>
                        <span className="flex items-center gap-1"><MapPin size={12}/> {r.region}</span>
                        <span>{r.weather}</span>
                        <a 
                          href={mapUrl} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className={`${isHighContrast ? 'text-blue-700 underline' : 'text-emerald-500 hover:text-emerald-400'} flex items-center gap-1 font-medium transition-colors`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ExternalLink size={12}/> マップで表示
                        </a>
                      </div>
                      
                      {/* Analysis & Voice Note Section */}
                      <div className="space-y-2 mb-4">
                          {/* AI Analysis */}
                          <div className={`p-4 rounded-2xl relative ${isHighContrast ? 'bg-zinc-100 border-2 border-black text-black' : 'bg-gradient-to-br from-indigo-500/10 to-indigo-500/5 border border-indigo-500/20 text-zinc-200'}`}>
                            <div className="flex items-center gap-2 mb-1.5">
                                <Sparkles size={12} className={isHighContrast ? 'text-black' : 'text-indigo-400'} />
                                <span className={`text-[9px] font-bold uppercase tracking-wider ${isHighContrast ? 'text-zinc-600' : 'text-indigo-300/70'}`}>AI Analysis</span>
                            </div>
                            <p className="text-sm italic line-clamp-2">"{r.analysis.split('\n')[0]}"</p>
                          </div>

                          {/* Voice Note (User Input) */}
                          {r.voiceNote && (
                            <div className={`p-4 rounded-2xl relative ${isHighContrast ? 'bg-zinc-50 border-2 border-zinc-200 text-zinc-700' : 'bg-black/20 border border-white/5 text-zinc-400'}`}>
                                <div className="flex items-center gap-2 mb-1.5">
                                    <Mic size={12} className={isHighContrast ? 'text-zinc-500' : 'text-zinc-500'} />
                                    <span className={`text-[9px] font-bold uppercase tracking-wider ${isHighContrast ? 'text-zinc-500' : 'text-zinc-600'}`}>Voice Memo</span>
                                </div>
                                <p className="text-sm line-clamp-2">"{r.voiceNote}"</p>
                            </div>
                          )}

                          {/* Hole Notes (NEW) */}
                          {holeNotes && holeNotes.length > 0 && (
                            <div className={`p-4 rounded-2xl relative ${isHighContrast ? 'bg-zinc-50 border-2 border-zinc-200 text-zinc-700' : 'bg-black/20 border border-white/5 text-zinc-400'}`}>
                                <div className="flex items-center gap-2 mb-2">
                                    <MessageSquare size={12} className={isHighContrast ? 'text-zinc-500' : 'text-zinc-500'} />
                                    <span className={`text-[9px] font-bold uppercase tracking-wider ${isHighContrast ? 'text-zinc-500' : 'text-zinc-600'}`}>Hole Notes</span>
                                </div>
                                <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                                    {holeNotes.map((note, idx) => (
                                        <div key={idx} className={`flex items-start gap-2 text-xs border-b pb-1 last:pb-0 last:border-0 ${isHighContrast ? 'border-zinc-200' : 'border-white/5'}`}>
                                            <span className={`font-mono font-bold shrink-0 w-6 pt-0.5 ${isHighContrast ? 'text-black' : 'text-emerald-500'}`}>{note.holeNumber}H</span>
                                            <p className={`leading-relaxed break-words whitespace-pre-wrap ${isHighContrast ? 'text-zinc-800' : 'text-zinc-300'}`}>{note.note}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                          )}
                      </div>
                      
                      {/* Partners Section - Enhanced Display */}
                      {r.partners && r.partners.length > 0 && (
                        <div className={`flex flex-col gap-2 mb-4 p-3 rounded-xl w-full md:w-fit ${
                          isHighContrast ? 'bg-zinc-100 border border-black text-black' : 'bg-black/20 border border-white/5'
                        }`}>
                           <div className="flex items-center gap-2">
                              <Users size={12} className={isHighContrast ? "text-black" : "text-zinc-500"} />
                              <span className={`text-[10px] font-bold uppercase tracking-widest ${isHighContrast ? "text-black" : "text-zinc-500"}`}>Partners</span>
                           </div>
                           <div className="flex flex-wrap gap-2">
                             {r.partners.map((p, i) => (
                               <span key={i} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                                   isHighContrast 
                                   ? 'bg-white border border-black text-black' 
                                   : 'bg-white/5 border border-white/5 text-zinc-300'
                               }`}>
                                 {p.name} 
                                 {p.score && (
                                     <span className={`font-bold ${isHighContrast ? 'text-black' : 'text-emerald-400'}`}>{p.score}</span>
                                 )}
                               </span>
                             ))}
                           </div>
                        </div>
                      )}
                      
                      {/* Strokes Gained & Goal Achieved Chips */}
                      <div className="flex flex-wrap gap-2 mb-2">
                        {r.strokesGained && (
                            r.strokesGained.total > 0 ? (
                              <span className={`px-2 py-0.5 text-[10px] rounded border ${isHighContrast ? 'bg-white text-black border-black font-bold' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'}`}>SG: +{r.strokesGained.total.toFixed(1)}</span>
                            ) : (
                              <span className={`px-2 py-0.5 text-[10px] rounded border ${isHighContrast ? 'bg-black text-white border-black font-bold' : 'bg-red-500/20 text-red-400 border-red-500/30'}`}>SG: {r.strokesGained.total.toFixed(1)}</span>
                            )
                        )}
                        {isGoalAchieved && (
                            <span className={`px-2 py-0.5 text-[10px] rounded border flex items-center gap-1 ${isHighContrast ? 'bg-yellow-100 text-black border-black font-bold' : 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'}`}>
                                <Trophy size={10} /> #目標達成
                            </span>
                        )}
                      </div>

                      {(r.strengths || r.weaknesses) && (
                        <div className="flex flex-wrap gap-4 pt-2">
                          {r.strengths && r.strengths.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {r.strengths.slice(0, 3).map((s, i) => (
                                <span key={i} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                                  isHighContrast 
                                    ? 'bg-white border border-black text-black' 
                                    : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                                }`}># {s}</span>
                              ))}
                            </div>
                          )}
                          {r.weaknesses && r.weaknesses.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {r.weaknesses.slice(0, 3).map((w, i) => (
                                <span key={i} className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                                  isHighContrast 
                                    ? 'bg-black text-white border border-black' 
                                    : 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
                                }`}># {w}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {filteredRounds.length === 0 && (
                <div className={`text-center py-20 rounded-[2rem] border ${isHighContrast ? 'bg-white border-2 border-black' : 'glass-card border-white/5 shadow-2xl'}`}>
                  <div className={`p-5 rounded-full w-fit mx-auto mb-6 ${isHighContrast ? 'bg-zinc-200 text-black' : 'bg-zinc-900 text-zinc-700'}`}>
                    {rounds.length === 0 ? <HistoryIcon size={48}/> : <Search size={48}/>}
                  </div>
                  <h3 className={`text-xl font-bold mb-2 ${isHighContrast ? 'text-black' : ''}`}>
                      {rounds.length === 0 ? "記録がまだありません" : "該当するデータがありません"}
                  </h3>
                  <p className={`text-sm max-w-xs mx-auto ${isHighContrast ? 'text-zinc-600' : 'text-zinc-500'}`}>
                    {rounds.length === 0 
                        ? "「新規ラウンド」から最初のラウンドを登録して、AIによる詳細な分析を開始しましょう！"
                        : "検索条件を変更して再度お試しください。"}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const StatCard: React.FC<{ label: string, value: string, icon: React.ReactNode, isHighContrast: boolean }> = ({ label, value, icon, isHighContrast }) => (
  <div className={`p-5 rounded-2xl border-b-2 transition-all ${
      isHighContrast 
      ? 'bg-white border-2 border-black text-black shadow-none' 
      : 'glass-card border-b-transparent hover:border-b-emerald-500 shadow-lg hover:shadow-emerald-500/5'
  }`}>
    <div className="flex items-center gap-2 mb-1">
      <span className={isHighContrast ? "text-black" : "text-emerald-500"}>{icon}</span>
      <p className={`text-[10px] font-bold uppercase tracking-widest ${isHighContrast ? "text-black" : "text-zinc-500"}`}>{label}</p>
    </div>
    <p className={`text-2xl font-extrabold tracking-tight ${isHighContrast ? "text-black" : "text-zinc-100"}`}>{value}</p>
  </div>
);

export default Dashboard;
