# Run Codio from a checkout

These PowerShell commands start in the repository root, beside `backend` and `frontend`. Use an existing checkout of the architecture branch. No legacy folder, migration installer or database is needed.

## 1. Check prerequisites

Use Python 3.12–3.14 and Node 22.12+ or 24 with npm. The local verification used Python 3.14 and Node 24. Start Docker Desktop in Linux container mode.

~~~powershell
python --version
node --version
npm.cmd --version
docker info --format '{{.OSType}}'
~~~

The final command should print `linux`. On Windows with only the Python launcher, substitute `py -3.14` for the initial Python command.

## 2. Install and build once

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
docker build -t codio-p0:local .\backend\runner
npm.cmd --prefix frontend ci --ignore-scripts
~~~

Keep the image tag and build context as written. The executor looks up that local tag with pulling disabled. Acorn installs inside the image. Rebuild after changing the runner. Reinstall frontend dependencies after a lockfile change.

## 3. Start the game

**Terminal A** runs FastAPI from the repository root.

~~~powershell
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
~~~

**Terminal B** starts Vite from the same root.

~~~powershell
Set-Location frontend
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
~~~

Open [the game](http://127.0.0.1:5173). Check [missions](http://127.0.0.1:8000/levels) and [API docs](http://127.0.0.1:8000/docs) if the catalog fails to load. Keep using the same host and port to see the same browser saves. Stop both processes with Ctrl+C. On later starts, launch Docker and repeat this section.

## 4. Verify a change

From the root, run the following checks. The Python test client does not require a running HTTP server.

~~~powershell
.\.venv\Scripts\python.exe backend\check.py
.\.venv\Scripts\python.exe backend\check_chapter.py
.\.venv\Scripts\python.exe backend\check.py --docker
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend audit
npm.cmd --prefix frontend audit --omit=dev
~~~

| Check | What to expect |
|---|---|
| Catalog | Unlock chain, unchanged starter scores, request validation and public data checks |
| Chapter | First nine missions, local stem files, Peak Signal's visual objective and the first boss |
| Docker | 42 reference runs for the current catalog plus partial credit, recursion, syntax, timeout and output checks |
| Browser | Load Monaco, try both languages, change volume, switch missions and verify drafts after reload |

## 5. Troubleshooting

| Symptom | Next check |
|---|---|
| Runner unavailable | Run `docker info` and `docker image inspect codio-p0:local`. Rebuild if missing. |
| HTTP 429 | Two jobs are active in the API process. Wait for one to finish. |
| HTTP 422 | Check the language, request fields and 32 KiB UTF-8 source limit. |
| No missions after editing JSON | Read the API startup error, repair the indicated file and restart FastAPI. |
| Empty or silent layer | Check mute, volume, exact filename and whether the objective is visual only. |
| Editor stuck loading | Check browser connectivity and Monaco loader requests. |
| Vite chunk warning | Review build output. A size warning alone does not indicate a failed build. |

## Local execution boundary

The worker runs without a network or host mounts, as a non-root user with a read-only root filesystem and temporary writable storage. The executor limits each container to one CPU, 256 MiB of memory and 48 processes. The worker uses a five-second case budget, a 64 KiB output-file limit and a separate process per case. The host applies a 15-second Docker deadline. There is no direct host execution fallback.

Keep this local. The API has Docker daemon access and lacks account authentication. Before opening submissions to others, separate worker infrastructure from the API, harden isolation, add admission and rate controls, and review logging and cleanup.
