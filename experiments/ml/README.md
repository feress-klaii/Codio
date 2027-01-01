# Harmony model experiment

This directory preserves the earlier [training script](train_model.py). The active [grader](../../backend/grader.py) uses deterministic rules. Starting the game requires no training run or pickle files.

The script compares regressors trained on hand-authored feature vectors. Inputs describe loops, conditions, function presence, correctness, nesting depth and three requirement flags. Predictions cover an overall score and drum, chord and bass weights. The experiment does not model arbitrary mission layers.

## Optional local run

From the repository root, use a separate environment. Running the script writes model artifacts to the current directory and may replace earlier results there.

~~~powershell
Set-Location experiments\ml
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install numpy scikit-learn joblib
.\.venv\Scripts\python.exe train_model.py
~~~

Keep `harmony_model.pkl` and `harmony_model_meta.pkl` local. Record dependency versions when comparing experiments.

## Before comparing with the game

Group duplicate feature vectors before splitting samples, select models on validation data and reserve an untouched evaluation set. Report errors per output because the harmony and stem scales differ. The current final per-column numbers use data seen during fitting. A useful next experiment would compare predicted mix preferences with listener ratings while leaving correctness and unlocks under the deterministic grader.
