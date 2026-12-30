# browser-runner

Zero-cost Playwright browser runner on GitHub Actions with encrypted persistent session state.

## What it does

- Runs headless Chromium on a free public GitHub Actions runner.
- Restores an encrypted browser session (`state.enc`) containing cookies and localStorage.
- Opens a URL, optionally checks the title, updates the session, encrypts it with AES-256-GCM and commits `state.enc` back.
- `SESSION_KEY` is stored as a GitHub Actions secret; the key is never committed.

## Run

Actions -> browser -> Run workflow. Inputs: `url`, `expect_title`.

First run creates the session (`restored_session: false`); the next run should show `restored_session: true`.

## Cost

Public repository standard runners are free. No paid browser service or proxy is used.

## Next step

Add a live-view session (noVNC + cloudflared quick tunnel) for one-time manual logins, then reuse the saved session on later runs.
