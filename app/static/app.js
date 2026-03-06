const state = {
  project: null,
  projects: [],
  overlaySelected: false,
  dragState: null,
  fontPickerTypeBuffer: "",
  fontPickerTypeTimer: null,
  snapGuides: {
    x: null,
    y: null,
  },
};

const refs = {
  pathImportForm: document.querySelector("#pathImportForm"),
  fileImportForm: document.querySelector("#fileImportForm"),
  videoPathInput: document.querySelector("#videoPathInput"),
  titleInput: document.querySelector("#titleInput"),
  videoFileInput: document.querySelector("#videoFileInput"),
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
  captionTimeline: document.querySelector("#captionTimeline"),
  timelineMeta: document.querySelector("#timelineMeta"),
  styleForm: document.querySelector("#styleForm"),
  futureOpacityValue: document.querySelector("#futureOpacityValue"),
  shadowOpacityValue: document.querySelector("#shadowOpacityValue"),
  fontFamilyInput: document.querySelector("#fontFamilyInput"),
  fontFamilyPicker: document.querySelector("#fontFamilyPicker"),
  fontFamilyTrigger: document.querySelector("#fontFamilyTrigger"),
  fontFamilyMenu: document.querySelector("#fontFamilyMenu"),
  loadFontsButton: document.querySelector("#loadFontsButton"),
  saveStyleButton: document.querySelector("#saveStyleButton"),
  exportCaptionsButton: document.querySelector("#exportCaptionsButton"),
  burnVideoButton: document.querySelector("#burnVideoButton"),
  exportLinks: document.querySelector("#exportLinks"),
  refreshProjectsButton: document.querySelector("#refreshProjectsButton"),
  presetButtons: document.querySelectorAll("[data-preset]"),
  colorHexInputs: document.querySelectorAll(".color-hex-input"),
};

