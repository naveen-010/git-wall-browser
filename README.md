# Git Wall Browser

Git Wall Browser is a lightweight web app to browse wallpapers/images inside a GitHub repository like a gallery.

Paste a GitHub URL and it will:

- fetch image files from the repository
- show folder navigation in a sidebar
- render instant previews in a grid
- open clicked images in full resolution

## Features

- GitHub repo URL input
- Folder-based browsing
- Thumbnail grid previews
- Full-resolution image modal
- Works as a static site (easy to deploy)

## Supported URL formats

- `https://github.com/<owner>/<repo>`
- `https://github.com/<owner>/<repo>/tree/<branch>/<folder>`
- `https://github.com/<owner>/<repo>/blob/<branch>/<path>`
- `https://raw.githubusercontent.com/<owner>/<repo>/<ref>/<path>`

## Project structure

```text
.
├── index.html
├── styles.css
├── app.js
└── README.md
```

## Run locally

```bash
cd git-wall-browser
python3 -m http.server 8080
```

Open `http://localhost:8080`.

## Deploy

This is a static frontend, so you can deploy it on any static host.

### GitHub Pages

1. Push this folder to a GitHub repository.
2. In repo settings, open **Pages**.
3. Set source to **Deploy from a branch**.
4. Select branch `main` and folder `/ (root)`.
5. Save and wait for the Pages URL.

### Netlify

1. Create a new site from your GitHub repo.
2. Build command: *(leave empty)*.
3. Publish directory: `/` (root).
4. Deploy.

### Vercel

1. Import your GitHub repo.
2. Framework preset: **Other**.
3. Build command: *(leave empty)*.
4. Output directory: *(leave empty / root)*.
5. Deploy.

## Notes

- Works with **public repositories** out of the box.
- GitHub API unauthenticated rate limits apply.
- Very large repositories can take longer to load.
