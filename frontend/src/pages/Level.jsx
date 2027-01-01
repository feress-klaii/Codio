import React, { useState, useRef, useEffect } from "react";
import Editor from "@monaco-editor/react";
import { api, readLocal, saveLocal } from "../data/levels";
import XTerminal from "../components/XTerminal";
import "./Level.css";
import "./PlayPanels.css";
import { useMixer } from "./useMixer";
import { MixerPanel, Attempt } from "./PlayPanels";

const playable = stem => stem && !stem.visualOnly && !stem.src.includes("PLACEHOLDER");

const BROKEN_OFFSETS = { drums: 0.8, chords: 1.4, bass: 0.6, melody: 1.9 };
const BROKEN_VOLUMES = { drums: 0.3, chords: 0.25, bass: 0.2, melody: 0.15 };

const MAX_ENTRY_DELAY = 2.2; // seconds — how late a badly-synced layer can join in

const getBrokenOffset = (key, index) => BROKEN_OFFSETS[key] ?? (0.6 + index * 0.4);
const getBrokenVolume = (key, index) => BROKEN_VOLUMES[key] ?? Math.max(0.12, 0.3 - index * 0.03);



const LANGUAGES = [
  { key: "python",     label: "Python",     monacoLang: "python"     },
  { key: "javascript", label: "JavaScript", monacoLang: "javascript" },
];

const getStarterCode = (level, lang) => {
  if (lang === "javascript") return level.starterCodeJS || "// Write your code here\n";
  return level.starterCode || "# Write your code here\n";
};

