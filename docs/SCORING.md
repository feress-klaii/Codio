# How harmony works

The [grader](../backend/grader.py) calculates a point total and a separate playback value for each layer. The [player](../frontend/src/pages/Level.jsx) turns those values into sound. The score represents the whole attempt. A layer bar shows that layer's mix progress.

## 1. Evaluate the submission

Empty code or the unchanged starter earns zero. Leading and trailing whitespace is ignored in that comparison. Syntax errors, job errors and incomplete runner responses also return zero. An individual case can fail while other cases earn credit.

For function missions, the grader compares returned values with expected values. Integers and floats may compare equal. Booleans stay distinct from numbers. List order matters. Dictionaries must have matching keys and values. Output formatting such as joining arrays is applied after comparison.

The tutorial compares trimmed stdout. A loop printing 0 through 3 earns 35 points. Printing the correct lines without a loop earns 65. Printing 0 through 4 with a loop earns 100.

## 2. Calculate points

Let **A** be the fraction of passing public cases and **B** the fraction of passing additional cases. Without additional cases, B equals A. Structural evidence exists when any test passes or a stdout submission contains a detected loop and produces a result.

| Criterion | Fraction of its configured points |
|---|---|
| `correct_output` | A |
| `no_syntax_error` | A, so parsing alone gives no automatic credit |
| `all_hidden_passed` | B, including partial credit |
| `functions`, `loops`, `conditions` | Zero without evidence. Otherwise use the mean of A and B, with a minimum of 0.5 when the feature is detected. |

A required loop uses binary loop detection once there is evidence. Missing mandatory recursion zeros the functions criterion. Multiply each fraction by its weight and sum. The grader rounds incomplete attempts to an integer capped at 99. **Completion requires every case and the mandatory concept.** Only completion awards 100 and reveals a title.

The current mandatory concepts are loops on ID 0 and direct recursion on IDs 9 and 14. Detection checks syntax patterns. It cannot prove algorithmic complexity or that a particular line ran.

## 3. Worked example • Even Frequency

~~~python
def sumEven(nums):
    return sum(x for x in nums if x > 0 and x % 2 == 0)
~~~

The extra positivity check excludes negative even numbers. This attempt passes 3 of 3 public cases and 5 of 7 additional cases. A is 1 and B is 5/7.

| Layer | Fraction | Weight | Points | Mix progress |
|---|---:|---:|---:|---:|
| Drums | 6/7 | 25 | 21.43 | 72.86% |
| Chords | 6/7 | 25 | 21.43 | 72.86% |
| Bass | 1 | 20 | 20.00 | 100% |
| Melody | 5/7 | 30 | 21.43 | 60.71% |

The unrounded total is about 84.29, displayed as **84% harmony**. Removing the positivity check lets the negative even numbers contribute.

## 4. Translate progress into playback

A layer is synchronized when its fraction is 1, all public cases pass and the required concept is present. Synced progress is 1. Otherwise progress is the fraction multiplied by 0.85 and rounded to four decimals. Zero progress is silent.

For an audible layer with progress **p**, the player adds `1.2 × (1 − p)` seconds to its cue and waits `2.2 × (1 − p)` seconds before entry. Fade-in targets `0.35 + 0.5 × p` before master volume. Unsynced distortion is capped at 55%. Synced layers use the clean path.

Peak Signal's chords retain their points without playing a file. Mute, preview mode, failed audio and volume changes leave grading unchanged.
