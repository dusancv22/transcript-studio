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
};

const refs = {
  fileImportForm: document.querySelector("#fileImportForm"),
  videoFileInput: document.querySelector("#videoFileInput"),
  videoFileName: document.querySelector("#videoFileName"),
  projectList: document.querySelector("#projectList"),
  projectTitle: document.querySelector("#projectTitle"),
  projectMeta: document.querySelector("#projectMeta"),
  heroMetrics: document.querySelector("#heroMetrics"),
  transcriptContainer: document.querySelector("#transcriptContainer"),
  transcriptSearch: document.querySelector("#transcriptSearch"),
  jumpCurrentButton: document.querySelector("#jumpCurrentButton"),
  statusPill: document.querySelector("#statusPill"),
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
  loadFontsButton: document.querySelector("#loadFontsButton"),
  saveStyleButton: document.querySelector("#saveStyleButton"),
  exportCaptionsButton: document.querySelector("#exportCaptionsButton"),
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
  "descript-pop": {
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

function setStatus(message) {
  refs.statusPill.textContent = message;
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

function syncAllHexInputs() {
  refs.colorHexInputs.forEach((hexInput) => {
    const colorInput = document.getElementById(hexInput.dataset.colorTarget);
    syncHexInputFromColorInput(colorInput, hexInput);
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
// Server-rendered preview frame (uses the same FFmpeg/libass pipeline as
// the export, guaranteeing pixel-identical caption rendering).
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

function syncVideoFileSelection() {
  if (!refs.videoFileName || !refs.videoFileInput) {
    return;
  }

  const file = refs.videoFileInput.files?.[0];
  refs.videoFileName.textContent = file ? file.name : "No file selected yet";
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
  const defaultName = state.project?.preferred_video_export_name || `${state.project?.title || "captioned-video"}.mp4`;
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

  refs.styleForm.elements.position.value = anchorYToPosition(Number(normalizedStyle.anchor_y_pct));
  syncFontFamilySelect(normalizedStyle.font_family);
  const variantMap = normalizedStyle.font_family && state.systemFontMap[normalizedStyle.font_family];
  if (variantMap) {
    populateVariantOptions(Object.keys(variantMap));
  }
  syncFontVariantSelect(normalizedStyle.font_variant || "");
  syncAllHexInputs();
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
  refs.projectMeta.textContent = `${state.project.language.toUpperCase()} transcript · ${state.project.segments.length} segments · ${formatTime(state.project.duration)}`;
  const wordCount = state.project.segments.reduce((sum, segment) => sum + segment.words.length, 0);
  const captionChunks = currentCaptionChunks();
  refs.heroMetrics.innerHTML = `
    <article class="metric-card">
      <span class="metric-label">Duration</span>
      <strong>${formatTime(state.project.duration)}</strong>
    </article>
    <article class="metric-card">
      <span class="metric-label">Segments</span>
      <strong>${state.project.segments.length}</strong>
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
    refs.styleForm.elements.position.value = anchorYToPosition(Number(patch.anchor_y_pct));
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

function segmentWordLines(segment) {
  const lines = String(segment.text || "")
    .split(/\r?\n/)
    .map((line) => line.match(/\S+/g) || [])
    .filter((tokens) => tokens.length);

  if (lines.length <= 1) {
    return [segment.words];
  }

  const totalTokens = lines.reduce((sum, tokens) => sum + tokens.length, 0);
  if (totalTokens !== segment.words.length) {
    return [segment.words];
  }

  const groups = [];
  let cursor = 0;
  lines.forEach((tokens) => {
    groups.push(segment.words.slice(cursor, cursor + tokens.length));
    cursor += tokens.length;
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

  state.project = project;
  clearPreviewLayoutData();
  await refreshPreviewLayout(project.caption_style, { render: false });
  populateStyleForm(project.caption_style);
  renderProjectMeta();
  renderProjects();
  renderTranscript();
  renderTimeline();
  renderCaptionOverlay();
  setStatus("Transcript saved");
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

  state.project.segments.forEach((segment) => {
    const card = document.createElement("article");
    card.className = "segment-card";
    card.dataset.segmentStart = String(segment.start);
    card.dataset.segmentEnd = String(segment.end);

    const header = document.createElement("div");
    header.className = "segment-header";
    header.innerHTML = `
      <div>
        <strong>${formatTime(segment.start)} - ${formatTime(segment.end)}</strong>
        <div class="muted">${segment.words.length} words</div>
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

    actions.append(editButton, saveButton, cancelButton);
    header.append(actions);

    const wordsView = document.createElement("div");
    wordsView.className = "segment-words";
    if (segment.words.length) {
      segmentWordLines(segment).forEach((lineWords) => {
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
    textarea.value = segment.text;
    editor.append(textarea);

    editButton.addEventListener("click", () => setEditing(card, true));
    cancelButton.addEventListener("click", () => {
      textarea.value = segment.text;
      setEditing(card, false);
    });
    saveButton.addEventListener("click", async () => {
      await saveSegment(segment.id, textarea.value);
    });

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

  if (event.target.closest(".caption-editor-toolbar")) {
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
  refs.videoPlayer.src = `/api/projects/${projectId}/video?ts=${Date.now()}`;
  refs.exportLinks.classList.add("muted");
  refs.exportLinks.textContent = "No exports yet.";
  setExportProgress("idle");
  populateStyleForm(project.caption_style);
  await refreshPreviewLayout(project.caption_style, { render: false });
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

async function importFromFile(event) {
  event.preventDefault();
  const file = refs.videoFileInput.files[0];
  if (!file) {
    return;
  }

  setStatus("Uploading and transcribing...");
  const formData = new FormData();
  formData.append("video", file);

  try {
    const response = await fetch("/api/projects/import-file", {
      method: "POST",
      body: formData,
    });
    if (!response.ok) {
      const payload = await response.json();
      throw new Error(payload.detail || "Upload failed.");
    }
    const project = await response.json();
    refs.fileImportForm.reset();
    syncVideoFileSelection();
    await refreshProjects();
    state.project = project;
    await loadProject(project.id);
  } catch (error) {
    setStatus("Import failed");
    alert(error.message);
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

async function boot() {
  refs.fileImportForm.addEventListener("submit", importFromFile);
  refs.videoFileInput.addEventListener("change", syncVideoFileSelection);
  refs.saveStyleButton.addEventListener("click", saveStyle);
  refs.loadFontsButton.addEventListener("click", loadSystemFonts);
  refs.exportCaptionsButton.addEventListener("click", exportCaptions);
  refs.burnVideoButton.addEventListener("click", burnVideo);
  refs.timelinePrevButton.addEventListener("click", () => shiftTimelineWindow(-1));
  refs.timelineFocusButton.addEventListener("click", focusTimelineOnCurrent);
  refs.timelineNextButton.addEventListener("click", () => shiftTimelineWindow(1));
  refs.refreshProjectsButton.addEventListener("click", refreshProjects);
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
  refs.styleForm.elements.position.addEventListener("change", () => {
    const position = refs.styleForm.elements.position.value;
    applyStylePatch({ position, anchor_y_pct: positionToAnchorY(position) });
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
  refs.styleForm.addEventListener("input", () => {
    const style = styleFromForm();
    refs.styleForm.elements.position.value = anchorYToPosition(Number(style.anchor_y_pct));
    syncFontFamilySelect(style.font_family);
    syncAllHexInputs();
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

    hexInput.addEventListener("input", () => {
      const normalized = normalizeHexColor(hexInput.value);
      if (!normalized) {
        return;
      }
      colorInput.value = normalized;
      hexInput.value = normalized;
      const style = styleFromForm();
      applyPreviewStyle(style);
      renderCaptionOverlay();
    });

    hexInput.addEventListener("blur", () => {
      syncHexInputFromColorInput(colorInput, hexInput);
    });
  });
  syncVideoFileSelection();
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
  const debugProjectId = debugParams.get("project_id");
  const initialProject =
    (debugProjectId && state.projects.find((project) => project.id === debugProjectId)) ||
    state.projects[0];
  if (initialProject) {
    await loadProject(initialProject.id);
    applyDebugSeek();
  }
}

boot().catch((error) => {
  setStatus("Startup failed");
  console.error(error);
});
