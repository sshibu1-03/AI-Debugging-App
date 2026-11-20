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

// Runs a whole program (entry file + typed input) with the runner for its language
async function runProgram({ language = 'python', files, entryFile, input, timeoutMs = 5000 }) {
    const runner = runners.get(String(language).trim().toLowerCase());
    if (!runner || typeof runner.runProgram !== 'function') {
        throw new Error(`No test runner is registered for "${language}".`);
    }
    return runner.runProgram({ files, entryFile, input, timeoutMs });
}

module.exports = { runTestCase, runProgram, registerTestRunner };
