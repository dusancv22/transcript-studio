const state = {
  project: null,
  projects: [],
  previewChunks: null,
  previewLayouts: null,
  layoutRequestToken: 0,
  layoutDebounceTimer: null,
  overlaySelected: false,
  dragState: null,
  fontPickerTypeBuffer: "",
  fontPickerTypeTimer: null,
  exportPresetTypeBuffer: "",
  exportPresetTypeTimer: null,
  globalPresets: {},
  timelineWindowStart: 0,
  timelineWindowSize: 12,
  timelineFollowCurrent: true,
  lastTimelineActiveIndex: -1,
  snapGuides: {
    x: null,
    y: null,
  },
  previewFrameToken: 0,
  previewFrameLastShown: 0,
  previewFrameDebounce: null,
  previewFrameActive: false,
  systemFontMap: {},
  undoStack: [],
  redoStack: [],
};

const refs = {
  videoFileInput: document.querySelector("#videoFileInput"),
  importButton: document.querySelector("#importButton"),
  importButtonLabel: document.querySelector("#importButtonLabel"),
  importProgress: document.querySelector("#importProgress"),
  importProgressLabel: document.querySelector("#importProgressLabel"),
  importProgressPct: document.querySelector("#importProgressPct"),
  importProgressFill: document.querySelector("#importProgressFill"),
  projectList: document.querySelector("#projectList"),
  projectTitle: document.querySelector("#projectTitle"),
  projectMeta: document.querySelector("#projectMeta"),
  heroMetrics: document.querySelector("#heroMetrics"),
  transcriptContainer: document.querySelector("#transcriptContainer"),
  transcriptSearch: document.querySelector("#transcriptSearch"),
  jumpCurrentButton: document.querySelector("#jumpCurrentButton"),
  undoCaptionButton: document.querySelector("#undoCaptionButton"),
  redoCaptionButton: document.querySelector("#redoCaptionButton"),
  reflowAllButton: document.querySelector("#reflowAllButton"),
  videoStage: document.querySelector("#videoStage"),
  videoPlayer: document.querySelector("#videoPlayer"),
  captionOverlay: document.querySelector("#captionOverlay"),
  captionPreviewFrame: document.querySelector("#captionPreviewFrame"),
  captionTimeline: document.querySelector("#captionTimeline"),
  timelineMeta: document.querySelector("#timelineMeta"),
  timelineRange: document.querySelector("#timelineRange"),
  timelinePrevButton: document.querySelector("#timelinePrevButton"),
  timelineFocusButton: document.querySelector("#timelineFocusButton"),
  timelineNextButton: document.querySelector("#timelineNextButton"),
  styleForm: document.querySelector("#styleForm"),
  futureOpacityValue: document.querySelector("#futureOpacityValue"),
  shadowOpacityValue: document.querySelector("#shadowOpacityValue"),
  fontFamilyInput: document.querySelector("#fontFamilyInput"),
  fontFamilyPicker: document.querySelector("#fontFamilyPicker"),
  fontFamilyTrigger: document.querySelector("#fontFamilyTrigger"),
  fontFamilyMenu: document.querySelector("#fontFamilyMenu"),
  fontVariantInput: document.querySelector("#fontVariantInput"),
  fontVariantPicker: document.querySelector("#fontVariantPicker"),
  fontVariantTrigger: document.querySelector("#fontVariantTrigger"),
  fontVariantMenu: document.querySelector("#fontVariantMenu"),
  positionInput: document.querySelector("#positionInput"),
  positionTrigger: document.querySelector("#positionTrigger"),
  positionMenu: document.querySelector("#positionMenu"),
  loadFontsButton: document.querySelector("#loadFontsButton"),
  saveStyleButton: document.querySelector("#saveStyleButton"),
  presetPicker: document.querySelector("#presetPicker"),
  presetTrigger: document.querySelector("#presetTrigger"),
  presetMenu: document.querySelector("#presetMenu"),
  savePresetButton: document.querySelector("#savePresetButton"),
  exportTextButton: document.querySelector("#exportTextButton"),
  burnVideoButton: document.querySelector("#burnVideoButton"),
  videoExportPresetPicker: document.querySelector("#videoExportPresetPicker"),
  videoExportPreset: document.querySelector("#videoExportPreset"),
  videoExportPresetTrigger: document.querySelector("#videoExportPresetTrigger"),
  videoExportPresetMenu: document.querySelector("#videoExportPresetMenu"),
  videoExportHint: document.querySelector("#videoExportHint"),
  exportProgress: document.querySelector("#exportProgress"),
  exportProgressLabel: document.querySelector("#exportProgressLabel"),
  exportLinks: document.querySelector("#exportLinks"),
  refreshProjectsButton: document.querySelector("#refreshProjectsButton"),
  presetButtons: document.querySelectorAll("[data-preset]"),
  colorHexInputs: document.querySelectorAll(".color-hex-input"),
};

const debugParams = new URLSearchParams(window.location.search);

const stylePresets = {
  "word-pop": {
    font_family: "Trebuchet MS",
    font_variant: "",
    font_size: 58,
    text_color: "#ffffff",
    active_color: "#ff4f9a",
    future_color: "#fdecf5",
    future_opacity: 100,
    outline_color: "#1b1020",
    outline_size: 3,
    shadow_size: 0,
    shadow_x: 0,
    shadow_y: 0,
    shadow_blur: 0,
    shadow_color: "#000000",
    shadow_opacity: 42,
    position: "bottom",
    bold: true,
    italic: false,
    uppercase: false,
    max_words_per_caption: 6,
    max_chars_per_line: 24,
    max_duration: 2.8,
    gap_threshold: 0.35,
    padding_v: 60,
    box_width_pct: 78,
    anchor_x_pct: 50,
    anchor_y_pct: 86,
  },
  "clean-lower-third": {
    font_family: "Segoe UI",
    font_variant: "",
    font_size: 42,
    text_color: "#fff6ef",
    active_color: "#ffd166",
    future_color: "#fff6ef",
    future_opacity: 84,
    outline_color: "#111111",
    outline_size: 2,
    shadow_size: 1,
    shadow_x: 0,
    shadow_y: 1,
    shadow_blur: 8,
    shadow_color: "#000000",
    shadow_opacity: 42,
    position: "bottom",
    bold: true,
    italic: false,
    uppercase: false,
    max_words_per_caption: 7,
    max_chars_per_line: 28,
    max_duration: 3.2,
    gap_threshold: 0.4,
    padding_v: 84,
    box_width_pct: 72,
    anchor_x_pct: 50,
    anchor_y_pct: 87,
  },
  "bold-poster": {
    font_family: "Arial Black",
    font_variant: "",
    font_size: 64,
    text_color: "#ffffff",
    active_color: "#16db93",
    future_color: "#d9fff2",
    future_opacity: 72,
    outline_color: "#081a15",
    outline_size: 4,
    shadow_size: 0,
    shadow_x: 0,
    shadow_y: 0,
    shadow_blur: 0,
    shadow_color: "#000000",
    shadow_opacity: 42,
    position: "middle",
    bold: true,
    italic: false,
    uppercase: true,
    max_words_per_caption: 5,
    max_chars_per_line: 18,
    max_duration: 2.3,
    gap_threshold: 0.28,
    padding_v: 24,
    box_width_pct: 62,
    anchor_x_pct: 50,
    anchor_y_pct: 72,
  },
};

function setStatus(_message) {}

function syncPositionPicker(value) {
  refs.positionInput.value = value;
  const label = value.charAt(0).toUpperCase() + value.slice(1);
  refs.positionTrigger.textContent = label;
}

function updateVideoExportHint() {
  if (!refs.videoExportPreset || !refs.videoExportHint || !state.project) {
    return;
  }

  const sourceWidth = state.project.video_width || 1080;
  const sourceHeight = state.project.video_height || 1920;
  const longEdge = Math.max(sourceWidth, sourceHeight);
  const preset = refs.videoExportPreset.value;

  if (preset === "source_max") {
    refs.videoExportHint.textContent = `Keeps the source resolution (${sourceWidth}x${sourceHeight}) and opens a save dialog so you can choose the MP4 file name and folder together.`;
    return;
  }

  const targetLongEdge = Number.parseInt(preset, 10);
  if (Number.isNaN(targetLongEdge) || longEdge <= targetLongEdge) {
    refs.videoExportHint.textContent = `Source is ${sourceWidth}x${sourceHeight}, so this preset will keep the original size and then ask where to save the MP4.`;
    return;
  }

  refs.videoExportHint.textContent = `Downscales the longest edge to ${targetLongEdge}px while preserving aspect ratio, then opens a save dialog for the final MP4.`;
}

function syncHexInputFromColorInput(colorInput, hexInput) {
  if (!colorInput || !hexInput) {
    return;
  }
  hexInput.value = String(colorInput.value || "").toUpperCase();
}

function syncAllHexInputs(skipInput = null) {
  refs.colorHexInputs.forEach((hexInput) => {
    if (hexInput === skipInput) {
      return;
    }
    const colorInput = document.getElementById(hexInput.dataset.colorTarget);
    syncHexInputFromColorInput(colorInput, hexInput);
  });
}

function syncAllColorSwatches() {
  document.querySelectorAll("#styleForm .color-field").forEach((field) => {
    const colorInput = field.querySelector('input[type="color"]');
    const swatch = field.querySelector(".cp-swatch");
    if (colorInput && swatch) {
      swatch.style.background = colorInput.value;
    }
  });
}

function populateFontOptions(fontFamilies) {
  if (!refs.fontFamilyMenu) {
    return;
  }

  const existing = new Set(
    Array.from(refs.fontFamilyMenu.querySelectorAll("[data-font-family]")).map((option) =>
      option.dataset.fontFamily.toLowerCase(),
    ),
  );

  fontFamilies
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right))
    .forEach((family) => {
      if (existing.has(family.toLowerCase())) {
        return;
      }
      const option = document.createElement("button");
      option.type = "button";
      option.className = "font-picker-option";
      option.dataset.fontFamily = family;
      option.textContent = family;
      refs.fontFamilyMenu.append(option);
    });

  bindFontPickerOptions();
}

function syncFontFamilySelect(value) {
  if (!refs.fontFamilyTrigger || !refs.fontFamilyMenu) {
    return;
  }

  const normalized = String(value || "").trim().toLowerCase();
  const options = Array.from(refs.fontFamilyMenu.querySelectorAll("[data-font-family]"));
  const match = options.find((option) => option.dataset.fontFamily.trim().toLowerCase() === normalized);
  refs.fontFamilyTrigger.textContent = match ? match.dataset.fontFamily : value || "Choose a font";
  options.forEach((option) => {
    option.classList.toggle("is-selected", option === match);
  });
}

function fontPickerOptions() {
  if (!refs.fontFamilyMenu) {
    return [];
  }
  return Array.from(refs.fontFamilyMenu.querySelectorAll("[data-font-family]"));
}

function toggleFontPicker(forceOpen) {
  if (!refs.fontFamilyMenu) {
    return;
  }

  const nextOpen = forceOpen ?? refs.fontFamilyMenu.hidden;
  refs.fontFamilyMenu.hidden = !nextOpen;
  if (nextOpen) {
    const selectedOption = fontPickerOptions().find((option) => option.classList.contains("is-selected"));
    selectedOption?.scrollIntoView({ block: "nearest" });
  }
}

function jumpFontPickerTo(prefix) {
  const normalized = String(prefix || "").trim().toLowerCase();
  if (!normalized) {
    return;
  }

  const options = fontPickerOptions();
  const match =
    options.find((option) => option.dataset.fontFamily.toLowerCase().startsWith(normalized)) ||
    options.find((option) => option.dataset.fontFamily.toLowerCase().includes(normalized));

  if (!match) {
    return;
  }

  match.scrollIntoView({ block: "nearest" });
  match.focus({ preventScroll: true });
}

function handleFontPickerTypeahead(event) {
  if (!refs.fontFamilyMenu || refs.fontFamilyMenu.hidden) {
    return false;
  }

  if (event.altKey || event.ctrlKey || event.metaKey) {
    return false;
  }

  if (event.key === "Escape") {
    toggleFontPicker(false);
    refs.fontFamilyTrigger?.focus();
    return true;
  }

  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const options = fontPickerOptions();
    const activeIndex = options.findIndex((option) => option === document.activeElement);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = clamp(activeIndex + direction, 0, options.length - 1);
    options[nextIndex]?.focus();
    options[nextIndex]?.scrollIntoView({ block: "nearest" });
    return true;
  }

  if (event.key === "Enter" && document.activeElement?.dataset?.fontFamily) {
    event.preventDefault();
    document.activeElement.click();
    return true;
  }

  if (event.key.length !== 1 || /\s/.test(event.key)) {
    return false;
  }

  event.preventDefault();
  state.fontPickerTypeBuffer = `${state.fontPickerTypeBuffer}${event.key.toLowerCase()}`;
  if (state.fontPickerTypeTimer) {
    window.clearTimeout(state.fontPickerTypeTimer);
  }
  state.fontPickerTypeTimer = window.setTimeout(() => {
    state.fontPickerTypeBuffer = "";
    state.fontPickerTypeTimer = null;
  }, 700);

  jumpFontPickerTo(state.fontPickerTypeBuffer);
  return true;
}