const stylePresets = {
  "descript-pop": {
    font_family: "Trebuchet MS",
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
    return;
  }

  if (event.altKey || event.ctrlKey || event.metaKey) {
    return;
  }

  if (event.key === "Escape") {
    toggleFontPicker(false);
    refs.fontFamilyTrigger?.focus();
    return;
  }

  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    const options = fontPickerOptions();
    const activeIndex = options.findIndex((option) => option === document.activeElement);
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex = clamp(activeIndex + direction, 0, options.length - 1);
    options[nextIndex]?.focus();
    options[nextIndex]?.scrollIntoView({ block: "nearest" });
    return;
  }

  if (event.key === "Enter" && document.activeElement?.dataset?.fontFamily) {
    event.preventDefault();
    document.activeElement.click();
    return;
  }

  if (event.key.length !== 1 || /\s/.test(event.key)) {
    return;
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
      const style = styleFromForm();
      applyPreviewStyle(style);
      renderCaptionOverlay();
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

function buildFontFamilyValue(fontFamily) {
  const raw = String(fontFamily || "").trim();
  if (!raw) {
    return '"Trebuchet MS", sans-serif';
  }

  const families = raw
    .split(",")
    .map((family) => family.trim())
    .filter(Boolean)
    .map((family) => {
      const unquoted = family.replace(/^['"]|['"]$/g, "");
      return /^[a-z0-9_-]+$/i.test(unquoted) ? unquoted : `"${unquoted.replace(/"/g, '\\"')}"`;
    });

  families.push("sans-serif");
  return families.join(", ");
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

function buildPreviewTextShadow(
  outlineSize,
  outlineColor,
  shadowX,
  shadowY,
  shadowBlur,
  shadowColor,
  shadowOpacity = 1,
) {
  const outline = Math.max(Number(outlineSize), 0);
  const offsetX = Number(shadowX) || 0;
  const offsetY = Number(shadowY) || 0;
  const blur = Math.max(Number(shadowBlur), 0);
  const outlineLayers = [];

  if (outline > 0) {
    const offsets = [
      [-outline, 0],
      [outline, 0],
      [0, -outline],
      [0, outline],
      [-outline, -outline],
      [outline, -outline],
      [-outline, outline],
      [outline, outline],
    ];
    offsets.forEach(([x, y]) => {
      outlineLayers.push(`${x}px ${y}px 0 ${outlineColor}`);
    });
  }

  const layers = [...outlineLayers];
  if (offsetX || offsetY || blur) {
    layers.push(`${offsetX}px ${offsetY}px ${blur}px ${hexToRgba(shadowColor, Number(shadowOpacity) * 100)}`);
  }
  return layers.join(", ") || "none";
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

async function loadSystemFonts() {
  if (typeof window.queryLocalFonts !== "function") {
    setStatus("System font access is not supported in this browser");
    return;
  }

  try {
    setStatus("Loading system fonts...");
    const fonts = await window.queryLocalFonts();
    const families = Array.from(new Set(fonts.map((font) => font.family)));
    populateFontOptions(families);
    setStatus(`Loaded ${families.length} system fonts`);
  } catch (error) {
    console.error(error);
    setStatus("System font access was denied");
  }
}

function styleFromForm() {
  const formData = new FormData(refs.styleForm);
  return {
    font_family: formData.get("font_family"),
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

function applyPreviewStyle(style) {
  document.documentElement.style.setProperty("--caption-font", buildFontFamilyValue(style.font_family));
  document.documentElement.style.setProperty("--caption-size", `${style.font_size}px`);
  document.documentElement.style.setProperty("--caption-color", style.text_color);
  document.documentElement.style.setProperty("--caption-active", style.active_color);
  document.documentElement.style.setProperty("--caption-future", style.future_color);
  document.documentElement.style.setProperty("--caption-outline", style.outline_color);
  document.documentElement.style.setProperty("--caption-outline-size", `${style.outline_size}px`);
  document.documentElement.style.setProperty("--caption-shadow-size", `${style.shadow_size}px`);
  document.documentElement.style.setProperty("--caption-width", `${style.box_width_pct}%`);
  document.documentElement.style.setProperty("--caption-left", `${style.anchor_x_pct}%`);
  document.documentElement.style.setProperty("--caption-top", `${style.anchor_y_pct}%`);
  updateFutureOpacityLabel(style.future_opacity);
  updateShadowOpacityLabel(style.shadow_opacity);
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
    return;
  }

  refs.projectTitle.textContent = state.project.title;
  refs.projectMeta.textContent = `${state.project.language.toUpperCase()} transcript · ${state.project.segments.length} segments · ${formatTime(state.project.duration)}`;
  const wordCount = state.project.segments.reduce((sum, segment) => sum + segment.words.length, 0);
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
      <strong>${wordCount} / ${state.project.caption_chunks.length}</strong>
    </article>
  `;
  refs.timelineMeta.textContent = `${state.project.caption_chunks.length} caption cues generated from timed words.`;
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
  }

  const style = styleFromForm();
  syncAllHexInputs();
  applyPreviewStyle(style);
  if (render) {
    renderCaptionOverlay();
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
  if (!state.project || !state.project.caption_chunks.length) {
    refs.captionTimeline.innerHTML = '<p class="muted">Caption chunks will appear here after transcription.</p>';
    return;
  }

  refs.captionTimeline.innerHTML = "";
  state.project.caption_chunks.forEach((chunk) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "timeline-cue";
    button.dataset.start = String(chunk.start);
    button.dataset.end = String(chunk.end);
    button.textContent = chunk.text;
    button.addEventListener("click", () => seekTo(chunk.start));
    refs.captionTimeline.append(button);
  });
}

function activeChunk() {
  if (!state.project) {
    return null;
  }

  const time = refs.videoPlayer.currentTime || 0;
  return state.project.caption_chunks.find((chunk) => time >= chunk.start && time <= chunk.end) || null;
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
  state.dragState = {
    startX: event.clientX,
    startY: event.clientY,
    anchorX: Number(style.anchor_x_pct),
    anchorY: Number(style.anchor_y_pct),
    stageRect,
  };
  renderCaptionOverlay();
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
    return;
  }

  const chunk = activeChunk();
  if (!chunk) {
    refs.captionOverlay.innerHTML = "";
    return;
  }

  const style = styleFromForm();
  const shadow = resolveShadowSettings(style);
  const currentIndex = activeWordIndex(chunk);
  const lineGroups = layoutCaptionLines(chunk.words, style);
  const frame = document.createElement("div");
  frame.className = "caption-frame";
  if (state.overlaySelected) {
    frame.classList.add("is-selected");
  }
  if (state.dragState) {
    frame.classList.add("is-dragging");
  }
  frame.style.fontWeight = style.bold ? "800" : "500";
  frame.style.fontStyle = style.italic ? "italic" : "normal";
  frame.style.fontFamily = buildFontFamilyValue(style.font_family);
  frame.style.textTransform = style.uppercase ? "uppercase" : "none";
  frame.style.width = `${style.box_width_pct}%`;
  frame.style.left = `${style.anchor_x_pct}%`;
  frame.style.top = `${style.anchor_y_pct}%`;
  frame.style.color = style.text_color;
  frame.style.webkitTextStroke = "0 transparent";
  frame.style.textShadow = "none";
  frame.addEventListener("pointerdown", startCaptionDrag);
  frame.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!state.overlaySelected) {
      state.overlaySelected = true;
      renderCaptionOverlay();
    }
  });

  lineGroups.forEach((group) => {
    const line = document.createElement("span");
    line.className = "caption-line";

    group.forEach((wordIndex) => {
      const word = chunk.words[wordIndex];
      const wordSpan = document.createElement("span");
      wordSpan.className = "caption-word";
      wordSpan.style.textShadow = buildPreviewTextShadow(
        style.outline_size,
        style.outline_color,
        shadow.x,
        shadow.y,
        shadow.blur,
        shadow.color,
        shadow.opacity / 100,
      );
      if (wordIndex === currentIndex) {
        wordSpan.classList.add("active");
        wordSpan.style.textShadow = "none";
      } else if (wordIndex > currentIndex) {
        wordSpan.classList.add("future");
        wordSpan.style.color = hexToRgba(style.future_color, style.future_opacity);
        wordSpan.style.textShadow = buildPreviewTextShadow(
          style.outline_size,
          hexToRgba(style.outline_color, style.future_opacity),
          shadow.x,
          shadow.y,
          shadow.blur,
          shadow.color,
          (shadow.opacity / 100) * (Number(style.future_opacity) / 100),
        );
      }
      wordSpan.textContent = style.uppercase ? word.text.toUpperCase() : word.text;
      line.append(wordSpan);
    });

    frame.append(line);
  });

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
    const start = Number(cue.dataset.start);
    const end = Number(cue.dataset.end);
    cue.classList.toggle("active", time >= start && time <= end);
  });

  renderCaptionOverlay();
}

function handlePointerMove(event) {
  if (!state.dragState) {
    return;
  }

  const { stageRect, startX, startY, anchorX, anchorY } = state.dragState;
  const currentStyle = styleFromForm();
  const halfWidthPct = Number(currentStyle.box_width_pct) / 2;
  const paddingPctY = (Number(currentStyle.padding_v) / Math.max(stageRect.height, 1)) * 100;
  const snapThreshold = 2;
  const snapAnchorsY = [18, 50, 86];
  let nextX = clamp(anchorX + ((event.clientX - startX) / stageRect.width) * 100, halfWidthPct, 100 - halfWidthPct);
  let nextY = clamp(anchorY + ((event.clientY - startY) / stageRect.height) * 100, paddingPctY, 100 - paddingPctY);

  state.snapGuides = {
    x: null,
    y: null,
  };

  if (Math.abs(nextX - 50) <= snapThreshold) {
    nextX = 50;
    state.snapGuides.x = 50;
  }

  const snappedY = snapAnchorsY.find((value) => Math.abs(nextY - value) <= snapThreshold);
  if (snappedY !== undefined) {
    nextY = snappedY;
    state.snapGuides.y = snappedY;
  }

  applyStylePatch(
    {
      anchor_x_pct: nextX.toFixed(1),
      anchor_y_pct: nextY.toFixed(1),
      position: anchorYToPosition(nextY),
    },
    true,
  );
}

function handlePointerUp() {
  if (!state.dragState) {
    return;
  }

  state.dragState = null;
  state.snapGuides = {
    x: null,
    y: null,
  };
  renderCaptionOverlay();
}

function renderExportLinks(payload) {
  const entries = Object.entries(payload);
  refs.exportLinks.classList.remove("muted");
  refs.exportLinks.innerHTML = entries
    .map(([key, value]) => `<a href="${value}" target="_blank" rel="noreferrer">${key}</a>`)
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
  state.overlaySelected = false;
  state.dragState = null;
  state.snapGuides = {
    x: null,
    y: null,
  };
  refs.videoPlayer.src = `/api/projects/${projectId}/video?ts=${Date.now()}`;
  refs.exportLinks.classList.add("muted");
  refs.exportLinks.textContent = "No exports yet.";
  populateStyleForm(project.caption_style);
  updateVideoStageSize();
  renderProjects();
  renderProjectMeta();
  renderTranscript();
  renderTimeline();
  renderCaptionOverlay();
  setStatus("Project loaded");
}

async function importFromPath(event) {
  event.preventDefault();
  setStatus("Transcribing video...");

  try {
    const payload = {
      video_path: refs.videoPathInput.value,
      title: refs.titleInput.value || null,
    };
    const project = await api("/api/projects/import-path", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    await refreshProjects();
    state.project = project;
    await loadProject(project.id);
  } catch (error) {
    setStatus("Import failed");
    alert(error.message);
  }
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
    setStatus("Burning captions...");
    const payload = await api(`/api/projects/${state.project.id}/exports/video`, {
      method: "POST",
    });
    renderExportLinks(payload);
    setStatus("Burned video ready");
  } catch (error) {
    setStatus("Burn failed");
    alert(error.message);
  }
}

async function boot() {
  refs.pathImportForm.addEventListener("submit", importFromPath);
  refs.fileImportForm.addEventListener("submit", importFromFile);
  refs.saveStyleButton.addEventListener("click", saveStyle);
  refs.loadFontsButton.addEventListener("click", loadSystemFonts);
  refs.exportCaptionsButton.addEventListener("click", exportCaptions);
  refs.burnVideoButton.addEventListener("click", burnVideo);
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
  refs.videoPlayer.addEventListener("seeked", updatePlaybackUI);
  refs.styleForm.elements.position.addEventListener("change", () => {
    const position = refs.styleForm.elements.position.value;
    applyStylePatch({ position, anchor_y_pct: positionToAnchorY(position) });
  });
  refs.fontFamilyTrigger.addEventListener("click", () => {
    toggleFontPicker();
  });
  refs.styleForm.addEventListener("input", () => {
    const style = styleFromForm();
    refs.styleForm.elements.position.value = anchorYToPosition(Number(style.anchor_y_pct));
    syncFontFamilySelect(style.font_family);
    syncAllHexInputs();
    applyPreviewStyle(style);
    renderCaptionOverlay();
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
  syncAllHexInputs();
  bindFontPickerOptions();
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
  });
  document.addEventListener("keydown", handleFontPickerTypeahead);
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
  if (state.projects[0]) {
    await loadProject(state.projects[0].id);
  }
}

boot().catch((error) => {
  setStatus("Startup failed");
  console.error(error);
});
