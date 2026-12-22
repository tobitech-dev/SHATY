
"use strict";

/* =========================================
   SHATY ADMIN DASHBOARD
========================================= */

const $ = (selector, parent = document) =>
  parent.querySelector(selector);

const $$ = (selector, parent = document) =>
  [...parent.querySelectorAll(selector)];

let articles = [];
let messages = [];
let isLoading = false;
let currentArticleImage = "";
let previewObjectUrl = null;

/* =========================================
   API HELPER
========================================= */

async function api(url, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = { ...(options.headers || {}) };

  if (!isFormData && options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Something went wrong.");
  }

  return data;
}

/* =========================================
   LOGIN / DASHBOARD DISPLAY
========================================= */

function showLogin() {
  $("#loginView")?.classList.remove("hidden");
  $("#dashboardView")?.classList.add("hidden");
}

function showDashboard() {
  $("#loginView")?.classList.add("hidden");
  $("#dashboardView")?.classList.remove("hidden");

  loadAll();
}

async function checkSession() {
  try {
    await api("/api/admin/me");
    showDashboard();
  } catch {
    showLogin();
  }
}

/* =========================================
   LOGIN
========================================= */

function setupLogin() {
  const form = $("#loginForm");
  const button = $("#loginButton");
  const status = $("#loginStatus");

  if (!form || !button || !status) {
    console.error("SHATY: Login form elements are missing.");
    return;
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (button.disabled) return;

    const username =
      form.elements.namedItem("username").value.trim();

    const password =
      form.elements.namedItem("password").value;

    if (!username || !password) {
      status.textContent = "Enter your username and password.";
      return;
    }

    button.disabled = true;
    button.textContent = "Signing in...";
    status.textContent = "";

    try {
      const result = await api("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
      });

      if (!result.success) {
        throw new Error(result.error || "Login was not successful.");
      }

      await api("/api/admin/me");

      form.reset();
      status.textContent = "";

      showDashboard();

    } catch (error) {
      console.error("SHATY login error:", error);
      status.textContent =
        error.message || "Unable to sign in. Please try again.";

    } finally {
      button.disabled = false;
      button.innerHTML = 'Sign in <span>↗</span>';
    }
  });
}

/* =========================================
   LOGOUT
========================================= */

function setupLogout() {
  $("#logoutButton")?.addEventListener("click", async event => {
    const button = event.currentTarget;
    button.disabled = true;

    try {
      await api("/api/admin/logout", {
        method: "POST"
      });
    } catch (error) {
      console.error("Logout error:", error);
    }

    window.location.reload();
  });
}

/* =========================================
   NAVIGATION
========================================= */

function setupNavigation() {
  $$(".side-link").forEach(button => {
    button.addEventListener("click", () => {
      const selectedPanel = button.dataset.panel;

      $$(".side-link").forEach(item => {
        item.classList.toggle("active", item === button);
      });

      ["overview", "news", "messages", "settings"].forEach(name => {
        $(`#${name}Panel`)?.classList.toggle(
          "hidden",
          name !== selectedPanel
        );
      });

      const title = $("#panelTitle");

      if (title) {
        title.textContent = button.textContent.trim();
      }
    });
  });
}

/* =========================================
   LOAD DASHBOARD DATA
========================================= */

async function loadAll() {
  if (isLoading) return;

  isLoading = true;

  try {
    const [newsData, messageData] = await Promise.all([
      api("/api/admin/news"),
      api("/api/admin/messages")
    ]);

    articles = Array.isArray(newsData.items)
      ? newsData.items
      : [];

    messages = Array.isArray(messageData.items)
      ? messageData.items
      : [];

    renderArticles();
    renderMessages();

    if ($("#articleCount")) {
      $("#articleCount").textContent = articles.length;
    }

    if ($("#messageCount")) {
      $("#messageCount").textContent = messages.length;
    }

    if ($("#unreadCount")) {
      $("#unreadCount").textContent =
        messages.filter(message => !message.read).length;
    }

  } catch (error) {
    console.error("Dashboard loading error:", error);

    if (error.message === "Please sign in again.") {
      showLogin();

      if ($("#loginStatus")) {
        $("#loginStatus").textContent =
          "Your session has expired. Please sign in again.";
      }
    } else {
      alert(error.message);
    }

  } finally {
    isLoading = false;
  }
}

/* =========================================
   IMAGE PREVIEW
========================================= */

function clearPreviewObjectUrl() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
}

function displayArticleImage(imageUrl) {
  const previewBox = $("#imagePreviewBox");
  const preview = $("#imagePreview");

  if (!previewBox || !preview) return;

  if (!imageUrl) {
    preview.removeAttribute("src");
    previewBox.classList.add("hidden");
    return;
  }

  preview.src = imageUrl;
  previewBox.classList.remove("hidden");
}

function resetArticleImagePreview() {
  clearPreviewObjectUrl();

  currentArticleImage = "";

  const imageInput = $("#articleImage");

  if (imageInput) {
    imageInput.value = "";
  }

  displayArticleImage("");
}

function setupImagePreview() {
  const imageInput = $("#articleImage");

  if (!imageInput) return;

  imageInput.addEventListener("change", () => {
    const file = imageInput.files?.[0];

    if (!file) {
      displayArticleImage(currentArticleImage);
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      alert("Please select a JPG, PNG, or WebP image.");
      imageInput.value = "";
      displayArticleImage(currentArticleImage);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Image must not exceed 5 MB.");
      imageInput.value = "";
      displayArticleImage(currentArticleImage);
      return;
    }

    clearPreviewObjectUrl();

    previewObjectUrl = URL.createObjectURL(file);

    displayArticleImage(previewObjectUrl);
  });
}

