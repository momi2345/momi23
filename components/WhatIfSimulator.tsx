
import React, { useState, useEffect } from 'react';
import { GolfRound } from '../types';
import { X, Sparkles, ArrowRight, Target, AlertTriangle, Calculator, RefreshCcw } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from 'recharts';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  rounds: GolfRound[];
}

const WhatIfSimulator: React.FC<Props> = ({ isOpen, onClose, rounds }) => {
  const [selectedRoundId, setSelectedRoundId] = useState<string>('');
  
  // Simulation Parameters
  const [obCount, setObCount] = useState(0);
  const [limitTwoPutts, setLimitTwoPutts] = useState(false);
  const [eliminateThreePutts, setEliminateThreePutts] = useState(false);
  const [gimmyDistance, setGimmyDistance] = useState(false); // Assume 1 stroke saved on messy greens

  useEffect(() => {
    if (rounds.length > 0 && !selectedRoundId) {
      setSelectedRoundId(rounds[0].id);
    }
  }, [rounds, selectedRoundId]);

  if (!isOpen) return null;

  const selectedRound = rounds.find(r => r.id === selectedRoundId);

  // Calculation Logic
  const calculateSimulatedScore = () => {
    if (!selectedRound) return { score: 0, delta: 0, putts: 0 };

    let currentScore = selectedRound.totalScore;
    let currentPutts = selectedRound.putts || 36; // Default to 36 if unknown
    let savedStrokes = 0;

    // 1. OB Calculation (Approx -2 strokes per OB)
    savedStrokes += obCount * 2;

    // 2. Putting Simulation
    let simulatedPutts = currentPutts;
    
    if (limitTwoPutts) {
      // "If every hole was max 2 putts" -> Max 36 putts total
      // Only apply if actual putts were worse than 36
      if (currentPutts > 36) {
        const diff = currentPutts - 36;
        savedStrokes += diff;
        simulatedPutts = 36;
      }
    } else if (eliminateThreePutts) {
        // "Eliminate 3-putts" (Approximation: Reduce total putts by 10% roughly, or assumes 3-putts happen every 4-5 holes)
        // Hard to know exact 3-putt count without hole-by-hole data, so we estimate:
        // If Avg putts > 36, assume the excess are 3-putts.
        if (currentPutts > 36) {
            const excess = currentPutts - 36;
            // Save half the excess strokes (turning 3 putts to 2 putts)
            savedStrokes += excess; 
            simulatedPutts -= excess;
        }
    }

    if (gimmyDistance) {
        // "Make all short putts" - conservative estimate, save 1-2 strokes total
        savedStrokes += 2;
        simulatedPutts = Math.max(18, simulatedPutts - 1); // logic check
    }

    return {
      score: currentScore - savedStrokes,
      delta: savedStrokes,
      putts: simulatedPutts
    };
  };

  const simResult = calculateSimulatedScore();

  return (
    <div className="fixed inset-0 z-[100] flex justify-center items-start pt-8 md:pt-16 p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-zinc-900 border border-white/10 w-full max-w-4xl max-h-[85vh] rounded-[2rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        
        {/* Header */}
        <div className="p-6 border-b border-white/5 bg-zinc-950/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-500/10 rounded-xl text-indigo-400">
              <Sparkles size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">「たら・れば」シミュレーター</h2>
              <p className="text-xs text-zinc-500">What-If Analysis</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition-colors text-zinc-400 hover:text-white"
          >
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Left Column: Controls */}
            <div className="lg:col-span-5 space-y-8">
              
              {/* Round Selector */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-500 uppercase tracking-wider">分析するラウンド</label>
                <select 
                  value={selectedRoundId}
                  onChange={(e) => {
                    setSelectedRoundId(e.target.value);
                    setObCount(0); // Reset local params on change
                  }}
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm focus:border-indigo-500 outline-none text-white appearance-none cursor-pointer"
                >
                  {rounds.map(r => (
                    <option key={r.id} value={r.id}>
                      {r.date} - {r.courseName} (Score: {r.totalScore})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-6">
                <div className="flex items-center gap-2 mb-2">
                   <Calculator size={16} className="text-indigo-400"/>
                   <span className="text-sm font-bold text-zinc-200">シミュレーション条件</span>
                </div>

                {/* OB Slider */}
                <div className="bg-zinc-950/50 p-5 rounded-2xl border border-white/5 space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-medium text-zinc-300 flex items-center gap-2">
                      <AlertTriangle size={16} className="text-amber-500"/>
                      もしOBが無かったら
                    </label>
                    <span className="text-xl font-bold text-amber-500">-{obCount * 2} <span className="text-[10px] text-zinc-500">打</span></span>
                  </div>
                  <div>
                    <div className="flex justify-between text-[10px] text-zinc-500 mb-2">
                      <span>実際のOB回数を選択:</span>
                      <span className="font-mono">{obCount}回</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="10" 
                      step="1" 
                      value={obCount}
                      onChange={(e) => setObCount(parseInt(e.target.value))}
                      className="w-full h-2 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                    />
                  </div>
                </div>

                {/* Putting Toggles */}
                <div className="bg-zinc-950/50 p-5 rounded-2xl border border-white/5 space-y-4">
                  <label className="text-sm font-medium text-zinc-300 flex items-center gap-2 mb-2">
                    <Target size={16} className="text-emerald-500"/>
                    パッティング改善
                  </label>

                  <label className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${limitTwoPutts ? 'bg-emerald-500/10 border-emerald-500/50' : 'bg-black/20 border-white/5 hover:bg-white/5'}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${limitTwoPutts ? 'border-emerald-500 bg-emerald-500' : 'border-zinc-600'}`}>
                        {limitTwoPutts && <div className="w-2 h-2 bg-white rounded-full" />}
                      </div>
                      <span className="text-xs text-zinc-300">全ホール2パット以内だったら (Max 36)</span>
                    </div>
                    <input type="checkbox" className="hidden" checked={limitTwoPutts} onChange={() => { setLimitTwoPutts(!limitTwoPutts); setEliminateThreePutts(false); }} />
                  </label>

                  <label className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${gimmyDistance ? 'bg-emerald-500/10 border-emerald-500/50' : 'bg-black/20 border-white/5 hover:bg-white/5'}`}>
                    <div className="flex items-center gap-3">
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${gimmyDistance ? 'border-emerald-500 bg-emerald-500' : 'border-zinc-600'}`}>
                        {gimmyDistance && <div className="w-2 h-2 bg-white rounded-full" />}
                      </div>
                      <span className="text-xs text-zinc-300">OKパットを確実に決めていたら (-2打)</span>
                    </div>
                    <input type="checkbox" className="hidden" checked={gimmyDistance} onChange={() => setGimmyDistance(!gimmyDistance)} />
                  </label>
                </div>
                
                <button 
                  onClick={() => { setObCount(0); setLimitTwoPutts(false); setEliminateThreePutts(false); setGimmyDistance(false); }}
                  className="flex items-center gap-2 text-xs text-zinc-500 hover:text-white transition-colors ml-1"
                >
                  <RefreshCcw size={12} /> リセット
                </button>
              </div>
            </div>

            {/* Right Column: Results */}
            <div className="lg:col-span-7 flex flex-col justify-center">
               <div className="relative glass-card p-8 md:p-12 rounded-[2.5rem] border-indigo-500/20 text-center overflow-hidden">
                  <div className="absolute top-0 right-0 p-32 bg-indigo-500/10 blur-[100px] rounded-full pointer-events-none" />
                  <div className="absolute bottom-0 left-0 p-32 bg-emerald-500/10 blur-[100px] rounded-full pointer-events-none" />

                  <h3 className="text-sm font-bold text-zinc-400 uppercase tracking-widest mb-8 relative z-10">SIMULATION RESULT</h3>

                  <div className="flex items-center justify-center gap-4 md:gap-12 relative z-10">
                     <div className="text-center opacity-60 scale-90">
                        <p className="text-xs text-zinc-500 uppercase font-bold mb-1">Actual</p>
                        <p className="text-5xl font-black text-zinc-300">{selectedRound?.totalScore}</p>
                     </div>

                     <div className="flex flex-col items-center justify-center text-indigo-400">
                        <ArrowRight size={32} />
                        <span className="text-xs font-bold mt-1">-{simResult.delta}</span>
                     </div>

                     <div className="text-center scale-110 transform transition-all duration-500">
                        <p className="text-xs text-indigo-400 uppercase font-bold mb-1">Potential</p>
                        <p className="text-7xl font-black text-transparent bg-clip-text bg-gradient-to-br from-white to-indigo-400">
                           {simResult.score}
                        </p>
                     </div>
                  </div>

                  <div className="mt-10 grid grid-cols-2 gap-4 max-w-sm mx-auto relative z-10">
                     <div className="bg-black/30 p-3 rounded-xl border border-white/5">
                        <p className="text-[10px] text-zinc-500 uppercase">Putts</p>
                        <p className="text-xl font-bold text-zinc-200">
                           {selectedRound?.putts || '-'} <ArrowRight size={12} className="inline mx-1 text-zinc-600"/> <span className="text-emerald-400">{simResult.putts}</span>
                        </p>
                     </div>
                     <div className="bg-black/30 p-3 rounded-xl border border-white/5">
                        <p className="text-[10px] text-zinc-500 uppercase">Penalty Save</p>
                        <p className="text-xl font-bold text-zinc-200">-{obCount * 2}</p>
                     </div>
                  </div>

                  <div className="mt-8 text-xs text-zinc-500 relative z-10">
                     ※このスコアは論理的な可能性を示すものであり、<br className="hidden md:block"/>実際のプレイ環境やメンタル要因は考慮されていません。
                  </div>
               </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default WhatIfSimulator;
