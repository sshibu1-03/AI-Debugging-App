
const MAX_CHARS_PER_FILE = 8000;

function buildPrompt(report) {
  const fileText = report.files
    .map((f) =>
      `--- FILE: ${f.name} ---\n${f.content.slice(0, MAX_CHARS_PER_FILE)}`
    )
    .join('\n\n');

  const system =
    `You are a debugging assistant for small ${report.language} programs. ` +
    'Reply with ONLY a JSON object, no extra text, in this exact shape: ' +
    '{"explanation": string, "locations": [{"file": string, "method": string, "line": number, "reason": string}]}. ' +
    'List the most likely location first. Only use file names that appear in the submitted files. ' +
    'Use null for an unknown method or line.';

  const user = [
    `BUG DESCRIPTION:\n${report.description}`,
    `ERROR MESSAGE / STACK TRACE:\n${report.errorInfo || '(none provided)'}`,
    `FAILING TEST RESULTS:\n${report.failingTests || '(none provided)'}`,
    `SOURCE FILES:\n${fileText}`,
  ].join('\n\n');

  return { system, user };
}

module.exports = { buildPrompt };
