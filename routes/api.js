const express = require('express');

// Loads the service files: prompt builder, AI caller, reply checker, suggestion fixer, test runner
const { buildPrompt } = require('../services/promptBuilder');
const { callLLM } = require('../services/llmService');
const { parseAIResponse } = require('../services/responseParser');
const { handleFix } = require('../services/fixSuggestionService');
const { runTests, judgeFix } = require('../services/testRunnerService');

const router = express.Router();

// Runs when the browser sends a bug report to POST /api/analyze
router.post('/analyze', async (req, res) => {
  // Receives the bug report from the browser
  const { language, description, errorInfo, failingTests, files } = req.body;

  // Checks the input and rejects the request if something required is missing
  if (!description || description.trim() === '') {
    return res.status(400).json({ error: 'Bug description is required.' });
  }
  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: 'Select at least one source file.' });
  }

  // Check if every file has a name and text content
  if (!files.every((f) => f && typeof f.name === 'string' && typeof f.content === 'string')) {
    return res.status(400).json({ error: 'Each file must have a name and content.' });
  }

  // Builds the prompt, calls the AI, checks its reply, and sends the result back
  try {
    const prompt = buildPrompt({ language, description, errorInfo, failingTests, files });
    const rawText = await callLLM(prompt, files);
    const { explanation, locations, rawFix } = parseAIResponse(rawText, files);
    const fix = handleFix(rawFix, files); // { suggestedFix, fixStatus, fixError? }
    
    // Stories 16 + 20: run the same tests on the original and the suggested code,
    // and only call the fix verified when the test results support it
    let validation = null;
    if (fix.fixStatus === 'generated') {
      const before = await runTests(files);
      const after = await runTests(files, fix.suggestedFix.file, fix.suggestedFix.fixedCode);
      validation = { before, after, ...judgeFix(before, after) };
    }

    res.json({ explanation, locations, ...fix, validation });
  } 
  
  catch (err) {
    // If anything above fails, log the real error and send a readable message instead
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