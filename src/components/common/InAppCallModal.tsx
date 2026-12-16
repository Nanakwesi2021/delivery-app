import React, { useState, useEffect } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, VolumeX, ShieldCheck } from 'lucide-react';

interface InAppCallModalProps {
  recipientName: string;
  recipientPhone: string;
  recipientRole: 'Driver' | 'Customer' | 'Recipient' | 'Kitchen Hub';
  avatarUrl?: string;
  onClose: () => void;
}

export const InAppCallModal: React.FC<InAppCallModalProps> = ({
  recipientName,
  recipientPhone,
  recipientRole,
  avatarUrl,
  onClose
}) => {
  const [callSeconds, setCallSeconds] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isSpeaker, setIsSpeaker] = useState<boolean>(true);
  const [status, setStatus] = useState<'Connecting' | 'Ringing' | 'Connected'>('Connecting');

  useEffect(() => {
    const t1 = setTimeout(() => setStatus('Ringing'), 800);
    const t2 = setTimeout(() => setStatus('Connected'), 2200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (status !== 'Connected') return;
    const interval = setInterval(() => {
      setCallSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  const formatSeconds = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="absolute inset-0 bg-[#0B0B0C]/95 backdrop-blur-xl z-50 flex flex-col justify-between p-6 select-none animate-fadeIn text-white font-sans">
      {/* Top Header */}
      <div className="text-center pt-8 space-y-1">
        <div className="flex items-center justify-center gap-1 text-[11px] text-[#34C759] font-bold">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Encrypted FreshBite Direct Line</span>
        </div>
        <h3 className="text-xl font-black tracking-tight">{recipientName}</h3>
        <p className="text-xs text-white/60 font-mono">{recipientPhone}</p>
        <p className="text-xs font-semibold text-white/80 pt-1">
          {status === 'Connected' ? formatSeconds(callSeconds) : `${status}...`}
        </p>
      </div>

      {/* Center Avatar & Audio Wave */}
      <div className="flex flex-col items-center justify-center py-8">
        <div className="relative">
          {status === 'Connected' && (
            <div className="absolute -inset-4 rounded-full bg-[#34C759]/20 animate-pulse" />
          )}
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={recipientName}
              className="w-24 h-24 rounded-full object-cover border-2 border-white/20 shadow-2xl relative z-10"
            />
          ) : (
            <div className="w-24 h-24 rounded-full bg-white/10 border-2 border-white/20 flex items-center justify-center text-2xl font-black relative z-10">
              {recipientName[0]}
            </div>
          )}
        </div>
        <span className="text-[11px] text-white/50 mt-4 font-medium">
          Ghana Delivery Routing Hub • Active
        </span>
      </div>

      {/* In-Call Controls */}
      <div className="space-y-6 pb-6">
        <div className="flex items-center justify-center gap-6">
          {/* Mute Button */}
          <button
            onClick={() => setIsMuted(!isMuted)}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors apple-press ${
              isMuted ? 'bg-white text-black' : 'bg-white/10 text-white'
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {/* Speaker Button */}
          <button
            onClick={() => setIsSpeaker(!isSpeaker)}
            className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors apple-press ${
              isSpeaker ? 'bg-white text-black' : 'bg-white/10 text-white'
            }`}
          >
            {isSpeaker ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>

        {/* End Call Button */}
        <div className="flex justify-center">
          <button
            onClick={onClose}
            className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-[0_8px_30px_rgba(220,38,38,0.5)] apple-press"
            title="End Call"
          >
            <PhoneOff className="w-7 h-7" />
          </button>
        </div>
      </div>
    </div>
  );
};
