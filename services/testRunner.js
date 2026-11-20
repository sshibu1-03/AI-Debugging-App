const pythonRunner = require('./testRunners/pythonTestRunner');

const runners = new Map([
    ['python', pythonRunner]
]);

function registerTestRunner(language, runner) {
    if (!language || typeof language !== 'string') throw new Error('A language name is required.');
    if (!runner || typeof runner.runTestCase !== 'function') {
        throw new Error(`Invalid test runner for "${language}".`);
    }
    runners.set(language.trim().toLowerCase(), runner);
}

async function runTestCase({ language = 'python', sourceCode, testCase, timeoutMs = 5000 }) {
    const normalizedLanguage = String(language).trim().toLowerCase();
    const runner = runners.get(normalizedLanguage);
    if (!runner) {
        throw new Error(`No test runner is registered for "${language}".`);
    }
    return runner.runTestCase({ sourceCode, testCase, timeoutMs });
}

module.exports = { runTestCase, registerTestRunner };
