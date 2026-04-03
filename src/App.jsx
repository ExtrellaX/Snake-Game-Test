import { useState, useEffect, useCallback, useRef } from "react";
import { db } from "./firebase";
import { collection, addDoc, query, orderBy, limit, getDocs } from "firebase/firestore";

const CELL = 20;
const COLS = 20;
const ROWS = 20;
const W = COLS * CELL;
const H = ROWS * CELL;
const TICK_MS = 160;

const DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const OPP = { ArrowUp: "ArrowDown", ArrowDown: "ArrowUp", ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" };

function randomFood(snake) {
  let pos;
  do {
    pos = [Math.floor(Math.random() * COLS), Math.floor(Math.random() * ROWS)];
  } while (snake.some(([x, y]) => x === pos[0] && y === pos[1]));
  return pos;
}

const initSnake = () => [[10, 10], [9, 10], [8, 10]];

export default function SnakeGame() {
  const [screen, setScreen] = useState("login");
  const [playerName, setPlayerName] = useState("");
  const [leaderboard, setLeaderboard] = useState([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const [phase, setPhase] = useState("idle");
  const [snake, setSnake] = useState(initSnake);
  const [food, setFood] = useState([15, 10]);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const dirRef = useRef("ArrowRight");
  const nextDirRef = useRef("ArrowRight");
  const loopRef = useRef(null);
  const [flash, setFlash] = useState(false);
  const scoreRef = useRef(0);
  const savingRef = useRef(false);

  const fetchLeaderboard = useCallback(async () => {
    setLoadingBoard(true);
    try {
      const q = query(collection(db, "leaderboard"), orderBy("score", "desc"), limit(20));
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => doc.data());
      setLeaderboard(data);
    } catch (err) {
      console.error("Failed to fetch leaderboard:", err);
    }
    setLoadingBoard(false);
  }, []);

  const saveToLeaderboard = useCallback(async (finalScore) => {
    if (finalScore <= 0 || savingRef.current) return;
    savingRef.current = true;
    try {
      await addDoc(collection(db, "leaderboard"), {
        name: playerName,
        score: finalScore,
        date: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed to save score:", err);
    }
  }, [playerName]);

  useEffect(() => {
    if (screen === "leaderboard") fetchLeaderboard();
  }, [screen, fetchLeaderboard]);

  const reset = useCallback(() => {
    const s = initSnake();
    setSnake(s);
    setFood(randomFood(s));
    setScore(0);
    scoreRef.current = 0;
    savingRef.current = false;
    dirRef.current = "ArrowRight";
    nextDirRef.current = "ArrowRight";
  }, []);

  const start = useCallback(() => { reset(); setPhase("play"); }, [reset]);

  const tick = useCallback(() => {
    dirRef.current = nextDirRef.current;
    setSnake(prev => {
      const [dx, dy] = DIR[dirRef.current];
      const [hx, hy] = prev[0];
      const nx = hx + dx, ny = hy + dy;

      if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS || prev.some(([x, y]) => x === nx && y === ny)) {
        if (loopRef.current) { clearInterval(loopRef.current); loopRef.current = null; }
        setPhase("over");
        const finalScore = scoreRef.current;
        setBest(b => Math.max(b, finalScore));
        saveToLeaderboard(finalScore);
        return prev;
      }

      const next = [[nx, ny], ...prev];
      setFood(f => {
        if (nx === f[0] && ny === f[1]) {
          setScore(s => { const ns = s + 10; scoreRef.current = ns; return ns; });
          setFlash(true);
          setTimeout(() => setFlash(false), 200);
          const nf = randomFood(next);
          setFood(nf);
          return nf;
        }
        next.pop();
        return f;
      });
      return next;
    });
  }, [saveToLeaderboard]);

  useEffect(() => {
    if (phase === "play") {
      loopRef.current = setInterval(tick, TICK_MS);
      return () => clearInterval(loopRef.current);
    }
    if (loopRef.current) clearInterval(loopRef.current);
  }, [phase, tick]);

  useEffect(() => {
    if (screen !== "game") return;
    const handler = (e) => {
      if (DIR[e.key]) {
        e.preventDefault();
        if (e.key !== OPP[dirRef.current]) nextDirRef.current = e.key;
        if (phase === "idle") start();
      }
      if (e.key === " " && phase !== "play") { e.preventDefault(); start(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [screen, phase, start]);

  const headColor = "#a3e635";
  const bodyColor = (i, len) => {
    const t = i / Math.max(len - 1, 1);
    const r = Math.round(163 - t * 80);
    const g = Math.round(230 - t * 60);
    const b = Math.round(53 + t * 40);
    return `rgb(${r},${g},${b})`;
  };

  const containerStyle = {
    minHeight: "100vh",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: "'JetBrains Mono', 'Fira Code', 'SF Mono', monospace",
    background: "#0c0c0c",
    color: "#e4e4e7",
    userSelect: "none",
    padding: "20px 16px",
    boxSizing: "border-box",
  };

  if (screen === "login") {
    return (
      <div style={containerStyle}>
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap" rel="stylesheet" />
        <div style={{
          fontSize: "42px", fontWeight: 800, letterSpacing: "8px",
          background: "linear-gradient(135deg, #a3e635, #22d3ee)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          marginBottom: "8px",
        }}>SNAKE</div>
        <div style={{ fontSize: "12px", color: "#52525b", letterSpacing: "3px", marginBottom: "48px" }}>CLASSIC ARCADE</div>

        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px", width: "280px" }}>
          <label style={{ fontSize: "13px", color: "#71717a", letterSpacing: "2px" }}>YOUR NAME</label>
          <input
            type="text"
            value={playerName}
            onChange={e => setPlayerName(e.target.value.slice(0, 12))}
            onKeyDown={e => { if (e.key === "Enter" && playerName.trim()) { setScreen("game"); } }}
            placeholder="输入你的名字..."
            maxLength={12}
            autoFocus
            style={{
              width: "100%", padding: "12px 16px", fontSize: "16px", fontFamily: "inherit",
              background: "#1c1c1e", border: "1px solid #2a2a2e", borderRadius: "10px",
              color: "#e4e4e7", outline: "none", textAlign: "center", letterSpacing: "1px",
              transition: "border-color .2s",
            }}
            onFocus={e => e.target.style.borderColor = "#a3e635"}
            onBlur={e => e.target.style.borderColor = "#2a2a2e"}
          />
          <Btn onClick={() => { if (playerName.trim()) setScreen("game"); }}
            disabled={!playerName.trim()}>
            ▶ ENTER GAME
          </Btn>

          <button onClick={() => setScreen("leaderboard")} style={{
            background: "none", border: "none", color: "#71717a", fontSize: "12px",
            fontFamily: "inherit", letterSpacing: "2px", cursor: "pointer",
            marginTop: "8px", padding: "8px", transition: "color .2s",
          }}
            onPointerEnter={e => e.currentTarget.style.color = "#22d3ee"}
            onPointerLeave={e => e.currentTarget.style.color = "#71717a"}
          >
            🏆 LEADERBOARD
          </button>
        </div>
      </div>
    );
  }

  if (screen === "leaderboard") {
    return (
      <div style={containerStyle}>
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap" rel="stylesheet" />
        <div style={{
          fontSize: "24px", fontWeight: 800, letterSpacing: "6px",
          background: "linear-gradient(135deg, #facc15, #f97316)",
          WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          marginBottom: "32px",
        }}>🏆 LEADERBOARD</div>

        <div style={{
          width: "340px", maxHeight: "420px", overflowY: "auto",
          background: "#141414", borderRadius: "12px", border: "1px solid #1e1e1e",
          padding: "4px 0",
        }}>
          <div style={{
            display: "grid", gridTemplateColumns: "36px 1fr 70px",
            padding: "12px 16px", fontSize: "11px", color: "#52525b",
            letterSpacing: "2px", borderBottom: "1px solid #1e1e1e",
          }}>
            <span>#</span><span>PLAYER</span><span style={{ textAlign: "right" }}>SCORE</span>
          </div>

          {loadingBoard ? (
            <div style={{ padding: "32px", textAlign: "center", fontSize: "13px", color: "#52525b" }}>
              Loading...
            </div>
          ) : leaderboard.length === 0 ? (
            <div style={{ padding: "32px", textAlign: "center", fontSize: "13px", color: "#3f3f46" }}>
              还没有记录，快去玩吧！
            </div>
          ) : (
            leaderboard.map((entry, i) => {
              const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null;
              const isHighlight = i < 3;
              return (
                <div key={i} style={{
                  display: "grid", gridTemplateColumns: "36px 1fr 70px",
                  padding: "10px 16px", fontSize: "13px",
                  borderBottom: i < leaderboard.length - 1 ? "1px solid #1a1a1a" : "none",
                  background: isHighlight ? "rgba(163,230,53,0.03)" : "transparent",
                }}>
                  <span style={{ color: "#52525b" }}>{medal || (i + 1)}</span>
                  <span style={{
                    color: isHighlight ? "#e4e4e7" : "#a1a1aa",
                    fontWeight: isHighlight ? 700 : 400,
                    overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                  }}>{entry.name}</span>
                  <span style={{
                    textAlign: "right", fontWeight: 700,
                    color: i === 0 ? "#facc15" : i === 1 ? "#d4d4d8" : i === 2 ? "#f97316" : "#71717a",
                  }}>{entry.score}</span>
                </div>
              );
            })
          )}
        </div>

        <div style={{ display: "flex", gap: "12px", marginTop: "24px" }}>
          <BtnSecondary onClick={() => setScreen(playerName.trim() ? "game" : "login")}>← BACK</BtnSecondary>
          <BtnSecondary onClick={fetchLeaderboard}>↻ REFRESH</BtnSecondary>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700;800&display=swap" rel="stylesheet" />

      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        width: "100%", maxWidth: W, marginBottom: "12px", padding: "0 4px",
      }}>
        <div style={{ fontSize: "14px", fontWeight: 700, color: "#a3e635", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "120px" }}>
          {playerName}
        </div>
        <div style={{ display: "flex", gap: "16px", fontSize: "12px", letterSpacing: "2px", color: "#71717a" }}>
          <span>SCORE <span style={{ color: flash ? "#facc15" : "#a3e635", fontWeight: 700, transition: "color .15s" }}>{score}</span></span>
          <span>BEST <span style={{ color: "#22d3ee", fontWeight: 700 }}>{best}</span></span>
        </div>
      </div>

      <div style={{
        position: "relative", borderRadius: "10px", overflow: "hidden",
        boxShadow: "0 0 40px rgba(163,230,53,0.08)",
        border: "1px solid #1e1e1e",
        width: "100%", maxWidth: W,
      }}>
        <svg width="100%" viewBox={`0 0 ${W} ${H}`} style={{ display: "block", background: "#141414" }}>
          {Array.from({ length: COLS + 1 }, (_, i) =>
            Array.from({ length: ROWS + 1 }, (_, j) => (
              <circle key={`${i}-${j}`} cx={i * CELL} cy={j * CELL} r={0.6} fill="#222" />
            ))
          )}
          <defs>
            <radialGradient id="glow">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx={food[0] * CELL + CELL / 2} cy={food[1] * CELL + CELL / 2} r={CELL * 1.5} fill="url(#glow)" />
          <rect x={food[0] * CELL + 2} y={food[1] * CELL + 2} width={CELL - 4} height={CELL - 4} rx={4} fill="#ef4444"
            style={{ filter: "drop-shadow(0 0 4px rgba(239,68,68,0.6))" }} />
          {snake.map(([x, y], i) => {
            const isHead = i === 0;
            const size = isHead ? CELL - 2 : CELL - 3;
            const off = isHead ? 1 : 1.5;
            return (
              <rect key={i} x={x * CELL + off} y={y * CELL + off} width={size} height={size}
                rx={isHead ? 5 : 3} fill={isHead ? headColor : bodyColor(i, snake.length)}
                style={isHead ? { filter: "drop-shadow(0 0 6px rgba(163,230,53,0.5))" } : {}} />
            );
          })}
        </svg>

        {phase === "idle" && (
          <Overlay>
            <OverlayTitle>Ready?</OverlayTitle>
            <Btn onClick={start}>▶ START</Btn>
            <Hint>or press Space / Arrow keys</Hint>
          </Overlay>
        )}
        {phase === "over" && (
          <Overlay>
            <OverlayTitle style={{ color: "#ef4444" }}>Game Over</OverlayTitle>
            <div style={{ fontSize: "28px", fontWeight: 800, color: "#a3e635", margin: "4px 0 12px" }}>{score}</div>
            <div style={{ display: "flex", gap: "10px" }}>
              <Btn onClick={start}>↻ RETRY</Btn>
              <BtnSecondary onClick={() => setScreen("leaderboard")}>🏆 RANK</BtnSecondary>
            </div>
            <Hint>or press Space</Hint>
          </Overlay>
        )}
      </div>

      <div style={{ marginTop: "20px" }}>
        <DPad onDir={(key) => {
          if (key !== OPP[dirRef.current]) nextDirRef.current = key;
          if (phase === "idle") start();
        }} />
      </div>

      <div style={{ display: "flex", gap: "16px", marginTop: "16px" }}>
        <button onClick={() => { setPhase("idle"); setScreen("login"); }} style={{
          background: "none", border: "none", color: "#3f3f46", fontSize: "11px",
          fontFamily: "inherit", letterSpacing: "1px", cursor: "pointer",
        }}>← Exit</button>
        <button onClick={() => setScreen("leaderboard")} style={{
          background: "none", border: "none", color: "#3f3f46", fontSize: "11px",
          fontFamily: "inherit", letterSpacing: "1px", cursor: "pointer",
        }}>🏆 Leaderboard</button>
      </div>
    </div>
  );
}

function DPad({ onDir }) {
  const SIZE = 180;
  const C = SIZE / 2;
  const R = SIZE / 2;
  const IR = 28; // inner circle radius
  const [active, setActive] = useState(null);

  const vibrate = () => {
    try { navigator.vibrate && navigator.vibrate(25); } catch {}
  };

  const handlePress = (dir) => {
    vibrate();
    setActive(dir);
    onDir(dir);
    setTimeout(() => setActive(null), 120);
  };

  // SVG pie slice path: from inner radius to outer radius
  const slice = (startAngle, endAngle) => {
    const toRad = (a) => (a - 90) * Math.PI / 180;
    const x1o = C + R * Math.cos(toRad(startAngle));
    const y1o = C + R * Math.sin(toRad(startAngle));
    const x2o = C + R * Math.cos(toRad(endAngle));
    const y2o = C + R * Math.sin(toRad(endAngle));
    const x1i = C + IR * Math.cos(toRad(startAngle));
    const y1i = C + IR * Math.sin(toRad(startAngle));
    const x2i = C + IR * Math.cos(toRad(endAngle));
    const y2i = C + IR * Math.sin(toRad(endAngle));
    return `M${x1i},${y1i} L${x1o},${y1o} A${R},${R} 0 0,1 ${x2o},${y2o} L${x2i},${y2i} A${IR},${IR} 0 0,0 ${x1i},${y1i}Z`;
  };

  const dirs = [
    { key: "ArrowUp",    startAngle: -45,  endAngle: 45,   label: "▲", lx: C, ly: C - R * 0.58 },
    { key: "ArrowRight", startAngle: 45,   endAngle: 135,  label: "▶", lx: C + R * 0.58, ly: C },
    { key: "ArrowDown",  startAngle: 135,  endAngle: 225,  label: "▼", lx: C, ly: C + R * 0.58 },
    { key: "ArrowLeft",  startAngle: 225,  endAngle: 315,  label: "◀", lx: C - R * 0.58, ly: C },
  ];

  return (
    <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}
      style={{ display: "block", WebkitTapHighlightColor: "transparent", touchAction: "none" }}>
      {/* Outer shadow circle */}
      <circle cx={C} cy={C} r={R - 1} fill="none" stroke="#1a1a1a" strokeWidth="2" />

      {dirs.map(({ key, startAngle, endAngle, label, lx, ly }) => (
        <g key={key}
          onPointerDown={(e) => { e.preventDefault(); handlePress(key); }}
          style={{ cursor: "pointer" }}
        >
          <path
            d={slice(startAngle, endAngle)}
            fill={active === key ? "#2a2a2e" : "#161618"}
            stroke="#222"
            strokeWidth="1"
            style={{ transition: "fill 0.1s" }}
          />
          <text
            x={lx} y={ly}
            textAnchor="middle"
            dominantBaseline="central"
            fill={active === key ? "#a3e635" : "#555"}
            fontSize="22"
            fontFamily="sans-serif"
            pointerEvents="none"
            style={{ transition: "fill 0.1s" }}
          >{label}</text>
        </g>
      ))}

      {/* Center circle */}
      <circle cx={C} cy={C} r={IR} fill="#111" stroke="#222" strokeWidth="1" />
      <circle cx={C} cy={C} r={4} fill="#2a2a2e" />
    </svg>
  );
}

function Overlay({ children }) {
  return (
    <div style={{
      position: "absolute", inset: 0, display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      background: "rgba(12,12,12,0.85)", backdropFilter: "blur(4px)",
    }}>{children}</div>
  );
}

function OverlayTitle({ children, style }) {
  return (
    <div style={{ fontSize: "28px", fontWeight: 800, letterSpacing: "4px", textTransform: "uppercase", marginBottom: "8px", ...style }}>
      {children}
    </div>
  );
}

function Btn({ onClick, children, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: "10px 28px", fontSize: "13px", fontWeight: 700, fontFamily: "'JetBrains Mono', monospace",
      letterSpacing: "3px", border: "none", borderRadius: "8px", cursor: disabled ? "default" : "pointer",
      background: disabled ? "#2a2a2e" : "linear-gradient(135deg, #a3e635, #22d3ee)",
      color: disabled ? "#52525b" : "#0c0c0c",
      transition: "transform .1s, box-shadow .2s",
      boxShadow: disabled ? "none" : "0 0 20px rgba(163,230,53,0.2)",
      opacity: disabled ? 0.6 : 1,
    }}
      onPointerDown={(e) => { if (!disabled) e.currentTarget.style.transform = "scale(0.96)"; }}
      onPointerUp={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
      onPointerLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
    >{children}</button>
  );
}

function BtnSecondary({ onClick, children, style }) {
  return (
    <button onClick={onClick} style={{
      padding: "10px 20px", fontSize: "12px", fontWeight: 700, fontFamily: "'JetBrains Mono', monospace",
      letterSpacing: "2px", border: "1px solid #2a2a2e", borderRadius: "8px", cursor: "pointer",
      background: "#1c1c1e", color: "#a1a1aa", transition: "all .15s", ...style,
    }}
      onPointerEnter={(e) => { e.currentTarget.style.background = "#2a2a2e"; }}
      onPointerLeave={(e) => { e.currentTarget.style.background = "#1c1c1e"; }}
    >{children}</button>
  );
}

function Hint({ children }) {
  return <div style={{ fontSize: "11px", color: "#52525b", marginTop: "12px", letterSpacing: "1px" }}>{children}</div>;
}
