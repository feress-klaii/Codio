#!/usr/bin/env python3
"""
apply_start_point.py — adds the per-level audio START POINT feature.

Usage:  python apply_start_point.py <path/to/Level.jsx> <path/to/levels.js>

Level.jsx : 6 edits (start helpers, seek on every play, dev-only AUDITION box)
levels.js : adds `startAt: 0,` after every `order:` (edit the numbers yourself)
Each file is backed up to <file>.bak first. Per file it's all-or-nothing:
if any anchor isn't found exactly once, that file is left untouched.
"""
import re, sys, shutil

def read(p):
    with open(p, encoding="utf-8", newline="") as f: return f.read()

def write(p, s):
    with open(p, "w", encoding="utf-8", newline="") as f: f.write(s)

HELPERS = """// ── Start-point helpers ──
  // Priority: layer.start -> level.startAt -> 0   (seconds)
  const startFor = (key) => level.layers[key]?.start ?? level.startAt ?? 0;
  const seekTo = (audio, t) => {
    const d = audio.duration;
    audio.currentTime = Number.isFinite(d) && d > 0 ? t % d : t;
  };

  // Dev tool: play all stems from the typed second to find the right startAt
  const auditionStart = () => {
    stopAll();
    Object.values(refAudioRefs.current).forEach(a => {
      seekTo(a, Number(devStart) || 0);
      a.play().catch(() => {});
    });
    setRefPlaying(true);
  };

  // ── Initialize audio + distortion routing ──"""

PANEL = """{import.meta.env.DEV && (
            <div className="music-panel corner-accent">
              <div className="music-panel-label">[ DEV: START POINT ]</div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input type="number" min="0" step="0.5" value={devStart}
                  onChange={e => setDevStart(e.target.value)}
                  style={{ width: "80px" }} />
                <span className="reference-desc">sec</span>
                <button className="btn" onClick={auditionStart}>▶ AUDITION</button>
              </div>
              <p className="reference-desc">Paste into levels.js: startAt: {devStart || 0},</p>
            </div>
          )}

          {/* SONG REVEAL */}"""

def patch_level_jsx(src):
    if "const startFor" in src:
        return None, ["already patched — skipped"]
    nl = "\r\n" if "\r\n" in src else "\n"
    fix = lambda s: s.replace("\n", nl)
    errors = []

    def literal(content, name, find, repl):
        if content.count(find) != 1:
            errors.append(f"{name}: anchor found {content.count(find)}x (need exactly 1)")
            return content
        return content.replace(find, fix(repl))

    # 1) devStart state (regex: tolerant of spacing)
    pat = re.compile(r"(const \[hintRevealed, setHintRevealed\]\s*=\s*useState\(false\);)")
    if len(pat.findall(src)) != 1:
        errors.append(f"hint state: anchor found {len(pat.findall(src))}x (need exactly 1)")
    else:
        src = pat.sub(lambda m: m.group(1) + nl +
            "  const [devStart, setDevStart]           = useState(level.startAt ?? 0); // dev-only audition box",
            src, count=1)

    # 2-4) seek calls
    src = literal(src, "playRef",
        "Object.values(refAudioRefs.current).forEach(a => { a.currentTime = 0; a.play().catch(() => {}); });",
        "Object.entries(refAudioRefs.current).forEach(([key, a]) => { seekTo(a, startFor(key)); a.play().catch(() => {}); });")
    src = literal(src, "playBroken",
        "audio.currentTime = getBrokenOffset(key, index);",
        "seekTo(audio, startFor(key) + getBrokenOffset(key, index));")
    src = literal(src, "applyMusicLayers",
        "audio.currentTime = phaseDelay;",
        "seekTo(audio, startFor(key) + phaseDelay);")
    # 5-6) insertions (last, so they can't affect earlier anchors)
    src = literal(src, "helpers",
        "// ── Initialize audio + distortion routing ──", HELPERS)
    src = literal(src, "dev panel", "{/* SONG REVEAL */}", PANEL)

    return (None if errors else src), errors

def patch_levels_js(src):
    if "startAt:" in src:
        return None, ["already has startAt — skipped"]
    # `order: N,` at end of line -> new line `startAt: 0,` (keeps CRLF/LF)
    s, n1 = re.subn(r"(order:\s*\d+,)[ \t]*(\r?\n)", lambda m: f"{m.group(1)}{m.group(2)}    startAt: 0,{m.group(2)}", src)
    # `order: N, title: ...` on the same line -> inline
    s, n2 = re.subn(r"(order:\s*\d+,)(?=[ \t]+\S)", r"\1 startAt: 0,", s)
    if n1 + n2 == 0:
        return None, ["no `order:` fields found"]
    return s, [f"added startAt to {n1 + n2} levels"]

def run(path, fn):
    src = read(path)
    out, msgs = fn(src)
    if out is None:
        print(f"[{'FAIL' if any('anchor' in m or 'no `' in m for m in msgs) else 'SKIP'}] {path}")
    else:
        shutil.copyfile(path, path + ".bak")
        write(path, out)
        print(f"[ OK ] {path}  (backup: {path}.bak)")
    for m in msgs: print("       -", m)

if __name__ == "__main__":
    if len(sys.argv) != 3:
        print(__doc__); sys.exit(1)
    run(sys.argv[1], patch_level_jsx)
    run(sys.argv[2], patch_levels_js)
