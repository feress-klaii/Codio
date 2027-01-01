# Create a Codio mission

Use [Data Echoes](../backend/levels/01.json) as a function template, [The First Beat](../backend/levels/00.json) for stdout, or [Signal Report](../backend/levels/08.json) for a five-layer boss. Each mission is a UTF-8 JSON file in [backend/levels](../backend/levels/).

## Start a draft

From the repository root, check that ID 21, order 200 and the destination filename are available. This example copies a template without overwriting an existing file.

~~~powershell
$path = "backend\levels\21.json"
if (Test-Path $path) { throw "Choose another filename" }
$level = Get-Content "backend\levels\01.json" -Raw -Encoding UTF8 | ConvertFrom-Json
$level.id = 21
$level.order = 200
$level.status = "draft"
$level.title = "Signal Reversal"
$level | ConvertTo-Json -Depth 30 | Set-Content $path -Encoding UTF8
~~~

The copy still contains Data Echoes content. Replace all inherited examples, answers, entry points, presentation and music before publishing. Drafts are skipped by the catalog, including most validation. Use a local checkout for the first published test.

## Authoring checklist

| Fields | Purpose |
|---|---|
| `id`, `order`, `status` | Unique integer ID and sort position. Keep IDs stable because browser saves use them. Choose `draft` or `published`. |
| `title`, `description`, `challenge`, `type`, `isBoss` | Player-facing text, mission category and optional boss flag |
| `examples`, `hint`, `practiceHint` | Display examples use input/output strings. Optional follow-up hints use python, javascript or both. |
| `starterCode`, `starterCodeJS`, `editorHeight` | Editable Python and JavaScript templates without test drivers, plus a CSS height |
| `requiredFeatures`, `concept` | Display tags and a separate mandatory check. Use an empty string, loops or recursion for concept. |
| `mode`, `entry`, `publicTests`, `hiddenTests` | Execution mode, per-language function names and typed test data |
| `criteria`, `layers`, `layerDisplay` | Match each non-null layer to exactly one positive-weight criterion and display metadata. Total weight must equal 100. |
| `songName`, `startAt` | Nonempty unlock title and nonnegative initial cue in seconds |

## Define the return contract

For a function mission, the following fragment replaces the corresponding fields in the template. Every case supplies a list of arguments. A function receiving one list needs an additional pair of brackets around that list.

~~~json
{
  "mode": "function",
  "concept": "",
  "entry": {"python": "reverseSignal", "javascript": "reverseSignal"},
  "starterCode": "def reverseSignal(text):\n    pass\n",
  "starterCodeJS": "function reverseSignal(text) {\n}\n",
  "examples": [{"input": "reverseSignal('abc')", "output": "cba"}],
  "publicTests": [{"args": ["abc"], "expected": "cba"}],
  "hiddenTests": [{"args": [""], "expected": ""}, {"args": ["a1"], "expected": "1a"}]
}
~~~

Both test lists must be nonempty in function mode. For list results, use an array for expected and optionally set `join` for display. In stdout mode, follow the tutorial template including empty entry and test collections. Provide `expectedOutput` and optionally `expectedOutputJS`.

## Connect sound and progression

- Put permitted audio under `frontend/public/audio/`. A file at `frontend/public/audio/21/drums.mp3` uses the browser path `/audio/21/drums.mp3`.
- A layer can override the level cue with a nonnegative `start`. Use the development audition control to find the cue and save it in JSON.
- For a scored objective without a recording, use `{"visualOnly": true}` as the layer value. A null layer is excluded. See [Peak Signal](../backend/levels/07.json).
- Give each active key a label, description under `desc`, and color. Use the supported [scoring keys](SCORING.md).
- The previous published mission's title unlocks the next mission in sorted order. Review both neighbors after moving a mission. The first mission is available immediately.

## Test before sharing

1. Add Python and JavaScript solutions under the new ID in [references.py](../backend/references.py). The Docker matrix iterates the fixture IDs, so an omitted fixture can escape coverage.
2. Set status to published locally, restart the API and refresh the browser.
3. Run the [verification commands](../GUIDE.md). The chapter check intentionally asserts the original first nine IDs. Update that fixture if changing the opening order deliberately.
4. Try the untouched starter, a near miss, a valid alternative and the full solution in each language. Check the mix, hints, title and following unlock.
5. Check any newly added audio files manually. The chapter-specific test only covers the opening nine missions.
