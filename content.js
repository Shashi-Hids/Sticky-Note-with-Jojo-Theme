/* =====================================================
   QuickNote — Floating Sticky Note (Content Script)
   ===================================================== */

(function () {
  if (document.getElementById("quicknote-root")) return;

  let isVisible = false;

  /* ---------- DOM structure ---------- */
  const root = document.createElement("div");
  root.id = "quicknote-root";
  root.innerHTML = `
    <div id="qn-panel" class="qn-hidden">
      <!-- Header -->
      <div id="qn-header">
        <div id="qn-title">
          <span id="qn-logo">⚡</span> QuickNote
          <span id="qn-badge">Auto-saved</span>
        </div>
        <div id="qn-actions">
          <button id="qn-clear" title="Clear note">🗑️</button>
          <button id="qn-copy" title="Copy to clipboard">📋</button>
          <button id="qn-close" title="Close (Alt+S)">✕</button>
        </div>
      </div>

      <!-- Tabs -->
      <div id="qn-tabs">
        <button class="qn-tab qn-tab-active" data-tab="note">📝 Note</button>
        <button class="qn-tab" data-tab="tasks">✅ Tasks</button>
        <button class="qn-tab" data-tab="links">🔗 Links</button>
      </div>

      <!-- Tab: Note -->
      <div id="qn-tab-note" class="qn-tab-content qn-tab-visible">
        <textarea id="qn-textarea" placeholder="Start typing... auto-saves instantly ⚡"></textarea>
      </div>

      <!-- Tab: Tasks -->
      <div id="qn-tab-tasks" class="qn-tab-content">
        <div id="qn-task-input-wrap">
          <input id="qn-task-input" type="text" placeholder="Add a quick task..." />
          <button id="qn-task-add">+</button>
        </div>
        <ul id="qn-task-list"></ul>
      </div>

      <!-- Tab: Links -->
      <div id="qn-tab-links" class="qn-tab-content">
        <button id="qn-save-link">📌 Save current page</button>
        <ul id="qn-link-list"></ul>
      </div>

      <!-- Footer -->
      <div id="qn-footer">
        <span id="qn-charcount">0 chars</span>
        <span id="qn-hint">Alt+S to toggle</span>
      </div>
    </div>
  `;
  document.documentElement.appendChild(root);

  /* ---------- Element refs ---------- */
  const panel      = document.getElementById("qn-panel");
  const textarea   = document.getElementById("qn-textarea");
  const badge      = document.getElementById("qn-badge");
  const charcount  = document.getElementById("qn-charcount");
  const taskInput  = document.getElementById("qn-task-input");
  const taskList   = document.getElementById("qn-task-list");
  const linkList   = document.getElementById("qn-link-list");

  /* ---------- Toggle ---------- */
  function toggle() {
    isVisible = !isVisible;
    if (isVisible) {
      panel.classList.remove("qn-hidden");
      panel.classList.add("qn-visible");
      setTimeout(() => textarea.focus(), 100);
    } else {
      panel.classList.remove("qn-visible");
      panel.classList.add("qn-hidden");
    }
  }

  /* ---------- Auto-save (note) ---------- */
  let saveTimeout;
  function saveNote() {
    const text = textarea.value;
    chrome.storage.local.set({ quicknote_text: text });
    charcount.textContent = text.length + " chars";
    badge.textContent = "✓ Saved";
    badge.classList.add("qn-saved");
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      badge.textContent = "Auto-saved";
      badge.classList.remove("qn-saved");
    }, 1500);
  }

  textarea.addEventListener("input", saveNote);

  // Load saved note
  chrome.storage.local.get(["quicknote_text"], (res) => {
    if (res.quicknote_text) {
      textarea.value = res.quicknote_text;
      charcount.textContent = res.quicknote_text.length + " chars";
    }
  });

  /* ---------- Tabs ---------- */
  document.querySelectorAll(".qn-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".qn-tab").forEach((t) => t.classList.remove("qn-tab-active"));
      document.querySelectorAll(".qn-tab-content").forEach((c) => c.classList.remove("qn-tab-visible"));
      tab.classList.add("qn-tab-active");
      document.getElementById("qn-tab-" + tab.dataset.tab).classList.add("qn-tab-visible");
    });
  });

  /* ---------- Tasks ---------- */
  let tasks = [];

  function saveTasks() {
    chrome.storage.local.set({ quicknote_tasks: tasks });
  }

  function renderTasks() {
    taskList.innerHTML = "";
    tasks.forEach((task, i) => {
      const li = document.createElement("li");
      li.className = "qn-task-item" + (task.done ? " qn-task-done" : "");
      li.innerHTML = `
        <label><input type="checkbox" ${task.done ? "checked" : ""} data-i="${i}" /> ${task.text}</label>
        <button class="qn-task-del" data-i="${i}">✕</button>
      `;
      taskList.appendChild(li);
    });
    // Event delegation
    taskList.querySelectorAll("input[type=checkbox]").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        tasks[+e.target.dataset.i].done = e.target.checked;
        saveTasks();
        renderTasks();
      });
    });
    taskList.querySelectorAll(".qn-task-del").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        tasks.splice(+e.target.dataset.i, 1);
        saveTasks();
        renderTasks();
      });
    });
  }

  function addTask() {
    const text = taskInput.value.trim();
    if (!text) return;
    tasks.push({ text, done: false });
    taskInput.value = "";
    saveTasks();
    renderTasks();
  }

  document.getElementById("qn-task-add").addEventListener("click", addTask);
  taskInput.addEventListener("keydown", (e) => { if (e.key === "Enter") addTask(); });

  chrome.storage.local.get(["quicknote_tasks"], (res) => {
    tasks = res.quicknote_tasks || [];
    renderTasks();
  });

  /* ---------- Links ---------- */
  let links = [];

  function saveLinks() {
    chrome.storage.local.set({ quicknote_links: links });
  }

  function renderLinks() {
    linkList.innerHTML = "";
    links.forEach((link, i) => {
      const li = document.createElement("li");
      li.className = "qn-link-item";
      li.innerHTML = `
        <a href="${link.url}" target="_blank" title="${link.url}">${link.title || link.url}</a>
        <button class="qn-link-del" data-i="${i}">✕</button>
      `;
      linkList.appendChild(li);
    });
    linkList.querySelectorAll(".qn-link-del").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        links.splice(+e.target.dataset.i, 1);
        saveLinks();
        renderLinks();
      });
    });
  }

  document.getElementById("qn-save-link").addEventListener("click", () => {
    const url = window.location.href;
    const title = document.title;
    if (!links.some((l) => l.url === url)) {
      links.push({ url, title });
      saveLinks();
      renderLinks();
    }
  });

  chrome.storage.local.get(["quicknote_links"], (res) => {
    links = res.quicknote_links || [];
    renderLinks();
  });

  /* ---------- Header actions ---------- */
  document.getElementById("qn-close").addEventListener("click", toggle);
  document.getElementById("qn-clear").addEventListener("click", () => {
    if (confirm("Clear the note?")) {
      textarea.value = "";
      saveNote();
    }
  });
  document.getElementById("qn-copy").addEventListener("click", () => {
    navigator.clipboard.writeText(textarea.value);
    badge.textContent = "📋 Copied!";
    setTimeout(() => (badge.textContent = "Auto-saved"), 1500);
  });

  /* ---------- Listen for toggle message ---------- */
  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === "toggle-note") toggle();
  });

  /* ---------- Fallback keyboard shortcut ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.altKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }
  });
})();
