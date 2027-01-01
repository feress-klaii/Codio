# Codio frontend

React and Vite render the mission list, Monaco editor, terminal and layered audio. Start FastAPI first using the [root guide](../GUIDE.md). Run these commands inside `frontend`.

~~~powershell
npm.cmd ci --ignore-scripts
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
~~~

The client defaults to `http://127.0.0.1:8000`. To change the API URL, set `VITE_CODIO_API` in your local environment before starting Vite. The API allows the frontend origins localhost and 127.0.0.1 on port 5173. A different frontend origin requires an allowlist change.

## Where to edit

| File | Responsibility |
|---|---|
| [App.jsx](src/App.jsx) | Load missions and switch screens |
| [levels.js](src/data/levels.js) | API client and browser storage helpers |
| [LevelSelect.jsx](src/pages/LevelSelect.jsx) | Password prompts, unlocks and cleared badges |
| [Level.jsx](src/pages/Level.jsx) | Editor drafts, attempts, audio routing and victory |
| [useMixer.js](src/pages/useMixer.js) | Track registration, playback state, volume and mute |
| [PlayPanels.jsx](src/pages/PlayPanels.jsx) | Mixer controls, test counts and hints |
| [XTerminal.jsx](src/components/XTerminal.jsx) | Program output and diagnostics |

## Test the experience

1. Change the starter in one language. Switch languages and return to verify the draft.
2. Compare a partial attempt with a solved one. Check the terminal and individual layers.
3. Play the reference, mute it and change the slider. Stop playback before switching missions.
4. Open Peak Signal. Three stems should play and chords should remain a scored visual objective.
5. Complete Signal Report, reveal its temporary code and return to Mission Select.

The development build includes a start-point audition tool. Copy the chosen time into the mission JSON yourself. Browser state uses the `codio.p0.` prefix. Reset affects the current language. Clearing site data removes local progress.

## Dependency checks

Run `npm.cmd run lint`, `npm.cmd run build` and both npm audits from the [guide](../GUIDE.md). The lockfile includes a scoped DOMPurify override for Monaco. Revisit it when updating Monaco and test the editor in a browser. The installed dependency tree and resources fetched by the editor loader can differ.
