const IMAGE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".gif",
  ".bmp",
  ".avif",
]);

const form = document.getElementById("repo-form");
const repoUrlInput = document.getElementById("repo-url");
const statusEl = document.getElementById("status");
const folderTreeEl = document.getElementById("folder-tree");
const gridEl = document.getElementById("grid");
const emptyStateEl = document.getElementById("empty-state");
const viewer = document.getElementById("viewer");
const viewerImage = document.getElementById("viewer-image");
const viewerOpen = document.getElementById("viewer-open");
const viewerClose = document.getElementById("viewer-close");

const state = {
  repo: null,
  folders: [],
  imagesByFolder: new Map(),
  selectedFolder: "",
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const rawInput = repoUrlInput.value.trim();
  if (!rawInput) return;

  setStatus("Loading repository wallpapers...");
  clearResults();

  try {
    const parsed = parseGitHubUrl(rawInput);
    const repoMeta = await githubRequest(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`,
    );
    const resolved = await resolveRefAndPath(parsed, repoMeta.default_branch);
    const treeData = await githubRequest(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}/git/trees/${encodeURIComponent(resolved.ref)}?recursive=1`,
    );

    const images = extractImages(treeData.tree ?? [], resolved.basePath);
    if (!images.length) {
      setStatus("No wallpapers found in this location.");
      return;
    }

    const { folders, imagesByFolder } = buildFolderData(images, resolved.basePath);
    state.repo = { ...parsed, ...resolved };
    state.folders = folders;
    state.imagesByFolder = imagesByFolder;
    state.selectedFolder = "";

    renderFolderTree();
    renderGrid();
    setLoadedState(true);
    setStatus(
      `Loaded ${images.length} wallpapers from ${parsed.owner}/${parsed.repo} @ ${resolved.ref}`,
    );
  } catch (error) {
    setLoadedState(false);
    setStatus(error.message);
  }
});

viewerClose.addEventListener("click", () => viewer.close());
viewer.addEventListener("click", (event) => {
  if (event.target === viewer) viewer.close();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && viewer.open) viewer.close();
});
emptyStateEl.addEventListener("click", (event) => {
  const button = event.target.closest("[data-sample-url]");
  if (!button) return;
  repoUrlInput.value = button.dataset.sampleUrl;
  form.requestSubmit();
});

function parseGitHubUrl(rawInput) {
  let url;
  try {
    url = new URL(rawInput);
  } catch {
    throw new Error("That is not a valid URL.");
  }

  const host = url.hostname.toLowerCase();

  if (host === "raw.githubusercontent.com") {
    const seg = splitPath(url.pathname);
    if (seg.length < 4) throw new Error("Raw GitHub URL is incomplete.");
    return {
      owner: seg[0],
      repo: normalizeRepoName(seg[1]),
      refSegments: [decodeURIComponent(seg[2])],
      basePathSegments: seg.slice(3).map(decodeURIComponent),
    };
  }

  if (host !== "github.com" && host !== "www.github.com") {
    throw new Error("Please enter a github.com repository URL.");
  }

  const parts = splitPath(url.pathname);
  if (parts.length < 2) throw new Error("Repository URL should include owner/repo.");

  const owner = parts[0];
  const repo = normalizeRepoName(parts[1]);
  const mode = parts[2];

  if (mode === "tree" || mode === "blob") {
    const pathTail = parts.slice(3).map(decodeURIComponent);
    return { owner, repo, refSegments: pathTail, basePathSegments: [] };
  }

  return { owner, repo, refSegments: [], basePathSegments: [] };
}

async function resolveRefAndPath(parsed, defaultBranch) {
  if (!parsed.refSegments.length) {
    return { ref: defaultBranch, basePath: "" };
  }

  const possible = parsed.refSegments;
  for (let i = possible.length; i >= 1; i -= 1) {
    const candidateRef = possible.slice(0, i).join("/");
    const branchExists = await maybeHasBranch(parsed.owner, parsed.repo, candidateRef);
    if (branchExists) {
      return { ref: candidateRef, basePath: possible.slice(i).join("/") };
    }
  }

  const fallbackRef = possible[0];
  return { ref: fallbackRef, basePath: possible.slice(1).join("/") };
}

async function maybeHasBranch(owner, repo, refName) {
  const endpoint = `https://api.github.com/repos/${owner}/${repo}/branches/${encodeURIComponent(refName)}`;
  const response = await fetch(endpoint, {
    headers: { Accept: "application/vnd.github+json" },
  });
  if (response.status === 200) return true;
  if (response.status === 404) return false;

  const body = await response.json().catch(() => ({}));
  throw new Error(body?.message || "Failed to resolve branch.");
}

async function githubRequest(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/vnd.github+json" },
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.message || "GitHub API request failed.");
  }
  return data;
}

function extractImages(tree, basePath) {
  const normalizedBase = trimSlash(basePath);
  return tree
    .filter((entry) => entry.type === "blob")
    .filter((entry) => isImagePath(entry.path))
    .filter((entry) => {
      if (!normalizedBase) return true;
      return entry.path === normalizedBase || entry.path.startsWith(`${normalizedBase}/`);
    })
    .sort((a, b) => a.path.localeCompare(b.path));
}

