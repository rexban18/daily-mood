import { useEffect, useMemo, useState, KeyboardEvent } from "react";
import LoadingScreen from "./components/LoadingScreen";
import {
  Bomb,
  Castle,
  ChevronUp,
  Coins,
  Flame,
  Gem,
  HandCoins,
  Play,
  RotateCcw,
  Skull,
  Sprout,
  Trophy,
  XCircle,
  Zap,
  Info,
  Volume2,
  VolumeX,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

type Difficulty = "easy" | "medium" | "hard" | "hardcore";

const DIFFS: Record<
  Difficulty,
  { cols: number; bombs: number; label: string; Icon: LucideIcon; grad: string }
> = {
  easy: {
    cols: 4,
    bombs: 1,
    label: "EASY",
    Icon: Sprout,
    grad: "linear-gradient(180deg,#7ee787,#16a34a)",
  },
  medium: {
    cols: 3,
    bombs: 1,
    label: "MEDIUM",
    Icon: Zap,
    grad: "linear-gradient(180deg,#ffd34d,#f59e0b)",
  },
  hard: {
    cols: 2,
    bombs: 1,
    label: "HARD",
    Icon: Flame,
    grad: "linear-gradient(180deg,#ff9966,#ef4444)",
  },
  hardcore: {
    cols: 3,
    bombs: 2,
    label: "INSANE",
    Icon: Skull,
    grad: "linear-gradient(180deg,#ff5d8f,#8b5cf6)",
  },
};

const ROWS = 9;
const HOUSE_EDGE = 0.99;

function buildMultipliers(cols: number, bombs: number) {
  if (cols === 4 && bombs === 1) {
    // Easy mode
    return [1.3, 1.7, 2.22, 2.91, 3.82, 5.01, 6.57, 8.61, 11.28];
  }
  if (cols === 3 && bombs === 1) {
    // Medium mode
    return [1.45, 2.15, 3.15, 4.65, 6.85, 10.15, 14.95, 22.05, 32.55];
  }
  if (cols === 2 && bombs === 1) {
    // Hard mode
    return [1.95, 3.8, 7.41, 14.45, 28.18, 54.95, 107.15, 208.94, 407.43];
  }
  if (cols === 3 && bombs === 2) {
    // Insane mode
    return [2.9, 8.41, 24.39, 70.73, 205.12, 594.85, 1725.07, 5002.7, 14507.83];
  }
  // Fallback
  return [1.3, 1.7, 2.22, 2.91, 3.82, 5.01, 6.57, 8.61, 11.28];
}

function buildTower(cols: number, bombs: number) {
  const rows: number[][] = [];
  for (let r = 0; r < ROWS; r++) {
    const bombIdx = new Set<number>();
    while (bombIdx.size < bombs) bombIdx.add(Math.floor(Math.random() * cols));
    rows.push(Array.from({ length: cols }, (_, c) => (bombIdx.has(c) ? 1 : 0)));
  }
  return rows;
}

type Status = "idle" | "playing" | "lost" | "won";

// Audio effects using synthesis so we don't need any local files
class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: new () => AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
  }

  playStart() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = "triangle";
      osc.frequency.setValueAtTime(150, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(350, this.ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.15);
    } catch (e) {
      console.warn("Audio start error", e);
    }
  }

  playClick() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(600, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1200, this.ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.08);
    } catch (e) {
      console.warn("Audio click error", e);
    }
  }

  playBomb() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      // Low bass blast
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(120, this.ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(40, this.ctx.currentTime + 0.4);
      gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.45);
      osc.start();
      osc.stop(this.ctx.currentTime + 0.45);

      // Noise sizzle
      const numSamples = this.ctx.sampleRate * 0.3;
      const buffer = this.ctx.createBuffer(1, numSamples, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < numSamples; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.18, this.ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
      noise.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start();
    } catch (e) {
      console.warn("Audio bomb error", e);
    }
  }

  playCashout() {
    if (!this.enabled) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t + idx * 0.08);
        gain.gain.setValueAtTime(0.12, t + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.01, t + idx * 0.08 + 0.2);
        osc.start(t + idx * 0.08);
        osc.stop(t + idx * 0.08 + 0.2);
      });
    } catch (e) {
      console.warn("Audio cashout error", e);
    }
  }
}

