const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const QUESTIONS_FILE = path.join(__dirname, "questions.txt");
const RESULTS_DIR = path.join(__dirname, "results");

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function safePart(s) {
  return String(s || "")
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_\-\u0400-\u04FF]/g, "");
}

function tsFileStamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(
    d.getHours()
  )}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
}

function parseQuestionsTxt(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  const out = [];
  for (const line of lines) {
    const parts = line.split(";").map((x) => x.trim());
    if (parts.length < 5) continue;

    const question = parts[0];
    const options = parts.slice(1, 4);
    const correct = Number(parts[4]);

    if (!question) continue;
    if (options.length !== 3 || options.some((o) => !o)) continue;
    if (!(correct >= 1 && correct <= 3)) continue;

    out.push({
      id: out.length + 1,
      question,
      options,
      correctIndex: correct - 1
    });
  }
  return out;
}

app.get("/api/questions", (req, res) => {
  try {
    if (!fs.existsSync(QUESTIONS_FILE)) {
      return res.status(404).json({ error: "questions.txt not found" });
    }
    const raw = fs.readFileSync(QUESTIONS_FILE, "utf-8");
    const questions = parseQuestionsTxt(raw);
    return res.json({ questions });
  } catch (e) {
    return res.status(500).json({ error: "Failed to read questions", details: String(e) });
  }
});

app.post("/api/results", (req, res) => {
  try {
    ensureDir(RESULTS_DIR);

    const payload = req.body || {};
    const meta = payload.meta || {};
    const answers = Array.isArray(payload.answers) ? payload.answers : [];

    const nickname = safePart(meta.nickname);
    const school = safePart(meta.school);
    const className = safePart(meta.className);

    if (!nickname || !school || !className) {
      return res.status(400).json({
        error: "meta.nickname, meta.school, meta.className required"
      });
    }

    const fname = `${nickname}__${school}__${className}__${tsFileStamp()}.json`;
    const fpath = path.join(RESULTS_DIR, fname);

    const dataToSave = {
      savedAt: new Date().toISOString(),
      meta: { nickname, school, className },
      summary: payload.summary || {},
      answers
    };

    fs.writeFileSync(fpath, JSON.stringify(dataToSave, null, 2), "utf-8");
    return res.json({ ok: true, file: fname });
  } catch (e) {
    return res.status(500).json({ error: "Failed to save results", details: String(e) });
  }
});

// важно: слушаем 0.0.0.0 для Docker
app.listen(PORT, "0.0.0.0", () => {
  console.log(`DoorQuest server running: http://0.0.0.0:${PORT}`);
});