function buildFolderData(images, basePath) {
  const normalizedBase = trimSlash(basePath);
  const imagesByFolder = new Map();
  const folderSet = new Set([""]);

  for (const item of images) {
    const relativePath = normalizedBase
      ? item.path === normalizedBase
        ? item.path.split("/").at(-1)
        : item.path.replace(`${normalizedBase}/`, "")
      : item.path;

    const folder = relativePath.includes("/")
      ? relativePath.slice(0, relativePath.lastIndexOf("/"))
      : "";

    if (!imagesByFolder.has(folder)) imagesByFolder.set(folder, []);
    imagesByFolder.get(folder).push({
      fullPath: item.path,
      relativePath,
      name: relativePath.split("/").at(-1),
    });

    if (folder) {
      const seg = folder.split("/");
      for (let i = 1; i <= seg.length; i += 1) {
        folderSet.add(seg.slice(0, i).join("/"));
      }
    }
  }

  const folders = [...folderSet].sort((a, b) => {
    if (!a) return -1;
    if (!b) return 1;
    return a.localeCompare(b);
  });

  return { folders, imagesByFolder };
}

function renderFolderTree() {
  folderTreeEl.textContent = "";

  const groups = new Map();
  for (const folder of state.folders) {
    const parent = folder.includes("/") ? folder.slice(0, folder.lastIndexOf("/")) : "__root__";
    if (!groups.has(parent)) groups.set(parent, []);
    groups.get(parent).push(folder);
  }

  const root = buildFolderBranch(groups, "__root__");
  folderTreeEl.append(root);
}

function buildFolderBranch(groups, parentKey) {
  const wrapper = document.createElement("div");
  const children = (groups.get(parentKey) ?? []).sort((a, b) => a.localeCompare(b));

  for (const folder of children) {
    const button = document.createElement("button");
    button.className = "folder-item";
    if (folder === state.selectedFolder) button.classList.add("active");
    button.type = "button";
    button.textContent = folder ? `📁 ${folder.split("/").at(-1)}` : "📂 Root";
    button.addEventListener("click", () => {
      state.selectedFolder = folder;
      renderFolderTree();
      renderGrid();
    });
    wrapper.append(button);

    if (groups.has(folder)) {
      const nested = document.createElement("div");
      nested.className = "folder-children";
      nested.append(buildFolderBranch(groups, folder));
      wrapper.append(nested);
    }
  }

  return wrapper;
}

function renderGrid() {
  gridEl.textContent = "";
  const images = getImagesForFolder(state.selectedFolder);

  if (!images.length) {
    gridEl.textContent = "";
    setStatus(`No wallpapers in "${state.selectedFolder || "Root"}".`);
    return;
  }

  setStatus(`Showing ${images.length} wallpapers in "${state.selectedFolder || "Root"}".`);

  for (const image of images) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "card";

    const thumb = document.createElement("img");
    thumb.loading = "lazy";
    thumb.src = buildRawImageUrl(
      state.repo.owner,
      state.repo.repo,
      state.repo.ref,
      image.fullPath,
    );
    thumb.alt = image.name;

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.textContent = image.relativePath;

    card.append(thumb, meta);
    card.addEventListener("click", () => openViewer(thumb.src, image.relativePath));
    gridEl.append(card);
  }
}

function openViewer(src, relativePath) {
  viewerImage.src = src;
  viewerImage.alt = relativePath;
  viewerOpen.href = src;
  viewerOpen.textContent = "Open original file";
  viewer.showModal();
}

function getImagesForFolder(folder) {
  if (!folder) {
    return [...state.imagesByFolder.values()].flat().sort((a, b) =>
      a.relativePath.localeCompare(b.relativePath),
    );
  }

  const direct = state.imagesByFolder.get(folder) ?? [];
  const nested = [];
  for (const [folderKey, folderImages] of state.imagesByFolder.entries()) {
    if (folderKey.startsWith(`${folder}/`)) nested.push(...folderImages);
  }

  return [...direct, ...nested].sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

function clearResults() {
  folderTreeEl.textContent = "";
  gridEl.textContent = "";
  state.repo = null;
  state.folders = [];
  state.imagesByFolder = new Map();
  state.selectedFolder = "";
  setLoadedState(false);
}

function setStatus(text) {
  statusEl.textContent = text;
}

function setLoadedState(isLoaded) {
  document.body.classList.toggle("has-data", isLoaded);
}

function splitPath(pathname) {
  return pathname.split("/").filter(Boolean);
}

function normalizeRepoName(repo) {
  return repo.endsWith(".git") ? repo.slice(0, -4) : repo;
}

function trimSlash(value) {
  return value.replace(/^\/+|\/+$/g, "");
}

function isImagePath(path) {
  const dot = path.lastIndexOf(".");
  if (dot === -1) return false;
  return IMAGE_EXTENSIONS.has(path.slice(dot).toLowerCase());
}

function buildRawImageUrl(owner, repo, ref, path) {
  const encodedPath = path
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

  return `https://raw.githubusercontent.com/${owner}/${repo}/${encodeURIComponent(ref)}/${encodedPath}`;
}