function bindFontPickerOptions() {
  if (!refs.fontFamilyMenu) {
    return;
  }

  refs.fontFamilyMenu.querySelectorAll("[data-font-family]").forEach((option) => {
    if (option.dataset.bound === "true") {
      return;
    }

    option.dataset.bound = "true";
    option.addEventListener("click", () => {
      const family = option.dataset.fontFamily;
      refs.fontFamilyInput.value = family;
      syncFontFamilySelect(family);
      toggleFontPicker(false);
      const variantMap = state.systemFontMap[family];
      const variantNames = variantMap ? Object.keys(variantMap) : [];
      if (variantNames.length > 0) {
        populateVariantOptions(variantNames);
        const hasRegular = variantNames.includes("Regular");
        refs.fontVariantInput.value = "";
        syncFontVariantSelect(hasRegular ? "Regular" : variantNames[0]);
      } else {
        if (refs.fontVariantMenu) refs.fontVariantMenu.innerHTML = "";
        refs.fontVariantInput.value = "";
        syncFontVariantSelect("");
      }
      const style = styleFromForm();
      applyPreviewStyle(style);
      renderCaptionOverlay();
      schedulePreviewLayoutRefresh(style);
      cancelPreviewFrameDebounce();
      void requestPreviewFrame(style);
    });
  });
}

function populateVariantOptions(variants) {
  if (!refs.fontVariantMenu) return;
  refs.fontVariantMenu.innerHTML = "";

  const sorted = [...variants].sort((a, b) => {
    if (a === "Regular") return -1;
    if (b === "Regular") return 1;
    return a.localeCompare(b);
  });

  sorted.forEach((variant) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "font-picker-option";
    option.dataset.fontVariant = variant;
    option.textContent = variant;
    refs.fontVariantMenu.append(option);
  });

  bindVariantPickerOptions();
}

function syncFontVariantSelect(value) {
  if (!refs.fontVariantTrigger || !refs.fontVariantMenu) return;

  const normalized = String(value || "").trim().toLowerCase();
  const options = Array.from(refs.fontVariantMenu.querySelectorAll("[data-font-variant]"));
  const match = options.find((option) => option.dataset.fontVariant.trim().toLowerCase() === normalized);
  refs.fontVariantTrigger.textContent = match ? match.dataset.fontVariant : value || "Regular";
  options.forEach((option) => {
    option.classList.toggle("is-selected", option === match);
  });
}

function toggleVariantPicker(forceOpen) {
  if (!refs.fontVariantMenu) return;
  const nextOpen = forceOpen ?? refs.fontVariantMenu.hidden;
  refs.fontVariantMenu.hidden = !nextOpen;
  if (nextOpen) {
    const selectedOption = Array.from(refs.fontVariantMenu.querySelectorAll("[data-font-variant]"))
      .find((o) => o.classList.contains("is-selected"));
    selectedOption?.scrollIntoView({ block: "nearest" });
  }
}

function bindVariantPickerOptions() {
  if (!refs.fontVariantMenu) return;

  refs.fontVariantMenu.querySelectorAll("[data-font-variant]").forEach((option) => {
    if (option.dataset.bound === "true") return;
    option.dataset.bound = "true";
    option.addEventListener("click", () => {
      const variant = option.dataset.fontVariant;
      refs.fontVariantInput.value = variant === "Regular" ? "" : variant;
      syncFontVariantSelect(variant);
      toggleVariantPicker(false);
      const style = styleFromForm();
      applyPreviewStyle(style);
      renderCaptionOverlay();
      schedulePreviewLayoutRefresh(style);
      // Cancel any pending debounce that captured a stale style
      // (from before the variant change), then send immediately.
      cancelPreviewFrameDebounce();
      void requestPreviewFrame(style);
    });
  });
}

function variantToCssProps(variant) {
  const lower = String(variant || "").toLowerCase();
  const isItalic = lower.includes("italic") || lower.includes("oblique");

  let weight = 400;
  if (lower.includes("thin") || lower.includes("hairline")) weight = 100;
  else if (lower.includes("extralight") || lower.includes("ultralight")) weight = 200;
  else if (lower.includes("light")) weight = 300;
  else if (lower.includes("medium")) weight = 500;
  else if (lower.includes("semibold") || lower.includes("demibold")) weight = 600;
  else if (lower.includes("extrabold") || lower.includes("ultrabold")) weight = 800;
  else if (lower.includes("black") || lower.includes("heavy")) weight = 900;
  else if (lower.includes("bold")) weight = 700;

  return { weight, italic: isItalic };
}

function exportPresetOptions() {
  if (!refs.videoExportPresetMenu) {
    return [];
  }
  return Array.from(refs.videoExportPresetMenu.querySelectorAll("[data-export-preset]"));
}

function syncVideoExportPreset(value) {
  if (!refs.videoExportPreset || !refs.videoExportPresetTrigger || !refs.videoExportPresetMenu) {
    return;
  }

  refs.videoExportPreset.value = value;
  const options = exportPresetOptions();
  const match = options.find((option) => option.dataset.exportPreset === value);
  refs.videoExportPresetTrigger.textContent = match ? match.textContent : "Choose export preset";
  options.forEach((option) => {
    option.classList.toggle("is-selected", option === match);
  });
}

function toggleVideoExportPresetPicker(forceOpen) {
  if (!refs.videoExportPresetMenu) {
    return;
  }

  const nextOpen = forceOpen ?? refs.videoExportPresetMenu.hidden;
  refs.videoExportPresetMenu.hidden = !nextOpen;
  if (nextOpen) {
    const selectedOption = exportPresetOptions().find((option) => option.classList.contains("is-selected"));
    selectedOption?.scrollIntoView({ block: "nearest" });
  }
}

function jumpVideoExportPresetTo(prefix) {
  const normalized = String(prefix || "").trim().toLowerCase();
  if (!normalized) {
    return;
  }

  const options = exportPresetOptions();
  const match =
    options.find((option) => option.textContent.toLowerCase().startsWith(normalized)) ||
    options.find((option) => option.textContent.toLowerCase().includes(normalized));

  if (!match) {
    return;
  }

  match.scrollIntoView({ block: "nearest" });
  match.focus({ preventScroll: true });
}

function handleVideoExportPresetTypeahead(event) {
  if (!refs.videoExportPresetMenu || refs.videoExportPresetMenu.hidden) {
    return false;
  }

  if (event.altKey || event.ctrlKey || event.metaKey) {
    return false;
  }

  if (event.key === "Escape") {
    toggleVideoExportPresetPicker(false);
    refs.videoExportPresetTrigger?.focus();
    return true;
  }

  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const options = exportPresetOptions();
    const activeIndex = options.findIndex((option) => option === document.activeElement);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = clamp(activeIndex + direction, 0, options.length - 1);
    options[nextIndex]?.focus();
    options[nextIndex]?.scrollIntoView({ block: "nearest" });
    return true;
  }

  if (event.key === "Enter" && document.activeElement?.dataset?.exportPreset) {
    event.preventDefault();
    document.activeElement.click();
    return true;
  }

  if (event.key.length !== 1 || /\s/.test(event.key)) {
    return false;
  }

  event.preventDefault();
  state.exportPresetTypeBuffer = `${state.exportPresetTypeBuffer}${event.key.toLowerCase()}`;
  if (state.exportPresetTypeTimer) {
    window.clearTimeout(state.exportPresetTypeTimer);
  }
  state.exportPresetTypeTimer = window.setTimeout(() => {
    state.exportPresetTypeBuffer = "";
    state.exportPresetTypeTimer = null;
  }, 700);

  jumpVideoExportPresetTo(state.exportPresetTypeBuffer);
  return true;
}

function bindVideoExportPresetOptions() {
  if (!refs.videoExportPresetMenu) {
    return;
  }

  refs.videoExportPresetMenu.querySelectorAll("[data-export-preset]").forEach((option) => {
    if (option.dataset.bound === "true") {
      return;
    }

    option.dataset.bound = "true";
    option.addEventListener("click", () => {
      syncVideoExportPreset(option.dataset.exportPreset);
      toggleVideoExportPresetPicker(false);
      updateVideoExportHint();
    });
  });
}

async function api(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const payload = await response.json();
      detail = payload.detail || JSON.stringify(payload);
    } catch (error) {
      detail = await response.text();
    }
    throw new Error(detail);
  }
  return response.json();
}

function currentCaptionChunks() {
  if (Array.isArray(state.previewChunks) && state.previewChunks.length) {
    return state.previewChunks;
  }
  return state.project?.caption_chunks || [];
}

function applyPreviewLayoutData(payload) {
  state.previewChunks = Array.isArray(payload?.caption_chunks) ? payload.caption_chunks : null;
  state.previewLayouts = payload?.layouts || null;
}

function clearPreviewLayoutData() {
  state.previewChunks = null;
  state.previewLayouts = null;
}

function projectSnapshot(project = state.project) {
  return project ? JSON.parse(JSON.stringify(project)) : null;
}

function setHistoryButtons() {
  if (refs.undoCaptionButton) refs.undoCaptionButton.disabled = !state.undoStack.length;
  if (refs.redoCaptionButton) refs.redoCaptionButton.disabled = !state.redoStack.length;
}

function resetCaptionHistory() {
  state.undoStack = [];
  state.redoStack = [];
  setHistoryButtons();
}

function pushCaptionHistory() {
  const snapshot = projectSnapshot();
  if (!snapshot) return;
  state.undoStack.push(snapshot);
  if (state.undoStack.length > 80) state.undoStack.shift();
  state.redoStack = [];
  setHistoryButtons();
}

async function persistCaptionPlanFromProject(project) {
  return api(`/api/projects/${project.id}/captions/plan`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ caption_chunks: project.caption_chunks || [] }),
  });
}

async function applyProjectUpdate(project, { refreshLayout = true } = {}) {
  const currentStyle = styleFromForm();
  state.project = project;
  state.project.caption_style = currentStyle;
  clearPreviewLayoutData();
  if (refreshLayout) {
    await refreshPreviewLayout(currentStyle, { render: false });
  }
  renderProjectMeta();
  renderProjects();
  renderTranscript();
  renderTimeline();
  renderCaptionOverlay();
  setHistoryButtons();
  schedulePreviewFrame(currentStyle);
}

async function restoreCaptionSnapshot(snapshot, redoTarget) {
  if (!snapshot || !state.project) return;
  const current = projectSnapshot();
  if (redoTarget === "undo") state.redoStack.push(current);
  else state.undoStack.push(current);
  const restored = await persistCaptionPlanFromProject(snapshot);
  await applyProjectUpdate(restored);
}

async function undoCaptionEdit() {
  const snapshot = state.undoStack.pop();
  if (!snapshot) return;
  setStatus("Undoing caption edit...");
  await restoreCaptionSnapshot(snapshot, "undo");
  setStatus("Undo complete");
}

async function redoCaptionEdit() {
  const snapshot = state.redoStack.pop();
  if (!snapshot) return;
  setStatus("Redoing caption edit...");
  await restoreCaptionSnapshot(snapshot, "redo");
  setStatus("Redo complete");
}

