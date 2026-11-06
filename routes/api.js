const express = require('express');
const { buildPrompt } = require('../services/promptBuilder');
const { callLLM } = require('../services/llmService');
const { parseAIResponse } = require('../services/responseParser');

const router = express.Router();

router.post('/analyze', async (req, res) => {
  const { language, description, errorInfo, failingTests, files } = req.body;

  if (!description || description.trim() === '') {
    return res.status(400).json({ error: 'Bug description is required.' });
  }
  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: 'Select at least one source file.' });
  }

  try {
    const prompt = buildPrompt({ language, description, errorInfo, failingTests, files });
    const rawText = await callLLM(prompt, files);
    const result = parseAIResponse(rawText, files);
    res.json(result);
  } catch (err) {
    console.error('Analysis failed:', err.message);
    let message = err.message;
    if (err.name === 'TimeoutError') {
      message = 'The AI service took too long to respond. Please try again.';
    } else if (err.message === 'fetch failed') {
      message = 'Could not reach the AI service. Check your internet connection and LLM_API_URL.';
    }
    res.status(502).json({ error: message });
  }
});

module.exports = router;