export function MixerPanel({mixer, keysAvailable, total, retry}) {
  const {settings, change, status} = mixer;
  const {volume, muted} = settings;
  const failed = keysAvailable.filter(k => status[k] === "failed");
  const waiting = keysAvailable.filter(k => status[k] === "loading");
  return <section className="p1-mixer corner-accent" aria-label="Master audio">
    <div className="p1-row">
      <label htmlFor="master-volume">MASTER · {volume}%</label>
      <button type="button" aria-pressed={muted} onClick={() => change({muted: !muted})}>
        {muted ? "UNMUTE" : "MUTE"}
      </button>
    </div>
    <input id="master-volume" type="range" min="0" max="100" value={volume}
      aria-valuetext={volume+" percent"} onChange={e => change({volume:Number(e.target.value)})}/>
    <div role="status">
      {keysAvailable.length < total && <p>{keysAvailable.length}/{total} audio layers available. All objectives still count.</p>}
      {waiting.length>0 && <p>Loading {waiting.join(", ")}…</p>}
      {failed.length>0 && <p>Couldn’t play {failed.join(", ")}. <button onClick={retry}>Retry reference</button></p>}
    </div>
  </section>;
}

export function Attempt({result, level, language}) {
  if (!result?.tests) return null;
  const {public:[passed,total], hidden:[extra,count]}=result.tests;
  const missing=Object.keys(result.layers).filter(k=>!result.layers[k].synced);
  const concept=result.feedback.split("Required: ")[1]?.split(" |")[0];
  const hint=level.practiceHint?.[language] || level.practiceHint?.both || level.hint;
  return <section className="p1-attempt" role="status">
    <div className="p1-row">
      <strong>{result.completed ? (level.isBoss ? "BOSS CLEARED" : "SOLVED") : "LAST RUN"}</strong>
      <span>Examples {passed}/{total}</span>
      {count>0 && <span>Extra {extra}/{count}</span>}
    </div>
    {!result.completed && <p>{concept ? "Required technique: "+concept+"." :
      passed<total ? "Check the example mismatch in Output." : "Examples passed. Check an edge case."}</p>}
    {missing.length>0 && <p>Unfinished layers: {missing.join(", ")}.</p>}
    {!result.completed && hint && <details><summary>Get a hint</summary><p>{hint}</p></details>}
    {result.completed && <p>Reveal the song in the music panel.</p>}
  </section>;
}
