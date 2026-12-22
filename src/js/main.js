
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

/* =========================================
   GENERAL
========================================= */

const yearElement = $("#year");

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

/* =========================================
   ANNOUNCEMENT BAR
========================================= */

$("#announcementClose")?.addEventListener("click", () => {
  $("#announcement")?.remove();
});

/* =========================================
   MOBILE NAVIGATION
========================================= */

const menuButton = $("#mobileMenuButton");
const nav = $("#mainNav");

menuButton?.addEventListener("click", () => {
  if (!nav) return;

  const open = nav.classList.toggle("open");

  menuButton.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("menu-open", open);
});

$$(".menu-trigger").forEach(button => {
  button.addEventListener("click", () => {
    const parent = button.closest(".has-menu");
    if (!parent) return;

    const open = parent.classList.toggle("open");

    button.setAttribute("aria-expanded", String(open));
  });
});

$$(".main-nav a").forEach(link => {
  link.addEventListener("click", () => {
    nav?.classList.remove("open");
    menuButton?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  });
});

/* =========================================
   SCROLL REVEAL ANIMATIONS
========================================= */

if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });

  $$(".reveal").forEach(element => {
    revealObserver.observe(element);
  });
} else {
  $$(".reveal").forEach(element => {
    element.classList.add("visible");
  });
}

/* =========================================
   WEBSITE SEARCH
========================================= */

const searchOverlay = $("#searchOverlay");
const searchInput = $("#siteSearch");
const searchResults = $("#searchResults");

const searchable = [
  ["About SHATY", "#about"],
  ["Our technology", "#technology"],
  ["LINKA product", "#products"],
  ["Digital products and software engineering", "#solutions"],
  ["Innovation", "#innovation"],
  ["Our principles", "#principles"],
  ["Developer community", "#developers"],
  ["Newsroom", "#news"],
  ["Careers", "#careers"],
  ["Contact and enquiries", "#contact"]
];

function openSearch() {
  if (!searchOverlay || !searchInput) return;

  searchOverlay.classList.add("open");
  searchOverlay.setAttribute("aria-hidden", "false");

  document.body.classList.add("search-open");

  setTimeout(() => searchInput.focus(), 100);
}

function closeSearch() {
  if (!searchOverlay) return;

  searchOverlay.classList.remove("open");
  searchOverlay.setAttribute("aria-hidden", "true");

  document.body.classList.remove("search-open");
}

$("#searchOpen")?.addEventListener("click", openSearch);
$("#searchClose")?.addEventListener("click", closeSearch);

searchInput?.addEventListener("input", () => {
  if (!searchResults) return;

  const term = searchInput.value.trim().toLowerCase();

  const results = searchable.filter(([name]) =>
    name.toLowerCase().includes(term)
  );

  searchResults.innerHTML = term
    ? results.map(([name, href]) =>
        `<a href="${href}">${escapeHtml(name)} ↗</a>`
      ).join("") || "<span>No matching sections found.</span>"
    : "";

  $$("#searchResults a").forEach(link => {
    link.addEventListener("click", closeSearch);
  });
});

/* =========================================
   COOKIE NOTICE
========================================= */

const cookieBanner = $("#cookieBanner");

try {
  if (
    cookieBanner &&
    !localStorage.getItem("shaty-cookie-notice")
  ) {
    setTimeout(() => {
      cookieBanner.classList.add("show");
    }, 1200);
  }
} catch (error) {
  console.warn("Cookie storage is unavailable.");
}

function dismissCookie() {
  try {
    localStorage.setItem("shaty-cookie-notice", "seen");
  } catch (error) {
    console.warn("Could not save cookie preference.");
  }

  cookieBanner?.classList.remove("show");
}

$("#cookieAccept")?.addEventListener("click", dismissCookie);
$("#cookieDismiss")?.addEventListener("click", dismissCookie);

$("#cookieSettings")?.addEventListener("click", () => {
  if (!cookieBanner) return;

  cookieBanner.classList.add("show");

  cookieBanner.scrollIntoView({
    behavior: "smooth",
    block: "nearest"
  });
});

