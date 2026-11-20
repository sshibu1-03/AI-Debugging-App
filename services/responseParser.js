function parseAIResponse(rawText, files) {

    // gets raw text and parses it to JSON
    const text = convertTextToString(rawText).trim();
    if (text === '') {
        throw new Error('Response unavailable from AI');
    }

    // apparently, AI responses can come with random symbols and ticks,
    // so it needs to be cleaned up before parsing to JSON
    // cite: copilot & https://directory.getdrafts.com/a/22z
    const jsonText = text
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '');

    const jsonData = parseJSON(jsonText);

    // gets the AI response from JSON data
    const explanation = jsonData.explanation; // returns string text made by AI
    // keeps only locations that point to a file the user actually submitted 
    const fileNames = files.map(f => typeof f === 'string' ? f : f.name);
    const locations = Array.isArray(jsonData.locations)
        ? jsonData.locations.filter(loc => loc && fileNames.includes(loc.file))
        : jsonData.locations;

    // validate results!
    validateResult(explanation, locations, files);
    return {explanation, locations, rawFix: jsonData.suggestedFix};
}

function convertTextToString(rawText) {

    if (rawText === null || rawText === undefined) {
        throw new Error('Response unavailable from AI');
    }

    return rawText.toString();
}

function parseJSON(text) {

    // cite: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/parse#syntax
    try {
        return JSON.parse(text);
    } catch (err) {
        throw new Error('Invalid JSON from AI');
    }
}

function validateResult(explanation, locations, files) {

    // checks explanation
    if (typeof explanation !== 'string' || explanation.trim() === '') {
        throw new Error('Validation failed: explanation is not a string or is null');
    }

    // checks locations
    if (!Array.isArray(locations)) {
        throw new Error('Validation failed: locations is not an array');
    }

    // checks files
    const fileNamesArray = files.map(f => typeof f === 'string' ? f : f.name);
    const validFiles = new Set(fileNamesArray);

    // checks individual objects in the locations array
    for (let i = 0; i < locations.length; i++) {
        const loc = locations[i];
        
        if (typeof loc !== 'object' || loc === null) {
            throw new Error(`Validation failed: Location at index ${i} must be an object.`);
        }

        if (typeof loc.file !== 'string' || loc.file.trim() === '') {
            throw new Error(`Validation failed: Location at index ${i} requires a non-empty "file" string.`);
        }

        if (loc.method != null && typeof loc.method !== 'string') {
            throw new Error(`Validation failed: Location at index ${i} "method" must be a string or null.`);
        }

        if (loc.line != null && (!Number.isInteger(loc.line) || loc.line < 1)) {
            throw new Error(`Validation failed: Location at index ${i} requires a valid positive integer for "line".`);
        }

        if (typeof loc.reason !== 'string' || loc.reason.trim() === '') {
            throw new Error(`Validation failed: Location at index ${i} requires a non-empty "reason" string.`);
        }

        if (!validFiles.has(loc.file)) {
            throw new Error(
                `Validation failed: Location at index ${i} references unknown file "${loc.file}".`
            );
        }
    }
}

// node.js syntax
module.exports = { parseAIResponse };