const sfx = new SoundEngine();

export default function App() {
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(() => {
    try {
      const saved = localStorage.getItem("tower_vortex_balance");
      return saved ? parseFloat(saved) : 1000;
    } catch (e) {
      console.warn("LocalStorage read error", e);
      return 1000;
    }
  });

  const [bet, setBet] = useState(10);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [status, setStatus] = useState<Status>("idle");
  const [tower, setTower] = useState<number[][]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [currentRow, setCurrentRow] = useState(0);
  const [revealAll, setRevealAll] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [roundId, setRoundId] = useState(0);
  const [showHowTo, setShowHowTo] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [bannerActive, setBannerActive] = useState(false);

  useEffect(() => {
    if (status === "won" || status === "lost") {
      setBannerVisible(true);
      const enterTimer = setTimeout(() => {
        setBannerActive(true);
      }, 10);

      // Hide after exactly 1 second (1000ms)
      const leaveTimer = setTimeout(() => {
        setBannerActive(false);
        const unmountTimer = setTimeout(() => {
          setBannerVisible(false);
        }, 300);
        return () => clearTimeout(unmountTimer);
      }, 1000);

      return () => {
        clearTimeout(enterTimer);
        clearTimeout(leaveTimer);
      };
    } else {
      setBannerActive(false);
      setBannerVisible(false);
    }
  }, [status]);

  useEffect(() => {
    try {
      localStorage.setItem("tower_vortex_balance", balance.toString());
    } catch (e) {
      console.warn("LocalStorage write error", e);
    }
  }, [balance]);

  useEffect(() => {
    setRoundId(Math.floor(100000 + Math.random() * 900000));
  }, []);

  const cfg = DIFFS[difficulty];
  const multipliers = useMemo(() => buildMultipliers(cfg.cols, cfg.bombs), [cfg]);
  const reached = picks.length;
  const currentMult = reached === 0 ? 0 : multipliers[reached - 1];
  const nextMult = multipliers[reached];
  const payout = +(bet * (currentMult || 0)).toFixed(2);
  const winDisplay =
    payout > 0 ? payout.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "0";

  useEffect(() => {
    if (status === "lost") setShakeKey((k) => k + 1);
  }, [status]);

  function toggleSound() {
    sfx.enabled = !soundOn;
    setSoundOn(!soundOn);
  }

  function start() {
    if (bet <= 0 || bet > balance) return;
    sfx.playStart();
    setBalance((b) => +(b - bet).toFixed(2));
    setTower(buildTower(cfg.cols, cfg.bombs));
    setPicks([]);
    setCurrentRow(ROWS - 1);
    setStatus("playing");
    setRevealAll(false);
    setRoundId(Math.floor(100000 + Math.random() * 900000));
  }

  function pick(col: number) {
    if (status !== "playing") return;
    const row = currentRow;
    const isBomb = tower[row][col] === 1;
    const newPicks = [...picks, col];

    if (isBomb) {
      sfx.playBomb();
      setPicks(newPicks);
      setStatus("lost");
      setRevealAll(true);
      return;
    }

    sfx.playClick();
    setPicks(newPicks);

    if (newPicks.length === ROWS) {
      sfx.playCashout();
      const win = +(bet * multipliers[ROWS - 1]).toFixed(2);
      setBalance((b) => +(b + win).toFixed(2));
      setStatus("won");
      setRevealAll(true);
    } else {
      setCurrentRow(row - 1);
    }
  }

  function cashout() {
    if (status !== "playing" || reached === 0) return;
    sfx.playCashout();
    setBalance((b) => +(b + payout).toFixed(2));
    setStatus("won");
    setRevealAll(true);
  }

  function reset() {
    sfx.playClick();
    setStatus("idle");
    setTower([]);
    setPicks([]);
    setRevealAll(false);
  }

  function addFreeCoins() {
    sfx.playCashout();
    setBalance((b) => b + 100);
  }

  if (loading) {
    return <LoadingScreen onComplete={() => setLoading(false)} />;
  }

  return (
    <div
      className="min-h-screen w-full relative overflow-y-auto px-4 py-4 md:py-8 flex flex-col items-center justify-center"
      style={{
        color: "var(--tr-ink)",
        background: "transparent",
      }}
    >
      {/* Dynamic Background Twinkle Elements */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-[5%] top-12 h-14 w-14 rounded-full bg-violet-400/10 blur-xl tr-bob" />
        <div
          className="absolute right-[8%] top-36 h-20 w-20 rounded-full bg-pink-400/10 blur-2xl tr-bob"
          style={{ animationDelay: "0.8s" }}
        />
        <div
          className="absolute left-[12%] bottom-32 h-16 w-16 rounded-full bg-blue-300/10 blur-xl tr-bob"
          style={{ animationDelay: "1.4s" }}
        />
      </div>

      <div className="relative w-full max-w-[340px] flex flex-col gap-2.5 my-auto">
        {/* Header Branding */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl tr-shadow-ink-sm"
              style={{
                background: "#ffffff",
                border: "3px solid var(--tr-ink)",
              }}
            >
              <Castle className="text-[#1a1340]" size={20} strokeWidth={2.5} />
            </div>
            <div className="leading-none">
              <h1
                className="text-[20px] font-black tracking-tight select-none text-[#1a1340]"
                style={{
                  fontFamily: "'Fredoka', 'Bungee', system-ui, sans-serif",
                  letterSpacing: "0.02em",
                }}
              >
                TOWER VORTEX
              </h1>
              <div
                className="mt-1 inline-flex items-center gap-1 rounded-full px-2 py-[2px] text-[8px] font-extrabold uppercase tracking-widest"
                style={{
                  fontFamily: "'Share Tech Mono', ui-monospace, monospace",
                  background: "var(--tr-ink)",
                  color: "#ffffff",
                  border: "1.5px solid var(--tr-ink)",
                  boxShadow: "0 2px 0 rgba(0,0,0,0.25)",
                }}
              >
                <span className="opacity-70 text-amber-300">ID:</span>
                <span className="text-white">#{roundId}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Currency Pill from Screenshot */}
            <div
              className="rounded-2xl px-3 py-1 text-right flex flex-col items-center justify-center min-w-[76px] relative"
              style={{
                background: "#ffd34d",
                border: "3px solid var(--tr-ink)",
                boxShadow: "0 3px 0 var(--tr-ink)",
              }}
            >
              <div className="flex items-center gap-0.5 text-[8px] font-black uppercase tracking-wider text-[#1a1340]">
                <Coins className="text-[#1a1340]" size={10} strokeWidth={3} />
                Coins
              </div>
              <div className="text-sm font-black text-[#1a1340] leading-none mt-0.5">
                {balance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>

              {/* claim free coins trigger, active if flat out of money */}
              {balance < 10 && (
                <button
                  onClick={addFreeCoins}
                  className="absolute -bottom-5 right-0 bg-[#16a34a] hover:bg-[#15803d] text-white text-[8px] font-black uppercase px-2 py-0.5 rounded-full border border-black animate-bounce shadow-md whitespace-nowrap"
                >
                  +100 Coins
                </button>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <button
                onClick={toggleSound}
                className="p-1 rounded-lg bg-white/20 hover:bg-white/40 border border-black/10 text-[#1a1340] transition-all active:scale-95"
                title="Toggle Audio Effects"
              >
                {soundOn ? <Volume2 size={12} /> : <VolumeX size={12} />}
              </button>
              <button
                onClick={() => setShowHowTo(true)}
                className="p-1 rounded-lg bg-white/20 hover:bg-white/40 border border-black/10 text-[#1a1340] transition-all active:scale-95"
                title="How to Play"
              >
                <Info size={12} />
              </button>
            </div>
          </div>
        </header>

        {/* Stat Indicators Piles */}
        <div className="grid grid-cols-3 gap-2">
          <StatPill
            label="NOW"
            value={currentMult ? `${currentMult.toFixed(2)}×` : "—"}
            bg="linear-gradient(180deg, #62deb0, #1cb684)"
          />
          <StatPill
            label="NEXT"
            value={status === "playing" && nextMult ? `${nextMult.toFixed(2)}×` : "—"}
            bg="linear-gradient(180deg, #81ccfd, #2299fd)"
          />
          <StatPill
            label="WIN"
            value={winDisplay}
            icon={<Coins size={11} strokeWidth={3} />}
            bg="linear-gradient(180deg, #ffd15c, #fa9f1b)"
          />
        </div>

        {/* Playable Grid Stage */}
        <div
          key={shakeKey}
          className={`relative rounded-3xl p-3 flex flex-col gap-2 h-[390px] justify-between shrink-0 ${
            status === "lost" ? "tr-shake" : ""
          }`}
          style={{
            background: "linear-gradient(180deg, #8ad1fc 0%, #4cb1fd 100%)",
            border: "3px solid var(--tr-ink)",
            boxShadow: "0 8px 0 0 var(--tr-ink)",
          }}
        >
          {/* status banner overlays */}
          {bannerVisible && status === "lost" && (
            <div
              className={`absolute left-1/2 top-[45%] z-30 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-3xl p-5 text-center transition-all duration-300 ${
                bannerActive
                  ? "opacity-100 scale-100 rotate-0"
                  : "opacity-0 scale-75 -rotate-6 pointer-events-none"
              }`}
              style={{
                background: "linear-gradient(135deg, #ff6b8b 0%, #dc2626 100%)",
                color: "#ffffff",
                border: "4px solid var(--tr-ink)",
                boxShadow: "0 8px 0 var(--tr-ink)",
                minWidth: "230px",
              }}
            >
              <div className="absolute -top-7 bg-white border-[3px] border-[#1a1340] text-rose-600 rounded-full p-2.5 shadow-xl">
                <Skull size={24} strokeWidth={3} className="animate-bounce" />
              </div>
              <div className="mt-2 text-xl font-black tracking-wider text-yellow-300 drop-shadow-[0_2px_0_var(--tr-ink)]">
                BUSTED!
              </div>
              <p className="text-[11px] font-bold opacity-100 leading-tight">
                Oops! Hit a sneaky bomb!
              </p>
              <div className="mt-1 bg-[#1a1340]/25 px-3 py-1 rounded-xl text-xs font-black uppercase text-red-100 border border-white/15">
                Level {reached} / {ROWS}
              </div>
            </div>
          )}

          {bannerVisible && status === "won" && (
            <div
              className={`absolute left-1/2 top-[45%] z-30 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-3xl p-5 text-center transition-all duration-300 ${
                bannerActive
                  ? "opacity-100 scale-100 rotate-0"
                  : "opacity-0 scale-75 rotate-6 pointer-events-none"
              }`}
              style={{
                background: "linear-gradient(135deg, #4ade80 0%, #16a34a 100%)",
                color: "#ffffff",
                border: "4px solid var(--tr-ink)",
                boxShadow: "0 8px 0 var(--tr-ink)",
                minWidth: "230px",
              }}
            >
              <div className="absolute -top-7 bg-white border-[3px] border-[#1a1340] text-[#1cb684] rounded-full p-2.5 shadow-xl">
                <Sparkles size={24} strokeWidth={3} className="animate-spin text-amber-500" />
              </div>
              <div className="mt-2 text-xl font-black tracking-wider text-yellow-300 drop-shadow-[0_2px_0_var(--tr-ink)]">
                COLLECTED!
              </div>
              <p className="text-[11px] font-bold opacity-100 leading-tight">
                Successfully Cashed Out!
              </p>
              <div className="mt-1 bg-white/20 px-3 py-1.5 rounded-2xl flex items-center justify-center gap-1 text-[13px] font-black uppercase text-white shadow-inner">
                <Coins size={14} className="text-yellow-300 animate-bounce" />
                <span>+{payout.toLocaleString()}</span>
              </div>
            </div>
          )}

          {/* Grid Rows (Rendering high-tier at the top, bottom first picked) */}
          <div className="flex flex-col gap-[6px]">
            {Array.from({ length: ROWS }).map((_, rowIdx) => {
              const mult = multipliers[ROWS - 1 - rowIdx];
              const isActive = status === "playing" && rowIdx === currentRow;
              const isPicked =
                rowIdx > currentRow || (status !== "playing" && rowIdx >= currentRow);
              const pickIndexFromBottom = ROWS - 1 - rowIdx;
              const userPickCol = picks[pickIndexFromBottom];

              return (
                <div key={rowIdx} className="flex items-center gap-1.5">
                  {/* Multiplying Factor Badge */}
                  <div
                    className="grid h-[28px] w-12 shrink-0 place-items-center rounded-lg text-[9px] font-black transition-all"
                    style={{
                      border: "2.5px solid var(--tr-ink)",
                      background: isActive
                        ? "linear-gradient(180deg, #ffd34d, #f59e0b)"
                        : "linear-gradient(180deg, #ffffff, #f1f3f9)",
                      color: "var(--tr-ink)",
                      boxShadow: "0 2px 0 var(--tr-ink)",
                    }}
                  >
                    {mult.toFixed(2)}×
                  </div>

                  {/* Tile Options Grid */}
                  <div
                    className="grid flex-1 gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: cfg.cols }).map((_, c) => {
                      const cell = tower[rowIdx]?.[c];
                      const isUserPick = isPicked && userPickCol === c;
                      const showReveal = revealAll || isUserPick;
                      const isBomb = cell === 1;

                      let bg = "linear-gradient(180deg, #ffffff, #f0f4fe)";
                      let face: React.ReactNode = null;
                      let extra = "";

                      if (status === "idle") {
                        // Matching the clean white tiles in idle mode
                        bg = "linear-gradient(180deg, #ffffff, #edf2fe)";
                      } else if (isActive) {
                        bg = "linear-gradient(180deg, #ffffff, #ebdcf0)";
                        extra = "tr-press cursor-pointer hover:brightness-105 active:scale-95";
                      } else if (showReveal) {
                        if (isBomb) {
                          bg = "linear-gradient(180deg, #fca5a5, #ef4444)";
                          face = (
                            <span className="tr-pop text-white">
                              <Bomb size={13} strokeWidth={3} />
                            </span>
                          );
                        } else {
                          bg = isUserPick
                            ? "linear-gradient(180deg, #62deb0, #1cb684)"
                            : "linear-gradient(180deg, #a7f3d0, #059669)";
                          face = (
                            <span className="tr-pop" style={{ color: "#ffffff" }}>
                              <Gem size={12} strokeWidth={3} />
                            </span>
                          );
                        }
                      } else {
                        // Past/Unrevealed other rows
                        bg = "linear-gradient(180deg, #e0e6f5, #ccd5ec)";
                      }

                      return (
                        <button
                          key={c}
                          disabled={!isActive}
                          onClick={() => pick(c)}
                          className={`grid h-[28px] place-items-center rounded-xl transition-all focus:outline-none ${extra}`}
                          style={{
                            background: bg,
                            border: "2.5px solid var(--tr-ink)",
                            boxShadow: "0 2.5px 0 var(--tr-ink)",
                          }}
                        >
                          {face ??
                            (isActive ? (
                              <span className="tr-sparkle text-[#b388ff]">
                                <ChevronUp size={13} strokeWidth={3} />
                              </span>
                            ) : null)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Level indicators footer */}
          <div className="flex justify-between items-center text-[10px] text-[#1a1340]/60 font-bold mt-1.5 px-1 select-none border-t border-[#1a1340]/20 pt-1.5">
            <span>START</span>
            <span>
              LEVEL {reached} / {ROWS}
            </span>
            <span>TOP (PEAK)</span>
          </div>
        </div>

        {/* Difficulty Configurations */}
        <div className="grid grid-cols-4 gap-1.5">
          {(Object.keys(DIFFS) as Difficulty[]).map((d) => {
            const active = difficulty === d;
            const D = DIFFS[d];
            const Ic = D.Icon;
            return (
              <button
                key={`${d}-${active ? "on" : "off"}`}
                disabled={status === "playing"}
                onClick={() => setDifficulty(d)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1 px-1.5 text-[9px] font-black tracking-wider disabled:opacity-40 tr-press cursor-pointer hover:scale-105 active:scale-95 transition-all ${
                  active ? "tr-pop scale-102" : ""
                }`}
                style={{
                  border: "2.5px solid var(--tr-ink)",
                  background: active ? D.grad : "linear-gradient(180deg, #ffffff, #f1f3f9)",
                  color: "var(--tr-ink)",
                  boxShadow: active ? "0 4px 0 var(--tr-ink)" : "0 2px 0 var(--tr-ink)",
                }}
              >
                <Ic
                  size={14}
                  strokeWidth={2.75}
                  key={active ? `a-${d}` : `i-${d}`}
                  className="text-[#1a1340]"
                />
                <span>{D.label}</span>
              </button>
            );
          })}
        </div>

        {/* Bid & Go Interactive Panel */}
        <div className="grid grid-cols-[1.25fr_1fr] items-stretch gap-2">
          {/* Bet Size Picker */}
          <div
            className="flex items-center gap-2 rounded-2xl px-2 py-1"
            style={{
              border: "3px solid var(--tr-ink)",
              background: "linear-gradient(180deg, #ffffff 0%, #fff8e7 100%)",
              boxShadow: "0 4px 0 var(--tr-ink)",
            }}
          >
            <BetBtn
              label="½"
              onClick={() => setBet((b) => Math.max(1, Math.floor(b / 2)))}
              disabled={status === "playing"}
            />
            <div className="flex min-w-0 flex-1 flex-col px-0.5 justify-center">
              <span className="flex items-center gap-1 text-[8px] font-extrabold uppercase tracking-widest text-[#1a1340]/60">
                <Coins size={9} strokeWidth={3} /> Bet
              </span>
              <input
                type="number"
                disabled={status === "playing"}
                value={bet}
                onChange={(e) => setBet(Math.max(1, Math.floor(+e.target.value)))}
                onBlur={() => setBet((b) => Math.max(1, Math.min(balance || 1, b)))}
                className="w-full bg-transparent text-sm font-extrabold outline-none text-[#1a1340]"
              />
            </div>
            <BetBtn
              label="2×"
              onClick={() => setBet((b) => Math.min(Math.max(balance, 1), b * 2))}
              disabled={status === "playing"}
            />
          </div>

          {/* Core Action Driver */}
          {status === "idle" && (
            <ActionBtn
              icon={<Play size={15} strokeWidth={3} />}
              text="GO"
              grad="linear-gradient(180deg,#86efac,#16a34a)"
              onClick={start}
              disabled={bet <= 0 || bet > balance}
            />
          )}
          {status === "playing" && (
            <ActionBtn
              icon={<HandCoins size={15} strokeWidth={3} />}
              text={`CASH ${payout.toFixed(0)}`}
              grad="linear-gradient(180deg,#fde68a,#f59e0b)"
              onClick={cashout}
              disabled={reached === 0}
            />
          )}
          {(status === "lost" || status === "won") && (
            <ActionBtn
              icon={<RotateCcw size={15} strokeWidth={3} />}
              text="NEXT"
              grad="linear-gradient(180deg,#c4b5fd,#7c3aed)"
              onClick={reset}
            />
          )}
        </div>
      </div>

      {/* Guide/Instruction Overlay Modal */}
      {showHowTo && (
        <div className="fixed inset-0 bg-[#09090b]/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div
            className="w-full max-w-sm rounded-3xl p-5 relative text-white text-sm"
            style={{
              background: "linear-gradient(180deg, #242145, #14122d)",
              border: "3px solid var(--tr-ink)",
              boxShadow: "0 10px 0 var(--tr-ink)",
            }}
          >
            <h3 className="text-lg font-extrabold mb-3 text-yellow-300 flex items-center gap-1.5">
              <Sparkles size={18} /> How to Play Tower Vortex
            </h3>
            <div className="space-y-3 font-medium text-xs leading-relaxed text-gray-200">
              <p>1. **Set Your Bet**: Adjust your column entry coins in the bet box.</p>
              <p>
                2. **Climb The Tower**: Hit **GO** to spawn a fresh row. Start at the very bottom
                row and pick a tile.
              </p>
              <p>
                3. **Dodge Bombs**: Green gems (<span className="text-emerald-400">Gem</span>) let
                you climb higher and double your multiplier. Stumbling on simple bombs (
                <span className="text-rose-400">Bomb</span>) busts your bet completely.
              </p>
              <p>
                4. **Cash Out**: You can cash out at any level during gameplay. Or reach the
                absolute peak (9th row) for legendary multipliers!
              </p>
            </div>
            <button
              onClick={() => setShowHowTo(false)}
              className="mt-5 w-full py-2 bg-yellow-400 hover:bg-yellow-500 rounded-xl text-xs font-bold text-[#1a1340] border-2 border-white/20 select-none cursor-pointer text-center"
            >
              GOT IT, LET&apos;S CLIMB!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function StatPill({
  label,
  value,
  bg,
  icon,
}: {
  label: string;
  value: string;
  bg: string;
  icon?: React.ReactNode;
}) {
  return (
    <div
      className="rounded-xl px-2 py-1.5 text-center"
      style={{
        border: "2.5px solid var(--tr-ink)",
        background: bg,
        boxShadow: "0 3px 0 var(--tr-ink), inset 0 1px 0 rgba(255,255,255,0.4)",
      }}
    >
      <div className="text-[8px] font-extrabold uppercase tracking-widest text-[#1a1340]/60">
        {label}
      </div>
      <div
        className="mt-0.5 flex items-center justify-center gap-1 truncate font-mono font-extrabold text-[#1a1340] text-xs leading-none"
        style={{ textShadow: "0px 0.5px 0px rgba(255,255,255,0.5)" }}
      >
        {icon}
        {value}
      </div>
    </div>
  );
}

function BetBtn({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-black disabled:opacity-40 tr-press cursor-pointer hover:bg-[#eaeefc] transition-all"
      style={{
        border: "2.5px solid var(--tr-ink)",
        background: "linear-gradient(180deg, #ffffff, #f1f3f9)",
        color: "var(--tr-ink)",
        boxShadow: "0 3px 0 var(--tr-ink)",
      }}
    >
      {label}
    </button>
  );
}

function ActionBtn({
  text,
  grad,
  onClick,
  disabled,
  icon,
}: {
  text: string;
  grad: string;
  onClick: () => void;
  disabled?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex shrink-0 items-center justify-center gap-1.5 rounded-2xl px-5 text-sm font-black uppercase tracking-wider disabled:opacity-50 tr-press cursor-pointer active:brightness-95 hover:brightness-110"
      style={{
        border: "3.5px solid var(--tr-ink)",
        background: grad,
        color: "#ffffff",
        textShadow: "0 1.5px 0 var(--tr-ink)",
        boxShadow: "0 4px 0 var(--tr-ink), inset 0 1.5px 0 rgba(255,255,255,0.3)",
      }}
    >
      {icon}
      {text}
    </button>
  );
}
