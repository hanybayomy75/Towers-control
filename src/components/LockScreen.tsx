import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, ShieldAlert, KeyRound } from 'lucide-react';

interface LockScreenProps {
  buildingName: string;
  onUnlock: (pin: string) => boolean;
}

export default function LockScreen({ buildingName, onUnlock }: LockScreenProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pin) return;

    const success = onUnlock(pin);
    if (success) {
      setError(false);
      setPin('');
    } else {
      setError(true);
      // Shake effect or feedback
      const timer = setTimeout(() => setError(false), 2000);
      return () => clearTimeout(timer);
    }
  };

  const handleKeyPress = (num: string) => {
    setError(false);
    if (pin.length < 8) {
      setPin(prev => prev + num);
    }
  };

  const handleBackspace = () => {
    setError(false);
    setPin(prev => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError(false);
    setPin('');
  };

  // Keyboard support
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        handleKeyPress(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Enter') {
        handleSubmit();
      } else if (e.key === 'Escape') {
        handleClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pin]);

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 animate-fade-in">
      <div className={`w-full max-w-md theme-card border ${
        error ? 'border-red-500 ring-2 ring-red-500/20' : 'theme-border'
      } rounded-2xl p-6 md:p-8 text-center relative overflow-hidden transition-all duration-300 shadow-xl shadow-black/20`}>
        {/* Decorative Top Accent */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 to-yellow-600" />

        {/* Lock Icon Wrapper */}
        <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500 mb-5 relative group">
          <div className="absolute inset-0 rounded-2xl bg-amber-500/20 blur group-hover:blur-md transition-all duration-300" />
          <Lock className="w-8 h-8 relative z-10 animate-pulse text-amber-400" />
        </div>

        {/* Header Text */}
        <h3 className="text-xl font-black theme-text mb-2 flex items-center justify-center gap-1.5">
          <span>تأمين الوصول النشط</span>
        </h3>
        <p className="text-sm theme-muted leading-relaxed mb-6">
          برج <span className="text-amber-400 font-extrabold">{buildingName}</span> محمي بكلمة مرور. يرجى إدخال الرقم السري لفتح وتعديل البيانات المالية والتقارير.
        </p>

        {/* Form and Input */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="relative">
            <input
              type={showPin ? 'text' : 'password'}
              value={pin}
              readOnly
              placeholder="••••"
              className="w-full tracking-[1.5em] theme-input text-center text-xl font-black font-mono border theme-border rounded-xl py-3.5 px-4 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500/30 bg-neutral-900/40 select-none text-amber-400"
            />
            
            {/* Toggle show/hide PIN */}
            <button
              type="button"
              onClick={() => setShowPin(!showPin)}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 theme-muted hover:text-white p-1.5 rounded transition-colors"
            >
              {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {/* Error Message */}
          {error && (
            <div className="flex items-center gap-1.5 text-xs text-red-400 font-bold justify-center bg-red-500/5 py-2 px-3 rounded-lg border border-red-500/15 animate-shake">
              <ShieldAlert className="w-4 h-4" />
              <span>الرقم السري غير صحيح! حاول مرة أخرى.</span>
            </div>
          )}

          {/* Numeric Keypad Grid */}
          <div className="grid grid-cols-3 gap-2.5 max-w-[280px] mx-auto pt-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
              <button
                key={num}
                type="button"
                onClick={() => handleKeyPress(num)}
                className="h-12 rounded-xl bg-neutral-800/40 hover:bg-neutral-800 border theme-border text-base font-extrabold theme-text transition-colors cursor-pointer active:scale-95 flex items-center justify-center hover:border-amber-500/40 font-mono"
              >
                {num}
              </button>
            ))}
            
            {/* Row 4: Clear, 0, Backspace */}
            <button
              type="button"
              onClick={handleClear}
              className="h-12 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-xs font-black text-red-400 transition-colors cursor-pointer active:scale-95 flex items-center justify-center"
            >
              مسح
            </button>
            <button
              type="button"
              onClick={() => handleKeyPress('0')}
              className="h-12 rounded-xl bg-neutral-800/40 hover:bg-neutral-800 border theme-border text-base font-extrabold theme-text transition-colors cursor-pointer active:scale-95 flex items-center justify-center font-mono"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleBackspace}
              className="h-12 rounded-xl bg-neutral-800/40 hover:bg-neutral-800 border theme-border text-xs font-extrabold theme-text transition-colors cursor-pointer active:scale-95 flex items-center justify-center font-mono"
            >
              ⌫
            </button>
          </div>

          {/* Unlock Submit Button */}
          <button
            type="submit"
            disabled={!pin}
            className={`w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
              pin
                ? 'bg-amber-500 text-black hover:bg-amber-600 shadow-lg shadow-amber-500/10'
                : 'bg-neutral-800 text-gray-500 cursor-not-allowed border theme-border'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>تأكيد الرقم السري وإلغاء القفل</span>
          </button>
        </form>
      </div>
    </div>
  );
}
