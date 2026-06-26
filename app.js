const defaults = [
  { width: 32, height: 32, format: "ico", name: "favicon.ico", edited: true },
  { width: 16, height: 16, format: "png", name: "favicon-16x16.png", edited: true },
  { width: 32, height: 32, format: "png", name: "favicon-32x32.png", edited: true },
  { width: 192, height: 192, format: "png", name: "android-chrome-192x192.png", edited: true },
  { width: 256, height: 256, format: "png", name: "android-chrome-256x256.png", edited: true },
  { width: 180, height: 180, format: "png", name: "apple-touch-icon.png", edited: true },
  { width: 150, height: 150, format: "png", name: "mstile-150x150.png", edited: true },
  { width: 310, height: 310, format: "svg", name: "safari-pinned-tab.svg", edited: true },
];

const state = {
  logo: createEmptySource(),
  favicon: createEmptySource(),
  generated: [],
};

const els = {
  dropZone: document.querySelector("#dropZone"),
  fileInput: document.querySelector("#fileInput"),
  pickFileButton: document.querySelector("#pickFileButton"),
  faviconDropZone: document.querySelector("#faviconDropZone"),
  faviconFileInput: document.querySelector("#faviconFileInput"),
  pickFaviconButton: document.querySelector("#pickFaviconButton"),
  fileSummary: document.querySelector("#fileSummary"),
  sourcePreview: document.querySelector("#sourcePreview"),
  sourceName: document.querySelector("#sourceName"),
  sourceMeta: document.querySelector("#sourceMeta"),
  faviconSummary: document.querySelector("#faviconSummary"),
  faviconPreview: document.querySelector("#faviconPreview"),
  faviconName: document.querySelector("#faviconName"),
  faviconMeta: document.querySelector("#faviconMeta"),
  baseName: document.querySelector("#baseName"),
  fitMode: document.querySelector("#fitMode"),
  padding: document.querySelector("#padding"),
  sizesList: document.querySelector("#sizesList"),
  addSizeButton: document.querySelector("#addSizeButton"),
  restoreSizesButton: document.querySelector("#restoreSizesButton"),
  generateButton: document.querySelector("#generateButton"),
  downloadZipButton: document.querySelector("#downloadZipButton"),
  assetGrid: document.querySelector("#assetGrid"),
  emptyState: document.querySelector("#emptyState"),
  statusText: document.querySelector("#statusText"),
  resetButton: document.querySelector("#resetButton"),
};

function createEmptySource() {
  return {
    file: null,
    url: "",
    dataUrl: "",
    text: "",
    type: "",
    image: null,
  };
}

function renderSizeRows(rows = defaults) {
  els.sizesList.innerHTML = "";
  rows.forEach((item, index) => {
    els.sizesList.append(createSizeRow(item, index));
  });
}

function createSizeRow(item, index) {
  const width = item.width ?? item.size ?? 512;
  const height = item.height ?? item.size ?? width;
  const format = item.format ?? "png";
  const row = document.createElement("div");
  row.className = "size-row";
  row.innerHTML = `
    <input type="number" min="1" max="1024" value="${width}" aria-label="Output width ${index + 1}" data-width />
    <input type="number" min="1" max="1024" value="${height}" aria-label="Output height ${index + 1}" data-height />
    <select aria-label="Output format ${index + 1}" data-format>
      <option value="png"${format === "png" ? " selected" : ""}>PNG</option>
      <option value="svg"${format === "svg" ? " selected" : ""}>SVG</option>
      <option value="ico"${format === "ico" ? " selected" : ""}>ICO</option>
    </select>
    <input type="text" value="${item.name}" aria-label="Output file name ${index + 1}" spellcheck="false" data-name ${item.edited ? 'data-edited="true"' : ""} />
    <button class="icon-button" type="button" aria-label="Remove output size" title="Remove output size" data-remove-size>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  `;
  return row;
}

function getRows() {
  return [...els.sizesList.querySelectorAll(".size-row")]
    .map((row) => {
      const width = Number(row.querySelector("[data-width]").value);
      const height = Number(row.querySelector("[data-height]").value);
      const format = row.querySelector("[data-format]").value;
      const name = row.querySelector("[data-name]").value.trim();
      return { width, height, format, name };
    })
    .filter((row) => Number.isFinite(row.width) && row.width > 0 && Number.isFinite(row.height) && row.height > 0 && row.name);
}

