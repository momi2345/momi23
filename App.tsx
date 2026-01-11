
import React, { useState, useEffect, useMemo } from 'react';
import { GolfRound, ActiveRound, WeatherType } from './types';
import Dashboard from './components/Dashboard';
import NewRoundForm from './components/NewRoundForm';
import ActiveRoundTracker from './components/ActiveRoundTracker';
import ComparisonView from './components/ComparisonView';
import { Plus, Play, ArrowLeftRight, AlertTriangle } from 'lucide-react';

const App: React.FC = () => {
  const [rounds, setRounds] = useState<GolfRound[]>([]);
  const [view, setView] = useState<'dashboard' | 'new' | 'edit' | 'active' | 'compare'>('dashboard');
  const [activeRound, setActiveRound] = useState<ActiveRound | null>(null);
  const [editingRound, setEditingRound] = useState<GolfRound | undefined>(undefined);
  const [selectedForComparison, setSelectedForComparison] = useState<string[]>([]);
  const [isHighContrast, setIsHighContrast] = useState(false);

  // Custom Confirmation Modal State
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    isDestructive?: boolean;
  } | null>(null);

  // Load from local storage on mount
  useEffect(() => {
    const saved = localStorage.getItem('eagleeye_rounds');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
            setRounds(parsed);
        }
      } catch (e) {
        console.error("Failed to parse rounds", e);
      }
    }
    
    // Check for active round
    const savedActive = localStorage.getItem('eagleeye_active_round');
    if (savedActive) {
      try {
        setActiveRound(JSON.parse(savedActive));
        setView('active');
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('eagleeye_rounds', JSON.stringify(rounds));
  }, [rounds]);

  useEffect(() => {
    if (activeRound) {
      localStorage.setItem('eagleeye_active_round', JSON.stringify(activeRound));
    } else {
      localStorage.removeItem('eagleeye_active_round');
    }
  }, [activeRound]);

  const handleSaveRound = (round: GolfRound) => {
    setRounds(prev => {
      const exists = prev.some(r => r.id === round.id);
      if (exists) {
        return prev.map(r => r.id === round.id ? round : r);
      }
      return [round, ...prev];
    });
    setView('dashboard');
    setEditingRound(undefined);
  };

  const handleEditRound = (round: GolfRound) => {
    setEditingRound(round);
    setView('edit');
  };

  const handleDeleteRound = (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: "ラウンド削除",
      message: "このラウンドデータを削除してもよろしいですか？\nこの操作は取り消せません。",
      isDestructive: true,
      onConfirm: () => {
        setRounds(prev => prev.filter(r => r.id !== id));
        setSelectedForComparison(prev => prev.filter(i => i !== id));
        setConfirmConfig(null);
      }
    });
  };

  const handleStartActiveMode = (data: Partial<ActiveRound>) => {
    const newActive: ActiveRound = {
      startTime: Date.now(),
      courseName: data.courseName || 'Unknown Course',
      region: data.region || '',
      weather: data.weather || WeatherType.Sunny,
      pars: data.pars || Array(18).fill(4),
      holes: [],
      partners: data.partners || [],
      targetScore: data.targetScore // Pass targetScore correctly
    };
    setActiveRound(newActive);
    setView('active');
  };

  const handleUpdateActiveRound = (updated: ActiveRound) => {
    setActiveRound(updated);
  };

  const handleFinishActiveRound = (finalRound: ActiveRound) => {
    // Convert ActiveRound to GolfRound
    const totalScore = finalRound.holes.reduce((sum, h) => sum + h.score, 0);
    const totalPutts = finalRound.holes.reduce((sum, h) => sum + h.putts, 0);
    
    const newRound: GolfRound = {
      id: crypto.randomUUID(),
      date: new Date(finalRound.startTime).toISOString().split('T')[0],
      region: finalRound.region,
      weather: finalRound.weather, // Enum value is string
      courseName: finalRound.courseName,
      totalScore,
      targetScore: finalRound.targetScore, // Save targetScore
      putts: totalPutts,
      pars: finalRound.pars,
      partners: finalRound.partners.map(p => ({ name: p.name, score: parseInt(p.score) || undefined })),
      analysis: "ラウンド完了。詳細な分析を行うには編集から手動入力データを補完してください。",
      timestamp: Date.now(),
      shotLogs: [], 
      holes: finalRound.holes // Save hole-by-hole data for future historical analysis
    };
    
    handleSaveRound(newRound);
    setActiveRound(null);
  };

  const handleCancelActiveRound = () => {
    setConfirmConfig({
      isOpen: true,
      title: "ラウンド中断",
      message: "ラウンドを中断しますか？記録中のデータは破棄されます。",
      isDestructive: true,
      onConfirm: () => {
        setActiveRound(null);
        setView('dashboard');
        setConfirmConfig(null);
      }
    });
  };

  const toggleSelection = (id: string) => {
    setSelectedForComparison(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };
  
  const handleAddDummyData = () => {
     const dummyRounds: GolfRound[] = [];
     const courseOptions = [
        { name: 'カメリアヒルズカントリークラブ', region: '千葉県' },
        { name: '太平洋クラブ 御殿場コース', region: '静岡県' },
        { name: 'フェニックスカントリークラブ', region: '宮崎県' },
        { name: '川奈ホテルゴルフコース 富士コース', region: '静岡県' },
        { name: '東京ゴルフ倶楽部', region: '埼玉県' }
     ];

     // Start date: 2025-10-01
     let currentDate = new Date('2025-10-01T09:00:00');

     for (let i = 0; i < 10; i++) {
        if (i > 0) {
            const daysToAdd = 9 + Math.floor(Math.random() * 3); // 9 to 11 days
            currentDate.setDate(currentDate.getDate() + daysToAdd);
        }

        const dateStr = currentDate.toISOString().split('T')[0];
        const course = courseOptions[Math.floor(Math.random() * courseOptions.length)];
        const weather = ['晴れ', '晴れ', '曇り', '雨'][Math.floor(Math.random() * 4)];
        
        const baseScore = 80 + Math.floor(Math.random() * 18);
        const putts = 28 + Math.floor(Math.random() * 10);
        const partners = [
            { name: "田中", score: 92 },
            { name: "佐藤", score: 88 }
        ];
        
        const sgTotal = parseFloat(((72 - baseScore) + (Math.random() * 4)).toFixed(2));
        
        const round: GolfRound = {
           id: crypto.randomUUID(),
           date: dateStr,
           region: course.region,
           weather: weather,
           courseName: course.name,
           totalScore: baseScore,
           putts: putts,
           partners: Math.random() > 0.3 ? partners : [],
           strokesGained: {
              total: sgTotal,
              tee: 0,
              approach: 0,
              around: 0,
              putting: 0
           },
           analysis: baseScore < 85 
                ? "素晴らしいラウンドでした。特にパッティングの距離感が合っており、スコアをまとめることができました。" 
                : "ショットの安定感に課題が残りましたが、リカバリーで粘り強くパーを拾う場面も見られました。",
           strengths: baseScore < 85 ? ["パター", "マネジメント"] : ["アプローチ", "メンタル"],
           weaknesses: baseScore > 90 ? ["OB", "3パット"] : ["バンカー"],
           timestamp: currentDate.getTime(),
           pars: Array(18).fill(4)
        };
        dummyRounds.push(round);
     }
     
     setRounds(prev => [...dummyRounds.reverse(), ...prev]);
     setView('dashboard');
  };

  const handleClearData = () => {
    setConfirmConfig({
      isOpen: true,
      title: "全データ削除",
      message: "【警告】\n本当に全ての記録データを削除してもよろしいですか？\n\n・全てのラウンド記録\n・スコアデータ\n・分析履歴\n\nこれらが完全に削除され、復元することはできません。",
      isDestructive: true,
      onConfirm: () => {
        setRounds([]);
        setSelectedForComparison([]);
        setActiveRound(null);
        setEditingRound(undefined);
        setView('dashboard');
        
        try {
            localStorage.setItem('eagleeye_rounds', '[]');
            localStorage.removeItem('eagleeye_active_round');
        } catch (e) {
            console.error("Storage clear error", e);
        }
        setConfirmConfig(null);
        // Using setTimeout to ensure UI update
        setTimeout(() => alert("全てのデータを削除しました。"), 100);
      }
    });
  };

  const handleExportData = () => {
    if (rounds.length === 0) {
        alert("エクスポートするデータがありません。");
        return;
    }

    const headers: (keyof GolfRound)[] = [
      "id", "date", "courseName", "region", "weather", "totalScore", "putts",
      "analysis", "partners", "pars", "strokesGained", "strengths", "weaknesses",
      "voiceNote", "timestamp", "lat", "lng", "targetScore", "holes"
    ];

    const escapeCSV = (val: any) => {
      if (val === undefined || val === null) return "";
      let str = String(val);
      if (typeof val === "object") {
        str = JSON.stringify(val);
      }
      if (str.includes('"') || str.includes(',') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headerRow = headers.join(",");
    const rows = rounds.map(round => {
      return headers.map(key => escapeCSV(round[key])).join(",");
    });

    const csvContent = [headerRow, ...rows].join("\n");
    
    const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csvContent], { type: "text/csv;charset=utf-8;" });
    
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `eagle_eye_data_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportData = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!text) return;

      const parseCSV = (str: string) => {
        const arr: string[][] = [];
        let quote = false;
        let col = 0, row = 0;
        
        for (let c = 0; c < str.length; c++) {
          let cc = str[c], nc = str[c + 1];
          arr[row] = arr[row] || [];
          arr[row][col] = arr[row][col] || '';

          if (cc == '"' && quote && nc == '"') { arr[row][col] += cc; ++c; continue; }
          if (cc == '"') { quote = !quote; continue; }
          if (cc == ',' && !quote) { ++col; continue; }
          if (cc == '\r' && nc == '\n' && !quote) { ++row; col = 0; ++c; continue; }
          if (cc == '\n' && !quote) { ++row; col = 0; continue; }
          if (cc == '\r' && !quote) { ++row; col = 0; continue; }
          arr[row][col] += cc;
        }
        if (arr[row] && arr[row].length === 1 && arr[row][0] === '') arr.pop();
        return arr;
      };

      try {
        const data = parseCSV(text);
        if (data.length < 2) {
            alert("有効なデータが見つかりませんでした");
            return; 
        }

        const headers = data[0].map(h => h.trim());
        const newRounds: GolfRound[] = [];

        for (let i = 1; i < data.length; i++) {
          const row = data[i];
          if (row.length < headers.length) continue;

          const round: any = {};
          headers.forEach((header, index) => {
            const val = row[index];
            if (!val) return;

            try {
              if (['partners', 'pars', 'strokesGained', 'strengths', 'weaknesses', 'holes'].includes(header)) {
                round[header] = JSON.parse(val);
              } else if (['totalScore', 'putts', 'timestamp', 'lat', 'lng', 'targetScore'].includes(header)) {
                round[header] = Number(val);
              } else {
                round[header] = val;
              }
            } catch (e) {
              round[header] = val;
            }
          });
          
          if (round.id) {
             newRounds.push(round as GolfRound);
          }
        }

        if (newRounds.length > 0) {
          setRounds(prev => {
             const combined = [...prev];
             newRounds.forEach(nr => {
                const idx = combined.findIndex(r => r.id === nr.id);
                if (idx >= 0) combined[idx] = nr;
                else combined.push(nr);
             });
             return combined.sort((a, b) => b.timestamp - a.timestamp);
          });
          alert(`${newRounds.length}件のラウンドデータをインポートしました。`);
        } else {
            alert("インポートできるラウンドデータがありませんでした。");
        }
      } catch (err) {
        console.error("Import failed", err);
        alert("CSVの読み込みに失敗しました。ファイル形式を確認してください。");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className={`min-h-screen font-sans selection:bg-emerald-500/30 transition-colors duration-500 ${isHighContrast ? 'bg-white text-black' : 'bg-black text-zinc-100'}`}>
      <div className="max-w-7xl mx-auto p-4 md:p-8 pb-24">
        
        <div key={view} className="page-transition">
          
          {view === 'dashboard' && (
            <div className="space-y-8">
              <Dashboard 
                 rounds={rounds} 
                 onAddDummyData={handleAddDummyData}
                 onClearData={handleClearData}
                 onExportData={handleExportData}
                 onImportData={handleImportData}
                 onEditRound={handleEditRound}
                 onDeleteRound={handleDeleteRound}
                 isHighContrast={isHighContrast}
                 toggleHighContrast={() => setIsHighContrast(!isHighContrast)}
                 selectedRoundIds={selectedForComparison}
                 onToggleSelection={toggleSelection}
              />
              
              <div className="flex flex-col md:flex-row gap-4 my-8">
                 <button 
                   onClick={() => { setEditingRound(undefined); setView('new'); }}
                   className={`flex-1 py-4 font-bold rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                     isHighContrast 
                       ? 'bg-white border-2 border-black text-black hover:bg-black hover:text-white shadow-none' 
                       : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-lg shadow-emerald-500/20'
                   }`}
                 >
                   <Plus size={20} strokeWidth={3} />
                   新規ラウンド
                 </button>
                 <button 
                   onClick={() => {
                      const savedActive = localStorage.getItem('eagleeye_active_round');
                      if (savedActive) {
                         setActiveRound(JSON.parse(savedActive));
                         setView('active');
                      } else {
                         setView('new');
                      }
                   }}
                   className={`flex-1 py-4 font-bold rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                     isHighContrast 
                       ? 'bg-black text-white border-2 border-black hover:bg-zinc-800 shadow-none' 
                       : 'bg-zinc-800 hover:bg-zinc-700 text-white border border-white/10'
                   }`}
                 >
                   <Play size={20} fill="currentColor" />
                   アクティブモード再開/開始
                 </button>
                 <button 
                   onClick={() => setView('compare')}
                   disabled={selectedForComparison.length < 2}
                   className={`flex-1 py-4 font-bold rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${
                     isHighContrast
                       ? 'bg-white border-2 border-black text-black hover:bg-zinc-100 shadow-none'
                       : 'bg-zinc-800 hover:bg-zinc-700 text-white border border-white/10'
                   }`}
                 >
                   <ArrowLeftRight size={20} />
                   比較分析 ({selectedForComparison.length})
                 </button>
              </div>
            </div>
          )}

          {(view === 'new' || view === 'edit') && (
            <>
              <button onClick={() => { setView('dashboard'); setEditingRound(undefined); }} className={`mb-4 flex items-center gap-2 transition-colors ${isHighContrast ? 'text-black font-bold' : 'text-zinc-500 hover:text-white'}`}>
                <ArrowLeftRight className="rotate-180" size={16} /> 戻る
              </button>
              <NewRoundForm 
                onSave={handleSaveRound} 
                onStartActiveMode={handleStartActiveMode}
                initialRound={editingRound}
                savedCourses={rounds.map(r => ({ 
                    name: r.courseName, 
                    region: r.region, 
                    pars: r.pars || Array(18).fill(4), 
                    lastPlayed: r.timestamp,
                    lat: r.lat,
                    lng: r.lng
                }))}
                pastRounds={rounds}
                isHighContrast={isHighContrast}
              />
            </>
          )}

          {view === 'active' && activeRound && (
            <ActiveRoundTracker 
              initialRound={activeRound}
              pastRounds={rounds}
              onUpdate={handleUpdateActiveRound}
              onSaveAndFinish={handleFinishActiveRound}
              onCancel={handleCancelActiveRound}
              isHighContrast={isHighContrast}
            />
          )}

          {view === 'compare' && (
            <ComparisonView 
              selectedRounds={rounds.filter(r => selectedForComparison.includes(r.id))}
              onBack={() => setView('dashboard')}
            />
          )}
        </div>

        {/* Custom Confirmation Modal */}
        {confirmConfig && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" onClick={() => setConfirmConfig(null)}>
            <div className={`w-full max-w-sm rounded-3xl p-6 shadow-2xl animate-scale-up ${isHighContrast ? 'bg-white border-2 border-black' : 'bg-zinc-900 border border-white/10'}`} onClick={e => e.stopPropagation()}>
                <div className="flex items-center gap-3 mb-4">
                    <div className={`p-3 rounded-full ${confirmConfig.isDestructive ? 'bg-red-500/10 text-red-500' : 'bg-zinc-100 text-black'}`}>
                        <AlertTriangle size={24} />
                    </div>
                    <h3 className={`text-lg font-bold ${isHighContrast ? 'text-black' : 'text-white'}`}>{confirmConfig.title}</h3>
                </div>
                <p className={`text-sm mb-8 whitespace-pre-wrap leading-relaxed ${isHighContrast ? 'text-zinc-700 font-medium' : 'text-zinc-400'}`}>{confirmConfig.message}</p>
                <div className="flex gap-3">
                    <button 
                        onClick={() => setConfirmConfig(null)}
                        className={`flex-1 py-3.5 rounded-xl font-bold text-sm transition-colors ${
                            isHighContrast 
                            ? 'bg-zinc-100 text-black hover:bg-zinc-200' 
                            : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                        }`}
                    >
                        キャンセル
                    </button>
                    <button 
                        onClick={confirmConfig.onConfirm}
                        className={`flex-1 py-3.5 rounded-xl font-bold text-sm transition-colors shadow-lg ${
                            confirmConfig.isDestructive 
                            ? (isHighContrast ? 'bg-red-600 text-white hover:bg-red-700' : 'bg-red-500 text-white hover:bg-red-600 shadow-red-500/20')
                            : (isHighContrast ? 'bg-black text-white' : 'bg-emerald-500 text-black')
                        }`}
                    >
                        {confirmConfig.isDestructive ? '削除する' : 'OK'}
                    </button>
                </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default App;
