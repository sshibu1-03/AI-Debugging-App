// Handles the AI's suggested fix, kept separate from the diagnosis (explanation + locations)

// Returns { suggestedFix, fixStatus, fixError? } where fixStatus is:
//   "generated" - the AI gave a valid fix
//   "none"      - the AI chose not to give a fix (sent null or left it out)
//   "rejected"  - the AI gave a fix, but it was malformed, so we don't show it
function handleFix(rawFix, files) {
    if (rawFix === null || rawFix === undefined) {
        return { suggestedFix: null, fixStatus: 'none' };
    }
    try {
        return { suggestedFix: validateFix(rawFix, files), fixStatus: 'generated' };
    } catch (err) {
        console.warn('Rejected AI fix:', err.message);
        return { suggestedFix: null, fixStatus: 'rejected', fixError: err.message };
    }
}

function validateFix(fix, files) {

    if (typeof fix !== 'object' || Array.isArray(fix)) {
        throw new Error('Validation failed: suggestedFix must be an object or null');
    }

    // the fix must target one of the files the user actually submitted
    const submitted = files.find(f => (typeof f === 'string' ? f : f.name) === fix.file);
    if (typeof fix.file !== 'string' || !submitted) {
        throw new Error(`Validation failed: suggestedFix references unknown file "${fix.file}"`);
    }

    // the one-sentence summary that explains the change
    if (typeof fix.summary !== 'string' || fix.summary.trim() === '') {
        throw new Error('Validation failed: suggestedFix requires a non-empty "summary" string');
    }

    if (typeof fix.fixedCode !== 'string' || fix.fixedCode.trim() === '') {
        throw new Error('Validation failed: suggestedFix requires a non-empty "fixedCode" string');
    }

    // removes code fences the AI may wrap around the code (e.g. ```python ... ```)
    let fixedCode = fix.fixedCode
        .replace(/^```[a-zA-Z]*\s*\n/, '')
        .replace(/\n?```\s*$/, '');

    // removes a stray first line that is just the file name (e.g. "converter.py")
    const lines = fixedCode.split('\n');
    if (lines[0].trim() === fix.file) {
        lines.shift();
        fixedCode = lines.join('\n');
    }

    // removes diff markers if the AI sent the file as a diff ("+" at the start of every line)
    const codeLines = fixedCode.split('\n');
    const nonEmpty = codeLines.filter((l) => l !== '');
    if (nonEmpty.length > 0 && nonEmpty.every((l) => l.startsWith('+'))) {
        fixedCode = codeLines.map((l) => (l.startsWith('+') ? l.slice(1) : l)).join('\n');
    }

    // a "fix" identical to the original file changes nothing, so reject it
    if (typeof submitted === 'object' && submitted.content && fixedCode.trim() === submitted.content.trim()) {
        throw new Error('Validation failed: suggestedFix is identical to the original file');
    }

    return { file: fix.file, summary: fix.summary.trim(), fixedCode };
}

module.exports = { handleFix };