async function refreshPreviewLayout(style, { render = true } = {}) {
  if (!state.project) {
    return;
  }

  const token = ++state.layoutRequestToken;
  try {
    const payload = await api(`/api/projects/${state.project.id}/preview-layout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        caption_style: style,
      }),
    });
    if (token !== state.layoutRequestToken) {
      return;
    }
    applyPreviewLayoutData(payload);
    if (render) {
      renderProjectMeta();
      renderTimeline();
      renderCaptionOverlay();
    }
  } catch (error) {
    // Keep UI responsive with local fallback if preview layout endpoint fails.
    console.error(error);
  }
}

function schedulePreviewLayoutRefresh(style) {
  if (state.layoutDebounceTimer) {
    clearTimeout(state.layoutDebounceTimer);
  }
  state.layoutDebounceTimer = window.setTimeout(() => {
    state.layoutDebounceTimer = null;
    void refreshPreviewLayout(style, { render: true });
  }, 120);
}

// ---------------------------------------------------------------------------
// Server-rendered preview frame. The server draws it with the same Pillow
// renderer that draws the captions for the MP4 export.
// ---------------------------------------------------------------------------

async function requestPreviewFrame(style) {
  if (!state.project) return;
  const token = ++state.previewFrameToken;
  const time = refs.videoPlayer.currentTime || 0;
  try {
    const response = await fetch(
      `/api/projects/${state.project.id}/preview-frame`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          time,
          caption_style: style || null,
        }),
      },
    );
    if (!response.ok) return;
    const data = await response.json();
    if (!data.image) return;
    // Accept the response if this is still the latest token, OR if no
    // newer response has been displayed yet (prevents scheduled debounced
    // calls from rejecting user-initiated font changes).
    if (token < (state.previewFrameLastShown || 0)) return;
    refs.captionPreviewFrame.src = `data:image/png;base64,${data.image}`;
    refs.captionPreviewFrame.decode().then(() => {
      if (token < (state.previewFrameLastShown || 0)) return;
      state.previewFrameLastShown = token;
      refs.captionPreviewFrame.classList.add("active");
      refs.captionOverlay.classList.remove("drag-active");
      state.previewFrameActive = true;
    }).catch(() => {});
  } catch (error) {
    console.error("Preview frame request failed:", error);
  }
}

function hidePreviewFrame() {
  refs.captionPreviewFrame.classList.remove("active");
  state.previewFrameActive = false;
}

function schedulePreviewFrame(style, delayMs) {
  if (state.previewFrameDebounce) {
    clearTimeout(state.previewFrameDebounce);
  }
  const delay = delayMs !== undefined ? delayMs : (refs.videoPlayer.paused ? 100 : 150);
  state.previewFrameDebounce = window.setTimeout(() => {
    state.previewFrameDebounce = null;
    // Always read fresh style from the form instead of using the captured
    // closure value — the user may have changed font/variant since this
    // timeout was scheduled.
    void requestPreviewFrame(styleFromForm());
  }, delay);
}

function cancelPreviewFrameDebounce() {
  if (state.previewFrameDebounce) {
    clearTimeout(state.previewFrameDebounce);
    state.previewFrameDebounce = null;
  }
}

function formatTime(seconds) {
  const total = Math.max(0, seconds || 0);
  const mins = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  const tenths = Math.floor((total % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function normalizeHexColor(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return null;
  }

  const prefixed = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
  const shortMatch = prefixed.match(/^#([0-9a-fA-F]{3})$/);
  if (shortMatch) {
    const [red, green, blue] = shortMatch[1].split("");
    return `#${red}${red}${green}${green}${blue}${blue}`.toUpperCase();
  }

  const longMatch = prefixed.match(/^#([0-9a-fA-F]{6})$/);
  if (longMatch) {
    return `#${longMatch[1].toUpperCase()}`;
  }

  return null;
}

function hexToRgba(hexColor, opacityPct = 100) {
  const clean = String(hexColor || "#ffffff").replace("#", "");
  if (clean.length !== 6) {
    return `rgba(255, 255, 255, ${clamp(Number(opacityPct) / 100, 0, 1)})`;
  }

  const opacity = clamp(Number(opacityPct) / 100, 0, 1);
  const red = Number.parseInt(clean.slice(0, 2), 16);
  const green = Number.parseInt(clean.slice(2, 4), 16);
  const blue = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

function quotedFontFamily(family) {
  const unquoted = String(family || "").trim().replace(/^['"]|['"]$/g, "");
  if (!unquoted) {
    return null;
  }
  return /^[a-z0-9_-]+$/i.test(unquoted) ? unquoted : `"${unquoted.replace(/"/g, '\\"')}"`;
}

function previewFontCandidates(fontFamily, style = {}) {
  const raw = String(fontFamily || "").trim();
  if (!raw) {
    return ['"Trebuchet MS"', "sans-serif"];
  }

  const families = raw
    .split(",")
    .map((family) => family.trim())
    .filter(Boolean)
    .map((family) => family.replace(/^['"]|['"]$/g, ""));

  const primary = families[0];
  const variant = String(style.font_variant || "").trim();

  // When a variant is selected, use its full font name as the primary candidate.
  // This works because loadSystemFonts() injects @font-face rules with
  // src: local("fullName") for every variant, making them valid CSS families.
  if (variant && variant.toLowerCase() !== "regular") {
    const variantMap = state.systemFontMap[primary];
    const fullName = (variantMap && variantMap[variant]) || `${primary} ${variant}`;
    const candidates = [fullName, ...families, "sans-serif"];
    return Array.from(new Set(candidates.map(quotedFontFamily).filter(Boolean)));
  }

  const suffix =
    style.bold && style.italic
      ? " Bold Italic"
      : style.bold
        ? " Bold"
        : style.italic
          ? " Italic"
          : "";

  const candidates = [];
  if (primary && suffix) {
    candidates.push(`${primary}${suffix}`);
  }
  candidates.push(...families);
  candidates.push("sans-serif");

  return Array.from(new Set(candidates.map(quotedFontFamily).filter(Boolean)));
}

function buildFontFamilyValue(fontFamily, style = {}) {
  return previewFontCandidates(fontFamily, style).join(", ");
}

function positionToAnchorY(position) {
  if (position === "top") {
    return 18;
  }
  if (position === "middle") {
    return 50;
  }
  return 86;
}

function anchorYToPosition(anchorY) {
  if (anchorY <= 32) {
    return "top";
  }
  if (anchorY <= 66) {
    return "middle";
  }
  return "bottom";
}

function effectiveMaxChars(style) {
  const baseWidth = 78;
  return Math.max(10, Math.round(Number(style.max_chars_per_line) * (Math.max(Number(style.box_width_pct), 24) / baseWidth)));
}

function layoutCaptionLines(words, style) {
  const maxChars = effectiveMaxChars(style);
  const groups = [[]];
  let currentLength = 0;

  words.forEach((word, index) => {
    const token = style.uppercase ? word.text.toUpperCase() : word.text;
    const extra = groups.at(-1).length ? token.length + 1 : token.length;
    if (groups.at(-1).length && currentLength + extra > maxChars) {
      groups.push([index]);
      currentLength = token.length;
    } else {
      groups.at(-1).push(index);
      currentLength += extra;
    }
  });

  if (groups.length > 2) {
    let bestSplit = 1;
    let bestScore = null;
    const lengths = words.map((word) => (style.uppercase ? word.text.toUpperCase() : word.text).length);

    for (let split = 1; split < words.length; split += 1) {
      const first = lengths.slice(0, split).reduce((sum, length) => sum + length, 0) + Math.max(split - 1, 0);
      const secondCount = words.length - split;
      const second =
        lengths.slice(split).reduce((sum, length) => sum + length, 0) + Math.max(secondCount - 1, 0);
      const score = [Math.max(first, second), Math.abs(first - second)];
      if (
        !bestScore ||
        score[0] < bestScore[0] ||
        (score[0] === bestScore[0] && score[1] < bestScore[1])
      ) {
        bestScore = score;
        bestSplit = split;
      }
    }

    return [
      Array.from({ length: bestSplit }, (_, index) => index),
      Array.from({ length: words.length - bestSplit }, (_, index) => bestSplit + index),
    ];
  }

  return groups;
}

function buildPreviewDropShadow(
  shadowX,
  shadowY,
  shadowBlur,
  shadowColor,
  shadowOpacity = 1,
) {
  const offsetX = Number(shadowX) || 0;
  const offsetY = Number(shadowY) || 0;
  const blur = Math.max(Number(shadowBlur), 0);
  const layers = [];
  if (offsetX || offsetY || blur > 0) {
    const color = hexToRgba(shadowColor, Number(shadowOpacity) * 100);
    layers.push(`${offsetX}px ${offsetY}px ${blur}px ${color}`);
  }
  return layers.join(", ") || "none";
}

function activeWordMetrics(style, previewScale) {
  const scaledFontSize = Math.max(Number(style.font_size) * previewScale, 8);
  return {
    padX: Math.max(3, Math.round(scaledFontSize * 0.14)),
    padY: Math.max(1, Math.round(scaledFontSize * 0.07)),
    radius: Math.max(4, Math.round(scaledFontSize * 0.16)),
    wordGap: Math.max(4, Math.round(scaledFontSize * 0.08)),
    lineGap: Math.max(2, Math.round(scaledFontSize * 0.06)),
  };
}

function updateFutureOpacityLabel(value) {
  if (!refs.futureOpacityValue) {
    return;
  }
  refs.futureOpacityValue.textContent = `${Math.round(Number(value) || 0)}%`;
}

function updateShadowOpacityLabel(value) {
  if (!refs.shadowOpacityValue) {
    return;
  }
  refs.shadowOpacityValue.textContent = `${Math.round(Number(value) || 0)}%`;
}

function resolveShadowSettings(style) {
  const shadowX = Number(style.shadow_x ?? 0);
  const shadowY = Number(style.shadow_y ?? 0);
  const shadowBlur = Number(style.shadow_blur ?? 0);
  if (shadowX || shadowY || shadowBlur) {
    return {
      x: Math.max(shadowX, 0),
      y: Math.max(shadowY, 0),
      blur: Math.max(shadowBlur, 0),
      color: style.shadow_color || "#000000",
      opacity: clamp(Number(style.shadow_opacity ?? 42), 0, 100),
    };
  }

  const legacySize = Math.max(Number(style.shadow_size ?? 0), 0);
  return {
    x: 0,
    y: legacySize,
    blur: legacySize ? legacySize * 5 + 6 : 0,
    color: style.shadow_color || "#000000",
    opacity: clamp(Number(style.shadow_opacity ?? 42), 0, 100),
  };
}

// ---------------------------------------------------------------------------
// Import progress UI helpers
// ---------------------------------------------------------------------------

function showImportProgress(phase, label, pct) {
  refs.importProgress.hidden = false;
  refs.importProgress.dataset.phase = phase;
  refs.importProgressLabel.textContent = label;
  refs.importProgressPct.textContent = pct != null ? `${pct}%` : "";
  refs.importProgressFill.style.width = `${pct || 0}%`;
}

function hideImportProgress() {
  refs.importProgress.hidden = true;
  delete refs.importProgress.dataset.phase;
  refs.importProgressFill.style.width = "0%";
}

async function loadSystemFonts() {
  if (typeof window.queryLocalFonts !== "function") {
    setStatus("System font access is not supported in this browser");
    return;
  }

  try {
    setStatus("Loading system fonts...");
    const fonts = await window.queryLocalFonts();
    const familyMap = {};
    const fontFaceRules = [];
    for (const font of fonts) {
      if (!familyMap[font.family]) familyMap[font.family] = {};
      if (!familyMap[font.family][font.style]) {
        familyMap[font.family][font.style] = font.fullName;
        // Register each variant as its own CSS font-family via @font-face + local()
        const escaped = font.fullName.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
        const srcParts = [`local("${escaped}")`];
        if (font.postscriptName) {
          srcParts.push(`local("${font.postscriptName.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}")`);
        }
        fontFaceRules.push(
          `@font-face { font-family: "${escaped}"; src: ${srcParts.join(", ")}; }`,
        );
      }
    }
    // Inject @font-face rules so the browser can resolve each variant by full name
    let styleEl = document.getElementById("systemFontFaces");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "systemFontFaces";
      document.head.append(styleEl);
    }
    styleEl.textContent = fontFaceRules.join("\n");
    state.systemFontMap = familyMap;
    const families = Object.keys(familyMap).sort();
    populateFontOptions(families);
    const currentFamily = refs.fontFamilyInput.value;
    if (currentFamily && familyMap[currentFamily]) {
      populateVariantOptions(Object.keys(familyMap[currentFamily]));
      syncFontVariantSelect(refs.fontVariantInput.value || "Regular");
    }
    setStatus(`Loaded ${families.length} system font families`);
  } catch (error) {
    console.error(error);
    setStatus("System font access was denied");
  }
}

async function pickVideoSavePath() {
  const defaultName = `${state.project?.title || "captioned-video"}.mp4`;
  const defaultDir = state.project?.preferred_video_export_dir || "";
  const query = new URLSearchParams();
  if (defaultDir) {
    query.set("initial_dir", defaultDir);
  }
  if (defaultName) {
    query.set("initial_name", defaultName);
  }

  setStatus("Choose where to save the MP4...");
  const payload = await api(`/api/system/pick-save-video?${query.toString()}`);
  return payload.path || null;
}

function styleFromForm() {
  const formData = new FormData(refs.styleForm);
  return {
    font_family: formData.get("font_family"),
    font_variant: formData.get("font_variant") || "",
    font_size: Number(formData.get("font_size")),
    text_color: formData.get("text_color"),
    active_color: formData.get("active_color"),
    future_color: formData.get("future_color"),
    future_opacity: Number(formData.get("future_opacity")),
    outline_color: formData.get("outline_color"),
    outline_size: Number(formData.get("outline_size")),
    shadow_size: Number(formData.get("shadow_size")),
    shadow_x: Number(formData.get("shadow_x")),
    shadow_y: Number(formData.get("shadow_y")),
    shadow_blur: Number(formData.get("shadow_blur")),
    shadow_color: formData.get("shadow_color"),
    shadow_opacity: Number(formData.get("shadow_opacity")),
    position: formData.get("position"),
    bold: refs.styleForm.elements.bold.checked,
    italic: refs.styleForm.elements.italic.checked,
    uppercase: refs.styleForm.elements.uppercase.checked,
    max_words_per_caption: Number(formData.get("max_words_per_caption")),
    max_chars_per_line: Number(formData.get("max_chars_per_line")),
    max_duration: Number(formData.get("max_duration")),
    gap_threshold: Number(formData.get("gap_threshold")),
    padding_v: Number(formData.get("padding_v")),
    box_width_pct: Number(formData.get("box_width_pct")),
    anchor_x_pct: Number(formData.get("anchor_x_pct")),
    anchor_y_pct: Number(formData.get("anchor_y_pct")),
  };
}

function previewScaleFactor() {
  const { width: videoWidth, height: videoHeight } = currentVideoDimensions();
  const stageWidth = refs.videoStage.clientWidth || videoWidth;
  const stageHeight = refs.videoStage.clientHeight || videoHeight;
  const scaleX = stageWidth / Math.max(videoWidth, 1);
  const scaleY = stageHeight / Math.max(videoHeight, 1);
  return Math.max(0.01, Math.min(scaleX, scaleY));
}

function applyPreviewStyle(style) {
  const previewScale = previewScaleFactor();
  const metrics = activeWordMetrics(style, previewScale);
  document.documentElement.style.setProperty("--caption-font", buildFontFamilyValue(style.font_family, style));
  document.documentElement.style.setProperty("--caption-size", `${Math.max(style.font_size * previewScale, 8)}px`);
  document.documentElement.style.setProperty("--caption-color", style.text_color);
  document.documentElement.style.setProperty("--caption-active", style.active_color);
  document.documentElement.style.setProperty("--caption-future", style.future_color);
  document.documentElement.style.setProperty("--caption-outline", style.outline_color);
  document.documentElement.style.setProperty("--caption-outline-size", `${style.outline_size}px`);
  document.documentElement.style.setProperty("--caption-shadow-size", `${style.shadow_size}px`);
  document.documentElement.style.setProperty("--caption-width", `${style.box_width_pct}%`);
  document.documentElement.style.setProperty("--caption-left", `${style.anchor_x_pct}%`);
  document.documentElement.style.setProperty("--caption-top", `${style.anchor_y_pct}%`);
  document.documentElement.style.setProperty("--caption-word-gap", `${metrics.wordGap}px`);
  document.documentElement.style.setProperty("--caption-line-gap", `${metrics.lineGap}px`);
  document.documentElement.style.setProperty("--caption-active-pad-x", `${metrics.padX}px`);
  document.documentElement.style.setProperty("--caption-active-pad-y", `${metrics.padY}px`);
  document.documentElement.style.setProperty("--caption-active-radius", `${metrics.radius}px`);
  updateFutureOpacityLabel(style.future_opacity);
  updateShadowOpacityLabel(style.shadow_opacity);
}

function setExportProgress(stateName, message = "") {
  if (!refs.exportProgress || !refs.exportProgressLabel || !refs.burnVideoButton) {
    return;
  }

  if (stateName === "idle") {
    refs.exportProgress.hidden = true;
    refs.exportProgress.dataset.state = "idle";
    refs.exportProgressLabel.textContent = "";
    refs.burnVideoButton.disabled = false;
    refs.burnVideoButton.textContent = "Export MP4";
    return;
  }

  refs.exportProgress.hidden = false;
  refs.exportProgress.dataset.state = stateName;
  refs.exportProgressLabel.textContent = message;
  refs.burnVideoButton.disabled = stateName === "running";
  refs.burnVideoButton.textContent = stateName === "running" ? "Exporting MP4..." : "Export MP4";
}

function populateStyleForm(style) {
  if (!style) {
    return;
  }

  const normalizedStyle = {
    ...style,
    future_opacity: style.future_opacity ?? 100,
    shadow_x: style.shadow_x ?? 0,
    shadow_y: style.shadow_y ?? (style.shadow_size ?? 0),
    shadow_blur: style.shadow_blur ?? (style.shadow_size ? style.shadow_size * 5 + 6 : 0),
    shadow_color: style.shadow_color ?? "#000000",
    shadow_opacity: style.shadow_opacity ?? 42,
    anchor_y_pct: style.anchor_y_pct ?? positionToAnchorY(style.position),
    anchor_x_pct: style.anchor_x_pct ?? 50,
    box_width_pct: style.box_width_pct ?? 78,
  };

  Object.entries(normalizedStyle).forEach(([key, value]) => {
    const field = refs.styleForm.elements[key];
    if (!field) {
      return;
    }

    if (field.type === "checkbox") {
      field.checked = Boolean(value);
    } else {
      field.value = value;
    }
  });

  syncPositionPicker(anchorYToPosition(Number(normalizedStyle.anchor_y_pct)));
  syncFontFamilySelect(normalizedStyle.font_family);
  const variantMap = normalizedStyle.font_family && state.systemFontMap[normalizedStyle.font_family];
  if (variantMap) {
    populateVariantOptions(Object.keys(variantMap));
  }
  syncFontVariantSelect(normalizedStyle.font_variant || "");
  syncAllHexInputs();
  syncAllColorSwatches();
  applyPreviewStyle(normalizedStyle);
}

function renderProjects() {
  if (!state.projects.length) {
    refs.projectList.innerHTML = '<p class="muted">No projects yet.</p>';
    return;
  }

  refs.projectList.innerHTML = state.projects
    .map(
      (project) => `
        <button class="project-item ${state.project?.id === project.id ? "active" : ""}" data-project-id="${project.id}">
          <strong>${project.title}</strong>
          <span class="muted">${project.language.toUpperCase()} · ${formatTime(project.duration)}</span>
          <span class="muted">${new Date(project.updated_at).toLocaleString()}</span>
        </button>
      `
    )
    .join("");

  refs.projectList.querySelectorAll("[data-project-id]").forEach((button) => {
    button.addEventListener("click", async () => {
      await loadProject(button.dataset.projectId);
    });
  });
}

function renderDashboardState() {
  state.project = null;
  refs.videoPlayer.removeAttribute("src");
  refs.videoPlayer.load();
  refs.captionOverlay.innerHTML = "";
  refs.captionTimeline.innerHTML = "";
  hidePreviewFrame();
  renderProjectMeta();
  refs.transcriptContainer.classList.add("empty");
  refs.transcriptContainer.innerHTML =
    "<p>Select a project from the sidebar, or import a new video to get started.</p>";
  setStatus("Ready");
}

function renderProjectMeta() {
  if (!state.project) {
    refs.projectTitle.textContent = "No project loaded";
    refs.projectMeta.textContent = "Import a video to generate a transcript with word timings.";
    refs.heroMetrics.innerHTML = `
      <article class="metric-card">
        <span class="metric-label">Duration</span>
        <strong>00:00.0</strong>
      </article>
      <article class="metric-card">
        <span class="metric-label">Segments</span>
        <strong>0</strong>
      </article>
      <article class="metric-card">
        <span class="metric-label">Caption cues</span>
        <strong>0</strong>
      </article>
    `;
    refs.timelineMeta.textContent = "No caption chunks yet.";
    refs.timelineRange.textContent = "";
    return;
  }

  refs.projectTitle.textContent = state.project.title;
  const captionChunks = currentCaptionChunks();
  const wordCount = captionChunks.reduce((sum, chunk) => sum + chunk.words.length, 0);
  refs.projectMeta.textContent = `${state.project.language.toUpperCase()} transcript · ${captionChunks.length} cues · ${formatTime(state.project.duration)}`;
  refs.heroMetrics.innerHTML = `
    <article class="metric-card">
      <span class="metric-label">Duration</span>
      <strong>${formatTime(state.project.duration)}</strong>
    </article>
    <article class="metric-card">
      <span class="metric-label">Cues</span>
      <strong>${captionChunks.length}</strong>
    </article>
    <article class="metric-card">
      <span class="metric-label">Words / Cues</span>
      <strong>${wordCount} / ${captionChunks.length}</strong>
    </article>
  `;
  refs.timelineMeta.textContent = `Windowed cue view for ${captionChunks.length} caption chunks.`;
}

function applyStylePatch(patch, render = true) {
  Object.entries(patch).forEach(([key, value]) => {
    const field = refs.styleForm.elements[key];
    if (!field) {
      return;
    }

    if (field.type === "checkbox") {
      field.checked = Boolean(value);
    } else {
      field.value = value;
    }
  });

  if (patch.anchor_y_pct !== undefined && patch.position === undefined) {
    syncPositionPicker(anchorYToPosition(Number(patch.anchor_y_pct)));
  }

  if (patch.position !== undefined && patch.anchor_y_pct === undefined) {
    refs.styleForm.elements.anchor_y_pct.value = positionToAnchorY(patch.position);
  }

  if (patch.font_family !== undefined) {
    syncFontFamilySelect(patch.font_family);
    const patchVariantMap = state.systemFontMap[patch.font_family];
    if (patchVariantMap) {
      populateVariantOptions(Object.keys(patchVariantMap));
    }
  }

  if (patch.font_variant !== undefined) {
    syncFontVariantSelect(patch.font_variant);
  }

  const style = styleFromForm();
  syncAllHexInputs();
  applyPreviewStyle(style);
  if (render) {
    renderCaptionOverlay();
  }
  // Skip expensive server calls during drag — defer to pointerup
  if (!state.dragState) {
    schedulePreviewLayoutRefresh(style);
    schedulePreviewFrame(style);
  }
}

function currentVideoDimensions() {
  const width = refs.videoPlayer.videoWidth || state.project?.video_width || 1080;
  const height = refs.videoPlayer.videoHeight || state.project?.video_height || 1920;
  return { width, height };
}

function updateVideoStageSize() {
  const shell = refs.videoStage.parentElement;
  if (!shell) {
    return;
  }

  const { width: videoWidth, height: videoHeight } = currentVideoDimensions();
  const aspectRatio = videoWidth / Math.max(videoHeight, 1);
  const availableWidth = shell.clientWidth;
  const maxHeight = Math.min(window.innerHeight * 0.72, 860);
  let stageWidth = availableWidth;
  let stageHeight = stageWidth / aspectRatio;

  if (stageHeight > maxHeight) {
    stageHeight = maxHeight;
    stageWidth = stageHeight * aspectRatio;
  }

  refs.videoStage.style.width = `${Math.round(stageWidth)}px`;
  refs.videoStage.style.height = `${Math.round(stageHeight)}px`;
  applyPreviewStyle(styleFromForm());
  renderCaptionOverlay();
}

function seekTo(seconds) {
  refs.videoPlayer.currentTime = Math.max(0, seconds);
  refs.videoPlayer.play().catch(() => {});
  updatePlaybackUI();
}

function makeWordChip(word) {
  const button = document.createElement("button");
  button.className = "word-chip future-word";
  button.type = "button";
  button.textContent = word.text;
  button.dataset.start = String(word.start);
  button.dataset.end = String(word.end);
  button.addEventListener("click", () => seekTo(word.start));
  return button;
}

function chunkWordLines(chunk) {
  const counts = Array.isArray(chunk.line_word_counts) ? chunk.line_word_counts.map(Number) : [];
  if (!counts.length || counts.reduce((sum, count) => sum + count, 0) !== chunk.words.length || counts.length > 2) {
    return [chunk.words];
  }
  const groups = [];
  let cursor = 0;
  counts.forEach((count) => {
    groups.push(chunk.words.slice(cursor, cursor + count));
    cursor += count;
  });
  return groups;
}

function setEditing(segmentCard, editing) {
  segmentCard.classList.toggle("editing", editing);
}

async function saveSegment(segmentId, text) {
  if (!state.project) {
    return;
  }

  setStatus("Saving transcript...");
  const project = await api(`/api/projects/${state.project.id}/transcript`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      updates: [{ segment_id: segmentId, text }],
    }),
  });

  // Preserve current form style — don't reset to server-stored style
  const currentStyle = styleFromForm();
  state.project = project;
  state.project.caption_style = currentStyle;
  clearPreviewLayoutData();
  await refreshPreviewLayout(currentStyle, { render: false });
  renderProjectMeta();
  renderProjects();
  renderTranscript();
  renderTimeline();
  renderCaptionOverlay();
  setStatus("Transcript saved");
}

async function saveCaptionChunks(chunks, statusLabel = "Saving captions...") {
  if (!state.project) return;

  setStatus(statusLabel);
  const project = await api(`/api/projects/${state.project.id}/captions/plan`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ caption_chunks: chunks }),
  });
  await applyProjectUpdate(project);
  setStatus("Captions saved");
}

async function saveCueText(chunkId, text) {
  if (!state.project) return;

  pushCaptionHistory();
  setStatus("Saving caption cue...");
  try {
    const project = await api(`/api/projects/${state.project.id}/captions/${chunkId}/text`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    await applyProjectUpdate(project);
    setStatus("Caption cue saved");
  } catch (error) {
    state.undoStack.pop();
    setHistoryButtons();
    throw error;
  }
}

function renumberCaptionChunks(chunks) {
  return chunks.map((chunk, index) => ({
    ...chunk,
    id: chunk.id || `cap_${String(index).padStart(4, "0")}`,
  }));
}

async function mutateCaptionChunks(mutator, label = "Saving captions...") {
  if (!state.project) return;
  const nextProject = projectSnapshot();
  const chunks = JSON.parse(JSON.stringify(nextProject.caption_chunks || []));
  const changed = mutator(chunks);
  if (changed === false) return;

  nextProject.caption_chunks = renumberCaptionChunks(chunks.filter((chunk) => chunk.words?.length));
  pushCaptionHistory();
  try {
    await saveCaptionChunks(nextProject.caption_chunks, label);
  } catch (error) {
    state.undoStack.pop();
    setHistoryButtons();
    throw error;
  }
}

function normalizeLineCountsForChunk(chunk) {
  const count = chunk.words?.length || 0;
  const counts = Array.isArray(chunk.line_word_counts) ? chunk.line_word_counts.map(Number).filter(Boolean) : [];
  if (!counts.length || counts.reduce((sum, item) => sum + item, 0) !== count || counts.length > 2) {
    chunk.line_word_counts = count > 1 ? [Math.ceil(count / 2), Math.floor(count / 2)] : [count];
  }
}

async function moveRowBreak(chunkId, direction) {
  await mutateCaptionChunks((chunks) => {
    const chunk = chunks.find((item) => item.id === chunkId);
    if (!chunk || chunk.words.length < 2) return false;
    normalizeLineCountsForChunk(chunk);
    if (chunk.line_word_counts.length < 2) {
      chunk.line_word_counts = [chunk.words.length - 1, 1];
    }
    const first = Number(chunk.line_word_counts[0]);
    const second = Number(chunk.line_word_counts[1]);
    if (direction < 0 && first <= 1) return false;
    if (direction > 0 && second <= 1) return false;
    chunk.line_word_counts = [first + direction, second - direction];
    return true;
  }, "Saving row break...");
}

async function moveBoundaryWord(chunkId, direction) {
  await mutateCaptionChunks((chunks) => {
    const index = chunks.findIndex((item) => item.id === chunkId);
    if (index < 0) return false;
    const chunk = chunks[index];
    const target = chunks[index + direction];
    if (!target || !chunk.words.length) return false;
    const word = direction < 0 ? chunk.words.shift() : chunk.words.pop();
    if (!word) return false;
    if (direction < 0) target.words.push(word);
    else target.words.unshift(word);
    [chunk, target].forEach((item) => {
      item.line_word_counts = [];
      item.lines = [];
    });
    return true;
  }, "Moving word...");
}

async function reflowCue(chunkId) {
  await mutateCaptionChunks((chunks) => {
    const chunk = chunks.find((item) => item.id === chunkId);
    if (!chunk) return false;
    chunk.line_word_counts = [];
    chunk.lines = [];
    return true;
  }, "Reflowing cue...");
}

async function reflowAllCaptions() {
  if (!state.project) return;
  const ok = window.confirm("Auto Reflow All will rebuild caption grouping from the current transcript. You can undo it.");
  if (!ok) return;
  pushCaptionHistory();
  try {
    setStatus("Auto reflowing captions...");
    const project = await api(`/api/projects/${state.project.id}/captions/reflow`, { method: "POST" });
    await applyProjectUpdate(project);
    setStatus("Captions reflowed");
  } catch (error) {
    state.undoStack.pop();
    setHistoryButtons();
    throw error;
  }
}

function filterTranscript() {
  const query = refs.transcriptSearch.value.trim().toLowerCase();
  refs.transcriptContainer.querySelectorAll(".segment-card").forEach((card) => {
    const content = card.textContent.toLowerCase();
    card.style.display = !query || content.includes(query) ? "" : "none";
  });
}

function renderTranscript() {
  if (!state.project) {
    refs.transcriptContainer.className = "transcript-container empty";
    refs.transcriptContainer.innerHTML = "<p>Transcript cards will appear here after import.</p>";
    return;
  }

  refs.transcriptContainer.className = "transcript-container";
  refs.transcriptContainer.innerHTML = "";

  currentCaptionChunks().forEach((segment, chunkIndex) => {
    const card = document.createElement("article");
    card.className = "segment-card";
    card.dataset.segmentStart = String(segment.start);
    card.dataset.segmentEnd = String(segment.end);

    const header = document.createElement("div");
    header.className = "segment-header";
    header.innerHTML = `
      <div>
        <strong>${formatTime(segment.start)} - ${formatTime(segment.end)}</strong>
        <div class="muted">${segment.words.length} words · cue ${chunkIndex + 1}</div>
      </div>
    `;

    const actions = document.createElement("div");
    actions.className = "segment-actions";
    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "ghost";
    editButton.textContent = "Edit";

    const saveButton = document.createElement("button");
    saveButton.type = "button";
    saveButton.className = "secondary";
    saveButton.textContent = "Save";

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "ghost";
    cancelButton.textContent = "Cancel";

    const prevCueButton = document.createElement("button");
    prevCueButton.type = "button";
    prevCueButton.className = "ghost";
    prevCueButton.textContent = "First ←";

    const rowLeftButton = document.createElement("button");
    rowLeftButton.type = "button";
    rowLeftButton.className = "ghost";
    rowLeftButton.textContent = "Break ←";

    const rowRightButton = document.createElement("button");
    rowRightButton.type = "button";
    rowRightButton.className = "ghost";
    rowRightButton.textContent = "Break →";

    const nextCueButton = document.createElement("button");
    nextCueButton.type = "button";
    nextCueButton.className = "ghost";
    nextCueButton.textContent = "Last →";

    const reflowCueButton = document.createElement("button");
    reflowCueButton.type = "button";
    reflowCueButton.className = "ghost";
    reflowCueButton.textContent = "Reflow";

    actions.append(prevCueButton, rowLeftButton, rowRightButton, nextCueButton, reflowCueButton, editButton, saveButton, cancelButton);
    header.append(actions);

    const wordsView = document.createElement("div");
    wordsView.className = "segment-words";
    if (segment.words.length) {
      chunkWordLines(segment).forEach((lineWords) => {
        const line = document.createElement("div");
        line.className = "segment-word-line";
        lineWords.forEach((word) => line.append(makeWordChip(word)));
        wordsView.append(line);
      });
    } else {
      const emptyText = document.createElement("p");
      emptyText.className = "muted";
      emptyText.textContent = segment.text || "Empty segment";
      wordsView.append(emptyText);
    }

    const editor = document.createElement("div");
    editor.className = "segment-editor";
    const textarea = document.createElement("textarea");
    textarea.value = segment.lines?.length ? segment.lines.join("\n") : segment.text;
    editor.append(textarea);

    editButton.addEventListener("click", () => setEditing(card, true));
    cancelButton.addEventListener("click", () => {
      textarea.value = segment.lines?.length ? segment.lines.join("\n") : segment.text;
      setEditing(card, false);
    });
    saveButton.addEventListener("click", async () => {
      try {
        await saveCueText(segment.id, textarea.value);
      } catch (error) {
        alert(error.message);
        setStatus("Caption save failed");
      }
    });
    rowLeftButton.addEventListener("click", () => moveRowBreak(segment.id, -1).catch((error) => alert(error.message)));
    rowRightButton.addEventListener("click", () => moveRowBreak(segment.id, 1).catch((error) => alert(error.message)));
    prevCueButton.addEventListener("click", () => moveBoundaryWord(segment.id, -1).catch((error) => alert(error.message)));
    nextCueButton.addEventListener("click", () => moveBoundaryWord(segment.id, 1).catch((error) => alert(error.message)));
    reflowCueButton.addEventListener("click", () => reflowCue(segment.id).catch((error) => alert(error.message)));

    card.append(header, wordsView, editor);
    refs.transcriptContainer.append(card);
  });

  filterTranscript();
  updatePlaybackUI();
}

function renderTimeline() {
  const chunks = currentCaptionChunks();
  if (!state.project || !chunks.length) {
    refs.captionTimeline.innerHTML = '<p class="muted">Caption chunks will appear here after transcription.</p>';
    refs.timelineRange.textContent = "";
    refs.timelinePrevButton.disabled = true;
    refs.timelineFocusButton.disabled = true;
    refs.timelineNextButton.disabled = true;
    return;
  }

  const total = chunks.length;
  const maxStart = Math.max(total - state.timelineWindowSize, 0);
  const activeIndex = activeChunkIndex();
  let start = clamp(state.timelineWindowStart, 0, maxStart);

  if (state.timelineFollowCurrent && activeIndex >= 0) {
    start = clamp(activeIndex - Math.floor(state.timelineWindowSize / 2), 0, maxStart);
    state.timelineWindowStart = start;
  }

  const end = Math.min(start + state.timelineWindowSize, total);
  const visibleChunks = chunks.slice(start, end);
  refs.timelineRange.textContent = `${start + 1}-${end} of ${total}`;
  refs.timelinePrevButton.disabled = start <= 0;
  refs.timelineFocusButton.disabled = activeIndex < 0;
  refs.timelineFocusButton.classList.toggle("is-active", state.timelineFollowCurrent);
  refs.timelineNextButton.disabled = end >= total;
  refs.captionTimeline.innerHTML = "";
  visibleChunks.forEach((chunk, visibleIndex) => {
    const chunkIndex = start + visibleIndex;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "timeline-cue";
    if (chunkIndex === activeIndex) {
      button.classList.add("active");
    }
    button.dataset.index = String(chunkIndex);
    button.dataset.start = String(chunk.start);
    button.dataset.end = String(chunk.end);
    button.innerHTML = `
      <span class="timeline-cue-time">${formatTime(chunk.start)} - ${formatTime(chunk.end)}</span>
      <span class="timeline-cue-text">${chunk.text}</span>
    `;
    button.addEventListener("click", () => seekTo(chunk.start));
    refs.captionTimeline.append(button);
  });
}

function activeChunk() {
  const chunks = currentCaptionChunks();
  if (!state.project || !chunks.length) {
    return null;
  }

  const time = refs.videoPlayer.currentTime || 0;
  return chunks.find((chunk) => time >= chunk.start && time <= chunk.end) || null;
}

function activeChunkIndex() {
  const chunks = currentCaptionChunks();
  if (!state.project || !chunks.length) {
    return -1;
  }

  const time = refs.videoPlayer.currentTime || 0;
  return chunks.findIndex((chunk) => time >= chunk.start && time <= chunk.end);
}

function activeWordIndex(chunk) {
  if (!chunk) {
    return -1;
  }

  const time = refs.videoPlayer.currentTime || 0;
  for (let index = 0; index < chunk.words.length; index += 1) {
    const word = chunk.words[index];
    const nextWord = chunk.words[index + 1];
    const wordEnd = nextWord ? nextWord.start : chunk.end;
    if (time >= word.start && time <= wordEnd) {
      return index;
    }
  }

  return chunk.words.length - 1;
}

function startCaptionDrag(event) {
  if (!state.project) {
    return;
  }

  if (event.target.closest(".caption-editor-toolbar") || event.target.closest(".caption-resize-handle")) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();
  state.overlaySelected = true;
  const style = styleFromForm();
  const stageRect = refs.videoStage.getBoundingClientRect();
  const captionFrame = refs.captionOverlay.querySelector(".caption-frame");
  state.dragState = {
    startX: event.clientX,
    startY: event.clientY,
    anchorX: Number(style.anchor_x_pct),
    anchorY: Number(style.anchor_y_pct),
    stageRect,
    captionFrame,
    halfWidthPct: Number(style.box_width_pct) / 2,
    paddingPctY: (Number(style.padding_v) / Math.max(stageRect.height, 1)) * 100,
  };
  refs.captionPreviewFrame.classList.remove("active");
  refs.captionOverlay.classList.add("drag-active");
  state.previewFrameActive = false;
}

function startCaptionResize(event, side) {
  event.preventDefault();
  event.stopPropagation();
  const stageRect = refs.videoStage.getBoundingClientRect();
  const style = styleFromForm();
  const startX = event.clientX;
  const startWidthPct = Number(style.box_width_pct);
  const stageWidth = stageRect.width;
  const captionFrame = refs.captionOverlay.querySelector(".caption-frame");
  state.resizeState = { side, startX, startWidthPct, stageWidth, captionFrame };
  if (captionFrame) captionFrame.classList.add("is-resizing");
}

function makeToolbarButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "caption-editor-chip";
  button.textContent = label;
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    onClick();
  });
  return button;
}

