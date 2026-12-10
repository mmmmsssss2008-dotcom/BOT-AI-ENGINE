const express = require("express");
const multer = require("multer");
const cors = require("cors");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;

const ROOT = __dirname;
const UPLOADS = path.join(ROOT, "uploads");
const OUTPUTS = path.join(ROOT, "outputs");

fs.mkdirSync(UPLOADS, { recursive: true });
fs.mkdirSync(OUTPUTS, { recursive: true });

app.use(cors({
  origin: "https://cool-sun-395d.mmmmsssss2008.workers.dev"
}));

const storage = multer.diskStorage({
  destination: UPLOADS,
  filename: (req, file, cb) => {
    cb(null, crypto.randomUUID() + ".mp4");
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 300 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("video/")) {
      cb(null, true);
    } else {
      cb(new Error("يجب رفع ملف فيديو"));
    }
  }
});

const QUALITIES = {
  "720p": 720,
  "1080p": 1080,
  "1440p": 1440,
  "2160p": 2160,
  "4320p": 4320
};

const FPS_VALUES = [30, 60, 90, 120];

app.get("/", (req, res) => {
  res.json({ status: "BOT AI Engine is running" });
});

app.post("/api/enhance", upload.single("video"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "لم يتم رفع فيديو" });
  }

  const height = QUALITIES[req.body.quality];
  const fps = Number(req.body.fps);

  if (!height || !FPS_VALUES.includes(fps)) {
    fs.unlinkSync(req.file.path);
    return res.status(400).json({
      error: "الجودة أو معدل الإطارات غير مدعوم"
    });
  }

  const outputName = crypto.randomUUID() + ".mp4";
  const outputPath = path.join(OUTPUTS, outputName);

  const filter =
    `scale=-2:${height}:flags=lanczos,` +
    `minterpolate=fps=${fps}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`;

  const args = [
    "-y",
    "-i", req.file.path,
    "-vf", filter,
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "20",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "192k",
    "-movflags", "+faststart",
    outputPath
  ];

  const ffmpeg = spawn("ffmpeg", args);
  let errorLog = "";

  ffmpeg.stderr.on("data", data => {
    errorLog += data.toString();
    if (errorLog.length > 10000) {
      errorLog = errorLog.slice(-10000);
    }
  });

  ffmpeg.on("error", () => {
    fs.unlink(req.file.path, () => {});
    res.status(500).json({ error: "تعذر تشغيل FFmpeg" });
  });

  ffmpeg.on("close", code => {
    fs.unlink(req.file.path, () => {});

    if (code !== 0) {
      fs.unlink(outputPath, () => {});
      console.error(errorLog);
      return res.status(500).json({
        error: "فشلت معالجة الفيديو"
      });
    }

    res.download(outputPath, "BOT-AI-Enhanced.mp4", () => {
      fs.unlink(outputPath, () => {});
    });
  });
});

app.use((err, req, res, next) => {
  res.status(400).json({
    error: err.message || "حدث خطأ أثناء رفع الفيديو"
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`BOT AI Engine running on port ${PORT}`);
});
