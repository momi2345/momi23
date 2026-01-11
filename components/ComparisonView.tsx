
import React from 'react';
import { GolfRound } from '../types';
import { ArrowUpRight, ArrowDownRight, Minus, Calendar, MapPin } from 'lucide-react';

interface Props {
  selectedRounds: GolfRound[];
  onBack: () => void;
}

const ComparisonView: React.FC<Props> = ({ selectedRounds, onBack }) => {
  const sortedRounds = [...selectedRounds].sort((a, b) => a.timestamp - b.timestamp);

  const renderMetric = (label: string, value: number | undefined, prevValue: number | undefined, lowerIsBetter: boolean = false) => {
    if (value === undefined) return <span className="text-zinc-600">-</span>;

    let delta = 0;
    if (prevValue !== undefined) {
      delta = value - prevValue;
    }

    const isImprovement = lowerIsBetter ? delta < 0 : delta > 0;
    const isRegression = lowerIsBetter ? delta > 0 : delta < 0;
    const isNeutral = delta === 0;

    let colorClass = 'bg-zinc-800 text-zinc-500'; // Neutral
    if (!isNeutral) {
      colorClass = isImprovement ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400';
    }

    return (
      <div className="flex items-center justify-between py-2">
        <span className="text-sm font-medium text-zinc-400">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold">{value}</span>
          {prevValue !== undefined && (
            <div className={`flex items-center text-xs font-bold px-2 py-0.5 rounded-full ${colorClass}`}>
              {delta > 0 ? '+' : ''}{delta}
              {delta === 0 ? <Minus size={12} className="ml-0.5"/> : 
               delta > 0 ? <ArrowUpRight size={12} className="ml-0.5"/> : 
               <ArrowDownRight size={12} className="ml-0.5"/>}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-emerald-500 font-semibold tracking-widest uppercase text-xs mb-1">パフォーマンス分析</p>
          <h1 className="text-4xl font-extrabold tracking-tight">ラウンド比較</h1>
        </div>
        <button 
          onClick={onBack}
          className="bg-zinc-900 border border-white/10 px-6 py-2 rounded-xl font-bold text-sm hover:bg-zinc-800 transition-colors"
        >
          戻る
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {sortedRounds.map((round, idx) => {
          const prevRound = idx > 0 ? sortedRounds[idx - 1] : undefined;
          
          return (
            <div key={round.id} className="glass-card p-6 md:p-8 rounded-[2.5rem] space-y-8">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-emerald-400">{round.courseName}</h2>
                  <div className="flex items-center gap-3 text-sm text-zinc-500 mt-1">
                    <span className="flex items-center gap-1"><Calendar size={14}/> {round.date}</span>
                    <span className="flex items-center gap-1"><MapPin size={14}/> {round.region}</span>
                  </div>
                </div>
                {idx === sortedRounds.length - 1 && idx > 0 && (
                  <span className="px-3 py-1 bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest rounded-full">最新</span>
                )}
              </div>

              <div className="divide-y divide-white/5 bg-zinc-950/50 p-6 rounded-3xl border border-white/5">
                {renderMetric("合計スコア", round.totalScore, prevRound?.totalScore, true)}
                {renderMetric("合計パット数", round.putts, prevRound?.putts, true)}
              </div>

              <div className="p-5 bg-emerald-500/5 rounded-3xl border border-emerald-500/10">
                <h4 className="text-xs font-black text-emerald-500 uppercase tracking-widest mb-2">AI分析サマリー</h4>
                <p className="text-sm text-zinc-300 italic line-clamp-3">"{round.analysis.split('\n')[0]}"</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ComparisonView;
