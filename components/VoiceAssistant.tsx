
import React, { useEffect, useRef, useState } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality, Type, Blob } from '@google/genai';
import { Mic, Loader2, AlertCircle, RefreshCw, Settings, Plus, X } from 'lucide-react';

function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function createBlob(data: Float32Array): Blob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encode(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

interface Props {
  onTrigger: () => void;
  isActive: boolean;
  isExternalLoading?: boolean;
}

const DEFAULT_PHRASES = ["Analyze my round", "分析して", "ラウンドを分析して"];

const VoiceAssistant: React.FC<Props> = ({ onTrigger, isActive, isExternalLoading }) => {
  const [status, setStatus] = useState<'idle' | 'listening' | 'triggered' | 'error'>('idle');
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  
  // Custom Triggers State
  const [triggerPhrases, setTriggerPhrases] = useState<string[]>(DEFAULT_PHRASES);
  const [showSettings, setShowSettings] = useState(false);
  const [newPhrase, setNewPhrase] = useState('');

  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const onTriggerRef = useRef(onTrigger);
  useEffect(() => {
    onTriggerRef.current = onTrigger;
  }, [onTrigger]);

  // Load saved phrases on mount
  useEffect(() => {
    const saved = localStorage.getItem('eagleeye_trigger_phrases');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setTriggerPhrases(parsed);
        }
      } catch (e) {
        console.error("Failed to parse saved triggers");
      }
    }
  }, []);

  const savePhrases = (phrases: string[]) => {
    setTriggerPhrases(phrases);
    localStorage.setItem('eagleeye_trigger_phrases', JSON.stringify(phrases));
  };

  const addPhrase = () => {
    if (newPhrase.trim()) {
      const updated = [...triggerPhrases, newPhrase.trim()];
      savePhrases(updated);
      setNewPhrase('');
    }
  };

  const removePhrase = (index: number) => {
    const updated = triggerPhrases.filter((_, i) => i !== index);
    savePhrases(updated);
  };

  const cleanup = () => {
    if (sessionRef.current) {
      try { sessionRef.current.close(); } catch (e) {}
      sessionRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  };

  const setupLiveSession = async () => {
    cleanup();
    setStatus('idle');
    setErrorDetail(null);
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setStatus('listening');
      
      // Always use process.env.API_KEY directly for initialization
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      
      const phrasesList = triggerPhrases.map((p, i) => `${i + 1}. "${p}"`).join('\n          ');

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: `あなたは高級ゴルフキャディの音声アシスタントです。
          以下のトリガーフレーズを監視してください:
          ${phrasesList}
          
          これらを聞き取ったら、すぐに 'triggerAnalysis' ツールを呼び出してください。
          トリガーされるまで音声フィードバックは行わず、静かにバックグラウンドで待機してください。`,
          tools: [{
            functionDeclarations: [{
              name: 'triggerAnalysis',
              parameters: {
                type: Type.OBJECT,
                properties: {
                  detected: { type: Type.BOOLEAN, description: "コマンドが認識された場合はtrue。" }
                },
                required: ['detected']
              },
              description: "最終的な分析機能を開始します。"
            }]
          }]
        },
        callbacks: {
          onopen: () => {
            if (!audioContextRef.current) return;
            const source = audioContextRef.current.createMediaStreamSource(stream);
            const scriptProcessor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then((session) => {
                if (session) session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextRef.current.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.toolCall) {
              for (const fc of message.toolCall.functionCalls) {
                if (fc.name === 'triggerAnalysis') {
                  setStatus('triggered');
                  onTriggerRef.current();
                  sessionPromise.then(session => {
                    session.sendToolResponse({
                      functionResponses: {
                        id: fc.id,
                        name: fc.name,
                        response: { result: "分析シーケンスを開始しました。" }
                      }
                    });
                  });
                }
              }
            }
          },
          onerror: (e) => {
            console.error('Voice Assistant Error:', e);
            setStatus('error');
            setErrorDetail('通信エラーが発生しました');
          },
          onclose: () => {
            if (isActive) setStatus('idle');
          }
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err: any) {
      console.error('Failed to init voice assistant:', err);
      setStatus('error');
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setErrorDetail('マイクの使用が拒否されました');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setErrorDetail('マイクが見つかりませんでした');
      } else {
        setErrorDetail('マイクの初期化に失敗しました');
      }
    }
  };

  useEffect(() => {
    if (isActive) {
      setupLiveSession();
    } else {
      cleanup();
      setStatus('idle');
    }
    return cleanup;
  }, [isActive, triggerPhrases]);

  if (!isActive) return null;

  const isProcessing = status === 'triggered' || isExternalLoading;

  return (
    <div className="flex flex-col items-center gap-4 mt-8 animate-in fade-in slide-in-from-top-4 duration-700 relative">
      <div className="relative group flex items-center gap-2">
        {/* 音声待機中のグロー効果 */}
        {status === 'listening' && !isProcessing && (
          <div className="absolute inset-[-12px] bg-emerald-500/10 rounded-full blur-xl animate-pulse duration-[3000ms]" />
        )}
        
        {/* メインアシスタントバブル */}
        <div className={`relative flex items-center gap-4 py-3.5 px-7 rounded-full border transition-all duration-700 shadow-2xl z-10 ${
          isProcessing 
            ? 'bg-emerald-500 border-emerald-400 scale-105 shadow-emerald-500/40' 
            : status === 'error'
            ? 'bg-red-500/10 border-red-500/30'
            : 'bg-zinc-950/90 backdrop-blur-2xl border-white/5 hover:border-emerald-500/30'
        }`}>
          <div className="relative flex items-center justify-center">
            {isProcessing ? (
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            ) : status === 'error' ? (
              <AlertCircle className="w-5 h-5 text-red-500" />
            ) : (
              <div className="relative flex items-center justify-center w-5 h-5">
                {/* 待機中のパルス表示 */}
                <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-20 duration-[2s]" />
                <Mic className="relative w-4 h-4 text-emerald-500" />
              </div>
            )}
          </div>
          
          <div className="flex flex-col text-left">
            <span className={`text-[9px] font-black tracking-[0.2em] uppercase transition-colors ${
              isProcessing ? 'text-white' : 'text-emerald-400'
            }`}>
              {isExternalLoading || status === 'triggered' ? 'コマンドを確認。分析中...' : 
               status === 'listening' ? '音声コマンド待機中...' : 
               status === 'error' ? errorDetail : 'オフライン'}
            </span>
            <span className={`text-[10px] font-medium transition-colors ${
              isProcessing ? 'text-emerald-100/70' : 'text-zinc-500'
            }`}>
              {isExternalLoading ? 'スコアとメモを読み取っています...' : 
               status === 'triggered' ? '分析シーケンスを開始...' :
               status === 'error' ? '設定でマイクを許可して再試行してください' :
               `「${triggerPhrases[0]}」などと話しかけてください`}
            </span>
          </div>

          {status === 'error' && (
            <button 
              onClick={(e) => { e.stopPropagation(); setupLiveSession(); }}
              className="ml-2 p-2 hover:bg-red-500/20 rounded-full transition-colors text-red-400"
              title="再試行"
            >
              <RefreshCw size={14} />
            </button>
          )}

          {isProcessing && (
             <div className="ml-1 flex gap-0.5">
               <div className="w-0.5 h-0.5 bg-white rounded-full animate-bounce [animation-delay:-0.3s]" />
               <div className="w-0.5 h-0.5 bg-white rounded-full animate-bounce [animation-delay:-0.15s]" />
               <div className="w-0.5 h-0.5 bg-white rounded-full animate-bounce" />
             </div>
          )}
        </div>

        {/* 設定ボタン */}
        {!isProcessing && status !== 'error' && (
           <button 
             onClick={() => setShowSettings(!showSettings)}
             className="p-2.5 rounded-full bg-zinc-900 border border-white/5 text-zinc-500 hover:text-emerald-400 hover:bg-zinc-800 transition-colors btn-interaction shadow-lg"
             title="トリガーワード設定"
           >
             <Settings size={16} />
           </button>
        )}
      </div>

      {/* 設定パネル */}
      {showSettings && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowSettings(false)} />
          <div className="absolute bottom-full mb-4 w-72 bg-zinc-900/95 backdrop-blur-xl border border-white/10 rounded-2xl p-4 shadow-2xl animate-in slide-in-from-bottom-2 z-50">
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5">
              <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">トリガーワード設定</h3>
              <button onClick={() => setShowSettings(false)} className="text-zinc-500 hover:text-white">
                <X size={14} />
              </button>
            </div>
            
            <div className="space-y-2 mb-3 max-h-40 overflow-y-auto custom-scrollbar">
              {triggerPhrases.map((phrase, i) => (
                <div key={i} className="flex items-center justify-between bg-black/20 px-3 py-2 rounded-lg text-sm group">
                  <span className="text-zinc-300 text-xs">"{phrase}"</span>
                  <button 
                    onClick={() => removePhrase(i)}
                    className="text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              {triggerPhrases.length === 0 && (
                <p className="text-xs text-zinc-500 text-center py-2">トリガーワードがありません</p>
              )}
            </div>

            <div className="flex gap-2">
              <input 
                type="text" 
                value={newPhrase}
                onChange={(e) => setNewPhrase(e.target.value)}
                placeholder="新しいワードを追加..."
                className="flex-1 bg-black border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:border-emerald-500 outline-none"
                onKeyDown={(e) => e.key === 'Enter' && addPhrase()}
              />
              <button 
                onClick={addPhrase}
                disabled={!newPhrase.trim()}
                className="px-3 py-2 bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 rounded-lg hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default VoiceAssistant;
