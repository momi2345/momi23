
import React, { useState } from 'react';
import { GolfRound } from '../types';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';

interface Props {
  rounds: GolfRound[];
  onSelectRound?: (id: string) => void;
}

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

const CalendarView: React.FC<Props> = ({ rounds, onSelectRound }) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToday = () => setCurrentDate(new Date());

  // Generate calendar grid array
  const days = [];
  // Empty slots for previous month
  for (let i = 0; i < firstDay; i++) {
    days.push(null);
  }
  // Days of current month
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i);
  }

  const getRoundsForDay = (day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return rounds.filter(r => r.date === dateStr);
  };

  return (
    <div className="bg-zinc-900 border border-white/5 rounded-[2rem] p-4 md:p-6 shadow-xl animate-in fade-in zoom-in-95 duration-300">
      {/* Header */}
      <div className="flex items-center justify-between mb-6 px-2">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <span className="text-2xl">{year}</span>
            <span className="text-emerald-400">{month + 1}月</span>
          </h2>
          <button 
            onClick={goToday}
            className="text-[10px] font-bold bg-zinc-800 text-zinc-400 px-3 py-1.5 rounded-full border border-white/5 hover:text-white hover:bg-zinc-700 transition-colors"
          >
            今日
          </button>
        </div>
        <div className="flex items-center gap-1 bg-zinc-800/50 rounded-full p-1 border border-white/5">
          <button onClick={prevMonth} className="p-2 hover:bg-zinc-700 rounded-full text-zinc-400 hover:text-white transition-colors">
            <ChevronLeft size={20} />
          </button>
          <div className="w-px h-4 bg-white/10 mx-1"></div>
          <button onClick={nextMonth} className="p-2 hover:bg-zinc-700 rounded-full text-zinc-400 hover:text-white transition-colors">
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-7 gap-1 md:gap-2 mb-2">
        {WEEKDAYS.map((day, i) => (
          <div key={day} className={`text-center text-xs font-bold py-2 ${i === 0 ? 'text-red-400' : i === 6 ? 'text-blue-400' : 'text-zinc-500'}`}>
            {day}
          </div>
        ))}
      </div>
      
      <div className="grid grid-cols-7 gap-1 md:gap-2 auto-rows-fr">
        {days.map((day, index) => {
          if (day === null) {
            return <div key={`empty-${index}`} className="aspect-[0.8] md:aspect-square bg-transparent" />;
          }

          const dayRounds = getRoundsForDay(day);
          const isToday = new Date().toDateString() === new Date(year, month, day).toDateString();
          const hasRound = dayRounds.length > 0;

          return (
            <div 
              key={day} 
              className={`relative aspect-[0.8] md:aspect-square rounded-xl md:rounded-2xl p-1 md:p-2 flex flex-col items-center justify-start transition-all
                ${isToday ? 'bg-emerald-500/10 ring-1 ring-emerald-500/50' : 'bg-zinc-800/30'}
                ${hasRound ? 'hover:bg-zinc-800 border-white/10' : 'border-transparent'}
                border
              `}
            >
              <span className={`text-[10px] md:text-xs font-bold mb-1 md:mb-2 ${isToday ? 'text-emerald-400' : 'text-zinc-500'}`}>
                {day}
              </span>
              
              <div className="flex flex-col gap-1 w-full items-center justify-center flex-1">
                {dayRounds.map((r) => (
                  <div 
                    key={r.id}
                    onClick={() => onSelectRound && onSelectRound(r.id)}
                    className="cursor-pointer hover:scale-110 transition-transform group relative w-full flex flex-col items-center"
                  >
                    {/* Golf Ball Icon */}
                    <div className="bg-gradient-to-br from-white to-zinc-200 rounded-full w-8 h-8 md:w-10 md:h-10 shadow-lg flex items-center justify-center border border-zinc-300 relative overflow-hidden">
                       {/* Dimples effect */}
                       <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-black/20 to-transparent [background-size:3px_3px] [mask-image:radial-gradient(circle,white,transparent)]"></div>
                       <span className="text-xs md:text-sm font-black text-zinc-800 relative z-10 leading-none -tracking-widest scale-90">
                         {r.totalScore}
                       </span>
                    </div>
                    
                    {/* Course Name (Desktop only or Tooltip style) */}
                    <div className="hidden md:block text-[8px] text-zinc-400 text-center truncate w-full mt-1 px-1">
                       {r.courseName}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CalendarView;
