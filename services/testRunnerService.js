// Runs the user's Python tests on the server (stories 15/16) and judges a fix (story 20)
const { execFile } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const TEST_TIMEOUT_MS = 30000; // stop runaway code (e.g. an infinite loop) after 30 seconds

// Copies the submitted files into a temporary folder, optionally swapping one file for the
// AI's fixed version, runs the tests there, then deletes the folder.
async function runTests(files, replaceFile = null, replaceCode = null) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-debug-'));
    try {
        for (const f of files) {
            const name = path.basename(f.name); // basename stops names like "../x.py" escaping the folder
            const content = name === replaceFile ? replaceCode : f.content;
            await fs.writeFile(path.join(dir, name), content);
        }
        const run = await runPython(dir);
        return summarize(run);
    } finally {
        await fs.rm(dir, { recursive: true, force: true });
    }
}

// Runs "python -m unittest discover" (finds every test*.py file) inside the folder
function runPython(dir) {
    return new Promise((resolve) => {
        execFile(
            process.env.PYTHON_CMD || 'python',
            ['-m', 'unittest', 'discover', '-p', 'test*.py'],
            { cwd: dir, timeout: TEST_TIMEOUT_MS },
            (err, stdout, stderr) => {
                resolve({
                    output: stdout + stderr,              // unittest prints its results to stderr
                    notFound: Boolean(err && err.code === 'ENOENT'),
                    timedOut: Boolean(err && err.killed),
                });
            }
        );
    });
}

// Turns unittest's text output into numbers the app can use
function summarize({ output, notFound, timedOut }) {
    if (notFound) return { ran: false, error: 'Python was not found on the server. Set PYTHON_CMD in .env.' };
    if (timedOut) return { ran: false, error: `Tests took longer than ${TEST_TIMEOUT_MS / 1000} seconds.` };

    const ranMatch = output.match(/Ran (\d+) tests?/);
    if (!ranMatch || ranMatch[1] === '0') return { ran: false, error: 'No tests were found (test files must be named test*.py).' };

    const total = Number(ranMatch[1]);
    const failures = Number((output.match(/failures=(\d+)/) || [])[1] || 0);
    const errors = Number((output.match(/errors=(\d+)/) || [])[1] || 0);
    const failedTests = [...output.matchAll(/^(?:FAIL|ERROR): (\S+)/gm)].map((m) => m[1]);

    return { ran: true, total, passed: total - failures - errors, failed: failures + errors, failedTests };
}

// Story 20: a fix is "verified" only when the test evidence supports it
function judgeFix(before, after) {
    if (!after.ran) {
        return { verified: false, reason: `Tests could not run on the suggested code: ${after.error}` };
    }
    if (!before.ran) {
        return { verified: false, reason: `Tests could not run on the original code, so there is nothing to compare: ${before.error}` };
    }
    if (before.failed === 0) {
        return { verified: false, reason: 'All tests already passed before the fix, so the tests cannot show that the fix corrects anything.' };
    }
    if (after.total < before.total) {
        return { verified: false, reason: 'The suggested code crashed before all tests could run (for example, a syntax error), so fewer tests ran than on the original.' };
    }
    if (after.failed > 0) {
        return { verified: false, reason: `${after.failed} test(s) still fail with the suggested code.` };
    }
    return { verified: true, reason: `All ${after.total} tests pass; ${before.failed} previously failing test(s) now pass.` };
}

module.exports = { runTests, judgeFix };