function createCaptionToolbar(style) {
  const toolbar = document.createElement("div");
  toolbar.className = "caption-editor-toolbar";
  toolbar.append(
    makeToolbarButton("A-", () => applyStylePatch({ font_size: clamp(Number(style.font_size) - 4, 24, 120) })),
    makeToolbarButton("A+", () => applyStylePatch({ font_size: clamp(Number(style.font_size) + 4, 24, 120) })),
    makeToolbarButton("Narrow", () => applyStylePatch({ box_width_pct: clamp(Number(style.box_width_pct) - 4, 30, 96) })),
    makeToolbarButton("Wide", () => applyStylePatch({ box_width_pct: clamp(Number(style.box_width_pct) + 4, 30, 96) })),
    makeToolbarButton("Top", () => applyStylePatch({ position: "top", anchor_y_pct: positionToAnchorY("top") })),
    makeToolbarButton("Middle", () => applyStylePatch({ position: "middle", anchor_y_pct: positionToAnchorY("middle") })),
    makeToolbarButton("Bottom", () => applyStylePatch({ position: "bottom", anchor_y_pct: positionToAnchorY("bottom") })),
  );
  return toolbar;
}

function createAlignmentGuides() {
  const layer = document.createElement("div");
  layer.className = "alignment-guide-layer";
  const guideDefinitions = [
    { axis: "x", value: 50, orientation: "vertical" },
    { axis: "y", value: 18, orientation: "horizontal" },
    { axis: "y", value: 50, orientation: "horizontal" },
    { axis: "y", value: 86, orientation: "horizontal" },
  ];

  guideDefinitions.forEach((guide) => {
    const line = document.createElement("div");
    line.className = `alignment-guide ${guide.orientation}`;
    if (guide.orientation === "vertical") {
      line.style.left = `${guide.value}%`;
    } else {
      line.style.top = `${guide.value}%`;
    }
    if (state.snapGuides[guide.axis] === guide.value) {
      line.classList.add("active");
    }
    layer.append(line);
  });

  return layer;
}