function updateGeneratedNames() {
  const base = sanitizeBaseName(els.baseName.value || "favicon");
  [...els.sizesList.querySelectorAll(".size-row")].forEach((row) => {
    const widthInput = row.querySelector("[data-width]");
    const heightInput = row.querySelector("[data-height]");
    const formatInput = row.querySelector("[data-format]");
    const nameInput = row.querySelector("[data-name]");
    const width = Number(widthInput.value);
    const height = Number(heightInput.value);
    const format = formatInput.value;
    if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) return;
    if (nameInput.dataset.edited === "true") return;
    nameInput.value = ensureExtension(`${base}-${width}x${height}`, format);
  });
}

function addSizeRow(width = 512, height = 512, format = "png", name = "") {
  const nextIndex = els.sizesList.querySelectorAll(".size-row").length;
  const base = sanitizeBaseName(els.baseName.value || "favicon");
  const row = createSizeRow(
    {
      width,
      height,
      format,
      name: name || ensureExtension(`${base}-${width}x${height}`, format),
      edited: Boolean(name),
    },
    nextIndex
  );
  els.sizesList.append(row);
  const widthInput = row.querySelector("[data-width]");
  widthInput.focus();
  widthInput.select();
}

function sanitizeBaseName(value) {
  return value
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/^-+|-+$/g, "") || "favicon";
}

function setStatus(text) {
  els.statusText.textContent = text;
}

async function handleFile(file, sourceKey = "logo") {
  if (!file) return;
  const isSupportedFile = ["image/png", "image/svg+xml"].includes(file.type) || /\.(png|svg)$/i.test(file.name);
  if (!isSupportedFile) {
    setStatus("Please upload a PNG or SVG file.");
    return;
  }

  try {
    clearGenerated();
    const source = state[sourceKey];
    releaseSource(source);
    source.file = file;
    source.type = /\.(svg)$/i.test(file.name) || file.type === "image/svg+xml" ? "svg" : "png";
    source.url = URL.createObjectURL(file);
    source.dataUrl = await readDataUrl(file);
    source.text = source.type === "svg" ? await file.text() : "";
    source.image = await loadImage(source.url);

    updateSourceSummary(sourceKey);
    els.generateButton.disabled = !hasAnySource();
    if (sourceKey === "logo") {
      els.baseName.value = sanitizeBaseName(file.name);
    }
    setStatus(`Ready to generate ${getRows().length} files.`);
  } catch (error) {
    resetWorkspace();
    setStatus(error.message || "Could not read this image file.");
  }
}

function releaseSource(source) {
  if (source.url) URL.revokeObjectURL(source.url);
  source.file = null;
  source.url = "";
  source.dataUrl = "";
  source.text = "";
  source.type = "";
  source.image = null;
}

function updateSourceSummary(sourceKey) {
  const source = state[sourceKey];
  const summary = sourceKey === "favicon" ? els.faviconSummary : els.fileSummary;
  const preview = sourceKey === "favicon" ? els.faviconPreview : els.sourcePreview;
  const name = sourceKey === "favicon" ? els.faviconName : els.sourceName;
  const meta = sourceKey === "favicon" ? els.faviconMeta : els.sourceMeta;

  preview.src = source.url;
  name.textContent = source.file.name;
  meta.textContent = `${source.image.naturalWidth || "Vector"} × ${source.image.naturalHeight || "Vector"} source`;
  summary.hidden = false;
}

function hasAnySource() {
  return Boolean(state.logo.image || state.favicon.image);
}

function readDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read this image."));
    reader.readAsDataURL(file);
  });
}

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Could not read this image."));
    image.src = url;
  });
}

