
import express from "express";
import session from "express-session";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";
import { fileURLToPath } from "node:url";

dotenv.config();

// ============================================
// CONFIGURATION
// ============================================

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const dataDir = path.join(__dirname, "data");
const uploadDir = path.join(root, "public", "uploads");

const app = express();
app.set("trust proxy", 1);
const port = Number(process.env.PORT || 3000);

const sessionSecret =
  process.env.SESSION_SECRET || "development-only-change-this-secret";

const adminUsername =
  process.env.ADMIN_USERNAME || "admin";

const adminPassword =
  process.env.ADMIN_PASSWORD || "change-this-password-before-deployment";

if (
  process.env.NODE_ENV === "production" &&
  (!process.env.SESSION_SECRET ||
    !process.env.ADMIN_USERNAME ||
    !process.env.ADMIN_PASSWORD)
) {
  throw new Error(
    "Production requires SESSION_SECRET, ADMIN_USERNAME and ADMIN_PASSWORD."
  );
}

// ============================================
// DATABASE STORAGE
// ============================================

await fs.mkdir(dataDir, { recursive: true });
await fs.mkdir(uploadDir, { recursive: true });

const paths = {
  news: path.join(dataDir, "news.json"),
  messages: path.join(dataDir, "messages.json")
};

async function readStore(key, fallback = []) {
  try {
    const content = await fs.readFile(paths[key], "utf8");
    const data = JSON.parse(content);

    return Array.isArray(data) ? data : fallback;
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error(`Could not read ${key}:`, error);
    }

    return fallback;
  }
}

async function writeStore(key, value) {
  const temp = `${paths[key]}.${process.pid}.tmp`;

  await fs.writeFile(
    temp,
    JSON.stringify(value, null, 2),
    "utf8"
  );

  await fs.rename(temp, paths[key]);
}

// ============================================
// HELPERS
// ============================================

const clean = value => String(value ?? "").trim();

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a ?? ""));
  const right = Buffer.from(String(b ?? ""));

  return (
    left.length === right.length &&
    crypto.timingSafeEqual(left, right)
  );
};

async function removeUploadedFile(file) {
  if (!file?.path) return;

  try {
    await fs.unlink(file.path);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Could not remove uploaded file:", error);
    }
  }
}

async function removeArticleImage(imageUrl) {
  if (
    typeof imageUrl !== "string" ||
    !imageUrl.startsWith("/uploads/")
  ) {
    return;
  }

  const filename = path.basename(imageUrl);
  const imagePath = path.join(uploadDir, filename);

  try {
    await fs.unlink(imagePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Could not delete article image:", error);
    }
  }
}

// ============================================
// NEWSROOM IMAGE UPLOAD
// ============================================

const allowedImageTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp"
};

const imageStorage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    callback(null, uploadDir);
  },

  filename: (_req, file, callback) => {
    const extension = allowedImageTypes[file.mimetype];

    callback(
      null,
      `${crypto.randomUUID()}${extension}`
    );
  }
});

const newsImageUpload = multer({
  storage: imageStorage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1
  },
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes[file.mimetype]) {
      return callback(
        new Error("Only JPG, PNG and WebP images are allowed.")
      );
    }

    callback(null, true);
  }
});

// ============================================
// SECURITY MIDDLEWARE
// ============================================

app.disable("x-powered-by");

app.use(
  helmet({
    contentSecurityPolicy: false
  })
);

app.use(express.json({ limit: "30kb" }));

app.use(
  express.urlencoded({
    extended: false,
    limit: "10kb"
  })
);

app.use(
  session({
    name: "shaty.sid",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 4
    }
  })
);

// ============================================
// RATE LIMITING
// ============================================

const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false
});

// ============================================
// ADMIN AUTHENTICATION
// ============================================

const requireAdmin = (req, res, next) => {
  if (req.session && req.session.isAdmin === true) {
    return next();
  }

  return res.status(401).json({
    error: "Please sign in again."
  });
};

// ============================================
// STATIC WEBSITE FILES
// ============================================
app.get("/shaty-logo.png", (req, res) => {
  res.sendFile(path.join(root, "shaty-logo.png"));
});

