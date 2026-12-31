# muse-task

Token-efficient task runner: Muse pushes `tasks/current.json` (and, for
custom jobs, edits `tasks/run.mjs`) through the GitHub connector, GitHub
Actions runs it automatically, and the outcome is committed back to
`tasks/result.json` for Muse to read. No browser automation is involved.

## Task format (`tasks/current.json`)

```json
{
  "id": "unique-task-id",
  "type": "open-url",
  "url": "https://example.com",
  "expect_title": "Example Domain",
  "extract_text": false,
  "screenshot": false,
  "save_session": true
}
```

- `extract_text`: include up to 2000 characters of visible page text.
- `screenshot`: commit `tasks/screenshot.png`.
- `save_session`: restore/save the encrypted browser session in `state.enc`
  using the `SESSION_KEY` Actions secret.

## Warning

This repository is public: task inputs, results, extracted text and
screenshots are visible to everyone. Never put passwords, tokens or private
page content in a task or its result. Secrets belong in Actions secrets only.
