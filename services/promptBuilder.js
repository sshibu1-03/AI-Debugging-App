// Max characters sent per file, so large files don't hit the AI's size limit or cost extra
const MAX_CHARS_PER_FILE = 8000;

// Turns the bug report into two messages for the AI: instructions (system) and the report (user)
function buildPrompt(report) {
  // Combines every uploaded file into one block of text, each with a "--- FILE: name ---" header
  const fileText = report.files
    .map((f) =>
      `--- FILE: ${f.name} ---\n${f.content.slice(0, MAX_CHARS_PER_FILE)}` // Keeps only the first 8,000 characters
    )
    .join('\n\n'); // Blank line between files

  // System message: tells the AI its role and to reply ONLY in this exact JSON shape (explanation, fault locations, and a separate suggested fix), and how the fix should be written
  const system =
    `You are a debugging assistant for small ${report.language} programs. ` +
    'Reply with ONLY a JSON object, no extra text, in this exact shape: ' +

    '{"explanation": string, ' +
    '"locations": [{"file": string, "method": string, "line": number, "reason": string}],' +
    '"suggestedFix": {"file": string, "summary": string, "fixedCode": string}}. ' +
    
    'List the most likely location first. Only use file names that appear in the submitted files. ' +
    'Use null for an unknown method or line. ' +

    'For suggestedFix: change only the file that contains the bug, make the smallest change that fixes it, ' +
    'and do not change unrelated code. "fixedCode" must be the COMPLETE corrected file, not just the changed lines. ' +

    '"summary" is one sentence describing the change. ' +
    'Put code ONLY in suggestedFix.fixedCode, never in explanation or reason. ' +
    'If you are not confident about a fix, set suggestedFix to null.';

  // User message: the bug report, one labeled section per part. Empty optional fields become "(none provided)" so the AI knows they're missing
  const user = [
    `BUG DESCRIPTION:\n${report.description}`,
    `ERROR MESSAGE / STACK TRACE:\n${report.errorInfo || '(none provided)'}`,
    `FAILING TEST RESULTS:\n${report.failingTests || '(none provided)'}`,
    `SOURCE FILES:\n${fileText}`,
  ].join('\n\n'); // Blank line between sections

  // Sends both messages back to the route, which passes them to callLLM()
  return { system, user };
}

// Lets routes/api.js load this function
module.exports = { buildPrompt };