/* =========================================
   CONTACT FORM
========================================= */

const contactForm = $("#contactForm");

contactForm?.addEventListener("submit", async event => {
  event.preventDefault();

  const form = event.currentTarget;
  const button = $('button[type="submit"]', form);
  const status = $("#formStatus");

  if (!form.reportValidity()) return;

  if (button) {
    button.disabled = true;
    button.textContent = "Sending…";
  }

  if (status) status.textContent = "";

  const payload = Object.fromEntries(
    new FormData(form).entries()
  );

  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.error || "Unable to send your message."
      );
    }

    if (status) {
      status.textContent =
        "Thank you. Your message has been received.";
    }

    form.reset();

  } catch (error) {
    if (status) {
      status.textContent =
        `${error.message} You can also email shaty.support@gmail.com.`;
    }

  } finally {
    if (button) {
      button.disabled = false;
      button.innerHTML = 'Send message <span>↗</span>';
    }
  }
});

/* =========================================
   NEWSROOM
========================================= */

function safeImageUrl(value) {
  if (typeof value !== "string") return "";

  const url = value.trim();

  if (url.startsWith("/") && !url.startsWith("//")) {
    return url;
  }

  if (/^https:\/\//i.test(url)) {
    return url;
  }

  return "";
}

function safeArticleLink(value) {
  if (typeof value !== "string" || !value.trim()) {
    return "#contact";
  }

  const url = value.trim();

  if (
    (url.startsWith("/") && !url.startsWith("//")) ||
    url.startsWith("#") ||
    /^https:\/\//i.test(url) ||
    /^mailto:/i.test(url)
  ) {
    return url;
  }

  return "#contact";
}

function renderNewsFallback(category) {
  return `
    <div class="news-art news-art-one">
      <span>${escapeHtml(category || "SHATY / NEWS")}</span>
      <b>S.</b>
    </div>
  `;
}

/* =========================================
   NEWSROOM IMAGE LIGHTBOX
========================================= */

const lightbox = document.createElement("div");

lightbox.id = "newsLightbox";
lightbox.className = "news-lightbox";

lightbox.setAttribute("aria-hidden", "true");
lightbox.setAttribute("role", "dialog");
lightbox.setAttribute("aria-modal", "true");
lightbox.setAttribute("aria-label", "Article image preview");

lightbox.innerHTML = `
  <button
    type="button"
    class="news-lightbox-close"
    aria-label="Close image preview"
  >
    &times;
  </button>

  <div class="news-lightbox-content">
    <img src="" alt="Enlarged article image">
  </div>

  <p class="news-lightbox-caption"></p>
`;

document.body.appendChild(lightbox);

/* =========================================
   LIGHTBOX STYLING
========================================= */

const lightboxStyle = document.createElement("style");

lightboxStyle.textContent = `
  .news-image {
    cursor: zoom-in;
    overflow: hidden;
  }

  .news-image img {
    cursor: zoom-in;
    transition: transform .35s ease;
  }

  .news-image:hover img {
    transform: scale(1.04);
  }

  .news-lightbox {
    position: fixed;
    inset: 0;
    z-index: 99999;
    background: rgba(5, 13, 30, .96);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    padding: 65px 25px 30px;
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition: opacity .25s ease, visibility .25s ease;
  }

  .news-lightbox.open {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
  }

  .news-lightbox-close {
    position: absolute;
    top: 22px;
    right: 30px;
    width: 48px;
    height: 48px;
    border: 1px solid rgba(255,255,255,.35);
    border-radius: 50%;
    background: rgba(255,255,255,.1);
    color: white;
    font-size: 34px;
    line-height: 1;
    cursor: pointer;
    display: grid;
    place-items: center;
    transition: background .2s ease;
  }

  .news-lightbox-close:hover {
    background: #1769e8;
  }

  .news-lightbox-content {
    width: 100%;
    height: 100%;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .news-lightbox-content img {
    max-width: min(100%, 1200px);
    max-height: 100%;
    width: auto;
    height: auto;
    object-fit: contain;
    border-radius: 12px;
    box-shadow: 0 20px 80px rgba(0,0,0,.4);
  }

  .news-lightbox-caption {
    color: white;
    font-size: 14px;
    text-align: center;
    margin-top: 15px;
  }

  body.lightbox-open {
    overflow: hidden;
  }

  @media(max-width:600px) {
    .news-lightbox {
      padding: 65px 12px 20px;
    }

    .news-lightbox-close {
      top: 12px;
      right: 15px;
    }
  }
`;