/* =========================================
   RENDER NEWSROOM ARTICLES
========================================= */

function renderArticles() {
  const table = $("#articlesTable");

  if (!table) return;

  table.innerHTML = articles.map(article => `
    <tr>
      <td>
        ${
          article.image
            ? `<img
                src="${escapeHtml(article.image)}"
                alt=""
                style="width:65px;height:45px;object-fit:cover;border-radius:6px;"
              >`
            : "No image"
        }
      </td>

      <td><b>${escapeHtml(article.title)}</b></td>

      <td>${escapeHtml(article.category)}</td>

      <td>${formatDate(article.createdAt)}</td>

      <td>
        <button
          type="button"
          data-edit="${escapeHtml(article.id)}">
          Edit
        </button>

        <button
          type="button"
          data-delete="${escapeHtml(article.id)}">
          Delete
        </button>
      </td>
    </tr>
  `).join("") ||
  '<tr><td colspan="5">No articles available.</td></tr>';

  $$("[data-edit]", table).forEach(button => {
    button.addEventListener("click", () => {
      editArticle(button.dataset.edit);
    });
  });

  $$("[data-delete]", table).forEach(button => {
    button.addEventListener("click", () => {
      deleteArticle(button.dataset.delete);
    });
  });
}

/* =========================================
   ARTICLE CONTROLS
========================================= */

function setupArticleControls() {
  $("#newArticleButton")?.addEventListener("click", () => {
    const form = $("#articleForm");

    if (!form) return;

    form.reset();

    form.elements.namedItem("id").value = "";

    resetArticleImagePreview();

    $("#articleStatus").textContent = "";
    $("#editorTitle").textContent = "New article";
    $("#articleEditor").classList.remove("hidden");
  });

  $("#cancelEditor")?.addEventListener("click", () => {
    $("#articleEditor")?.classList.add("hidden");
    $("#articleForm")?.reset();
    resetArticleImagePreview();
  });

  $("#articleForm")?.addEventListener("submit", async event => {
    event.preventDefault();

    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');
    const status = $("#articleStatus");

    if (!submitButton || !status) return;

    const formData = new FormData(form);
    const id = formData.get("id");

    formData.delete("id");

    status.textContent = "Saving article...";
    submitButton.disabled = true;

    try {
      if (id) {
        await api(`/api/admin/news/${encodeURIComponent(id)}`, {
          method: "PUT",
          body: formData
        });
      } else {
        await api("/api/admin/news", {
          method: "POST",
          body: formData
        });
      }

      status.textContent = "Article saved successfully.";

      form.reset();
      resetArticleImagePreview();

      $("#articleEditor")?.classList.add("hidden");

      await loadAll();

    } catch (error) {
      console.error("Article saving error:", error);
      status.textContent = error.message;

    } finally {
      submitButton.disabled = false;
    }
  });
}

/* =========================================
   EDIT ARTICLE
========================================= */

function editArticle(id) {
  const article = articles.find(item =>
    String(item.id) === String(id)
  );

  if (!article) return;

  const form = $("#articleForm");

  if (!form) return;

  form.reset();

  resetArticleImagePreview();

  form.elements.namedItem("id").value = article.id;

  ["title", "category", "excerpt", "url"].forEach(key => {
    const field = form.elements.namedItem(key);

    if (field) {
      field.value = article[key] ?? "";
    }
  });

  currentArticleImage = article.image || "";

  displayArticleImage(currentArticleImage);

  $("#articleStatus").textContent = "";
  $("#editorTitle").textContent = "Edit article";
  $("#articleEditor").classList.remove("hidden");
}

/* =========================================
   DELETE ARTICLE
========================================= */

async function deleteArticle(id) {
  if (!confirm("Are you sure you want to delete this article?")) {
    return;
  }

  try {
    await api(`/api/admin/news/${encodeURIComponent(id)}`, {
      method: "DELETE"
    });

    await loadAll();

  } catch (error) {
    alert(error.message);
  }
}

/* =========================================
   RENDER ENQUIRIES
========================================= */

function renderMessages() {
  const container = $("#messagesList");

  if (!container) return;

  container.innerHTML = messages.map(message => `
    <article class="message-card">
      <header>
        <div>
          <h3>
            ${escapeHtml(message.name)}
            · ${escapeHtml(message.subject)}
          </h3>

          <small>
            ${escapeHtml(message.email)}
            · ${formatDate(message.createdAt, true)}
          </small>
        </div>

        <button
          type="button"
          data-read="${escapeHtml(message.id)}"
          ${message.read ? "disabled" : ""}>
          ${message.read ? "Read" : "Mark read"}
        </button>
      </header>

      <p>${escapeHtml(message.message)}</p>
    </article>
  `).join("") ||
  '<div class="admin-note">No enquiries received yet.</div>';

  $$("[data-read]", container).forEach(button => {
    button.addEventListener("click", async () => {
      button.disabled = true;

      try {
        await api(
          `/api/admin/messages/${encodeURIComponent(button.dataset.read)}/read`,
          { method: "POST" }
        );

        await loadAll();

      } catch (error) {
        button.disabled = false;
        alert(error.message);
      }
    });
  });
}

/* =========================================
   DATE FORMATTING
========================================= */

function formatDate(date, includeTime = false) {
  if (!date) return "—";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return "—";

  return includeTime
    ? parsed.toLocaleString()
    : parsed.toLocaleDateString();
}

/* =========================================
   HTML SECURITY
========================================= */

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

/* =========================================
   START APPLICATION
========================================= */

document.addEventListener("DOMContentLoaded", () => {
  setupLogin();
  setupLogout();
  setupNavigation();
  setupImagePreview();
  setupArticleControls();
  checkSession();

  console.log("SHATY Admin dashboard loaded successfully.");
});