async function generateAssets() {
  if (!hasAnySource()) return;

  const rows = getRows();
  if (!rows.length) {
    setStatus("Add at least one valid size and file name.");
    return;
  }

  clearGenerated();
  setStatus("Generating assets...");

  try {
    const padding = Math.max(0, Number(els.padding.value) || 0);
    const fitMode = els.fitMode.value;
    const generated = [];
    const skipped = [];

    for (const row of rows) {
      try {
        generated.push(await renderAsset(row, padding, fitMode));
      } catch (error) {
        skipped.push(`${row.name}: ${error.message || "failed"}`);
      }
    }

    if (!generated.length) {
      throw new Error(skipped[0] || "Could not resize this logo.");
    }

    state.generated = generated;

    renderAssets();
    setStatus(skipped.length ? `${state.generated.length} files ready. ${skipped.length} skipped: ${skipped.join("; ")}` : `${state.generated.length} files ready.`);
    els.downloadZipButton.disabled = false;
  } catch (error) {
    clearGenerated();
    setStatus(error.message || "Could not resize this logo.");
  }
}

async function renderAsset(row, padding, fitMode) {
  const source = getSourceForRow(row);
  if (!source) {
    throw new Error(isFaviconRow(row) ? "Upload a logo or favicon first." : "Upload a logo for this output.");
  }
  if (row.format === "svg") return renderSvg(row, padding, fitMode, source);
  const pngAsset = await renderPng(row, padding, fitMode, source);
  if (row.format === "ico") {
    return createIco([pngAsset], ensureExtension(row.name, "ico"));
  }
  return pngAsset;
}

function getSourceForRow(row) {
  if (isFaviconRow(row)) {
    return state.favicon.image ? state.favicon : state.logo.image ? state.logo : null;
  }
  return state.logo.image ? state.logo : null;
}

function isFaviconRow(row) {
  return row.format === "ico" || /^favicon(?:[-.]|$)/i.test(row.name);
}

function renderPng(row, padding, fitMode, source) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement("canvas");
    const width = Math.round(row.width);
    const height = Math.round(row.height);
    const inset = Math.min(Math.max(0, padding), Math.floor(Math.min(width, height) / 2 - 1));
    const drawWidth = width - inset * 2;
    const drawHeight = height - inset * 2;
    const sourceWidth = source.image.naturalWidth || width;
    const sourceHeight = source.image.naturalHeight || height;
    const sourceRatio = sourceWidth / sourceHeight;
    const targetRatio = drawWidth / drawHeight;

    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, width, height);

    let imageWidth = drawWidth;
    let imageHeight = drawHeight;
    if (fitMode === "contain") {
      if (sourceRatio > targetRatio) imageHeight = drawWidth / sourceRatio;
      else imageWidth = drawHeight * sourceRatio;
    } else if (sourceRatio > targetRatio) {
      imageWidth = drawHeight * sourceRatio;
    } else {
      imageHeight = drawWidth / sourceRatio;
    }

    const x = inset + (drawWidth - imageWidth) / 2;
    const y = inset + (drawHeight - imageHeight) / 2;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(source.image, x, y, imageWidth, imageHeight);

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Could not create a PNG for this size."));
        return;
      }
      const url = URL.createObjectURL(blob);
      resolve({ name: ensureExtension(row.name, "png"), width, height, format: "png", blob, url });
    }, "image/png");
  });
}

