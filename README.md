# Codio

**Code. Jam. Sync.** · Single-player coding game · Alpha

Write Python or JavaScript to bring a track into sync. Each mission pairs a programming challenge with a layered mix. Compare your run with the reference, fix the failing cases, and reveal the song title that unlocks the next mission.

[Get started](GUIDE.md) · [Scoring](docs/SCORING.md) · [Create a mission](docs/LEVEL_CREATION.md) · [Architecture](docs/CODIO_Architecture.puml)

## Hear the difference

Open **The First Beat** in Python and run this loop.

~~~python
for i in range(4):
    print(i)
~~~

The drums enter at **35% harmony**. Change the upper bound to 5 and run again. The output now includes 4, the chords and bass join the drums, and the score reaches **100%**. Reveal the title and enter it at Mission Select.

## Current build

| Area | Available today |
|---|---|
| Campaign | 21 playable coding missions including three bosses, from loops to graph traversal |
| Sound | Nine missions with audio. Peak Signal uses three stems plus a visual chord objective. Signal Report adds a fifth stem. |
| Workspace | Monaco editor, xterm output, hints, keyboard execution and per-language drafts |
| Progress | Browser-local unlocks, cleared badges, volume and mute settings |
| Grading | Server-owned examples, additional cases, structural checks, partial credit and explicit completion |
| Execution | A disposable Linux container for each submitted job, with Python and Node runtimes |

**In development.** Twelve missions still have placeholder audio. Temporary song titles use the shared game code `TBD`. Music timing and production deployment safeguards remain open work.

**Experimental.** The [ML experiment](experiments/ml/README.md) is separate from gameplay. All published missions use deterministic grading.

**Proposed.** [Level Studio](docs/LEVEL-STUDIO.md), a music collection, cloud saves and achievements are future ideas.

## Run locally

You'll need Python, Node.js with npm, and Docker running Linux containers. Start with the [setup and verification guide](GUIDE.md). After installation, start the API and frontend in separate terminals. Open [Codio](http://127.0.0.1:5173) and keep Docker running for submissions.

## How a run works

~~~mermaid
flowchart LR
    UI[React editor] -->|Code, language, ID| API[FastAPI]
    JSON[Mission JSON] --> Catalog --> API
    API --> Grader --> Executor --> Runner[Docker worker]
    Runner -->|Values and syntax features| Grader
    Grader -->|Score, feedback and layer progress| UI
    UI --> Mix[Web Audio and media elements]
~~~

The browser receives a public mission view. The API compares typed results with server-side expectations. Anyone with the repository can inspect the cases and reference solutions. Passwords are a game mechanic, and browser saves are local to the current origin.

## Project map

- [backend](backend/) contains the API, catalog, grader and regression checks.
- [backend/runner](backend/runner/) contains the isolated execution image.
- [frontend](frontend/README.md) contains the browser interface and audio controls.
- [docs](docs/) contains authoring notes, scoring details and the PlantUML sequence diagram.
- [experiments/ml](experiments/ml/) contains the optional training script.

## Release considerations

This alpha is intended for local use. Keep the API on loopback. Public access requires additional execution isolation, abuse controls and operational review.

The earlier README identified the code as MIT. Confirm the intended license and include its full text before distribution. Check attribution and redistribution rights for every recording and stem separately.