document.head.appendChild(lightboxStyle);

/* =========================================
   OPEN AND CLOSE IMAGE PREVIEW
========================================= */

function openNewsLightbox(image, title) {
  const preview = $(".news-lightbox-content img", lightbox);
  const caption = $(".news-lightbox-caption", lightbox);

  if (!preview) return;

  preview.src = image.src;
  preview.alt = image.alt || title || "Article image";

  if (caption) {
    caption.textContent = title || "";
  }

  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden", "false");

  document.body.classList.add("lightbox-open");

  $(".news-lightbox-close", lightbox)?.focus();
}

function closeNewsLightbox() {
  if (!lightbox.classList.contains("open")) return;

  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden", "true");

  document.body.classList.remove("lightbox-open");

  const preview = $(".news-lightbox-content img", lightbox);

  if (preview) {
    preview.src = "";
  }
}

/* Close button */

$(".news-lightbox-close", lightbox)?.addEventListener(
  "click",
  closeNewsLightbox
);

/* Close by clicking outside the image */

lightbox.addEventListener("click", event => {
  if (event.target === lightbox) {
    closeNewsLightbox();
  }
});

/* =========================================
   LOAD NEWS ARTICLES
========================================= */

async function loadNews() {
  const grid = $("#newsGrid");

  if (!grid) return;

  try {
    const response = await fetch("/api/news");

    if (!response.ok) {
      throw new Error("Unable to load newsroom articles.");
    }

    const data = await response.json();

    if (!Array.isArray(data.items)) {
      throw new Error("Invalid newsroom response.");
    }

    if (data.items.length === 0) {
      return;
    }

    grid.innerHTML = data.items.map(item => {
      const category = escapeHtml(
        item.category || "SHATY / NEWS"
      );

      const title = escapeHtml(
        item.title || "Untitled article"
      );

      const excerpt = escapeHtml(item.excerpt || "");

      const imageUrl = safeImageUrl(item.image);

      const articleUrl = escapeHtml(
        safeArticleLink(item.url)
      );

      const imageMarkup = imageUrl
        ? `
          <div class="news-image">
            <img
              src="${escapeHtml(imageUrl)}"
              alt="${title}"
              loading="lazy"
            >
          </div>
        `
        : renderNewsFallback(category);

      return `
        <article class="news-card">
          ${imageMarkup}

          <div class="news-meta">
            ${category}
          </div>

          <h3>${title}</h3>

          <p>${excerpt}</p>

          <a href="${articleUrl}">
            Read more ↗
          </a>
        </article>
      `;
    }).join("");

    /* Image loading error fallback */

    $$(".news-image img", grid).forEach(image => {
      image.addEventListener("error", () => {
        const article = image.closest(".news-card");
        const imageContainer = image.closest(".news-image");

        if (!article || !imageContainer) return;

        const category =
          $(".news-meta", article)?.textContent || "SHATY / NEWS";

        imageContainer.outerHTML =
          renderNewsFallback(category);
      }, { once: true });
    });

  } catch (error) {
    console.error("Newsroom error:", error);
  }
}

/* =========================================
   NEWSROOM IMAGE CLICK
========================================= */

$("#newsGrid")?.addEventListener("click", event => {
  const image = event.target.closest(".news-image img");

  if (!image) return;

  const article = image.closest(".news-card");

  const title = $("h3", article)?.textContent || "";

  openNewsLightbox(image, title);
});

loadNews();

/* =========================================
   KEYBOARD CONTROLS
========================================= */

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeSearch();
    closeNewsLightbox();
  }
});

/* =========================================
   HTML SECURITY HELPER
========================================= */

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}