function renderCaptionOverlay() {
  if (!state.project) {
    refs.captionOverlay.innerHTML = "";
    hidePreviewFrame();
    return;
  }

  const chunk = activeChunk();
  if (!chunk) {
    refs.captionOverlay.innerHTML = "";
    hidePreviewFrame();
    return;
  }

  const style = styleFromForm();
  const shadow = resolveShadowSettings(style);
  const previewScale = previewScaleFactor();
  const scaledOutlineSize = Math.max(Number(style.outline_size) * previewScale, 0);
  const scaledShadow = {
    x: shadow.x * previewScale,
    y: shadow.y * previewScale,
    blur: shadow.blur * previewScale,
  };
  const currentIndex = activeWordIndex(chunk);
  const lineGroups = layoutCaptionLines(chunk.words, style);
  const chunkLayout = state.previewLayouts?.[chunk.id];
  const hasPositionedLayout =
    chunkLayout &&
    Array.isArray(chunkLayout.words) &&
    chunkLayout.words.length === chunk.words.length;
  const { width: videoWidth, height: videoHeight } = currentVideoDimensions();
  const frame = document.createElement("div");
  frame.className = "caption-frame";
  if (state.overlaySelected) {
    frame.classList.add("is-selected");
  }
  if (state.dragState) {
    frame.classList.add("is-dragging");
  }
  const variant = String(style.font_variant || "").trim();
  const hasVariant = variant && variant.toLowerCase() !== "regular";
  if (hasVariant) {
    // @font-face local() already points to the exact variant file,
    // so use normal weight/style — the font IS the variant.
    frame.style.fontWeight = "normal";
    frame.style.fontStyle = "normal";
  } else {
    frame.style.fontWeight = style.bold ? "700" : "400";
    frame.style.fontStyle = style.italic ? "italic" : "normal";
  }
  frame.style.fontFamily = buildFontFamilyValue(style.font_family, style);
  frame.style.fontSynthesis = "none";
  frame.style.textTransform = style.uppercase ? "uppercase" : "none";
  frame.style.width = `${style.box_width_pct}%`;
  frame.style.left = `${style.anchor_x_pct}%`;
  frame.style.top = `${style.anchor_y_pct}%`;
  frame.style.color = style.text_color;
  frame.style.webkitTextStroke = "0 transparent";
  frame.style.textShadow = "none";
  frame.style.lineHeight = "1.03";
  frame.addEventListener("pointerdown", startCaptionDrag);
  frame.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!state.overlaySelected) {
      state.overlaySelected = true;
      renderCaptionOverlay();
    }
  });

  if (hasPositionedLayout) {
    const words = chunkLayout.words;
    const minLeft = Math.min(...words.map((word) => Number(word.left)));
    const minTop = Math.min(...words.map((word) => Number(word.top)));
    const maxRight = Math.max(...words.map((word) => Number(word.left) + Number(word.width)));
    const maxBottom = Math.max(...words.map((word) => Number(word.top) + Number(word.height)));
    const boxWidthVideo = Math.max(1, maxRight - minLeft);
    const boxHeightVideo = Math.max(1, maxBottom - minTop);
    const boxCenterXVideo = minLeft + boxWidthVideo / 2;
    const boxCenterYVideo = minTop + boxHeightVideo / 2;
    const metrics = chunkLayout.metrics || {};

    frame.style.width = `${boxWidthVideo * previewScale}px`;
    frame.style.height = `${boxHeightVideo * previewScale}px`;
    frame.style.left = `${(boxCenterXVideo / Math.max(videoWidth, 1)) * 100}%`;
    frame.style.top = `${(boxCenterYVideo / Math.max(videoHeight, 1)) * 100}%`;
    frame.style.padding = "0";
    frame.style.display = "block";
    frame.style.setProperty("--caption-active-pad-x", `${(Number(metrics.pad_x) || 0) * previewScale}px`);
    frame.style.setProperty("--caption-active-pad-y", `${(Number(metrics.pad_y) || 0) * previewScale}px`);
    frame.style.setProperty("--caption-active-radius", `${(Number(metrics.radius) || 0) * previewScale}px`);

    words.forEach((word) => {
      const wordIndex = Number(word.index);
      const wordSpan = document.createElement("span");
      wordSpan.className = "caption-word";
      wordSpan.style.position = "absolute";
      wordSpan.style.left = `${(Number(word.center_x) - minLeft) * previewScale}px`;
      wordSpan.style.top = `${(Number(word.center_y) - minTop) * previewScale}px`;
      wordSpan.style.transform = "translate(-50%, -50%)";
      wordSpan.style.webkitTextStroke = `${scaledOutlineSize}px ${style.outline_color}`;
      wordSpan.style.paintOrder = "stroke fill";
      wordSpan.style.textShadow = buildPreviewDropShadow(
        scaledShadow.x,
        scaledShadow.y,
        scaledShadow.blur,
        shadow.color,
        shadow.opacity / 100,
      );
      if (wordIndex === currentIndex) {
        wordSpan.classList.add("active");
        wordSpan.style.webkitTextStroke = "0 transparent";
        wordSpan.style.textShadow = "none";
      } else if (wordIndex > currentIndex) {
        wordSpan.classList.add("future");
        wordSpan.style.color = hexToRgba(style.future_color, style.future_opacity);
        wordSpan.style.webkitTextStroke = `${scaledOutlineSize}px ${hexToRgba(style.outline_color, style.future_opacity)}`;
        wordSpan.style.textShadow = buildPreviewDropShadow(
          scaledShadow.x,
          scaledShadow.y,
          scaledShadow.blur,
          shadow.color,
          (shadow.opacity / 100) * (Number(style.future_opacity) / 100),
        );
      }
      wordSpan.textContent = style.uppercase ? String(word.token || "").toUpperCase() : String(word.token || "");
      frame.append(wordSpan);
    });
  } else {
    lineGroups.forEach((group) => {
      const line = document.createElement("span");
      line.className = "caption-line";

      group.forEach((wordIndex) => {
        const word = chunk.words[wordIndex];
        const wordSpan = document.createElement("span");
        wordSpan.className = "caption-word";
        wordSpan.style.webkitTextStroke = `${scaledOutlineSize}px ${style.outline_color}`;
        wordSpan.style.paintOrder = "stroke fill";
        wordSpan.style.textShadow = buildPreviewDropShadow(
          scaledShadow.x,
          scaledShadow.y,
          scaledShadow.blur,
          shadow.color,
          shadow.opacity / 100,
        );
        if (wordIndex === currentIndex) {
          wordSpan.classList.add("active");
          wordSpan.style.webkitTextStroke = "0 transparent";
          wordSpan.style.textShadow = "none";
        } else if (wordIndex > currentIndex) {
          wordSpan.classList.add("future");
          wordSpan.style.color = hexToRgba(style.future_color, style.future_opacity);
          wordSpan.style.webkitTextStroke = `${scaledOutlineSize}px ${hexToRgba(style.outline_color, style.future_opacity)}`;
          wordSpan.style.textShadow = buildPreviewDropShadow(
            scaledShadow.x,
            scaledShadow.y,
            scaledShadow.blur,
            shadow.color,
            (shadow.opacity / 100) * (Number(style.future_opacity) / 100),
          );
        }
        wordSpan.textContent = style.uppercase ? word.text.toUpperCase() : word.text;
        line.append(wordSpan);
      });

      frame.append(line);
    });
  }

  if (state.overlaySelected) {
    frame.append(createCaptionToolbar(style));
    // Resize handles on left and right edges
    const leftHandle = document.createElement("div");
    leftHandle.className = "caption-resize-handle caption-resize-left";
    leftHandle.addEventListener("pointerdown", (e) => startCaptionResize(e, "left"));
    frame.append(leftHandle);

    const rightHandle = document.createElement("div");
    rightHandle.className = "caption-resize-handle caption-resize-right";
    rightHandle.addEventListener("pointerdown", (e) => startCaptionResize(e, "right"));
    frame.append(rightHandle);
  }

  const children = [];
  if (state.overlaySelected || state.dragState) {
    children.push(createAlignmentGuides());
  }
  children.push(frame);
  refs.captionOverlay.replaceChildren(...children);
}

