import "./PlayPanels.css";
import React, { useState } from "react";
import { api, readLocal, saveLocal } from "../data/levels";
import "./LevelSelect.css";

function LevelSelect({ setScreen, goToLevel, orderedLevels }) {
  const [passwordInputs, setPasswordInputs] = useState({});
  const [errors, setErrors] = useState({});
  const [sessionUnlocked, setSessionUnlocked] = useState(() => {
    const saved = readLocal('unlocked', []);
    return orderedLevels.filter((l,i)=>!i || saved.includes(l.id)).map(l=>l.id);
  });
  const [justUnlocked, setJustUnlocked] = useState(null);

  const handlePasswordSubmit = async (level) => {
    try {
      const {data}=await api.post('/levels/'+level.id+'/unlock',{password:passwordInputs[level.id] || ''});
      if (!data.unlocked) {
        setErrors(old=>({...old,[level.id]:"ACCESS DENIED — INVALID PASSWORD"}));
        return;
      }
      const ids=[...new Set([...readLocal('unlocked',[]),...sessionUnlocked,level.id])];
      saveLocal('unlocked',ids);
      setSessionUnlocked(ids);
      setJustUnlocked(level.id);
      setErrors(old=>({...old,[level.id]:""}));
      setTimeout(()=>setJustUnlocked(null),2000);
    } catch {
      setErrors(old=>({...old,[level.id]:"UNLOCK SERVICE UNAVAILABLE"}));
    }
  };

  return (
    <div className="levelselect scanlines">
      <div className="ls-bg">
        <div className="grid-overlay" />
        <div className="glow-orb orb-1" />
      </div>

      <div className="ls-layout">
        {/* HEADER */}
        <div className="ls-header">
          <button className="btn-back" onClick={() => setScreen("landing")}>
            ← BACK
          </button>
          <div className="ls-title-block">
            <span className="ls-label">[ SELECT LEVEL ]</span>
            <h2 className="ls-title">MISSION SELECT</h2>
          </div>
          <div className="ls-status">
            <span>{sessionUnlocked.length} / {orderedLevels.length} UNLOCKED</span>
          </div>
        </div>

        {/* LEVELS LIST — always rendered in `order` sequence, never raw array/id order */}
        <div className="ls-levels">
          {orderedLevels.map((level, index) => {
            const isUnlocked = sessionUnlocked.includes(level.id);
            const isNew      = justUnlocked === level.id;

            return (
              <div
                key={level.id}
                className={`level-card corner-accent ${isUnlocked ? "unlocked" : "locked"} ${isNew ? "just-unlocked" : ""} ${level.isBoss ? "boss-card" : ""}`}
              >
                <div className="level-card-left">
                  <div className="level-id">
                    {/* Badge shows POSITION in the sequence, not the permanent id —
                        so inserting/reordering levels never produces a confusing badge number */}
                    <span className="level-num">{String(index).padStart(2, "0")}</span>
                    <span className="level-status-dot" />
                  </div>
                  <div className="level-info">
                    <h3 className="level-name">
                      {level.isBoss && <span className="boss-badge">⚡ BOSS</span>}
                      {level.title}
                      {readLocal("cleared."+level.id,false) && <span className="p1-cleared">✓ CLEARED</span>}
                    </h3>
                    <p className="level-desc">{level.description}</p>
                    {isUnlocked && (
                      <div className="level-meta">
                        <span className="level-type">{level.type.toUpperCase()}</span>
                        {level.requiredFeatures.map((f) => (
                          <span key={f} className="level-tag">{f}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="level-card-right">
                  {isUnlocked ? (
                    <button className="btn btn-green" onClick={() => goToLevel(level)}>
                      ENTER →
                    </button>
                  ) : (
                    <div className="lock-form">
                      <div className="lock-icon">🔒</div>
                      <p className="lock-hint">Enter password to unlock</p>
                      <div className="lock-input-row">
                        <input
                          type="text"
                          className="lock-input"
                          placeholder="PASSWORD_"
                          value={passwordInputs[level.id] || ""}
                          onChange={(e) =>
                            setPasswordInputs((prev) => ({ ...prev, [level.id]: e.target.value }))
                          }
                          onKeyDown={(e) => { if (e.key === "Enter") handlePasswordSubmit(level); }}
                        />
                        <button className="btn btn-purple" onClick={() => handlePasswordSubmit(level)}>
                          UNLOCK
                        </button>
                      </div>
                      {errors[level.id] && <p className="lock-error">{errors[level.id]}</p>}
                      {isNew && <p className="lock-success">ACCESS GRANTED ✓</p>}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="ls-footer">
          <span className="ls-footer-note">
            Complete a level to receive the song name — that name is the password for the next level.
          </span>
        </div>
      </div>
    </div>
  );
}

export default LevelSelect;