app.use(express.static(root, {
  index: false,
  maxAge: "1h"
}));

app.use(
  "/src",
  express.static(path.join(root, "src"), {
    maxAge: "1h"
  })
);

app.use(
  "/assets",
  express.static(path.join(root, "public", "assets"), {
    maxAge: "1d"
  })
);

// Uploaded newsroom images
app.use(
  "/uploads",
  express.static(uploadDir, {
    maxAge: "7d",
    immutable: true
  })
);

app.use(
  "/admin",
  express.static(path.join(root, "admin"), {
    index: "index.html",
    setHeaders(res) {
      res.setHeader("Cache-Control", "no-store");
    }
  })
);

// ============================================
// WEBSITE PAGES
// ============================================

app.get("/", (_req, res) => {
  res.sendFile(path.join(root, "index.html"));
});

app.get("/privacy.html", (_req, res) => {
  res.sendFile(path.join(root, "privacy.html"));
});

app.get("/terms.html", (_req, res) => {
  res.sendFile(path.join(root, "terms.html"));
});

// ============================================
// PUBLIC NEWSROOM
// ============================================

app.get("/api/news", async (_req, res) => {
  const items = await readStore("news");

  res.json({
    items: items
      .filter(item => item.published !== false)
      .sort((a, b) =>
        String(b.createdAt).localeCompare(String(a.createdAt))
      )
  });
});

// ============================================
// CONTACT FORM
// ============================================

app.post("/api/contact", contactLimiter, async (req, res) => {
  const name = clean(req.body.name);
  const email = clean(req.body.email);
  const subject = clean(req.body.subject);
  const message = clean(req.body.message);

  if (
    name.length < 2 ||
    name.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 180 ||
    subject.length > 80 ||
    message.length < 10 ||
    message.length > 5000
  ) {
    return res.status(400).json({
      error: "Please check your details and message, then try again."
    });
  }

  const items = await readStore("messages");

  items.unshift({
    id: crypto.randomUUID(),
    name,
    email,
    subject,
    message,
    read: false,
    createdAt: new Date().toISOString()
  });

  await writeStore("messages", items);

  res.status(201).json({
    ok: true
  });
});

// ============================================
// ADMIN LOGIN
// ============================================

app.post("/api/admin/login", loginLimiter, (req, res, next) => {
  const username = req.body?.username;
  const password = req.body?.password;

  if (
    !safeEqual(username, adminUsername) ||
    !safeEqual(password, adminPassword)
  ) {
    return res.status(401).json({
      error: "Incorrect username or password."
    });
  }

  req.session.regenerate(error => {
    if (error) {
      return next(error);
    }

    req.session.isAdmin = true;

    req.session.save(error => {
      if (error) {
        return next(error);
      }

      res.json({
        success: true
      });
    });
  });
});

// ============================================
// CHECK LOGIN SESSION
// ============================================

app.get(
  "/api/admin/me",
  requireAdmin,
  (_req, res) => {
    res.json({
      authenticated: true
    });
  }
);

// ============================================
// ADMIN LOGOUT
// ============================================

app.post(
  "/api/admin/logout",
  requireAdmin,
  (req, res, next) => {
    req.session.destroy(error => {
      if (error) {
        return next(error);
      }

      res.clearCookie("shaty.sid", {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production"
      });

      res.json({
        ok: true
      });
    });
  }
);

// ============================================
// ADMIN NEWSROOM - GET
// ============================================

app.get(
  "/api/admin/news",
  requireAdmin,
  async (_req, res) => {
    res.json({
      items: await readStore("news")
    });
  }
);

// ============================================
// ADMIN NEWSROOM - CREATE
// ============================================