function updatePlaybackUI() {
  const time = refs.videoPlayer.currentTime || 0;
  const activeIndex = activeChunkIndex();

  refs.transcriptContainer.querySelectorAll(".segment-card").forEach((card) => {
    const start = Number(card.dataset.segmentStart);
    const end = Number(card.dataset.segmentEnd);
    card.classList.toggle("active-segment", time >= start && time <= end);
  });

  refs.transcriptContainer.querySelectorAll(".word-chip").forEach((chip) => {
    const start = Number(chip.dataset.start);
    const end = Number(chip.dataset.end);
    chip.classList.remove("past-word", "active-word", "future-word");

    if (time > end) {
      chip.classList.add("past-word");
    } else if (time >= start && time <= end) {
      chip.classList.add("active-word");
    } else {
      chip.classList.add("future-word");
    }
  });

  refs.captionTimeline.querySelectorAll(".timeline-cue").forEach((cue) => {
    cue.classList.toggle("active", Number(cue.dataset.index) === activeIndex);
  });

  if (activeIndex !== state.lastTimelineActiveIndex) {
    state.lastTimelineActiveIndex = activeIndex;
    if (state.timelineFollowCurrent) {
      renderTimeline();
    }
  }

  renderCaptionOverlay();
  schedulePreviewFrame(styleFromForm());
}

function handlePointerMove(event) {
  if (state.resizeState) {
    const { side, startX, startWidthPct, stageWidth, captionFrame } = state.resizeState;
    const dx = event.clientX - startX;
    const dPct = (dx / stageWidth) * 100;
    const newWidth = clamp(Math.round(side === "right" ? startWidthPct + dPct * 2 : startWidthPct - dPct * 2), 30, 96);
    const input = refs.styleForm.elements.box_width_pct;
    if (input) input.value = newWidth;
    // Scale the frame from center — visually symmetric, works with both pixel and % layouts
    if (captionFrame) {
      const scaleFactor = newWidth / startWidthPct;
      captionFrame.style.transform = `translate(-50%, -50%) scaleX(${scaleFactor})`;
    }
    return;
  }
  if (!state.dragState) {
    return;
  }

  const { stageRect, startX, startY, anchorX, anchorY, captionFrame, halfWidthPct, paddingPctY } = state.dragState;
  const snapThreshold = 2;
  const snapAnchorsY = [18, 50, 86];

  let nextX = clamp(anchorX + ((event.clientX - startX) / stageRect.width) * 100, halfWidthPct, 100 - halfWidthPct);
  let nextY = clamp(anchorY + ((event.clientY - startY) / stageRect.height) * 100, paddingPctY, 100 - paddingPctY);

  state.snapGuides = { x: null, y: null };

  if (Math.abs(nextX - 50) <= snapThreshold) {
    nextX = 50;
    state.snapGuides.x = 50;
  }

  const snappedY = snapAnchorsY.find((v) => Math.abs(nextY - v) <= snapThreshold);
  if (snappedY !== undefined) {
    nextY = snappedY;
    state.snapGuides.y = snappedY;
  }

  // Store computed position for pointerup
  state.dragState.currentX = nextX;
  state.dragState.currentY = nextY;

  // Move caption via CSS transform — no DOM rebuild, GPU-accelerated
  if (captionFrame) {
    const offsetXpx = (nextX - anchorX) / 100 * stageRect.width;
    const offsetYpx = (nextY - anchorY) / 100 * stageRect.height;
    captionFrame.style.transform = `translate(-50%, -50%) translate(${offsetXpx}px, ${offsetYpx}px)`;
  }

  // Update snap guide visibility directly (no DOM rebuild)
  const guideLayer = refs.captionOverlay.querySelector(".alignment-guide-layer");
  if (guideLayer) {
    guideLayer.querySelectorAll(".alignment-guide").forEach((el) => {
      const isVertical = el.classList.contains("vertical");
      const guideValue = parseFloat(isVertical ? el.style.left : el.style.top);
      const isActive = isVertical
        ? state.snapGuides.x === guideValue
        : state.snapGuides.y === guideValue;
      el.classList.toggle("active", isActive);
    });
  }
}

function handlePointerUp() {
  if (state.resizeState) {
    const { captionFrame } = state.resizeState;
    if (captionFrame) {
      captionFrame.style.transform = "";
      captionFrame.classList.remove("is-resizing");
    }
    state.resizeState = null;
    const finalWidth = Number(refs.styleForm.elements.box_width_pct.value);
    applyStylePatch({ box_width_pct: finalWidth });
    return;
  }
  if (!state.dragState) {
    return;
  }

  const finalX = state.dragState.currentX ?? state.dragState.anchorX;
  const finalY = state.dragState.currentY ?? state.dragState.anchorY;
  state.dragState = null;
  state.snapGuides = { x: null, y: null };
  refs.captionOverlay.classList.remove("drag-active");

  // Apply final position, rebuild DOM, request server layout + frame
  applyStylePatch({
    anchor_x_pct: finalX.toFixed(1),
    anchor_y_pct: finalY.toFixed(1),
    position: anchorYToPosition(finalY),
  });
}

function renderExportLinks(payload) {
  const entries = Object.entries(payload);
  refs.exportLinks.classList.remove("muted");
  refs.exportLinks.innerHTML = entries
    .map(([key, value]) => {
      if (!value) {
        return "";
      }
      if (String(value).startsWith("/")) {
        return `<a href="${value}" target="_blank" rel="noreferrer">${key}</a>`;
      }
      return `<span class="export-path"><strong>${key}</strong>: ${value}</span>`;
    })
    .join("");
}

async function refreshProjects() {
  state.projects = await api("/api/projects");
  renderProjects();
}

async function loadProject(projectId) {
  setStatus("Loading project...");
  const project = await api(`/api/projects/${projectId}`);
  state.project = project;
  clearPreviewLayoutData();
  state.overlaySelected = false;
  state.dragState = null;
  state.timelineWindowStart = 0;
  state.timelineFollowCurrent = true;
  state.lastTimelineActiveIndex = -1;
  state.snapGuides = {
    x: null,
    y: null,
  };
  resetCaptionHistory();
  refs.videoPlayer.src = `/api/projects/${projectId}/video?ts=${Date.now()}`;
  refs.exportLinks.classList.add("muted");
  refs.exportLinks.textContent = "No exports yet.";
  setExportProgress("idle");
  populateStyleForm(project.caption_style);
  await refreshPreviewLayout(project.caption_style, { render: false });
  // Unhide grid BEFORE sizing so elements have real dimensions
  document.getElementById("workspaceGrid").hidden = false;
  document.querySelector(".workspace-header-right").hidden = false;
  updateVideoStageSize();
  renderProjects();
  renderProjectMeta();
  renderTranscript();
  renderTimeline();
  renderCaptionOverlay();
  updateVideoExportHint();
  schedulePreviewFrame(project.caption_style);
  setStatus("Project loaded");
}

async function uploadAndImport(file) {
  refs.importButton.disabled = true;
  refs.importButtonLabel.textContent = "Importing...";
  showImportProgress("uploading", "Uploading file...", 0);
  setStatus("Uploading...");

  try {
    // Use fetch with streaming reader for SSE progress
    const formData = new FormData();
    formData.append("video", file);

    const response = await fetch("/api/projects/import-file-stream", {
      method: "POST",
      body: formData,
    });
    if (!response.ok) {
      throw new Error("Upload failed.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let projectId = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        let event;
        try {
          event = JSON.parse(line.slice(6));
        } catch {
          continue;
        }

        if (event.phase === "uploading") {
          showImportProgress("uploading", "Upload complete", 100);
        } else if (event.phase === "extracting_audio") {
          showImportProgress("extracting", "Extracting audio...", null);
          setStatus("Extracting audio...");
        } else if (event.phase === "probing") {
          showImportProgress("extracting", "Analyzing media...", null);
        } else if (event.phase === "transcribing") {
          const pct = event.progress || 0;
          const segs = event.segments || 0;
          showImportProgress("transcribing", `Transcribing... (${segs} segments)`, pct);
          setStatus(`Transcribing... ${pct}%`);
        } else if (event.phase === "complete") {
          projectId = event.project_id;
          showImportProgress("complete", "Done!", 100);
          setStatus("Import complete");
        } else if (event.phase === "error") {
          throw new Error(event.detail || "Import failed.");
        }
      }
    }

    if (!projectId) {
      throw new Error("Import completed but no project was created.");
    }

    refs.videoFileInput.value = "";
    await refreshProjects();
    await loadProject(projectId);

    setTimeout(hideImportProgress, 2000);
  } catch (error) {
    showImportProgress("error", error.message, 0);
    setStatus("Import failed");
  } finally {
    refs.importButton.disabled = false;
    refs.importButtonLabel.textContent = "Upload and Import";
  }
}

