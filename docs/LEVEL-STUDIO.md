# Level Studio

**Status — proposed internal authoring tool.** Today, authors edit [mission JSON](LEVEL_CREATION.md) and audition timestamps in the development build.

## First workflow

1. Duplicate a mission as a draft. Assign a permanent ID and preview its place in the campaign.
2. Edit both starter programs beside the challenge, examples and language-specific hints.
3. Define test inputs, typed expectations and required concepts in an author-only view.
4. Assign one scoring criterion per layer. Display the remaining point budget and support visual-only objectives.
5. Preview the reference mix, adjust start cues and flag missing files.
6. Validate the draft with the same rules as the API. Run both reference solutions and inspect affected password links.
7. Show the JSON diff. Export locally for review before changing publication status.

## Acceptance criteria

- A round trip preserves IDs, examples, test types, boss metadata and unknown fields.
- A duplicate ID, duplicate order or invalid weight total blocks publication.
- The author can see how moving a mission changes neighboring unlock codes.
- A missing recording needs an explicit visual-only choice or an unfinished-content warning.
- Private grading data stays outside the player-facing build.
- Export works without a database or automatic Git operations.

Later ideas include bulk audio checks and previewing a mission at several levels of harmony.
