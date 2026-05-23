const express = require("express");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || "BG-OWNER-2026";

const DATA_DIR = path.join(__dirname, "data");
const UPLOAD_DIR = path.join(__dirname, "uploads");
const DB_PATH = path.join(DATA_DIR, "db.json");

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

function defaultDb() {
  return {
    creators: {
      "Zoro BG": {
        bio: "Owner officiel de BGMods. Créateur vérifié avec FX premium.",
        verified: true,
        role: "Owner",
        panel: true,
        avatar: "",
        followers: 0,
        nitro: true,
        bg: "#122033",
        ring: "#57f06a",
        text: "#ffffff",
        fx: "#a66bff"
      }
    },
    mods: []
  };
}

function readDb() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify(defaultDb(), null, 2));
    }
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch (err) {
    console.error("DB read error:", err);
    return defaultDb();
  }
}

function writeDb(db) {
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
}

function fileSize(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
  return (bytes / 1024 / 1024 / 1024).toFixed(1) + " GB";
}

function requireAdmin(req, res, next) {
  if (req.headers["x-admin-key"] !== ADMIN_KEY) {
    return res.status(401).json({ error: "Admin seulement." });
  }
  next();
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
    cb(null, Date.now() + "-" + safe);
  }
});
const upload = multer({ storage });

app.use(cors());
app.use(express.json({ limit: "25mb" }));
app.use("/uploads", express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/state", (_req, res) => {
  res.json(readDb());
});

app.post("/api/mods", requireAdmin, upload.fields([
  { name: "image", maxCount: 1 },
  { name: "gallery", maxCount: 1 },
  { name: "file", maxCount: 1 }
]), (req, res) => {
  const db = readDb();
  const id = Date.now();

  const file = req.files?.file?.[0];
  const image = req.files?.image?.[0];
  const gallery = req.files?.gallery?.[0];

  const mod = {
    id,
    name: req.body.name || "Sans nom",
    creator: req.body.creator || "Zoro BG",
    type: req.body.type || "Mods",
    edition: req.body.edition || "Java",
    version: req.body.version || "1.21.1",
    updated: req.body.updated || new Date().toISOString().slice(0, 10),
    size: file ? fileSize(file.size) : (req.body.size || ""),
    license: req.body.license || "Free",
    short: req.body.short || "",
    long: req.body.long || "",
    downloads: 0,
    image: image ? `/uploads/${image.filename}` : "",
    gallery: gallery ? `/uploads/${gallery.filename}` : "",
    fileName: file ? file.originalname : "",
    fileUrl: file ? `/uploads/${file.filename}` : "",
    descStyle: req.body.descStyle || "normal",
    tags: req.body.tags || "",
    scan: req.body.scan || "Vérifié",
    safeMsg: req.body.safeMsg || "Fichier vérifié localement",
    visible: req.body.visible || "Public",
    note: req.body.note || ""
  };

  db.mods.unshift(mod);
  if (!db.creators[mod.creator]) {
    db.creators[mod.creator] = {
      bio: "",
      verified: mod.creator === "Zoro BG",
      role: mod.creator === "Zoro BG" ? "Owner" : "Créateur",
      panel: mod.creator === "Zoro BG",
      avatar: "",
      followers: 0,
      nitro: mod.creator === "Zoro BG",
      bg: "#122033",
      ring: "#57f06a",
      text: "#ffffff",
      fx: "#a66bff"
    };
  }
  writeDb(db);
  res.json({ ok: true, mod });
});

app.put("/api/mods/:id", requireAdmin, upload.fields([
  { name: "image", maxCount: 1 },
  { name: "gallery", maxCount: 1 },
  { name: "file", maxCount: 1 }
]), (req, res) => {
  const db = readDb();
  const id = Number(req.params.id);
  const index = db.mods.findIndex(m => m.id === id);
  if (index < 0) return res.status(404).json({ error: "Mod introuvable." });

  const old = db.mods[index];
  const file = req.files?.file?.[0];
  const image = req.files?.image?.[0];
  const gallery = req.files?.gallery?.[0];

  const updated = {
    ...old,
    name: req.body.name || old.name,
    creator: req.body.creator || old.creator,
    type: req.body.type || old.type,
    edition: req.body.edition || old.edition,
    version: req.body.version || old.version,
    updated: req.body.updated || new Date().toISOString().slice(0, 10),
    size: file ? fileSize(file.size) : (req.body.size || old.size),
    license: req.body.license || old.license,
    short: req.body.short || old.short,
    long: req.body.long || old.long,
    image: image ? `/uploads/${image.filename}` : old.image,
    gallery: gallery ? `/uploads/${gallery.filename}` : old.gallery,
    fileName: file ? file.originalname : old.fileName,
    fileUrl: file ? `/uploads/${file.filename}` : old.fileUrl,
    descStyle: req.body.descStyle || old.descStyle,
    tags: req.body.tags || old.tags,
    scan: req.body.scan || old.scan,
    safeMsg: req.body.safeMsg || old.safeMsg,
    visible: req.body.visible || old.visible,
    note: req.body.note || old.note
  };

  db.mods[index] = updated;
  writeDb(db);
  res.json({ ok: true, mod: updated });
});

app.delete("/api/mods/:id", requireAdmin, (req, res) => {
  const db = readDb();
  db.mods = db.mods.filter(m => m.id !== Number(req.params.id));
  writeDb(db);
  res.json({ ok: true });
});

app.post("/api/mods/:id/download", (req, res) => {
  const db = readDb();
  const mod = db.mods.find(m => m.id === Number(req.params.id));
  if (!mod) return res.status(404).json({ error: "Mod introuvable." });
  mod.downloads += 1;
  writeDb(db);
  res.json({ ok: true, downloads: mod.downloads, fileUrl: mod.fileUrl, fileName: mod.fileName });
});

app.post("/api/creators/:name/follow", (req, res) => {
  const db = readDb();
  const name = req.params.name;
  if (!db.creators[name]) return res.status(404).json({ error: "Créateur introuvable." });
  db.creators[name].followers = (db.creators[name].followers || 0) + 1;
  writeDb(db);
  res.json({ ok: true, followers: db.creators[name].followers });
});

app.post("/api/creators/:name/unfollow", (req, res) => {
  const db = readDb();
  const name = req.params.name;
  if (!db.creators[name]) return res.status(404).json({ error: "Créateur introuvable." });
  db.creators[name].followers = Math.max(0, (db.creators[name].followers || 0) - 1);
  writeDb(db);
  res.json({ ok: true, followers: db.creators[name].followers });
});

app.post("/api/creators", requireAdmin, upload.single("avatar"), (req, res) => {
  const db = readDb();
  const name = req.body.name || "Créateur";
  const old = db.creators[name] || {};
  db.creators[name] = {
    bio: req.body.bio || old.bio || "",
    verified: req.body.verified === "true",
    role: req.body.role || old.role || "Créateur",
    panel: req.body.panel === "true",
    avatar: req.file ? `/uploads/${req.file.filename}` : (old.avatar || ""),
    followers: old.followers || 0,
    nitro: name === "Zoro BG",
    bg: req.body.bg || old.bg || "#122033",
    ring: req.body.ring || old.ring || "#57f06a",
    text: req.body.text || old.text || "#ffffff",
    fx: req.body.fx || old.fx || "#a66bff"
  };
  writeDb(db);
  res.json({ ok: true, creator: db.creators[name] });
});

app.listen(PORT, () => {
  console.log(`BGMods server running on http://localhost:${PORT}`);
  console.log(`Admin key: ${ADMIN_KEY}`);
});
