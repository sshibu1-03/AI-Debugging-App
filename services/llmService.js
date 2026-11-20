// Sends the prompt to the AI service and returns the AI's raw text reply.
// In mock mode (the default), it skips the AI and returns a fake answer
// that points at the first uploaded file's name.
async function callLLM(prompt, files) {
  if (process.env.LLM_MOCK !== 'false') {
    return JSON.stringify({
      explanation: 'MOCK: the loop runs one step too far, causing an index error.',
      locations: [{ file: files[0].name, method: 'exampleMethod', line: 12, reason: 'MOCK: loop condition uses <= instead of <.' }],
    });
  }

  // Sends an HTTP request to the AI service, using the API key from .env
  const response = await fetch(process.env.LLM_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.LLM_API_KEY}`,
    },

    // The conversation: system instructions first, then the user's bug report
    body: JSON.stringify({
      model: process.env.LLM_MODEL,
      messages: [
        { role: 'system', content: prompt.system },
        { role: 'user', content: prompt.user },
      ],
      temperature: 0.2, // Lower = more focused, less random (0 = predictable, 1 = creative)
      response_format: { type: 'json_object' }, // Forces the AI to reply with valid JSON only
    }),
    signal: AbortSignal.timeout(60000), // Gives up after 60 seconds so the user isn't left waiting
  });

  // If the AI service returns an error (e.g. 401 wrong key, 429 rate limit),
  // stop here and pass the error to the route, which shows it to the user
  if (!response.ok) {
    throw new Error(`AI service returned status ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content; // The AI's text is at: first choice -> message -> content
}

module.exports = { callLLM };