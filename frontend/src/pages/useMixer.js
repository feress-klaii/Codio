import { useCallback, useRef, useState } from "react";
import { readLocal, saveLocal } from "../data/levels";

export function useMixer() {
  const [settings, setSettings] = useState(() => ({
    volume: Math.min(100, Math.max(0, Number(readLocal("volume", 70)))),
    muted: readLocal("muted", false) === true,
  }));
  const current = useRef(settings);
  const channels = useRef(new Map());
  const [status, setStatus] = useState({});

  const setGain = useCallback((audio, gain) => {
    channels.current.set(audio, gain);
    audio.muted = current.current.muted;
    audio.volume = gain * current.current.volume / 100;
  }, []);

  function change(patch) {
    const next = { ...current.current, ...patch };
    current.current = next;
    setSettings(next);
    saveLocal("volume", next.volume);
    saveLocal("muted", next.muted);
    channels.current.forEach((gain, track) => setGain(track, gain));
  }

  const register = useCallback((track, key, gain) => {
    setGain(track, gain);
    const update = (value) => {
      if (channels.current.has(track)) setStatus(prev => ({...prev, [key]: value}));
    };
    track.onwaiting = () => { if (!track.paused) update("loading"); };
    track.onplaying = () => update("playing");
    track.onerror = () => update("failed");
    track.onpause = () => {
      if (!track.error && !track.ended && track.paused) update("idle");
    };
    track.begin = () => {
      update("loading");
      if (track.error) track.load();
      track.play().catch(error => {
        if (error.name !== "AbortError") update("failed");
      });
    };
  }, [setGain]);

  const unregister = useCallback(track => {
    channels.current.delete(track);
    track.onplaying = track.onwaiting = track.onpause = track.onerror = track.onended = null;
    track.pause();
    track.removeAttribute("src");
    track.load();
  }, []);

  return {settings, change, register, unregister, setGain, status};
}
