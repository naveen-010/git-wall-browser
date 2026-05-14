# Git Wall Browser

A lightweight wallpaper viewer for GitHub repositories.

Paste a GitHub repo URL (or a `tree/...` folder URL), and the app:

- fetches image files from the repo
- shows folder navigation in a sidebar
- displays thumbnails for the selected folder
- opens clicked wallpapers in a full-resolution viewer

## Run locally

You can use any static server from this folder, for example:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Supported URLs

- `https://github.com/<owner>/<repo>`
- `https://github.com/<owner>/<repo>/tree/<branch>/<folder>`
- `https://github.com/<owner>/<repo>/blob/<branch>/<path>`
- `https://raw.githubusercontent.com/<owner>/<repo>/<ref>/<path>`

## Notes

- Public repositories work out of the box.
- GitHub API unauthenticated rate limits apply.
