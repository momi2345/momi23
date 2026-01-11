
import React, { useState } from 'react';
import { X, Play, Wand2, Upload, Download, Mic, Save, Target, Flag, Search, Calendar, FileText, Database, Activity, Sun, BarChart2, Filter, MessageSquare, Bot } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  isHighContrast: boolean;
}

const TutorialModal: React.FC<Props> = ({ isOpen, onClose, isHighContrast }) => {
  const [activeTab, setActiveTab] = useState<'basics' | 'active' | 'analysis' | 'simulator' | 'data'>('basics');

  if (!isOpen) return null;

  const tabs = [
    { id: 'basics', label: '基本・設定', icon: <Activity size={16} /> },
    { id: 'active', label: 'アクティブモード', icon: <Play size={16} /> },
    { id: 'analysis', label: '分析・振り返り', icon: <BarChart2 size={16} /> },
    { id: 'simulator', label: 'シミュレーター', icon: <Wand2 size={16} /> },
    { id: 'data', label: 'データ管理', icon: <Database size={16} /> },
  ];

  const bgColor = isHighContrast ? 'bg-white' : 'bg-zinc-900';
  const borderColor = isHighContrast ? 'border-black' : 'border-white/10';
  const textColor = isHighContrast ? 'text-black' : 'text-zinc-200';
  const subTextColor = isHighContrast ? 'text-zinc-600' : 'text-zinc-400';
  const activeTabBg = isHighContrast ? 'bg-black text-white' : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50';
  const inactiveTabBg = isHighContrast ? 'bg-zinc-100 text-black hover:bg-zinc-200' : 'bg-black/20 text-zinc-400 hover:bg-black/40';

  return (
    <div className="fixed inset-0 z-[100] flex justify-center items-start pt-8 md:pt-16 p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`${bgColor} border ${borderColor} w-full max-w-5xl h-[85vh] rounded-[2rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 slide-in-from-bottom-4`}>
        
        {/* Header */}
        <div className={`p-5 border-b ${borderColor} flex items-center justify-between`}>
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-xl ${isHighContrast ? 'bg-black text-white' : 'bg-emerald-500/10 text-emerald-500'}`}>
              <FileText size={24} />
            </div>
            <div>
              <h2 className={`text-xl font-bold ${textColor}`}>Eagle Eye 使い方ガイド</h2>
              <p className={`text-xs ${subTextColor}`}>各機能の詳細な説明とヒント</p>
            </div>
          </div>
          <button onClick={onClose} className={`p-2 rounded-full hover:bg-white/10 ${subTextColor} hover:${textColor}`}>
            <X size={24} />
          </button>
        </div>

        {/* Content Container */}
        <div className="flex flex-1 overflow-hidden flex-col md:flex-row">
          
          {/* Sidebar / Tabs */}
          <div className={`w-full md:w-64 p-4 border-b md:border-b-0 md:border-r ${borderColor} overflow-x-auto md:overflow-y-auto flex md:flex-col gap-2 shrink-0 custom-scrollbar`}>
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs md:text-sm font-bold transition-all whitespace-nowrap ${
                  activeTab === tab.id ? activeTabBg : inactiveTabBg
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>

          {/* Main Content Area */}
          <div className="flex-1 overflow-y-auto p-6 md:p-8 custom-scrollbar">
            
            {/* Basics Tab */}
            {activeTab === 'basics' && (
              <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${textColor}`}>
                    <Activity className={isHighContrast ? "text-black" : "text-emerald-500"} />
                    はじめに：ラウンドの登録と設定
                  </h3>
                  
                  <div className="grid gap-6">
                    {/* Recording Methods */}
                    <div className={`p-5 rounded-2xl border ${borderColor} bg-opacity-50`}>
                      <h4 className={`font-bold mb-3 ${textColor}`}>2つの記録方法</h4>
                      <div className="grid md:grid-cols-2 gap-4">
                        <div className={`p-3 rounded-xl ${isHighContrast ? 'bg-zinc-100' : 'bg-black/30'}`}>
                            <span className={`block text-xs font-bold mb-1 ${isHighContrast ? 'text-black' : 'text-emerald-400'}`}>① 事後登録（新規ラウンド）</span>
                            <p className={`text-xs ${subTextColor}`}>終わったラウンドのスコアカードを撮影、または手入力でまとめて記録します。</p>
                        </div>
                        <div className={`p-3 rounded-xl ${isHighContrast ? 'bg-zinc-100' : 'bg-black/30'}`}>
                            <span className={`block text-xs font-bold mb-1 ${isHighContrast ? 'text-black' : 'text-emerald-400'}`}>② アクティブモード（リアルタイム）</span>
                            <p className={`text-xs ${subTextColor}`}>ラウンド中に1ホールずつ記録します。AIキャディのアドバイスが利用可能です。</p>
                        </div>
                      </div>
                    </div>

                    {/* Target Score */}
                    <div className={`p-5 rounded-2xl border ${borderColor} bg-opacity-50 flex items-start gap-4`}>
                       <div className={`p-2 rounded-lg shrink-0 ${isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-white'}`}>
                          <Target size={20} />
                       </div>
                       <div>
                          <h4 className={`font-bold text-sm mb-1 ${textColor}`}>目標スコアの設定</h4>
                          <p className={`text-xs leading-relaxed ${subTextColor}`}>
                             ラウンド登録時に「目標スコア（例: 90）」を設定できます。<br/>
                             これにより、ラウンド中のペース配分（あと何打で目標達成か）や、目標に対する達成度が可視化されます。
                          </p>
                       </div>
                    </div>

                    {/* High Contrast */}
                    <div className={`p-5 rounded-2xl border ${borderColor} bg-opacity-50 flex items-start gap-4`}>
                       <div className={`p-2 rounded-lg shrink-0 ${isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-yellow-400'}`}>
                          <Sun size={20} />
                       </div>
                       <div>
                          <h4 className={`font-bold text-sm mb-1 ${textColor}`}>高コントラストモード（屋外用）</h4>
                          <p className={`text-xs leading-relaxed ${subTextColor}`}>
                             晴天時のゴルフ場など、画面が見にくい環境のために「高コントラストモード」を搭載しています。<br/>
                             画面右上の太陽アイコン（☀️）をタップすると、白黒を基調とした視認性の高いデザインに切り替わります。
                          </p>
                       </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* Active Mode Tab */}
            {activeTab === 'active' && (
              <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${textColor}`}>
                    <Play className={isHighContrast ? "text-black" : "text-emerald-500"} />
                    アクティブモード（ラウンド中の機能）
                  </h3>
                  
                  <div className="space-y-6">
                    {/* AI Caddie */}
                    <div className={`p-5 rounded-2xl border ${borderColor} ${isHighContrast ? 'bg-zinc-50' : 'bg-gradient-to-br from-indigo-900/20 to-transparent'}`}>
                      <div className="flex items-start gap-4">
                        <div className={`p-3 rounded-full ${isHighContrast ? 'bg-black text-white' : 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/30'}`}>
                          <Bot size={24} />
                        </div>
                        <div>
                          <h4 className={`font-bold text-base mb-2 ${textColor}`}>AIキャディ機能 <span className="text-[10px] bg-indigo-500 text-white px-2 py-0.5 rounded-full ml-2">NEW</span></h4>
                          <p className={`text-sm mb-3 ${subTextColor}`}>
                            あなたの過去のラウンドデータと現在の目標スコアに基づき、ホールごとに最適な戦略アドバイスを表示します。
                          </p>
                          <ul className={`text-xs space-y-2 list-disc list-inside ${isHighContrast ? 'text-zinc-700' : 'text-indigo-200'}`}>
                             <li>「ここは過去平均6.5打の苦手ホールです。無理せずボギー狙いで」</li>
                             <li>「目標スコアに向けて順調なペースです」</li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    <div className="grid md:grid-cols-2 gap-4">
                        <div className={`p-5 rounded-2xl border ${borderColor} ${isHighContrast ? 'bg-zinc-50' : 'bg-white/5'}`}>
                            <div className="flex items-center gap-3 mb-2">
                                <Mic size={20} className={isHighContrast ? 'text-black' : 'text-red-400'} />
                                <h4 className={`font-bold text-sm ${textColor}`}>音声メモ・入力</h4>
                            </div>
                            <p className={`text-xs ${subTextColor}`}>
                                マイクボタンを押し、「5番、ボギー。右のバンカーに入れた」などと話すだけで、スコアと状況メモを自動で記録します。
                            </p>
                        </div>
                        <div className={`p-5 rounded-2xl border ${borderColor} ${isHighContrast ? 'bg-zinc-50' : 'bg-white/5'}`}>
                            <div className="flex items-center gap-3 mb-2">
                                <Flag size={20} className={isHighContrast ? 'text-black' : 'text-emerald-400'} />
                                <h4 className={`font-bold text-sm ${textColor}`}>詳細入力モード</h4>
                            </div>
                            <p className={`text-xs ${subTextColor}`}>
                                画面下部の吹き出しアイコンで詳細パネルを開き、同伴者のスコアや、テキストメモを記録できます。
                            </p>
                        </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* Analysis Tab */}
            {activeTab === 'analysis' && (
              <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${textColor}`}>
                    <BarChart2 className={isHighContrast ? "text-black" : "text-emerald-500"} />
                    分析・振り返り機能
                  </h3>

                  <div className="space-y-6">
                    {/* Graph & Stats */}
                    <div className={`p-5 rounded-2xl border ${borderColor} ${isHighContrast ? 'bg-zinc-50' : 'bg-white/5'}`}>
                        <h4 className={`font-bold text-sm mb-2 ${textColor}`}>スコア推移グラフ</h4>
                        <p className={`text-xs leading-relaxed ${subTextColor}`}>
                            トップ画面には全ラウンドのスコア推移がグラフで表示されます。
                            記録が増えるほど、上達の傾向が一目でわかります。
                        </p>
                    </div>

                    {/* Sorting & Filtering */}
                    <div className={`p-5 rounded-2xl border ${borderColor} ${isHighContrast ? 'bg-zinc-50' : 'bg-white/5'}`}>
                        <div className="flex items-center gap-2 mb-2">
                            <Filter size={16} className={isHighContrast ? 'text-black' : 'text-emerald-400'} />
                            <h4 className={`font-bold text-sm ${textColor}`}>履歴の絞り込みと表示切替</h4>
                        </div>
                        <p className={`text-xs leading-relaxed ${subTextColor} mb-3`}>
                            履歴リスト右上のボタンから、以下の操作が可能です。
                        </p>
                        <ul className={`grid grid-cols-1 md:grid-cols-2 gap-2 text-xs ${isHighContrast ? 'text-black' : 'text-zinc-300'}`}>
                            <li className={`p-2 rounded border ${borderColor} flex items-center gap-2`}>
                                <Filter size={12}/> 
                                <span>キーワード（コース名など）検索</span>
                            </li>
                            <li className={`p-2 rounded border ${borderColor} flex items-center gap-2`}>
                                <Calendar size={12}/> 
                                <span>カレンダー表示への切り替え</span>
                            </li>
                        </ul>
                    </div>

                    {/* Card Details */}
                    <div className={`p-5 rounded-2xl border ${borderColor} ${isHighContrast ? 'bg-zinc-50' : 'bg-white/5'}`}>
                        <div className="flex items-center gap-2 mb-2">
                            <MessageSquare size={16} className={isHighContrast ? 'text-black' : 'text-zinc-400'} />
                            <h4 className={`font-bold text-sm ${textColor}`}>ホールごとの詳細メモ (Hole Notes)</h4>
                        </div>
                        <p className={`text-xs leading-relaxed ${subTextColor}`}>
                            アクティブモードで記録した各ホールのメモ（「1H: 3パットした」「5H: ナイスオン」など）は、
                            ラウンドカード内にリスト表示されます。次回のラウンド前の復習に役立ちます。
                        </p>
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* Simulator Tab */}
            {activeTab === 'simulator' && (
              <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${textColor}`}>
                    <Wand2 className={isHighContrast ? "text-black" : "text-indigo-400"} />
                    「たら・れば」シミュレーター
                  </h3>
                  <p className={`mb-6 leading-relaxed ${subTextColor}`}>
                    「もしOBがなかったら...」「もし3パットしてなかったら...」という仮定（What-If）に基づき、
                    あなたの潜在的なベストスコア（ポテンシャル）を算出する機能です。
                  </p>

                  <div className="grid gap-4">
                    <div className={`p-4 rounded-xl border ${borderColor} flex flex-col md:flex-row gap-4 items-center`}>
                      <div className="flex-1 space-y-2">
                        <h4 className={`font-bold ${textColor}`}>シミュレーション項目</h4>
                        <ul className={`text-sm space-y-2 ${subTextColor}`}>
                          <li className="flex items-center gap-2">
                            <span className="p-1 rounded bg-amber-500/10 text-amber-500"><Target size={12}/></span>
                            OBの回数を減らした場合のスコア
                          </li>
                          <li className="flex items-center gap-2">
                            <span className="p-1 rounded bg-emerald-500/10 text-emerald-500"><Flag size={12}/></span>
                            全ホール2パット以内で上がった場合
                          </li>
                          <li className="flex items-center gap-2">
                            <span className="p-1 rounded bg-blue-500/10 text-blue-500"><Search size={12}/></span>
                            OKパット（ショートパット）を確実に決めた場合
                          </li>
                        </ul>
                      </div>
                      <div className={`w-full md:w-1/3 p-4 rounded-xl text-center ${isHighContrast ? 'bg-zinc-100' : 'bg-black/30'}`}>
                        <div className={`text-xs uppercase font-bold ${subTextColor}`}>Potential Score</div>
                        <div className={`text-4xl font-black ${isHighContrast ? 'text-black' : 'text-indigo-400'}`}>82</div>
                        <div className={`text-xs ${isHighContrast ? 'text-zinc-500' : 'text-zinc-500'}`}>Actual: 90 (-8)</div>
                      </div>
                    </div>
                    
                    <p className={`text-xs text-right ${subTextColor}`}>
                      ※ ダッシュボードの「What-If?」ボタンから起動できます。
                    </p>
                  </div>
                </section>
              </div>
            )}

            {/* Data Management Tab */}
            {activeTab === 'data' && (
              <div className="space-y-8 animate-in slide-in-from-right-4 duration-300">
                <section>
                  <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${textColor}`}>
                    <Database className={isHighContrast ? "text-black" : "text-emerald-500"} />
                    データのインポート・エクスポート
                  </h3>
                  <p className={`mb-6 leading-relaxed ${subTextColor}`}>
                    機種変更時やバックアップのために、記録したラウンドデータをCSVファイルとして保存・読み込みができます。
                  </p>

                  <div className="grid md:grid-cols-2 gap-6">
                    {/* Export */}
                    <div className={`flex flex-col gap-3 p-5 rounded-2xl border ${borderColor} ${isHighContrast ? 'bg-zinc-50' : 'bg-white/5'}`}>
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-white'}`}>
                        <Download size={20} />
                      </div>
                      <h4 className={`font-bold ${textColor}`}>データをエクスポート（保存）</h4>
                      <p className={`text-xs leading-relaxed ${subTextColor}`}>
                        現在のすべてのラウンドデータをCSVファイルとしてダウンロードします。
                        <br/>PCのエクセル等で開いて独自に分析することも可能です。
                      </p>
                      <div className={`mt-auto text-xs font-bold py-1 px-2 rounded w-fit ${isHighContrast ? 'bg-zinc-200 text-black' : 'bg-emerald-500/10 text-emerald-400'}`}>
                        ダッシュボード上部の <Download size={10} className="inline"/> ボタン
                      </div>
                    </div>

                    {/* Import */}
                    <div className={`flex flex-col gap-3 p-5 rounded-2xl border ${borderColor} ${isHighContrast ? 'bg-zinc-50' : 'bg-white/5'}`}>
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isHighContrast ? 'bg-black text-white' : 'bg-zinc-800 text-white'}`}>
                        <Upload size={20} />
                      </div>
                      <h4 className={`font-bold ${textColor}`}>データをインポート（復元）</h4>
                      <p className={`text-xs leading-relaxed ${subTextColor}`}>
                        エクスポートしたCSVファイルを読み込み、アプリ内にデータを復元します。
                        <br/>※ IDが重複するデータは上書きされ、新しいデータは追加されます。
                      </p>
                      <div className={`mt-auto text-xs font-bold py-1 px-2 rounded w-fit ${isHighContrast ? 'bg-zinc-200 text-black' : 'bg-emerald-500/10 text-emerald-400'}`}>
                        ダッシュボード上部の <Upload size={10} className="inline"/> ボタン
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
};

export default TutorialModal;
