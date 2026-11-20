const express = require('express');
const { validateFix } = require('../services/validationService');

const router = express.Router();

router.post('/validate', async (req, res) => {
    const { language = 'python', originalCode, suggestedCode, testCases } = req.body;

    if (typeof originalCode !== 'string' || !originalCode.trim()) {
        return res.status(400).json({ error: 'Original source code is required.' });
    }
    if (typeof suggestedCode !== 'string' || !suggestedCode.trim()) {
        return res.status(400).json({ error: 'Suggested source code is required.' });
    }
    if (!Array.isArray(testCases) || testCases.length === 0) {
        return res.status(400).json({ error: 'At least one test case is required.' });
    }

    try {
        const result = await validateFix({
            language,
            originalCode,
            suggestedCode,
            testCases,
            timeoutMs: 5000
        });
        res.json(result);
    } catch (error) {
        console.error('Validation failed:', error.message);
        res.status(400).json({ error: error.message });
    }
});

module.exports = router;
