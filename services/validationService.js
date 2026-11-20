const { runProgram } = require('./testRunner');

// Compares printed output the way a person would: ignores Windows vs Mac line endings
// and trailing spaces/blank lines at the end
function sameOutput(actual, expected) {
    const clean = (text) => String(text).replace(/\r\n/g, '\n').trimEnd();
    return clean(actual) === clean(expected);
}

// Turns one program run into the outcome shape the page expects: { status, actualOutput, error }
function toOutcome(run, expectedOutput) {
    if (run.timedOut) {
        return { status: 'error', actualOutput: run.stdout, error: 'Test execution timed out.' };
    }
    if (run.exitCode !== 0) {
        return { status: 'error', actualOutput: run.stdout, error: run.stderr.trim() || `Python exited with code ${run.exitCode}.` };
    }
    return {
        status: sameOutput(run.stdout, expectedOutput) ? 'pass' : 'fail',
        actualOutput: run.stdout,
        error: ''
    };
}

// Story 16 + 20: runs every test on the original files and on the files with the fix applied,
// using the same entry file, inputs and time limit, then decides whether the fix is proven
async function validateFix({ language = 'python', entryFile, files, fix, testCases, timeoutMs }) {
    // the suggested version = the original files, with the fixed file swapped in
    const suggestedFiles = files.map((file) =>
        file.name === fix.file ? { name: file.name, content: fix.code } : file
    );

    const results = [];
    for (const test of testCases) {
        const settings = { language, entryFile, input: test.input, timeoutMs };
        const before = toOutcome(await runProgram({ ...settings, files }), test.expectedOutput);
        const after = toOutcome(await runProgram({ ...settings, files: suggestedFiles }), test.expectedOutput);
        results.push({ testId: test.id, name: test.name, before, after });
    }

    const previouslyFailing = results.filter((r) => r.before.status !== 'pass');
    const regressions = results.filter((r) => r.before.status === 'pass' && r.after.status !== 'pass').map((r) => r.name);
    const incomplete = results.some((r) => r.after.status === 'error');
    const allFixed = previouslyFailing.every((r) => r.after.status === 'pass');

    // Story 20: successful ONLY if something was failing, every one of those now passes,
    // nothing that passed before now fails, and no run on the suggested code crashed
    const success = previouslyFailing.length > 0 && allFixed && regressions.length === 0 && !incomplete;

    let warning = null;
    if (!success) {
        if (previouslyFailing.length === 0) warning = 'All tests already passed on the original code, so they cannot show that the fix corrects anything.';
        else if (incomplete) warning = 'Validation is incomplete: the suggested code crashed or timed out on at least one test.';
        else if (regressions.length > 0) warning = `The fix breaks test(s) that passed before: ${regressions.join(', ')}.`;
        else warning = 'Not every previously failing test passes with the suggested code.';
    }

    return { results, regressions, incomplete, success, warning };
}

module.exports = { validateFix };