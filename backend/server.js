// server.js

const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// For Node < 18, install node-fetch: npm i node-fetch
// const fetch = require('node-fetch'); 
// Node 18+ has fetch globally

const app = express();

// -----------------------------
// Middleware
// -----------------------------
app.use(express.json());
app.use(express.static(path.join(__dirname, '../build')));

// CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header(
    'Access-Control-Allow-Headers',
    'Origin, X-Requested-With, Content-Type, Accept, Authorization'
  );
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  next();
});

// -----------------------------
// Multer configuration
// -----------------------------
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/';
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, 'audio-' + uniqueSuffix + '.webm');
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('audio/')) cb(null, true);
    else cb(new Error('Only audio files are allowed!'), false);
  },
});

// -----------------------------
// Transcription Functions
// -----------------------------
async function transcribeWithHuggingFace(audioPath) {
  try {
    if (!process.env.HUGGINGFACE_API_KEY)
      throw new Error('Hugging Face API key missing in .env');

    const audioData = fs.readFileSync(audioPath);

    const response = await fetch(
      'https://router.huggingface.co/hf-inference/models/openai/whisper-large-v3',
      {
        headers: {
          Authorization: `Bearer ${process.env.HUGGINGFACE_API_KEY}`,
          'Content-Type': 'audio/webm;codecs=opus',
        },
        method: 'POST',
        body: audioData,
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HF API error ${response.status}: ${errorText}`);
    }

    const result = await response.json();
    return result.text || 'No transcription received';
  } catch (err) {
    console.error('HF transcription error:', err.message);
    throw err;
  }
}

async function transcribeAudio(audioPath) {
  return await transcribeWithHuggingFace(audioPath);
}

// -----------------------------
// Generate Summary & Key Points
// -----------------------------
function generateSummary(transcript) {
  if (transcript.length <= 200) return transcript;
  const sentences = transcript.split(/[.!?]+/);
  return sentences.length > 1
    ? sentences.slice(0, 2).join('. ') + '.'
    : transcript.substring(0, 200) + '...';
}

function generateKeyPoints(transcript) {
  const words = transcript.toLowerCase().split(/\s+/);
  const common = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by']);
  const freq = {};
  words.forEach((w) => {
    const clean = w.replace(/[^a-zA-Z]/g, '');
    if (clean.length > 3 && !common.has(clean)) freq[clean] = (freq[clean] || 0) + 1;
  });
  return Object.entries(freq)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([w]) => w.charAt(0).toUpperCase() + w.slice(1));
}

// -----------------------------
// Routes
// -----------------------------
app.get('/', (req, res) => {
  res.json({ message: 'Lecture Voice-to-Notes Backend is running' });
});

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    huggingFace: process.env.HUGGINGFACE_API_KEY ? 'configured' : 'not configured',
  });
});

app.post('/transcribe', upload.single('audio'), async (req, res) => {
  let filePath = null;
  try {
    if (!req.file) return res.status(400).json({ success: false, error: 'No audio file provided' });

    filePath = req.file.path;
    const transcript = await transcribeAudio(filePath);
    const summary = generateSummary(transcript);
    const keyPoints = generateKeyPoints(transcript);

    res.json({
      success: true,
      transcript,
      notes: { summary, keyPoints, wordCount: transcript.split(/\s+/).length },
    });
  } catch (err) {
    console.error('Transcription failed:', err.message);
    res.status(500).json({ success: false, error: err.message });
  } finally {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  }
});

// -----------------------------
// Error Handling
// -----------------------------
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE')
    return res.status(400).json({ success: false, error: 'File too large' });
  res.status(500).json({ success: false, error: err.message });
});

// -----------------------------
// Start Server
// -----------------------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`🔑 Hugging Face API: ${process.env.HUGGINGFACE_API_KEY ? '✅ Configured' : '❌ Missing'}`);
});