// ── Distortion curve generator for WaveShaperNode ──
function makeDistortionCurve(amount) {
  const k = amount * 100;
  const n = 44100;
  const curve = new Float32Array(n);
  const deg = Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

function Level({ level, setScreen, orderedLevels }) {
  const draft = lang => 'draft.'+level.id+'.'+lang;
  const [songName,setSongName]=useState("");
  const mixer = useMixer();
  const {register,unregister,setGain,status} = mixer;
  const [result,setResult]=useState(null);
  const reward=useRef(null);
  const request=useRef(null);
  const victory=useRef(null);
  const flashTimer=useRef(null);
  const reveal=useRef(null);
  const cancelAttempt=()=>{
    request.current?.abort();
    request.current=null;
    clearTimeout(victory.current);
    clearTimeout(flashTimer.current);
    clearInterval(reveal.current);
    setLoading(false);
    setResult(null);
    setFlash(false);
    setCompleted(false);
    setSongRevealed(false);
    setRevealedText("");
  };
  useEffect(()=>()=> {
    request.current?.abort();
    clearTimeout(victory.current);
    clearTimeout(flashTimer.current);
    clearInterval(reveal.current);
  },[]);

  const [code, setCode]                   = useState(() => readLocal(draft("python"),getStarterCode(level, "python")));
  const [language, setLanguage]           = useState("python");
  const [langDropdownOpen, setLangOpen]   = useState(false);
  const [loading, setLoading]             = useState(false);
  const [completed, setCompleted]         = useState(false);
  const [completionFlash, setFlash]       = useState(false);
  const [songRevealed, setSongRevealed]   = useState(false);
  const [revealedText, setRevealedText]   = useState("");
  const [harmonyScore, setHarmonyScore]   = useState(0);
  const [brokenPlaying, setBrokenPlaying] = useState(false);
  const [refPlaying, setRefPlaying]       = useState(false);
  const [hintRevealed, setHintRevealed]   = useState(false);
  const [devStart, setDevStart]           = useState(level.startAt ?? 0); // dev-only audition box
  const [layerStates, setLayerStates]     = useState(
    Object.fromEntries(
      Object.keys(level.layers)
        .filter(k => level.layers[k] !== null)
        .map(k => [k, { active: false, synced: false, volume: 0 }])
    ),
  );

  const termRef       = useRef(null);
  const editorRef     = useRef(null);
  const errorDecos    = useRef([]);
  const audioRefs     = useRef({});
  const brokenRefs    = useRef({});
  const refAudioRefs  = useRef({});

  // ── Web Audio API graph for distortion ──
  const audioCtxRef   = useRef(null);
  const fxNodesRef     = useRef({}); // key -> { source, cleanGain, distGain, waveshaper, filter }
  const fades = useRef(new Map());
  const entryTimersRef = useRef({}); // key -> setTimeout id, for staggered entrances

  // ── Start-point helpers ──
  // Priority: layer.start -> level.startAt -> 0   (seconds)
  const startFor = (key) => level.layers[key]?.start ?? level.startAt ?? 0;
  const seekTo = (audio, t) => {
    t = Math.max(0, t);
    const d = audio.duration;
    audio.currentTime = Number.isFinite(d) && d > 0 ? t % d : t;
  };

  // Dev tool: play all stems from the typed second to find the right startAt
  const auditionStart = () => {
    stopPlayback();
    Object.values(refAudioRefs.current).forEach(a => {
      seekTo(a, Number(devStart) || 0);
      a.begin();
    });
    setRefPlaying(true);
  };

  // ── Initialize audio + distortion routing ──
  useEffect(() => {
    const layerKeys = Object.keys(level.layers).filter(k => level.layers[k] !== null);

    // Lazily create AudioContext (must happen after a user gesture in most browsers,
    // but creating it is fine — resuming happens on first Run Code click)
    if (!audioCtxRef.current) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;

    layerKeys.forEach((key) => {
      if (!playable(level.layers[key])) return;
      const src = level.layers[key].src;

      // Live layer — routed through distortion graph
      const live = new Audio();
      live.preload = "none";
      register(live,key,0);
      live.src = src;
      live.loop = true;

      live.crossOrigin = "anonymous";
      audioRefs.current[key] = live;

      try {
        const source     = ctx.createMediaElementSource(live);
        const cleanGain   = ctx.createGain();
        const distGain    = ctx.createGain();
        const waveshaper  = ctx.createWaveShaper();
        const filter      = ctx.createBiquadFilter();

        waveshaper.curve = makeDistortionCurve(0.6);
        waveshaper.oversample = "2x";
        filter.type = "lowpass";
        filter.frequency.value = 1800; // muffled tone when distorted

        cleanGain.gain.value = 1;
        distGain.gain.value  = 0;

        // Clean path: source -> cleanGain -> destination
        source.connect(cleanGain);
        cleanGain.connect(ctx.destination);

        // Distorted path: source -> waveshaper -> filter -> distGain -> destination
        source.connect(waveshaper);
        waveshaper.connect(filter);
        filter.connect(distGain);
        distGain.connect(ctx.destination);

        fxNodesRef.current[key] = { source, cleanGain, distGain, waveshaper, filter };
      } catch (e) {
        // If routing fails (e.g. re-init), fall back to plain playback
        console.warn("Audio FX routing failed for", key, e);
      }

      // Broken reference layer — plain, no distortion needed (already chaotic via offset)
      const broken = new Audio();
      broken.preload = "none";
      register(broken,key,0);
      broken.src = src;
      broken.loop = true;
      brokenRefs.current[key] = broken;

      // Perfect reference — plain, full volume
      const ref = new Audio();
      ref.preload = "none";
      register(ref,key,1);
      ref.src = src;
      ref.loop = true;
      refAudioRefs.current[key] = ref;
      // Keep an optional nonzero loop cue after the initial seek.
      const cue = level.layers[key].start ?? level.startAt ?? 0;
      if (cue > 0) {
        for (const track of [live, broken, ref]) {
          track.loop = false;
          track.onended = () => {
            track.currentTime = cue % track.duration;
            track.begin();
          };
        }
      }
    });

    const fadeTimers = fades.current;
    return () => {
      fadeTimers.forEach(clearInterval);
      fadeTimers.clear();
      Object.values(entryTimersRef.current).forEach(id => clearTimeout(id));
      entryTimersRef.current = {};
      [audioRefs, brokenRefs, refAudioRefs].forEach(group => {
        Object.values(group.current).forEach(unregister);
        group.current = {};
      });
      fxNodesRef.current = {};
      ctx.close().catch(()=>{});
      audioCtxRef.current=null;
    };
  }, [level, register, unregister]);

  // ── Ctrl+Enter ──
  const runCodeRef = useRef(null);
  useEffect(() => { runCodeRef.current = runCode; });
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runCodeRef.current?.();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  // ── Error line highlighting ──
  const highlightErrorLine = (lineNumber) => {
    if (!editorRef.current || !lineNumber) return;
    errorDecos.current = editorRef.current.deltaDecorations(errorDecos.current, [
      {
        range: { startLineNumber: lineNumber, startColumn: 1, endLineNumber: lineNumber, endColumn: 1 },
        options: {
          isWholeLine: true,
          className: "error-line-highlight",
          glyphMarginClassName: "error-line-glyph",
        },
      },
    ]);
  };

  const clearErrorHighlight = () => {
    if (!editorRef.current) return;
    errorDecos.current = editorRef.current.deltaDecorations(errorDecos.current, []);
  };

  // ── Language switch ──
  const switchLanguage = (lang) => {
    cancelAttempt();
    setLanguage(lang);
    setCode(readLocal(draft(lang),getStarterCode(level,lang)));
    setLangOpen(false);
    stopAll();
    clearErrorHighlight();
    termRef.current?.clear();
  };

  // ── Reference track ──
  const playRef = () => {
    stopPlayback();
    Object.entries(refAudioRefs.current).forEach(([key, a]) => { seekTo(a, startFor(key)); a.begin(); });
    setRefPlaying(true);
  };
  const stopRef = () => {
    Object.values(refAudioRefs.current).forEach(a => { a.pause(); a.currentTime = 0; });
    setRefPlaying(false);
  };

  // ── Broken track ──
  const playBroken = () => {
    stopPlayback();
     Object.entries(brokenRefs.current).forEach(([key, audio], index) => {
      setGain(audio, getBrokenVolume(key, index));
      seekTo(audio, startFor(key) + getBrokenOffset(key, index));
      audio.begin();
    });
    setBrokenPlaying(true);
  };
  const stopBroken = () => {
    Object.values(brokenRefs.current).forEach(a => { a.pause(); a.currentTime = 0; });
    setBrokenPlaying(false);
  };

  // ── Stop all ──
  const stopPlayback = () => {
    fades.current.forEach(clearInterval);
    fades.current.clear();
    Object.values(entryTimersRef.current).forEach(id => clearTimeout(id));
    entryTimersRef.current = {};
    Object.values(audioRefs.current).forEach(a => { a.pause(); a.currentTime = 0; });
    stopBroken();
    stopRef();
    setLayerStates(
      Object.fromEntries(
        Object.keys(level.layers)
          .filter(k => level.layers[k] !== null)
          .map(k => [k, { active: false, synced: false, volume: 0 }])
      )
    );
  };
  const stopAll = () => {
    stopPlayback();
    setHarmonyScore(0);
  };

  // ── Full reset ──
  const resetLevel = () => {
    if (!window.confirm("Reset this language to the starter code?")) return;
    cancelAttempt();
    saveLocal(draft(language),null);
    setCode(getStarterCode(level, language));
    stopAll();
    setCompleted(false);
    setSongRevealed(false);
    setRevealedText("");
    setHarmonyScore(0);
    setHintRevealed(false);
    clearErrorHighlight();
    termRef.current?.clear();
  };

  // ── Fade in (overall element volume) ──
  const fadeIn = (audio, targetVolume, duration = 500) => {
    setGain(audio, 0);
    audio.begin();
    if (audioCtxRef.current?.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    const steps = 20;
    const interval = duration / steps;
    const step = targetVolume / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += step;
      setGain(audio, Math.min(current, targetVolume));
      if (current >= targetVolume) { clearInterval(timer); fades.current.delete(audio); }
    }, interval);
    fades.current.set(audio,timer);
  };

  // ── Ramp a gain node smoothly (avoids clicks/pops) ──
  const rampGain = (gainNode, targetValue, duration = 0.5) => {
    if (!gainNode || !audioCtxRef.current) return;
    const now = audioCtxRef.current.currentTime;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(gainNode.gain.value, now);
    gainNode.gain.linearRampToValueAtTime(targetValue, now + duration);
  };

  // ── Set how "distorted" a layer sounds based on its correctness ──
  // synced=true  → fully clean (distortion mix = 0)
  // active but not synced → mostly clean but audibly gritty at the edges
  // inactive/weight low → more distortion bleeding through
  const setLayerDistortion = (key, { active, synced, weight }) => {
    const fx = fxNodesRef.current[key];
    if (!fx) return;

    let distortionMix;
    if (!active) {
      distortionMix = 0; // silent layer, nothing to hear distorted
    } else if (synced) {
      distortionMix = 0; // condition fully met — clean signal
    } else {
      // Condition partially met — the lower the weight, the grittier it sounds.
      // Capped so it stays musical rather than pure noise.
      distortionMix = Math.min(0.55, 0.2 + (1 - weight) * 0.5);
    }

    rampGain(fx.cleanGain, 1 - distortionMix, 0.6);
    rampGain(fx.distGain, distortionMix, 0.6);
  };

  // ── Apply graded layers ──
  // Combines two desync effects, both driven by the same per-layer syncScore:
  //   phaseDelay  → WHERE in the loop the layer starts (out of phase, like it's mid-beat)
  //   entryDelay  → WHEN the layer starts playing at all (joins in late, like it wasn't ready)
  // At syncScore = 1 (fully correct) both are 0 → every layer starts together, in phase.
  const MAX_PHASE_DELAY = 1.2;

  const applyMusicLayers = (layers, harmony_score) => {
    const newStates = {};

    // Cancel any entrances still waiting from a previous run before scheduling new ones
    Object.values(entryTimersRef.current).forEach(id => clearTimeout(id));
    entryTimersRef.current = {};

    Object.entries(layers).forEach(([key, data]) => {
      const audio = audioRefs.current[key];
      if (!audio) {
        newStates[key] = {active:false, synced:data.synced, volume:data.progress};
        return;
      }

      if (data.progress > 0) {
        const syncScore  = data.synced ? 1.0 : data.progress;
        const phaseDelay = (1 - syncScore) * MAX_PHASE_DELAY;   // seconds, position in loop
        const entryDelay = (1 - syncScore) * MAX_ENTRY_DELAY;   // seconds, wall-clock join time

        // Pause and pre-position the layer while it waits its turn to join
        audio.pause();
        seekTo(audio, startFor(key) + phaseDelay);

        entryTimersRef.current[key] = setTimeout(() => {
          fadeIn(audio, 0.35 + 0.5 * data.progress);
          setLayerDistortion(key, { active: true, synced: data.synced, weight: data.progress });
        }, entryDelay * 1000);

        newStates[key] = { active: true, synced: data.synced, volume: data.progress };
      } else {
        audio.pause(); audio.currentTime = 0;
        setLayerDistortion(key, { active: false, synced: false, weight: 0 });
        newStates[key] = { active: false, synced: false, volume: 0 };
      }
    });

    layerKeys.forEach(k => {
      if (!newStates[k]) newStates[k] = { active: false, synced: false, volume: 0 };
    });

    setLayerStates(newStates);
    setHarmonyScore(Math.round(harmony_score));
  };

  // ── Typewriter reveal ──
  const typewriterReveal = (text) => {
    setSongRevealed(true);
    setRevealedText("");
    let i = 0;
    const timer = reveal.current = setInterval(() => {
      setRevealedText(text.slice(0, i + 1));
      i++;
      if (i >= text.length) clearInterval(timer);
    }, 80);
  };

  // ── Harmony color ──
  const harmonyColor = (score) => {
    if (score >= 100) return "var(--accent-green)";
    if (score >= 70)  return "#00e5aa";
    if (score >= 40)  return "#f6ad55";
    if (score >= 15)  return "#fc8181";
    return "var(--accent-pink)";
  };

  // ── Run code ──
  const runCode = async () => {
    if (request.current) return;
    cancelAttempt();
    victory.current=null;
    const controller=new AbortController();
    request.current=controller;
    audioCtxRef.current?.resume().catch(()=>{});
    stopAll();
    setLoading(true);
    clearErrorHighlight();
    termRef.current?.writeLoading();
    try {
      const {data}=await api.post("/analyze-code",
        {code,language,level_id:level.id},{signal:controller.signal});
      if (controller.signal.aborted) return;
      stopPlayback();
      setResult(data);
      applyMusicLayers(data.layers,data.harmony_score);
      const message=data.output===data.feedback ? data.output : data.output+"\n\n"+data.feedback;
      termRef.current?.writeOutput(message.replaceAll(String.fromCharCode(27),""),
        data.completed ? "success" : data.tests ? "wrong" : "error");
      if (data.error_line) highlightErrorLine(data.error_line);
      if (data.completed) {
        saveLocal("cleared."+level.id,true);
        setSongName(data.songName);
        victory.current=setTimeout(()=>{
          setFlash(true);
          setCompleted(true);
          flashTimer.current=setTimeout(()=>setFlash(false),800);
        },1200);
      }
    } catch(e) {
      if(!controller.signal.aborted) {
        const detail=e.response?.data?.detail;
        termRef.current?.writeOutput(typeof detail==="string" ? detail :
          e.response?.status===422 ? "Invalid submission. Check code size and language." :
          "Cannot reach Codio. Check the P0 API and Docker.","error");
      }
    } finally {
      if(request.current===controller) {
        request.current=null;
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (completed) reward.current?.scrollIntoView({block:"nearest"});
  }, [completed, revealedText]);

  const currentLang   = LANGUAGES.find(l => l.key === language);
  const displayIndex  = orderedLevels.findIndex(l => l.id === level.id);
  const nextLevel     = orderedLevels[displayIndex + 1] || null;
  const layerKeys     = Object.keys(level.layers).filter(k => level.layers[k] !== null);

  const available = layerKeys.filter(k=>playable(level.layers[k]));
  const noAudio = available.length===0;
  const allFailed = available.length>0 && available.every(k=>status[k]==="failed");
  // Layer labels/descriptions come straight from levels.js now —
  // no per-level id branching needed here anymore.
  const LAYER_DISPLAY = level.layerDisplay || {
    drums:  { label: "DRUMS",  desc: "Rhythm",   color: "var(--accent-cyan)"   },
    chords: { label: "CHORDS", desc: "Clarity",  color: "var(--accent-purple)" },
    bass:   { label: "BASS",   desc: "Precision",color: "var(--accent-pink)"   },
    melody: { label: "MELODY", desc: "Harmony",  color: "var(--accent-green)" },
  };

  return (
    <div className={`level-screen scanlines ${completionFlash ? "completion-flash" : ""}`}>

      {/* TOP BAR */}
      <div className="level-topbar">
        <button className="btn-back-small" onClick={() => { stopAll(); setScreen("levelselect"); }}>
          ← LEVELS
        </button>
        <div className="level-topbar-title">
          <span className="level-topbar-id">LEVEL_{String(displayIndex).padStart(2, "0")}</span>
          <h2 className="level-topbar-name">{level.title}</h2>
        </div>
        <div className="harmony-meter">
          <span className="harmony-label">HARMONY</span>
          <div className="harmony-bar">
            <div className="harmony-fill" style={{
              width: `${harmonyScore}%`,
              background: harmonyColor(harmonyScore),
              transition: "width 0.8s ease, background 0.5s ease",
            }} />
          </div>
          <span className="harmony-score" style={{ color: harmonyColor(harmonyScore) }}>
            {harmonyScore}%
          </span>
        </div>
      </div>

      <div className="level-layout">
        <div className="level-left">

          {/* MISSION BRIEF */}
          <div className="challenge-block corner-accent">
            <div className="challenge-label">
              {level.isBoss ? "[ BOSS PROTOCOL ]" : "[ MISSION BRIEF ]"}
            </div>
            <p className="challenge-text">{level.challenge}</p>
            {level.examples && level.examples.length > 0 && (
              <div className="examples-list">
                {level.examples.map((ex, i) => (
                  <div key={i} className="example-row">
                    <span className="example-input">{ex.input}</span>
                    <span className="example-arrow">→</span>
                    <span className="example-output">{ex.output}</span>
                  </div>
                ))}
              </div>
            )}
            {level.hint && (
              hintRevealed ? (
                <div className="challenge-hint-box">
                  <span className="hint-icon">◈</span>
                  <p className="challenge-hint">
                    <span className="hint-label">Hint: </span>{level.hint}
                  </p>
                </div>
              ) : (
                <button className="hint-reveal-btn" onClick={() => setHintRevealed(true)}>
                  <span className="hint-icon">◈</span>
                  <span>Click to reveal hint</span>
                </button>
              )
            )}
          </div>

          {/* EDITOR */}
          <div className="editor-wrapper">
            <div className="editor-label">
              <span>[ CODE_EDITOR.{language === "python" ? "py" : "js"} ]</span>

              <div className="lang-dropdown-wrapper">
                <button className="lang-dropdown-btn" onClick={() => setLangOpen(v => !v)}>
                  {currentLang.label} <span className="lang-arrow">{langDropdownOpen ? "▲" : "▼"}</span>
                </button>
                {langDropdownOpen && (
                  <div className="lang-dropdown-list">
                    {LANGUAGES.map(lang => (
                      <button key={lang.key}
                        className={`lang-dropdown-item ${language === lang.key ? "lang-dropdown-active" : ""}`}
                        onClick={() => switchLanguage(lang.key)}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <Editor
              height={level.editorHeight || "380px"}
              language={currentLang.monacoLang}
              theme="vs-dark"
              value={code}
              onChange={v => {
                if((v || "")===code) return;
                if(request.current || victory.current || completed) {
                  cancelAttempt();
                  stopAll();
                }
                saveLocal(draft(language),v || "");
                setCode(v || "");
              }}
              onMount={(editor) => { editorRef.current = editor; }}
              options={{
                fontSize: 14,
                fontFamily: "'Share Tech Mono', monospace",
                minimap: { enabled: false },
                scrollBeyondLastLine: true,
                lineNumbers: "on",
                lineHeight: 22,
                letterSpacing: 0.5,
                renderLineHighlight: "line",
                cursorBlinking: "smooth",
                cursorSmoothCaretAnimation: "on",
                smoothScrolling: true,
                scrollbar: {
                  vertical: "visible",
                  horizontal: "visible",
                  useShadows: false,
                  verticalScrollbarSize: 6,
                  horizontalScrollbarSize: 6,
                },
                overviewRulerLanes: 0,
                wordWrap: "off",
                padding: { top: 12, bottom: 12 },
                glyphMargin: true,
                bracketPairColorization: { enabled: true },
                guides: { indentation: true },
              }}
            />
          </div>

          {/* BUTTONS */}
          <div className="run-row">
            <button className="btn" onClick={runCode} disabled={loading}>
              {loading ? "[ EXECUTING... ]" : "[ RUN CODE ]"}
            </button>
            <span className="shortcut-hint">or Ctrl+Enter</span>
            <button className="btn"
              style={{ borderColor: "var(--text-muted)", color: "var(--text-muted)", marginLeft: "auto" }}
              onClick={resetLevel}
            >
              RESET
            </button>
          </div>

          <Attempt result={result} level={level} language={language}/>
          {/* TERMINAL */}
          <div className="terminal-wrapper corner-accent">
            <div className="terminal-label">[ OUTPUT ]</div>
            <XTerminal ref={termRef} />
          </div>
        </div>

        {/* RIGHT PANEL */}
        <div className="level-right">

          <MixerPanel mixer={mixer} keysAvailable={available} total={layerKeys.length} retry={playRef}/>
          {/* REFERENCE TRACK */}
          <div className="reference-panel corner-accent">
            <div className="reference-label">[ REFERENCE_TRACK ]</div>
            <p className="reference-desc">{noAudio ? "Audio coming soon. You can still solve the mission." : "Listen to the target mix, then compare your run."}</p>
            <div className="reference-layers">
              {layerKeys.map(key => {
                const cfg = LAYER_DISPLAY[key];
                return (
                  <div key={key} className="reference-layer-row" style={{ "--layer-color": cfg.color }}>
                    <div className="ref-dot" />
                    <span className="ref-layer-name">{cfg.label}{!available.includes(key) ? " · VISUAL ONLY" : ""}</span>
                    <div className="ref-wave">
                      {[...Array(5)].map((_, i) => (
                        <span key={i}
                          className={"wave-bar " + (refPlaying && status[key]==="playing" ? "" : "wave-paused")}
                          style={{ animationDelay: i * 0.1 + "s" }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              className={"btn " + (refPlaying ? "" : "btn-green")}
              style={{ width: "100%", marginTop: "12px",
                ...(refPlaying && { borderColor: "var(--accent-pink)", color: "var(--accent-pink)" }) }}
              disabled={noAudio} onClick={refPlaying && !allFailed ? stopRef : playRef}
            >
              {refPlaying && !allFailed ? "⏹ STOP REFERENCE" : "▶ PLAY REFERENCE"}
            </button>
          </div>

          {/* LIVE ENGINE */}
          <div className="music-panel corner-accent">
            <div className="music-panel-label">[ LIVE_ENGINE ]</div>
            <p className="reference-desc" style={{ fontSize: "12px", marginBottom: "8px" }}>
              {noAudio ? "Follow the visual objectives below." : "Starts broken. Fix it with your code."}
            </p>
            <div className="layers-list">
              {layerKeys.map(key => {
                const state = !available.includes(key) && result?.layers?.[key] ? {active:false, synced:result.layers[key].synced, volume:result.layers[key].progress} : layerStates[key];
                const cfg   = LAYER_DISPLAY[key];
                return (
                  <div key={key}
                    className={`layer-item ${state.active ? "active" : ""} ${state.synced ? "synced" : ""}`}
                    style={{ "--layer-color": cfg.color }}
                  >
                    <div className="layer-dot" />
                    <div className="layer-info">
                      <span className="layer-name">{cfg.label}</span>
                      <span className="layer-desc">
                        {!available.includes(key) ? (result?.layers[key]?.synced ? "✓ VISUAL ONLY" : "VISUAL ONLY")
                          : status[key]==="failed" ? "AUDIO UNAVAILABLE"
                          : status[key]==="loading" ? "LOADING…"
                          : brokenPlaying && !state.active ? "⚡ BROKEN"
                          : state.active ? (state.synced ? "✓ IN SYNC" : "⚠ DRIFTING")
                          : cfg.desc}
                      </span>
                    </div>
                    <div className="layer-right-col">
                      <div className="layer-vol-bar">
                        <div className="layer-vol-fill" style={{ height: `${state.volume * 100}%` }} />
                      </div>
                      <div className="layer-wave">
                        {state.active ? (
                          [...Array(5)].map((_, i) => (
                            <span key={i}
                              className={`wave-bar ${state.synced ? "" : "drifting-wave"}`}
                              style={{ animationDelay: `${i * 0.1}s` }}
                            />
                          ))
                        ) : <span className="layer-inactive">—</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
              <button
                className={`btn ${brokenPlaying ? "" : "btn-purple"}`}
                style={{ flex: 1,
                  ...(brokenPlaying && { borderColor: "var(--accent-pink)", color: "var(--accent-pink)" }) }}
                disabled={noAudio} onClick={brokenPlaying && !allFailed ? stopBroken : playBroken}
              >
                {brokenPlaying && !allFailed ? "⏹ STOP" : "▶ PLAY"}
              </button>
              <button className="btn"
                style={{ flex: 1, borderColor: "var(--text-muted)", color: "var(--text-muted)" }}
                onClick={stopPlayback}
              >
                STOP ALL
              </button>
            </div>
          </div>

          {import.meta.env.DEV && !noAudio && (
            <div className="music-panel corner-accent">
              <div className="music-panel-label">[ DEV: START POINT ]</div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input type="number" min="0" step="0.5" value={devStart}
                  onChange={e => setDevStart(e.target.value)}
                  style={{ width: "80px" }} />
                <span className="reference-desc">sec</span>
                <button className="btn" disabled={noAudio} onClick={auditionStart}>▶ AUDITION</button>
              </div>
              <p className="reference-desc">Set mission JSON field startAt: {devStart || 0},</p>
            </div>
          )}

          {/* SONG REVEAL */}
          {completed && (
           <div ref={reward} className={`song-reveal corner-accent ${level.isBoss ? "boss-reveal" : ""}`}>
               <div className="song-reveal-label">
                {level.isBoss ? "⚡ SYSTEM STABILIZED" : "[ LEVEL COMPLETE ]"}
              </div>
              <div className="song-reveal-score">HARMONY: {harmonyScore}%</div>
              {!songRevealed ? (
                <>
                  <p className="song-reveal-desc">{level.isBoss ? "Boss cleared. Every test passed." : "Every objective complete."}<br />{songName==="TBD" ? "Temporary unlock code ready." : "Song unlocked."}</p>
                  <button className="btn btn-green" onClick={() => typewriterReveal(songName)}>
                    {songName==="TBD" ? "REVEAL TEST CODE" : "REVEAL SONG NAME"}
                  </button>
                </>
              ) : (
                <>
                  <p className="song-name-label">{songName==="TBD" ? "TEMPORARY CODE" : "SONG NAME (PASSWORD)"}</p>
                  <div className="song-name-display">
                    {revealedText}<span className="cursor-blink">_</span>
                  </div>
                  {revealedText === songName && (
                    <>
                      <p className="song-name-hint">{nextLevel ? "Use this password for "+nextLevel.title+"." : "All missions reached. Return to mission select to replay."}</p>
                      <button className="btn btn-purple"
                          onClick={() => { stopAll(); setScreen("levelselect"); }}>
                          GO TO LEVEL SELECT →
                        </button>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Level;