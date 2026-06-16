import { useEffect, useState } from "react";
import { Coins, Gem, Bomb, Gamepad2, Sparkles, Flame } from "lucide-react";

interface LoadingScreenProps {
  onComplete: () => void;
}

const HINTS = [
  "Ration your budget & cash out before it's too late!",
  "Easy mode gives 1.30x on Level 1. Max payout is 11.28x!",
  "Bigger risks, bigger multiplier coefficients!",
  "Hardcore (INSANE) mode has 2 bombs and pays up to 14,507x!",
  "Collect early or push for the ultimate top row jackpot!",
  "Prime Khatab Gaming Solution: Ready your strategy...",
];

export default function LoadingScreen({ onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);
  const [hintIdx, setHintIdx] = useState(0);

  useEffect(() => {
    // Progress calculation
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          return 100;
        }
        // Random sweet increment
        const next = prev + Math.floor(Math.random() * 8) + 6;
        return next > 100 ? 100 : next;
      });
    }, 120);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (progress === 100) {
      const delay = setTimeout(() => {
        onComplete();
      }, 350); // slight delay to enjoy the full success bar
      return () => clearTimeout(delay);
    }
  }, [progress, onComplete]);

  // Rotate helpful strategies
  useEffect(() => {
    const hintTimer = setInterval(() => {
      setHintIdx((prev) => (prev + 1) % HINTS.length);
    }, 1800);
    return () => clearInterval(hintTimer);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 select-none transition-all duration-500 overflow-hidden"
      style={{
        background: "linear-gradient(180deg, #edd6fc 0%, #a6d6ff 60%, #3facff 100%)",
      }}
    >
      {/* Visual background elements */}
      <div className="absolute top-10 left-10 animate-bounce text-[#b388ff] opacity-80">
        <Gem size={44} strokeWidth={2.5} className="drop-shadow-[0_4px_0_#1a1340]" />
      </div>
      <div className="absolute top-20 right-12 animate-pulse text-amber-400 opacity-80">
        <Coins size={48} strokeWidth={2.5} className="drop-shadow-[0_4px_0_#1a1340]" />
      </div>
      <div className="absolute bottom-16 left-12 animate-pulse text-rose-500 opacity-80">
        <Bomb size={42} strokeWidth={2.5} className="drop-shadow-[0_4px_0_#1a1340]" />
      </div>
      <div className="absolute bottom-24 right-16 animate-bounce text-emerald-400 opacity-80">
        <Gamepad2 size={46} strokeWidth={2.5} className="drop-shadow-[0_4px_0_#1a1340]" />
      </div>

      {/* Main loading container box */}
      <div
        className="w-full max-w-[350px] rounded-[32px] p-6 text-center relative flex flex-col items-center gap-6"
        style={{
          border: "4px solid var(--tr-ink)",
          background: "linear-gradient(180deg, #ffffff 0%, #fffbf2 100%)",
          boxShadow: "0 10px 0 var(--tr-ink)",
        }}
      >
        {/* Floating Top Icon Badge */}
        <div
          className="absolute -top-9 bg-yellow-300 border-[4px] border-black p-3.5 rounded-full"
          style={{
            boxShadow: "0 4px 0 var(--tr-ink)",
          }}
        >
          <Sparkles size={28} className="text-[#1a1340] animate-spin" />
        </div>

        {/* Brand Display Card */}
        <div className="mt-4 w-full flex flex-col gap-1.5">
          <div className="flex justify-center items-center gap-1.5">
            <Flame className="text-rose-500 fill-rose-500" size={16} />
            <span className="text-[11px] font-black uppercase text-[#1a1340]/60 tracking-wider">
              EST. 2026 - GAMING SOLUTION
            </span>
            <Flame className="text-rose-500 fill-rose-500" size={16} />
          </div>

          <h2
            className="text-2xl font-black tracking-tighter uppercase leading-[1.1] text-gradient mt-1"
            style={{
              color: "var(--tr-ink)",
              textShadow: "0 2px 0 #cbd5e1",
            }}
          >
            PRIME KHATAB <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-600 to-indigo-600">
              GAMING SOLUTION
            </span>
          </h2>
        </div>

        {/* Loading progress circle or animation */}
        <div className="relative py-2">
          <div className="relative inline-flex">
            <div
              className="w-16 h-16 rounded-full border-4 flex items-center justify-center font-black text-xl text-[#1a1340] animate-pulse"
              style={{
                borderColor: "#1a1340",
                background: "linear-gradient(135deg, #ffd34d 0%, #f59e0b 100%)",
                boxShadow: "0 4px 0 var(--tr-ink)",
              }}
            >
              {progress}%
            </div>
          </div>
        </div>

        {/* Stylish loading bar */}
        <div className="w-full">
          <div className="flex justify-between items-center text-[10px] font-extrabold uppercase text-[#1a1340]/70 mb-1 px-1">
            <span>PREPARING STAGE</span>
            <span>{progress === 100 ? "READY!" : "LOADING..."}</span>
          </div>

          <div
            className="w-full h-7 rounded-2xl p-[3px] overflow-hidden relative"
            style={{
              border: "3.5px solid var(--tr-ink)",
              background: "#1a1340",
              boxShadow: "0 3px 0 var(--tr-ink)",
            }}
          >
            <div
              className="h-full rounded-xl transition-all duration-150 ease-out flex items-center justify-end pr-2 overflow-hidden"
              style={{
                width: `${progress}%`,
                background: "linear-gradient(90deg, #a855f7 0%, #ec4899 50%, #10b981 100%)",
              }}
            >
              {progress > 15 && (
                <div className="w-2.5 h-2.5 rounded-full bg-white animate-ping opacity-75 shrink-0" />
              )}
            </div>
          </div>
        </div>

        {/* Strategy Advice / Tips Box */}
        <div
          className="w-full px-3.5 py-3 rounded-2xl text-left border-[2px] transition-all duration-300 min-h-[58px]"
          style={{
            borderColor: "rgba(26,19,64,0.15)",
            background: "linear-gradient(180deg, #f8faff, #edf3ff)",
          }}
        >
          <div className="text-[9px] font-black text-indigo-600 uppercase tracking-widest mb-0.5 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse" />
            STRATEGY TIP
          </div>
          <p className="text-[10px] text-[#1a1340] font-black leading-normal line-clamp-2">
            {HINTS[hintIdx]}
          </p>
        </div>

        {/* Footer info lockup */}
        <div className="text-[9px] text-[#1a1340]/40 font-bold uppercase tracking-wider">
          100% Safe • Direct Server Connection
        </div>
      </div>
    </div>
  );
}
