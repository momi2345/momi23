
import React from 'react';
import { Target, BarChart3 } from 'lucide-react';

interface DispersionData {
  fairway?: { left: number; center: number; right: number };
  green?: { hit: number; left: number; right: number; long: number; short: number };
}

interface Props {
  data: DispersionData;
  title?: string;
  showDetails?: boolean;
  isHighContrast?: boolean;
}

const ShotDispersion: React.FC<Props> = ({ data, title, showDetails = true, isHighContrast = false }) => {
  const renderDots = (count: number, colorClass: string, highContrastColor: string) => {
    return Array.from({ length: count }).map((_, i) => (
      <div 
        key={i} 
        className={`w-1.5 h-1.5 rounded-full animate-in zoom-in duration-300 ${isHighContrast ? '' : 'shadow-[0_0_8px_rgba(16,185,129,0.4)]'}`} 
        style={{ 
            animationDelay: `${i * 30}ms`,
            backgroundColor: isHighContrast ? highContrastColor : undefined 
        }}
        // If not high contrast, use the tailwind class passed
        {...(!isHighContrast ? { className: `w-1.5 h-1.5 rounded-full ${colorClass} shadow-[0_0_8px_rgba(16,185,129,0.4)] animate-in zoom-in duration-300` } : {})}
      />
    ));
  };

  const totalFairway = (data.fairway?.left || 0) + (data.fairway?.center || 0) + (data.fairway?.right || 0);
  const totalGreen = (data.green?.hit || 0) + (data.green?.left || 0) + (data.green?.right || 0) + (data.green?.long || 0) + (data.green?.short || 0);
  const totalShots = totalFairway + totalGreen;
  const totalSuccess = (data.fairway?.center || 0) + (data.green?.hit || 0);
  const successRate = totalShots > 0 ? Math.round((totalSuccess / totalShots) * 100) : 0;

  const cardClass = isHighContrast 
    ? "bg-white border-2 border-black p-4 rounded-2xl text-black" 
    : "bg-zinc-950/40 border border-white/5 p-4 rounded-2xl";

  const successTextClass = isHighContrast ? "text-black" : "text-emerald-500";
  const missTextClass = isHighContrast ? "text-black underline" : "text-red-400";

  return (
    <div className="space-y-8">
      {/* 統合統計インジケーター */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`${cardClass} flex items-center justify-between`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${isHighContrast ? 'bg-black text-white' : 'bg-emerald-500/10 text-emerald-500'}`}>
              <BarChart3 size={18} />
            </div>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>分析された全ショット数</p>
              <p className={`text-xl font-black ${isHighContrast ? 'text-black' : 'text-zinc-100'}`}>{totalShots} <span className={`text-xs font-normal ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>ショット</span></p>
            </div>
          </div>
          <div className="text-right">
            <p className={`text-[10px] font-bold uppercase tracking-widest ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>サンプルサイズ</p>
            <div className="flex gap-1 mt-1">
              <div className={`w-1 h-3 rounded-full ${isHighContrast ? 'bg-black' : 'bg-emerald-500'}`} />
              <div className={`w-1 h-3 rounded-full ${isHighContrast ? 'bg-zinc-400' : 'bg-emerald-500/60'}`} />
              <div className={`w-1 h-3 rounded-full ${isHighContrast ? 'bg-zinc-200' : 'bg-emerald-500/30'}`} />
            </div>
          </div>
        </div>

        <div className={`${cardClass} flex items-center justify-between`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${isHighContrast ? 'bg-black text-white' : 'bg-emerald-500/10 text-emerald-500'}`}>
              <Target size={18} />
            </div>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>成功（FW＋パーオン）</p>
              <p className={`text-xl font-black ${successTextClass}`}>{totalSuccess} <span className={`text-xs font-normal ${isHighContrast ? 'text-black' : 'text-emerald-500/60'}`}>回</span></p>
            </div>
          </div>
          <div className="text-right">
            <p className={`text-[10px] font-bold uppercase tracking-widest ${successTextClass}`}>成功率</p>
            <p className={`text-lg font-black ${successTextClass}`}>{successRate}%</p>
          </div>
        </div>
      </div>

      {title && <h3 className={`text-sm font-bold uppercase tracking-widest text-center ${isHighContrast ? 'text-black' : 'text-zinc-500'}`}>{title}</h3>}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* フェアウェイ傾向 */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <p className={`text-xs font-bold uppercase tracking-tight ${isHighContrast ? 'text-black' : 'text-zinc-400'}`}>フェアウェイ傾向</p>
            <span className={`text-[10px] font-medium ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>n={totalFairway}</span>
          </div>
          <div className={`relative h-48 rounded-2xl overflow-hidden flex ${isHighContrast ? 'border-2 border-black bg-white' : 'bg-zinc-900/50 border border-white/5'}`}>
            {/* 左ラフ */}
            <div className={`flex-1 border-r p-4 flex flex-wrap content-start gap-1 ${isHighContrast ? 'border-black bg-white' : 'border-white/5 bg-red-500/5'}`}>
              {renderDots(data.fairway?.left || 0, 'bg-red-500', '#000000')}
            </div>
            {/* フェアウェイ */}
            <div className={`flex-[1.5] p-4 flex flex-wrap content-start gap-1 ${isHighContrast ? 'bg-zinc-100' : 'bg-emerald-500/10'}`}>
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                 <span className={`text-[10px] font-black uppercase tracking-[0.4em] rotate-90 ${isHighContrast ? 'text-black opacity-20' : 'text-emerald-500/20'}`}>フェアウェイ</span>
              </div>
              {renderDots(data.fairway?.center || 0, 'bg-emerald-500', '#000000')}
            </div>
            {/* 右ラフ */}
            <div className={`flex-1 border-l p-4 flex flex-wrap content-start gap-1 ${isHighContrast ? 'border-black bg-white' : 'border-white/5 bg-red-500/5'}`}>
              {renderDots(data.fairway?.right || 0, 'bg-red-500', '#000000')}
            </div>
          </div>
          
          {showDetails && (
            <div className="grid grid-cols-3 gap-2 px-2">
              <div className="text-center">
                <span className={`block text-[10px] font-bold uppercase tracking-tighter ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>左ミス</span>
                <span className={`text-sm font-bold ${missTextClass}`}>{data.fairway?.left || 0}</span>
              </div>
              <div className="text-center">
                <span className={`block text-[10px] font-bold uppercase tracking-tighter ${isHighContrast ? 'text-black' : 'text-emerald-500'}`}>キープ</span>
                <span className={`text-sm font-bold ${successTextClass}`}>{data.fairway?.center || 0}</span>
              </div>
              <div className="text-center">
                <span className={`block text-[10px] font-bold uppercase tracking-tighter ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>右ミス</span>
                <span className={`text-sm font-bold ${missTextClass}`}>{data.fairway?.right || 0}</span>
              </div>
            </div>
          )}
        </div>

        {/* アプローチ精度 */}
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <p className={`text-xs font-bold uppercase tracking-tight ${isHighContrast ? 'text-black' : 'text-zinc-400'}`}>アプローチ精度</p>
            <span className={`text-[10px] font-medium ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>n={totalGreen}</span>
          </div>
          <div className={`relative h-48 rounded-2xl flex items-center justify-center ${isHighContrast ? 'border-2 border-black bg-white' : 'bg-zinc-900/50 border border-white/5'}`}>
            {/* グリーン */}
            <div className={`w-24 h-24 rounded-full relative flex flex-wrap items-center justify-center p-2 gap-1 overflow-hidden ${isHighContrast ? 'border-2 border-black bg-zinc-100' : 'bg-emerald-500/20 border border-emerald-500/30'}`}>
               {renderDots(data.green?.hit || 0, 'bg-emerald-500', '#000000')}
            </div>

            {/* ミスゾーン */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-wrap gap-1 max-w-[60px] justify-center">
               {renderDots(data.green?.long || 0, 'bg-red-500/60', '#000000')}
            </div>
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap gap-1 max-w-[60px] justify-center">
               {renderDots(data.green?.short || 0, 'bg-red-500/60', '#000000')}
            </div>
            <div className="absolute left-4 top-1/2 -translate-y-1/2 flex flex-col flex-wrap gap-1 max-h-[60px] justify-center">
               {renderDots(data.green?.left || 0, 'bg-red-500/60', '#000000')}
            </div>
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex flex-col flex-wrap gap-1 max-h-[60px] justify-center">
               {renderDots(data.green?.right || 0, 'bg-red-500/60', '#000000')}
            </div>

            <span className={`absolute top-2 text-[8px] font-black uppercase ${isHighContrast ? 'text-black' : 'text-zinc-700'}`}>オーバー</span>
            <span className={`absolute bottom-2 text-[8px] font-black uppercase ${isHighContrast ? 'text-black' : 'text-zinc-700'}`}>ショート</span>
            <span className={`absolute left-2 text-[8px] font-black uppercase -rotate-90 ${isHighContrast ? 'text-black' : 'text-zinc-700'}`}>左</span>
            <span className={`absolute right-2 text-[8px] font-black uppercase rotate-90 ${isHighContrast ? 'text-black' : 'text-zinc-700'}`}>右</span>
          </div>
          
          {showDetails && (
            <div className="grid grid-cols-5 gap-1 px-1">
              <div className="text-center">
                <span className={`block text-[8px] font-black uppercase ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>左</span>
                <span className={`text-xs font-bold ${missTextClass}`}>{data.green?.left || 0}</span>
              </div>
              <div className="text-center">
                <span className={`block text-[8px] font-black uppercase ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>オーバー</span>
                <span className={`text-xs font-bold ${missTextClass}`}>{data.green?.long || 0}</span>
              </div>
              <div className="text-center">
                <span className={`block text-[8px] font-black uppercase tracking-widest ${isHighContrast ? 'text-black' : 'text-emerald-500'}`}>オン</span>
                <span className={`text-xs font-black ${successTextClass}`}>{data.green?.hit || 0}</span>
              </div>
              <div className="text-center">
                <span className={`block text-[8px] font-black uppercase ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>ショート</span>
                <span className={`text-xs font-bold ${missTextClass}`}>{data.green?.short || 0}</span>
              </div>
              <div className="text-center">
                <span className={`block text-[8px] font-black uppercase ${isHighContrast ? 'text-black' : 'text-zinc-600'}`}>右</span>
                <span className={`text-xs font-bold ${missTextClass}`}>{data.green?.right || 0}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShotDispersion;
