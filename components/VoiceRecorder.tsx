
import React, { useState, useRef } from 'react';
import { Mic, Square, CheckCircle, Loader2 } from 'lucide-react';
import { transcribeAudio } from '../services/gemini';

interface Props {
  onTranscriptionComplete: (text: string) => void;
}

const VoiceRecorder: React.FC<Props> = ({ onTranscriptionComplete }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder.current = new MediaRecorder(stream);
      chunks.current = [];

      mediaRecorder.current.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.current.push(e.data);
      };

      mediaRecorder.current.onstop = async () => {
        const blob = new Blob(chunks.current, { type: 'audio/wav' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          setIsTranscribing(true);
          try {
            const text = await transcribeAudio(reader.result as string);
            onTranscriptionComplete(text);
          } catch (err) {
            console.error("Transcription failed:", err);
          } finally {
            setIsTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorder.current.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Failed to start recording:", err);
    }
  };

  const stopRecording = () => {
    mediaRecorder.current?.stop();
    setIsRecording(false);
    mediaRecorder.current?.stream.getTracks().forEach(track => track.stop());
  };

  return (
    <div className="flex flex-col items-center gap-6">
      <div className={`w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${
        isRecording ? 'bg-red-500/20 scale-110' : 'bg-emerald-500/10'
      }`}>
        <button
          onClick={isRecording ? stopRecording : startRecording}
          disabled={isTranscribing}
          className={`w-20 h-20 rounded-full flex items-center justify-center transition-all shadow-2xl disabled:opacity-50 ${
            isRecording ? 'bg-red-500 hover:bg-red-600 animate-pulse' : 'bg-emerald-500 hover:bg-emerald-600'
          }`}
        >
          {isTranscribing ? (
            <Loader2 className="text-white w-8 h-8 animate-spin" />
          ) : isRecording ? (
            <Square fill="white" className="text-white" />
          ) : (
            <Mic className="text-white w-8 h-8" />
          )}
        </button>
      </div>

      <div className="h-6">
        {isRecording && (
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-ping" />
            <span className="text-red-400 text-sm font-bold uppercase tracking-widest">録音中...</span>
          </div>
        )}
        {isTranscribing && (
          <div className="flex items-center gap-2 text-emerald-400">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm font-medium">文字起こし中...</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default VoiceRecorder;
