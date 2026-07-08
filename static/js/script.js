(() => {
  "use strict";

  const bulkInput = document.getElementById("bulk-input");
  const fileInput = document.getElementById("file-input");
  const appendBtn = document.getElementById("append-btn");
  const replaceBtn = document.getElementById("replace-btn");
  const clearBtn = document.getElementById("clear-btn");
  const entriesList = document.getElementById("entries");
  const emptyHint = document.getElementById("empty-hint");
  const entryCount = document.getElementById("entry-count");
  const wheel = document.getElementById("wheel");
  const wheelPlaceholder = document.getElementById("wheel-placeholder");
  const spinBtn = document.getElementById("spin-btn");
  const resultEl = document.getElementById("result");

  let entries = [];
  let currentRotation = 0;
  let spinning = false;

  // ---------------------------------------------------------------------
  // color mapping — shared between list dots and wheel slices
  // ---------------------------------------------------------------------
  const BASE_HUE = 36; // matches --accent (amber)

  function colorForIndex(i, n) {
    const hue = Math.round((BASE_HUE + (i * 360) / Math.max(n, 1)) % 360);
    return `hsl(${hue} 62% 52%)`;
  }

  function truncate(text, max = 26) {
    return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
  }

  // ---------------------------------------------------------------------
  // API
  // ---------------------------------------------------------------------
  async function apiGetEntries() {
    const res = await fetch("/api/entries");
    return res.json();
  }

  async function apiAddEntries(lines, mode) {
    const res = await fetch("/api/entries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines, mode }),
    });
    return res.json();
  }

  async function apiDeleteEntry(id) {
    const res = await fetch(`/api/entries/${id}`, { method: "DELETE" });
    return res.json();
  }

  async function apiClearEntries() {
    const res = await fetch("/api/entries/clear", { method: "POST" });
    return res.json();
  }

  // ---------------------------------------------------------------------
  // rendering
  // ---------------------------------------------------------------------
  function renderAll(list) {
    entries = list;
    renderList();
    renderWheel();
  }

  function renderList() {
    entriesList.innerHTML = "";
    entryCount.textContent = `(${entries.length})`;
    emptyHint.style.display = entries.length === 0 ? "block" : "none";
    entriesList.style.display = entries.length === 0 ? "none" : "block";

    entries.forEach((entry, i) => {
      const li = document.createElement("li");
      li.dataset.id = entry.id;

      const dot = document.createElement("span");
      dot.className = "node-dot";
      dot.style.background = colorForIndex(i, entries.length);

      const text = document.createElement("span");
      text.className = "node-text";
      text.textContent = entry.text;

      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.setAttribute("aria-label", `borrar "${entry.text}"`);
      del.textContent = "×";
      del.addEventListener("click", () => handleDelete(entry.id));

      li.append(dot, text, del);
      entriesList.appendChild(li);
    });
  }

  function renderWheel() {
    const n = entries.length;

    // clear old labels
    wheel.querySelectorAll(".wheel-label").forEach((el) => el.remove());

    if (n === 0) {
      wheel.style.background = "var(--bg-panel-raised)";
      wheelPlaceholder.style.display = "flex";
      spinBtn.disabled = true;
      return;
    }

    wheelPlaceholder.style.display = "none";
    spinBtn.disabled = false;

    const slice = 360 / n;
    const stops = entries
      .map((_, i) => `${colorForIndex(i, n)} ${i * slice}deg ${(i + 1) * slice}deg`)
      .join(", ");
    wheel.style.background = `conic-gradient(${stops})`;

    const radius = wheel.clientWidth * 0.32;

    entries.forEach((entry, i) => {
      const centerAngle = i * slice + slice / 2;
      const label = document.createElement("span");
      label.className = "wheel-label";
      label.textContent = truncate(entry.text);
      label.title = entry.text;
      label.style.transform = `rotate(${centerAngle}deg) translate(${radius}px, -0.5em)`;
      wheel.appendChild(label);
    });
  }

  // ---------------------------------------------------------------------
  // handlers
  // ---------------------------------------------------------------------
  async function handleLoad(mode) {
    const lines = bulkInput.value.split("\n");
    if (!lines.some((l) => l.trim())) return;
    const updated = await apiAddEntries(lines, mode);
    renderAll(updated);
    bulkInput.value = "";
  }

  async function handleDelete(id) {
    const updated = await apiDeleteEntry(id);
    renderAll(updated);
  }

  async function handleClear() {
    if (entries.length === 0) return;
    if (!confirm("¿vaciar toda la ruleta?")) return;
    const updated = await apiClearEntries();
    renderAll(updated);
    resultEl.textContent = "";
  }

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const existing = bulkInput.value.trim();
      const incoming = String(reader.result).trim();
      bulkInput.value = existing ? `${existing}\n${incoming}` : incoming;
    };
    reader.readAsText(file);
    fileInput.value = "";
  });

  appendBtn.addEventListener("click", () => handleLoad("append"));
  replaceBtn.addEventListener("click", () => handleLoad("replace"));
  clearBtn.addEventListener("click", handleClear);

  // ---------------------------------------------------------------------
  // spin physics
  // ---------------------------------------------------------------------
  function spin() {
    if (spinning || entries.length === 0) return;
    spinning = true;
    spinBtn.disabled = true;
    resultEl.textContent = "";

    const n = entries.length;
    const slice = 360 / n;
    const winnerIndex = Math.floor(Math.random() * n);
    const centerAngle = winnerIndex * slice + slice / 2;

    const fullSpins = 6 + Math.floor(Math.random() * 3); // 6-8 turns
    const currentMod = ((currentRotation % 360) + 360) % 360;
    const target = ((360 - centerAngle) % 360 + 360) % 360;
    const delta = ((target - currentMod) % 360 + 360) % 360;

    currentRotation += fullSpins * 360 + delta;

    wheel.style.transition = "transform 4.2s cubic-bezier(0.12, 0.67, 0.14, 1)";
    wheel.style.transform = `rotate(${currentRotation}deg)`;

    window.setTimeout(() => {
      spinning = false;
      spinBtn.disabled = false;
      announceWinner(entries[winnerIndex]);
    }, 4300);
  }

  function announceWinner(entry) {
    resultEl.textContent = `→ ${entry.text}`;
    const li = entriesList.querySelector(`li[data-id="${entry.id}"]`);
    if (li) {
      li.classList.remove("is-winner");
      // force reflow so the animation can restart on repeat winners
      void li.offsetWidth;
      li.classList.add("is-winner");
      li.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  spinBtn.addEventListener("click", spin);

  // ---------------------------------------------------------------------
  // init
  // ---------------------------------------------------------------------
  apiGetEntries().then(renderAll);
})();