function renderSvg(row, padding, fitMode, source) {
  if (source.type !== "svg" || !source.text) {
    throw new Error("True SVG export requires an SVG source file. PNG files can be resized to PNG or ICO only.");
  }

  const width = Math.round(row.width);
  const height = Math.round(row.height);
  const inset = Math.min(Math.max(0, padding), Math.floor(Math.min(width, height) / 2 - 1));
  const drawWidth = width - inset * 2;
  const drawHeight = height - inset * 2;
  const parser = new DOMParser();
  const documentSvg = parser.parseFromString(source.text, "image/svg+xml");
  const parseError = documentSvg.querySelector("parsererror");
  const sourceSvg = documentSvg.querySelector("svg");

  if (parseError || !sourceSvg) {
    throw new Error("Could not read this SVG file as vector markup.");
  }

  const sourceBox = getSvgViewBox(sourceSvg, source);
  const scale = fitMode === "cover"
    ? Math.max(drawWidth / sourceBox.width, drawHeight / sourceBox.height)
    : Math.min(drawWidth / sourceBox.width, drawHeight / sourceBox.height);
  const scaledWidth = sourceBox.width * scale;
  const scaledHeight = sourceBox.height * scale;
  const x = inset + (drawWidth - scaledWidth) / 2;
  const y = inset + (drawHeight - scaledHeight) / 2;
  const inheritedAttributes = getInheritedSvgAttributes(sourceSvg);
  const content = [...sourceSvg.childNodes].map((node) => new XMLSerializer().serializeToString(node)).join("\n  ");
  const clipId = `clip-${Math.random().toString(36).slice(2)}`;
  const clipOpen = fitMode === "cover" ? `<defs><clipPath id="${clipId}"><rect x="${inset}" y="${inset}" width="${drawWidth}" height="${drawHeight}"/></clipPath></defs>\n  <g clip-path="url(#${clipId})">` : "<g>";
  const clipClose = "</g>";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${clipOpen}
    <g${inheritedAttributes} transform="translate(${formatNumber(x)} ${formatNumber(y)}) scale(${formatNumber(scale)}) translate(${formatNumber(-sourceBox.x)} ${formatNumber(-sourceBox.y)})">
      ${content}
    </g>
  ${clipClose}
</svg>`;
  const blob = new Blob([svg], { type: "image/svg+xml" });
  return {
    name: ensureExtension(row.name, "svg"),
    width,
    height,
    format: "svg",
    blob,
    url: URL.createObjectURL(blob),
  };
}

function getSvgViewBox(svg, source) {
  const viewBox = svg.getAttribute("viewBox");
  if (viewBox) {
    const values = viewBox.split(/[\s,]+/).map(Number);
    if (values.length === 4 && values.every(Number.isFinite) && values[2] > 0 && values[3] > 0) {
      return { x: values[0], y: values[1], width: values[2], height: values[3] };
    }
  }

  const width = parseSvgLength(svg.getAttribute("width")) || source.image.naturalWidth || 1;
  const height = parseSvgLength(svg.getAttribute("height")) || source.image.naturalHeight || 1;
  return { x: 0, y: 0, width, height };
}

function parseSvgLength(value) {
  if (!value) return 0;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getInheritedSvgAttributes(svg) {
  const skipped = new Set(["xmlns", "xmlns:xlink", "width", "height", "viewBox", "version", "x", "y"]);
  const attrs = [...svg.attributes]
    .filter((attr) => !skipped.has(attr.name))
    .map((attr) => ` ${attr.name}="${escapeAttribute(attr.value)}"`);
  return attrs.join("");
}

function escapeAttribute(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatNumber(value) {
  return Number.parseFloat(value.toFixed(6)).toString();
}

function ensureExtension(name, format) {
  const clean = name.trim().replace(/\.[a-z0-9]+$/i, "");
  return `${clean || "asset"}.${format}`;
}

function renderAssets() {
  els.assetGrid.innerHTML = "";
  els.emptyState.hidden = true;
  els.assetGrid.hidden = false;

  state.generated.forEach((asset) => {
    els.assetGrid.append(createAssetCard(asset));
  });
}

function createAssetCard(asset) {
  const card = document.createElement("article");
  card.className = "asset-row";
  const preview = asset.previewUrl || asset.url;
  card.innerHTML = `
    <div class="asset-preview">
      <img src="${preview}" alt="" />
    </div>
    <div class="asset-body">
      <strong>${asset.name}</strong>
      <span>${asset.width} × ${asset.height} ${asset.format.toUpperCase()}</span>
    </div>
    <button class="secondary-button" type="button">Download</button>
  `;
  card.querySelector("button").addEventListener("click", () => downloadBlob(asset.blob, asset.name));
  return card;
}

function downloadBlob(blob, fileName) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 500);
}

async function createIco(assets, name = "favicon.ico") {
  const parts = [];
  const count = assets.length;
  const headerSize = 6 + count * 16;
  let offset = headerSize;

  const header = new ArrayBuffer(headerSize);
  const view = new DataView(header);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, count, true);

  assets.forEach((asset, index) => {
    const entry = 6 + index * 16;
    view.setUint8(entry, asset.width === 256 ? 0 : asset.width);
    view.setUint8(entry + 1, asset.height === 256 ? 0 : asset.height);
    view.setUint8(entry + 2, 0);
    view.setUint8(entry + 3, 0);
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, asset.blob.size, true);
    view.setUint32(entry + 12, offset, true);
    offset += asset.blob.size;
  });

  parts.push(header);
  for (const asset of assets) {
    parts.push(await asset.blob.arrayBuffer());
  }

  return {
    name,
    width: assets[0].width,
    height: assets[0].height,
    format: "ico",
    blob: new Blob(parts, { type: "image/x-icon" }),
    previewUrl: assets[0].url,
  };
}

async function createZip(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const data = new Uint8Array(await file.blob.arrayBuffer());
    const nameBytes = encoder.encode(file.name);
    const crc = crc32(data);

    const local = new ArrayBuffer(30 + nameBytes.length);
    const localView = new DataView(local);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    localView.setUint16(28, 0, true);
    new Uint8Array(local, 30).set(nameBytes);
    localParts.push(local, data);

    const central = new ArrayBuffer(46 + nameBytes.length);
    const centralView = new DataView(central);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    new Uint8Array(central, 46).set(nameBytes);
    centralParts.push(central);

    offset += local.byteLength + data.length;
  }

  const centralSize = centralParts.reduce((sum, part) => sum + part.byteLength, 0);
  const end = new ArrayBuffer(22);
  const endView = new DataView(end);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);

  return new Blob([...localParts, ...centralParts, end], { type: "application/zip" });
}

function crc32(bytes) {
  let crc = -1;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[index]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function clearGenerated() {
  state.generated.forEach((asset) => {
    if (asset.url) URL.revokeObjectURL(asset.url);
    if (asset.previewUrl && asset.previewUrl !== asset.url) URL.revokeObjectURL(asset.previewUrl);
  });
  state.generated = [];
  els.assetGrid.innerHTML = "";
  els.assetGrid.hidden = true;
  els.emptyState.hidden = false;
  els.downloadZipButton.disabled = true;
}

function resetWorkspace() {
  clearGenerated();
  releaseSource(state.logo);
  releaseSource(state.favicon);
  els.fileInput.value = "";
  els.faviconFileInput.value = "";
  els.fileSummary.hidden = true;
  els.faviconSummary.hidden = true;
  els.baseName.value = "favicon";
  els.generateButton.disabled = true;
  renderSizeRows();
  setStatus("Upload a logo or favicon to begin.");
}

els.fileInput.addEventListener("change", (event) => handleFile(event.target.files[0], "logo"));
els.faviconFileInput.addEventListener("change", (event) => handleFile(event.target.files[0], "favicon"));
els.generateButton.addEventListener("click", generateAssets);
els.addSizeButton.addEventListener("click", () => addSizeRow());
els.restoreSizesButton.addEventListener("click", () => {
  renderSizeRows();
  updateGeneratedNames();
});
els.resetButton.addEventListener("click", resetWorkspace);
els.baseName.addEventListener("input", updateGeneratedNames);

els.sizesList.addEventListener("input", (event) => {
  if (event.target.matches("[data-name]")) event.target.dataset.edited = "true";
  if (event.target.matches("[data-width], [data-height], [data-format]")) updateGeneratedNames();
});

els.sizesList.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove-size]");
  if (!removeButton) return;
  const rows = els.sizesList.querySelectorAll(".size-row");
  if (rows.length <= 1) {
    setStatus("Keep at least one output size.");
    return;
  }
  removeButton.closest(".size-row").remove();
  clearGenerated();
  setStatus(`Size removed. ${getRows().length} output rows ready.`);
});

els.downloadZipButton.addEventListener("click", async () => {
  const files = [...state.generated];
  const zip = await createZip(files);
  downloadBlob(zip, `${sanitizeBaseName(els.baseName.value)}-logo-assets.zip`);
});

setupDropZone(els.dropZone, "logo");
setupDropZone(els.faviconDropZone, "favicon");

function setupDropZone(zone, sourceKey) {
  ["dragenter", "dragover"].forEach((type) => {
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      zone.classList.add("is-dragging");
    });
  });

  ["dragleave", "drop"].forEach((type) => {
    zone.addEventListener(type, (event) => {
      event.preventDefault();
      zone.classList.remove("is-dragging");
    });
  });

  zone.addEventListener("drop", (event) => handleFile(event.dataTransfer.files[0], sourceKey));
}

renderSizeRows();