function handleFileSelected() {
  const file = refs.videoFileInput.files?.[0];
  if (file) {
    uploadAndImport(file);
  }
}

async function saveStyle() {
  if (!state.project) {
    return;
  }

  try {
    setStatus("Saving style...");
    const project = await api(`/api/projects/${state.project.id}/style`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        caption_style: styleFromForm(),
      }),
    });
    state.project = project;
    clearPreviewLayoutData();
    await refreshPreviewLayout(project.caption_style, { render: false });
    renderProjectMeta();
    renderTranscript();
    renderTimeline();
    renderCaptionOverlay();
    setStatus("Style saved");
  } catch (error) {
    setStatus("Style failed");
    alert(error.message);
  }
}

// ---------------------------------------------------------------------------
// Global style presets
// ---------------------------------------------------------------------------

async function loadPresetList() {
  try {
    const presets = await api("/api/styles");
    state.globalPresets = presets;
    renderPresetMenu();
  } catch (error) {
    console.error("Failed to load presets:", error);
  }
}

function renderPresetMenu() {
  const presets = state.globalPresets || {};
  const names = Object.keys(presets);
  refs.presetMenu.innerHTML = "";

  if (!names.length) {
    refs.presetTrigger.textContent = "No presets saved";
    return;
  }

  refs.presetTrigger.textContent = `Presets (${names.length})`;

  names.forEach((name) => {
    const row = document.createElement("div");
    row.className = "preset-option-row";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "font-picker-option preset-load-btn";
    btn.textContent = name;
    btn.addEventListener("click", () => {
      applyGlobalPreset(name);
      refs.presetMenu.hidden = true;
    });

    const del = document.createElement("button");
    del.type = "button";
    del.className = "ghost preset-delete-btn";
    del.textContent = "\u00d7";
    del.title = "Delete preset";
    del.addEventListener("click", async (e) => {
      e.stopPropagation();
      await deletePreset(name);
    });

    row.append(btn, del);
    refs.presetMenu.append(row);
  });
}

function applyGlobalPreset(name) {
  const presets = state.globalPresets || {};
  const style = presets[name];
  if (!style) return;

  populateStyleForm(style);
  const current = styleFromForm();
  applyPreviewStyle(current);
  renderCaptionOverlay();
  schedulePreviewLayoutRefresh(current);
  schedulePreviewFrame(current);
}

async function savePreset() {
  const name = prompt("Preset name:");
  if (!name || !name.trim()) return;

  try {
    const style = styleFromForm();
    const presets = await api("/api/styles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), caption_style: style }),
    });
    state.globalPresets = presets;
    renderPresetMenu();
  } catch (error) {
    alert("Failed to save preset: " + error.message);
  }
}

async function deletePreset(name) {
  try {
    const presets = await api(`/api/styles/${encodeURIComponent(name)}`, {
      method: "DELETE",
    });
    state.globalPresets = presets;
    renderPresetMenu();
  } catch (error) {
    alert("Failed to delete preset: " + error.message);
  }
}

async function exportCaptions() {
  if (!state.project) {
    return;
  }

  try {
    setStatus("Exporting captions...");
    const payload = await api(`/api/projects/${state.project.id}/exports/captions`, {
      method: "POST",
    });
    renderExportLinks(payload);
    setStatus("Captions exported");
  } catch (error) {
    setStatus("Export failed");
    alert(error.message);
  }
}

