const express = require('express');
const { validateFix } = require('../services/validationService');

const router = express.Router();

// Runs when the browser clicks "Validate Reviewed Tests": POST /api/validate
// Body: { language, entryFile, files: [{name, content}], fix: {file, code}, testCases: [{id, name, input, expectedOutput}] }
router.post('/validate', async (req, res) => {
    const { language = 'python', entryFile, files, fix, testCases } = req.body;

    // Checks the request shape before running anything
    if (!Array.isArray(files) || files.length === 0 ||
        !files.every((f) => f && typeof f.name === 'string' && typeof f.content === 'string')) {
        return res.status(400).json({ error: 'Each source file must have a name and content.' });
    }
    if (typeof entryFile !== 'string' || !files.some((f) => f.name === entryFile)) {
        return res.status(400).json({ error: 'Select which submitted Python file to run.' });
    }
    if (!fix || typeof fix.code !== 'string' || !fix.code.trim() || !files.some((f) => f.name === fix.file)) {
        return res.status(400).json({ error: 'A suggested fix for one of the submitted files is required.' });
    }
    if (!Array.isArray(testCases) || testCases.length === 0 ||
        !testCases.every((t) => t && typeof t.id === 'string' && typeof t.input === 'string' && typeof t.expectedOutput === 'string')) {
        return res.status(400).json({ error: 'At least one valid test case is required.' });
    }

    try {
        const result = await validateFix({ language, entryFile, files, fix, testCases, timeoutMs: 5000 });
        res.json(result);
    } catch (error) {
        console.error('Validation failed:', error.message);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;