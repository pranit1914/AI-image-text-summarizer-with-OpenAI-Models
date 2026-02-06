require("dotenv").config();
const express = require("express");
const axios = require("axios");
const connectDB = require("./db.js");
const AiLog = require("./models/AiLog");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Connect MongoDB
connectDB();

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// 🔹 Summarization Endpoint
app.post("/summarize", async (req, res) => {
  const { text } = req.body;
  
  if (!text) {
    return res.status(400).json({ error: "Missing 'text' in request body" });
  }
  
  if (!OPENAI_API_KEY) {
    return res.status(500).json({ error: "Missing OPENAI_API_KEY in environment" });
  }
  
  try {
    const response = await axios.post(
      "https://api.openai.com/v1/chat/completions",
      {
        model: "gpt-3.5-turbo",
        messages: [
          { role: "system", content: "You are a helpful summarizer." },
          { role: "user", content: `Summarize this text: ${text}` }
        ],
        max_tokens: 100,
      },
      {
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const summary = response.data.choices[0].message.content;

    // Save to DB
    await AiLog.create({ type: "summarize", user_input: text, ai_output: summary });

    res.json({ summary });
  } catch (error) {
    console.error("❌ Summarize Error:", error.response?.status, error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || error.message,
      status: error.response?.status
    });
  }
});

// 🔹 Image Generation Endpoint
app.post("/generate-image", async (req, res) => {
  const { prompt } = req.body;
  
  if (!prompt) {
    return res.status(400).json({ error: "Missing 'prompt' in request body" });
  }
  
  if (!OPENAI_API_KEY) {
    return res.status(500).json({ error: "Missing OPENAI_API_KEY in environment" });
  }
  
  try {
    const response = await axios.post(
      "https://api.openai.com/v1/images/generations",
      {
        prompt: prompt,
        n: 1,
        size: "512x512"
      },
      {
        headers: {
          "Authorization": `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        }
      }
    );

    const imageUrl = response.data.data[0].url;

    // Save to DB
    await AiLog.create({ type: "image", user_input: prompt, ai_output: imageUrl });

    res.json({ image_url: imageUrl });
  } catch (error) {
    console.error("❌ Image Generation Error:", error.response?.status, error.response?.data || error.message);
    res.status(error.response?.status || 500).json({ 
      error: error.response?.data?.error?.message || error.message,
      status: error.response?.status
    });
  }
});

// 🔹 Get Logs
app.get("/logs", async (req, res) => {
  const logs = await AiLog.find().sort({ created_at: -1 });
  res.json(logs);
});

// 🔹 Health Check
app.get("/health", (req, res) => {
  res.json({ status: "OK", message: "Server is running" });
});

// 🔹 404 Handler
app.use((req, res) => {
  res.status(404).json({ 
    error: "Endpoint not found", 
    path: req.path,
    method: req.method,
    available_endpoints: [
      "POST /summarize",
      "POST /generate-image",
      "GET /logs",
      "GET /health"
    ]
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