async function exportText() {
  if (!state.project) {
    return;
  }

  try {
    const response = await fetch(`/api/projects/${state.project.id}/exports/text`);
    if (!response.ok) {
      throw new Error("Failed to export text");
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${state.project.title || "transcript"}.txt`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (error) {
    alert(error.message);
  }
}

async function burnVideo() {
  if (!state.project) {
    return;
  }

  try {
    const savePath = await pickVideoSavePath();
    if (!savePath) {
      setStatus("MP4 export canceled");
      setExportProgress("idle");
      return;
    }

    setStatus("Burning captions...");
    setExportProgress("running", "Burning captions into the final MP4...");
    const payload = await api(`/api/projects/${state.project.id}/exports/video`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        preset: refs.videoExportPreset.value,
        output_path: savePath,
        caption_style: styleFromForm(),
      }),
    });
    renderExportLinks(payload);
    setStatus("Burned video ready");
    setExportProgress("success", "MP4 export finished.");
  } catch (error) {
    setStatus("Burn failed");
    setExportProgress("error", "MP4 export failed.");
    alert(error.message);
  }
}

function shiftTimelineWindow(direction) {
  if (!state.project?.caption_chunks?.length) {
    return;
  }

  const maxStart = Math.max(state.project.caption_chunks.length - state.timelineWindowSize, 0);
  state.timelineFollowCurrent = false;
  state.timelineWindowStart = clamp(
    state.timelineWindowStart + direction * state.timelineWindowSize,
    0,
    maxStart,
  );
  renderTimeline();
  updatePlaybackUI();
}

function focusTimelineOnCurrent() {
  state.timelineFollowCurrent = true;
  renderTimeline();
  updatePlaybackUI();
}

function isTypingTarget(target) {
  if (!target) {
    return false;
  }

  if (target.closest("textarea")) {
    return true;
  }

  if (target.closest('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"])')) {
    return true;
  }

  if (target.closest("select")) {
    return true;
  }

  return Boolean(target.closest('[contenteditable="true"]'));
}

function toggleVideoPlayback() {
  if (!state.project || !refs.videoPlayer.src) {
    return;
  }

  if (refs.videoPlayer.paused) {
    void refs.videoPlayer.play();
    return;
  }

  refs.videoPlayer.pause();
}

function applyDebugSeek() {
  const debugTime = Number(debugParams.get("debug_time"));
  if (!Number.isFinite(debugTime) || debugTime < 0 || !refs.videoPlayer.src) {
    return;
  }

  const seekVideo = () => {
    refs.videoPlayer.pause();
    refs.videoPlayer.currentTime = debugTime;
    updatePlaybackUI();
  };

  if (refs.videoPlayer.readyState >= 1) {
    seekVideo();
    return;
  }

  refs.videoPlayer.addEventListener("loadedmetadata", seekVideo, { once: true });
}

// ── Custom Color Picker ──

const ColorPicker = (() => {
  let activePopover = null;
  let activeContext = null;
  let cachedSwatches = [];

  function loadSwatches() {
    return cachedSwatches;
  }

  function saveSwatches(swatches) {
    cachedSwatches = swatches;
    // Fire-and-forget sync to server
    fetch("/api/colors", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ colors: swatches }),
    }).catch(() => {});
  }

  async function fetchSwatchesFromServer() {
    try {
      const resp = await fetch("/api/colors");
      if (resp.ok) {
        cachedSwatches = await resp.json();
      }
    } catch {
      // Keep cached (empty) on failure
    }
  }

  // Color conversion helpers
  function hsvToRgb(h, s, v) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(1, s));
    v = Math.max(0, Math.min(1, v));
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r, g, b;
    if (h < 60) { r = c; g = x; b = 0; }
    else if (h < 120) { r = x; g = c; b = 0; }
    else if (h < 180) { r = 0; g = c; b = x; }
    else if (h < 240) { r = 0; g = x; b = c; }
    else if (h < 300) { r = x; g = 0; b = c; }
    else { r = c; g = 0; b = x; }
    return [
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255),
    ];
  }

  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = 60 * (((g - b) / d) % 6);
      else if (max === g) h = 60 * ((b - r) / d + 2);
      else h = 60 * ((r - g) / d + 4);
    }
    if (h < 0) h += 360;
    const s = max === 0 ? 0 : d / max;
    return [h, s, max];
  }

  function hexToRgbArr(hex) {
    const clean = hex.replace("#", "");
    let full = clean;
    if (clean.length === 3) {
      full = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
    }
    return [
      parseInt(full.substring(0, 2), 16) || 0,
      parseInt(full.substring(2, 4), 16) || 0,
      parseInt(full.substring(4, 6), 16) || 0,
    ];
  }

  function rgbToHex(r, g, b) {
    const toHex = (n) => n.toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
  }

  function hexToHsv(hex) {
    const [r, g, b] = hexToRgbArr(hex);
    return rgbToHsv(r, g, b);
  }

  function hsvToHex(h, s, v) {
    const [r, g, b] = hsvToRgb(h, s, v);
    return rgbToHex(r, g, b);
  }

  // Close any open popover
  function closePopover() {
    if (activePopover) {
      activePopover.remove();
      activePopover = null;
    }
    if (activeContext) {
      activeContext = null;
    }
  }

  // Position popover near the swatch element
  function positionPopover(popover, anchor) {
    const rect = anchor.getBoundingClientRect();
    const popW = 220;
    const popH = 280;
    let top = rect.bottom + 4;
    let left = rect.left;

    // If it would go off the right edge, shift left
    if (left + popW > window.innerWidth - 8) {
      left = window.innerWidth - popW - 8;
    }
    // If it would go off the bottom, show above instead
    if (top + popH > window.innerHeight - 8) {
      top = rect.top - popH - 4;
    }
    // Clamp to viewport
    left = Math.max(8, left);
    top = Math.max(8, top);

    popover.style.top = `${top}px`;
    popover.style.left = `${left}px`;
  }

  // Build the popover DOM
  function createPopover(ctx) {
    const pop = document.createElement("div");
    pop.className = "cp-popover";

    // Saturation/brightness area
    const satArea = document.createElement("div");
    satArea.className = "cp-sat-area";

    const satWhite = document.createElement("div");
    satWhite.className = "cp-sat-white";

    const satBlack = document.createElement("div");
    satBlack.className = "cp-sat-black";

    const satThumb = document.createElement("div");
    satThumb.className = "cp-sat-thumb";

    satArea.appendChild(satWhite);
    satArea.appendChild(satBlack);
    satArea.appendChild(satThumb);

    // Hue bar
    const hueBar = document.createElement("div");
    hueBar.className = "cp-hue-bar";

    const hueThumb = document.createElement("div");
    hueThumb.className = "cp-hue-thumb";

    hueBar.appendChild(hueThumb);

    // Hex input row
    const hexRow = document.createElement("div");
    hexRow.className = "cp-hex-row";

    const hexLabel = document.createElement("span");
    hexLabel.className = "cp-hex-label";
    hexLabel.textContent = "HEX";

    const hexInput = document.createElement("input");
    hexInput.type = "text";
    hexInput.className = "cp-hex-input";
    hexInput.maxLength = 7;
    hexInput.spellcheck = false;
    hexInput.autocomplete = "off";

    hexRow.appendChild(hexLabel);
    hexRow.appendChild(hexInput);

    // Swatches row
    const swatchesRow = document.createElement("div");
    swatchesRow.className = "cp-swatches-row";

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "cp-add-swatch";
    addBtn.textContent = "+";
    addBtn.title = "Save current color";

    pop.appendChild(satArea);
    pop.appendChild(hueBar);
    pop.appendChild(hexRow);
    pop.appendChild(swatchesRow);

    // Internal state for this popover
    const ps = {
      h: 0, s: 0, v: 1,
      satArea, satThumb, hueBar, hueThumb,
      hexInput, swatchesRow, addBtn, pop,
      draggingSat: false, draggingHue: false,
    };

    // Set initial color from context
    const [h, s, v] = hexToHsv(ctx.colorInput.value || "#ffffff");
    ps.h = h; ps.s = s; ps.v = v;

    function updateUI() {
      // Update sat area background hue
      const pureHue = hsvToHex(ps.h, 1, 1);
      satArea.style.background = pureHue;

      // Position sat thumb
      const satPctX = ps.s * 100;
      const satPctY = (1 - ps.v) * 100;
      satThumb.style.left = `${satPctX}%`;
      satThumb.style.top = `${satPctY}%`;

      // Position hue thumb
      const huePct = (ps.h / 360) * 100;
      hueThumb.style.left = `${huePct}%`;

      // Update hex
      const hex = hsvToHex(ps.h, ps.s, ps.v);
      hexInput.value = hex;

      // Update the actual form inputs
      ctx.colorInput.value = hex.toLowerCase();
      ctx.hexInput.value = hex;
      ctx.swatch.style.background = hex;

      // Dispatch input event on the color input so the style form reacts
      ctx.colorInput.dispatchEvent(new Event("input", { bubbles: true }));
    }

    // Saturation area interaction
    function handleSatMove(e) {
      const rect = satArea.getBoundingClientRect();
      const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
      const y = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
      ps.s = x / rect.width;
      ps.v = 1 - y / rect.height;
      updateUI();
    }

    satArea.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      ps.draggingSat = true;
      satArea.setPointerCapture(e.pointerId);
      handleSatMove(e);
    });

    satArea.addEventListener("pointermove", (e) => {
      if (!ps.draggingSat) return;
      handleSatMove(e);
    });

    satArea.addEventListener("pointerup", (e) => {
      ps.draggingSat = false;
      satArea.releasePointerCapture(e.pointerId);
    });

    // Hue bar interaction
    function handleHueMove(e) {
      const rect = hueBar.getBoundingClientRect();
      const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
      ps.h = (x / rect.width) * 360;
      updateUI();
    }

    hueBar.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopPropagation();
      ps.draggingHue = true;
      hueBar.setPointerCapture(e.pointerId);
      handleHueMove(e);
    });

    hueBar.addEventListener("pointermove", (e) => {
      if (!ps.draggingHue) return;
      handleHueMove(e);
    });

    hueBar.addEventListener("pointerup", (e) => {
      ps.draggingHue = false;
      hueBar.releasePointerCapture(e.pointerId);
    });

    // Hex input
    hexInput.addEventListener("input", () => {
      const normalized = normalizeHexColor(hexInput.value);
      if (!normalized) return;
      const [nh, ns, nv] = hexToHsv(normalized);
      ps.h = nh; ps.s = ns; ps.v = nv;
      // Update UI without re-dispatching hex (avoid loop)
      const pureHue = hsvToHex(ps.h, 1, 1);
      satArea.style.background = pureHue;
      satThumb.style.left = `${ps.s * 100}%`;
      satThumb.style.top = `${(1 - ps.v) * 100}%`;
      hueThumb.style.left = `${(ps.h / 360) * 100}%`;
      ctx.colorInput.value = normalized.toLowerCase();
      ctx.hexInput.value = normalized;
      ctx.swatch.style.background = normalized;
      ctx.colorInput.dispatchEvent(new Event("input", { bubbles: true }));
    });

    hexInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        closePopover();
      }
      // Stop propagation so spacebar doesn't toggle video playback
      e.stopPropagation();
    });

    // Prevent typing in hex input from bubbling to global handlers
    hexInput.addEventListener("keyup", (e) => e.stopPropagation());

    // Render saved swatches
    function renderSwatches() {
      swatchesRow.innerHTML = "";
      const saved = loadSwatches();
      saved.forEach((color, idx) => {
        const sw = document.createElement("button");
        sw.type = "button";
        sw.className = "cp-saved-swatch";
        sw.style.background = color;
        sw.title = color;
        sw.addEventListener("click", (e) => {
          e.stopPropagation();
          const [ch, cs, cv] = hexToHsv(color);
          ps.h = ch; ps.s = cs; ps.v = cv;
          updateUI();
        });
        sw.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const updated = loadSwatches().filter((_, i) => i !== idx);
          saveSwatches(updated);
          renderSwatches();
        });
        swatchesRow.appendChild(sw);
      });
      swatchesRow.appendChild(addBtn);
    }

    addBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const hex = hsvToHex(ps.h, ps.s, ps.v);
      const saved = loadSwatches();
      // Don't duplicate
      if (!saved.includes(hex)) {
        saved.push(hex);
        saveSwatches(saved);
      }
      renderSwatches();
    });

    renderSwatches();
    updateUI();

    return pop;
  }

  // Initialize a single color field
  function initColorField(colorField) {
    const colorInput = colorField.querySelector('input[type="color"]');
    const hexInput = colorField.querySelector(".color-hex-input");
    if (!colorInput || !hexInput) return;

    // Hide the native color input and prevent label clicks from opening it
    colorInput.classList.add("cp-hidden");
    colorInput.addEventListener("click", (e) => e.preventDefault());
    colorInput.addEventListener("focus", () => colorInput.blur());

    // Create the swatch button
    const swatch = document.createElement("div");
    swatch.className = "cp-swatch";
    swatch.tabIndex = 0;
    swatch.style.background = colorInput.value || "#ffffff";
    swatch.setAttribute("role", "button");
    swatch.setAttribute("aria-label", "Pick color");

    // Insert the swatch where the color input was visually
    colorField.insertBefore(swatch, colorInput);

    // Keep swatch color in sync when color input changes externally
    const observer = new MutationObserver(() => {
      swatch.style.background = colorInput.value;
    });
    observer.observe(colorInput, { attributes: true, attributeFilter: ["value"] });

    // Also listen for input events (e.g., from populateStyleForm)
    colorInput.addEventListener("input", () => {
      swatch.style.background = colorInput.value;
    });

    // Open popover on swatch click
    swatch.addEventListener("click", (e) => {
      e.stopPropagation();

      // If clicking the same swatch that's already open, toggle off
      if (activeContext && activeContext.swatch === swatch) {
        closePopover();
        return;
      }

      closePopover();

      const ctx = { colorInput, hexInput, swatch };
      activeContext = ctx;
      const pop = createPopover(ctx);
      document.body.appendChild(pop);
      activePopover = pop;
      positionPopover(pop, swatch);
    });

    // Keyboard support
    swatch.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        swatch.click();
      }
    });
  }

  // Global click-outside handler
  function handleGlobalClick(e) {
    if (!activePopover) return;
    if (activePopover.contains(e.target)) return;
    if (activeContext && activeContext.swatch.contains(e.target)) return;
    closePopover();
  }

  // Initialize all color fields
  function init() {
    const styleForm = document.querySelector("#styleForm");
    if (!styleForm) return;

    const fields = styleForm.querySelectorAll(".color-field");
    fields.forEach((field) => initColorField(field));

    document.addEventListener("pointerdown", handleGlobalClick);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activePopover) {
        closePopover();
      }
    });
  }

  return { init, closePopover, fetchSwatchesFromServer };
})();

async function boot() {
  refs.importButton.addEventListener("click", () => refs.videoFileInput.click());
  refs.videoFileInput.addEventListener("change", handleFileSelected);
  refs.saveStyleButton.addEventListener("click", saveStyle);
  refs.savePresetButton.addEventListener("click", savePreset);
  refs.presetTrigger.addEventListener("click", () => {
    refs.presetMenu.hidden = !refs.presetMenu.hidden;
  });
  refs.loadFontsButton.addEventListener("click", loadSystemFonts);
  refs.exportTextButton.addEventListener("click", exportText);
  refs.burnVideoButton.addEventListener("click", burnVideo);
  refs.timelinePrevButton.addEventListener("click", () => shiftTimelineWindow(-1));
  refs.timelineFocusButton.addEventListener("click", focusTimelineOnCurrent);
  refs.timelineNextButton.addEventListener("click", () => shiftTimelineWindow(1));
  refs.refreshProjectsButton.addEventListener("click", refreshProjects);
  refs.undoCaptionButton.addEventListener("click", () => undoCaptionEdit().catch((error) => alert(error.message)));
  refs.redoCaptionButton.addEventListener("click", () => redoCaptionEdit().catch((error) => alert(error.message)));
  refs.reflowAllButton.addEventListener("click", () => reflowAllCaptions().catch((error) => alert(error.message)));
  refs.jumpCurrentButton.addEventListener("click", () => {
    const activeCard = refs.transcriptContainer.querySelector(".segment-card.active-segment");
    if (activeCard) {
      activeCard.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });
  refs.transcriptSearch.addEventListener("input", filterTranscript);
  refs.videoPlayer.addEventListener("loadedmetadata", updateVideoStageSize);
  refs.videoPlayer.addEventListener("timeupdate", updatePlaybackUI);
  refs.videoPlayer.addEventListener("seeked", () => {
    updatePlaybackUI();
    schedulePreviewFrame(styleFromForm(), 50);
  });
  refs.videoPlayer.addEventListener("pause", () => {
    schedulePreviewFrame(styleFromForm(), 50);
  });
  refs.positionTrigger.addEventListener("click", () => {
    refs.positionMenu.hidden = !refs.positionMenu.hidden;
  });
  refs.positionMenu.addEventListener("click", (e) => {
    const option = e.target.closest("[data-position]");
    if (!option) return;
    const position = option.dataset.position;
    refs.positionInput.value = position;
    refs.positionTrigger.textContent = option.textContent;
    refs.positionMenu.hidden = true;
    applyStylePatch({ position, anchor_y_pct: positionToAnchorY(position) });
  });
  document.addEventListener("click", (e) => {
    if (!refs.positionTrigger.contains(e.target) && !refs.positionMenu.contains(e.target)) {
      refs.positionMenu.hidden = true;
    }
    if (!refs.presetPicker.contains(e.target)) {
      refs.presetMenu.hidden = true;
    }
  });
  refs.fontFamilyTrigger.addEventListener("click", () => {
    toggleFontPicker();
  });
  refs.fontVariantTrigger.addEventListener("click", () => {
    toggleVariantPicker();
  });
  refs.videoExportPresetTrigger.addEventListener("click", () => {
    toggleVideoExportPresetPicker();
  });
  refs.styleForm.addEventListener("input", (event) => {
    const style = styleFromForm();
    syncPositionPicker(anchorYToPosition(Number(style.anchor_y_pct)));
    syncFontFamilySelect(style.font_family);
    // Skip the hex field being typed in, or each keystroke would reset it.
    syncAllHexInputs(event.target);
    syncAllColorSwatches();
    applyPreviewStyle(style);
    renderCaptionOverlay();
    schedulePreviewLayoutRefresh(style);
    schedulePreviewFrame(style);
  });
  refs.colorHexInputs.forEach((hexInput) => {
    const colorInput = document.getElementById(hexInput.dataset.colorTarget);
    if (!colorInput) {
      return;
    }

    colorInput.addEventListener("input", () => {
      syncHexInputFromColorInput(colorInput, hexInput);
    });

    // While typing, apply only complete six-digit codes and leave the text as
    // typed. Applying "#12B" would expand it to "#1122BB" before "#12B886" is
    // finished. The style form's input listener then updates the preview.
    hexInput.addEventListener("input", () => {
      if (/^#?[0-9a-fA-F]{6}$/.test(hexInput.value.trim())) {
        colorInput.value = normalizeHexColor(hexInput.value).toLowerCase();
      }
    });

    // Short codes such as "#F80" are applied when the field loses focus or
    // Enter is pressed. Anything invalid goes back to the current color.
    hexInput.addEventListener("change", () => {
      const normalized = normalizeHexColor(hexInput.value);
      if (normalized && normalized.toLowerCase() !== colorInput.value.toLowerCase()) {
        colorInput.value = normalized.toLowerCase();
        colorInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
      syncHexInputFromColorInput(colorInput, hexInput);
    });

    hexInput.addEventListener("blur", () => {
      syncHexInputFromColorInput(colorInput, hexInput);
    });
  });
  syncAllHexInputs();
  bindFontPickerOptions();
  bindVideoExportPresetOptions();
  syncVideoExportPreset(refs.videoExportPreset.value || "source_max");
  window.addEventListener("resize", updateVideoStageSize);
  window.addEventListener("pointermove", handlePointerMove);
  window.addEventListener("pointerup", handlePointerUp);
  document.addEventListener("pointerdown", (event) => {
    if (!refs.captionOverlay.contains(event.target) && state.overlaySelected) {
      state.overlaySelected = false;
      renderCaptionOverlay();
    }
    if (refs.fontFamilyPicker && !refs.fontFamilyPicker.contains(event.target)) {
      toggleFontPicker(false);
    }
    if (refs.fontVariantPicker && !refs.fontVariantPicker.contains(event.target)) {
      toggleVariantPicker(false);
    }
    if (refs.videoExportPresetPicker && !refs.videoExportPresetPicker.contains(event.target)) {
      toggleVideoExportPresetPicker(false);
    }
  });
  document.addEventListener("keydown", (event) => {
    const handledByFontPicker = handleFontPickerTypeahead(event);
    if (handledByFontPicker) {
      return;
    }

    const handledByExportPreset = handleVideoExportPresetTypeahead(event);
    if (handledByExportPreset) {
      return;
    }

    if ((event.code === "Space" || event.key === " ") && !isTypingTarget(event.target)) {
      event.preventDefault();
      toggleVideoPlayback();
    }
  });
  refs.presetButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      const preset = stylePresets[button.dataset.preset];
      if (!preset) {
        return;
      }
      populateStyleForm(preset);
      applyPreviewStyle(preset);
      renderCaptionOverlay();
      if (state.project) {
        await saveStyle();
      }
    });
  });

  await refreshProjects();
  await loadPresetList();
  const debugProjectId = debugParams.get("project_id");
  if (debugProjectId) {
    const debugProject = state.projects.find((p) => p.id === debugProjectId);
    if (debugProject) {
      await loadProject(debugProject.id);
      applyDebugSeek();
      return;
    }
  }
  renderDashboardState();
}

// Wrap number inputs in custom stepper UI
document.querySelectorAll('#styleForm input[type="number"]').forEach((input) => {
  const wrapper = document.createElement("div");
  wrapper.className = "number-stepper";
  input.parentNode.insertBefore(wrapper, input);

  const minusBtn = document.createElement("button");
  minusBtn.type = "button";
  minusBtn.className = "number-stepper-btn";
  minusBtn.textContent = "\u2212";

  const plusBtn = document.createElement("button");
  plusBtn.type = "button";
  plusBtn.className = "number-stepper-btn";
  plusBtn.textContent = "+";

  wrapper.appendChild(minusBtn);
  wrapper.appendChild(input);
  wrapper.appendChild(plusBtn);

  const step = parseFloat(input.step) || 1;
  minusBtn.addEventListener("click", () => {
    input.stepDown();
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  plusBtn.addEventListener("click", () => {
    input.stepUp();
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
});

// Initialize custom color pickers before boot
// Load global color swatches from server, then initialize pickers
ColorPicker.fetchSwatchesFromServer().then(() => ColorPicker.init());

boot().catch((error) => {
  setStatus("Startup failed");
  console.error(error);
});