app.post(
  "/api/admin/news",
  requireAdmin,
  newsImageUpload.single("image"),
  async (req, res) => {
    const title = clean(req.body.title);
    const category = clean(req.body.category);
    const excerpt = clean(req.body.excerpt);
    const url = clean(req.body.url || "#contact");

    if (!title || !category || !excerpt) {
      await removeUploadedFile(req.file);

      return res.status(400).json({
        error: "Title, category and description are required."
      });
    }

    const items = await readStore("news");

    const item = {
      id: crypto.randomUUID(),
      title: title.slice(0, 120),
      category: category.slice(0, 40),
      excerpt: excerpt.slice(0, 240),
      url: url.slice(0, 300),
      image: req.file ? `/uploads/${req.file.filename}` : "",
      createdAt: new Date().toISOString(),
      published: true
    };

    items.unshift(item);

    await writeStore("news", items);

    res.status(201).json({
      item
    });
  }
);

// ============================================
// ADMIN NEWSROOM - UPDATE
// ============================================

app.put(
  "/api/admin/news/:id",
  requireAdmin,
  newsImageUpload.single("image"),
  async (req, res) => {
    const items = await readStore("news");

    const index = items.findIndex(
      item => item.id === req.params.id
    );

    if (index < 0) {
      await removeUploadedFile(req.file);

      return res.status(404).json({
        error: "Article not found."
      });
    }

    const title = clean(req.body.title);
    const category = clean(req.body.category);
    const excerpt = clean(req.body.excerpt);
    const url = clean(req.body.url || "#contact");

    if (!title || !category || !excerpt) {
      await removeUploadedFile(req.file);

      return res.status(400).json({
        error: "Title, category and description are required."
      });
    }

    const oldImage = items[index].image;

    items[index] = {
      ...items[index],
      title: title.slice(0, 120),
      category: category.slice(0, 40),
      excerpt: excerpt.slice(0, 240),
      url: url.slice(0, 300),
      image: req.file
        ? `/uploads/${req.file.filename}`
        : (items[index].image || "")
    };

    await writeStore("news", items);

    if (req.file && oldImage) {
      await removeArticleImage(oldImage);
    }

    res.json({
      item: items[index]
    });
  }
);

// ============================================
// ADMIN NEWSROOM - DELETE
// ============================================

app.delete(
  "/api/admin/news/:id",
  requireAdmin,
  async (req, res) => {
    const items = await readStore("news");

    const article = items.find(
      item => item.id === req.params.id
    );

    if (!article) {
      return res.status(404).json({
        error: "Article not found."
      });
    }

    const updated = items.filter(
      item => item.id !== req.params.id
    );

    await writeStore("news", updated);

    if (article.image) {
      await removeArticleImage(article.image);
    }

    res.json({
      ok: true
    });
  }
);

// ============================================
// ADMIN ENQUIRIES - GET
// ============================================

app.get(
  "/api/admin/messages",
  requireAdmin,
  async (_req, res) => {
    res.json({
      items: await readStore("messages")
    });
  }
);

// ============================================
// ADMIN ENQUIRIES - MARK AS READ
// ============================================

app.post(
  "/api/admin/messages/:id/read",
  requireAdmin,
  async (req, res) => {
    const items = await readStore("messages");

    const item = items.find(
      message => message.id === req.params.id
    );

    if (!item) {
      return res.status(404).json({
        error: "Message not found."
      });
    }

    item.read = true;

    await writeStore("messages", items);

    res.json({
      ok: true
    });
  }
);

// ============================================
// ERROR HANDLER
// ============================================

app.use(async (error, req, res, _next) => {
  console.error("SHATY server error:", error);

  if (req.file) {
    await removeUploadedFile(req.file);
  }

  if (error instanceof multer.MulterError) {
    const message = error.code === "LIMIT_FILE_SIZE"
      ? "Image must not exceed 5 MB."
      : "There was a problem uploading the image.";

    return res.status(400).json({ error: message });
  }

  if (
    error.message === "Only JPG, PNG and WebP images are allowed."
  ) {
    return res.status(400).json({
      error: error.message
    });
  }

  res.status(500).json({
    error: "Something went wrong. Please try again."
  });
});

// ============================================
// START SERVER
// ============================================

app.listen(port, () => {
  console.log("----------------------------------");
  console.log("SHATY WEBSITE SERVER");
  console.log("----------------------------------");
  console.log(`Website: http://localhost:${port}`);
  console.log(`Admin:   http://localhost:${port}/admin`);
  console.log("Server is ready.");
  console.log("----------------------------------");
});
