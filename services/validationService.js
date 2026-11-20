const { runTestCase } = require('./testRunner');

// checks that test cases contain required values
function normalizeTestCases(testCases) {
    if (!Array.isArray(testCases) || testCases.length === 0) {
        throw new Error('At least one test case is required.');
    }

    for (const test of testCases) {
        if (!test || typeof test !== 'object') throw new Error('Each test case must be an object.');
        if (!String(test.name || '').trim()) throw new Error('Each test case requires a name.');
        if (!test.code && (!test.function || !Array.isArray(test.input) || test.expected === undefined)) {
            throw new Error(`Test "${test.name}" is invalid. Provide function, input, and expected, or test code.`);
        }
    }
}

async function validateFix({ language = 'python', originalCode, suggestedCode, testCases, timeoutMs }) {
    normalizeTestCases(testCases);
    // after normalizing the test cases, check that both the original and suggested code exist
    if (typeof originalCode !== 'string' || !originalCode.trim()) throw new Error('Original source code is required.');
    if (typeof suggestedCode !== 'string' || !suggestedCode.trim()) throw new Error('Suggested source code is required.');

    // initialize variables
    const tests = [];
    const regressions = [];
    let incomplete = false;

    // goes through each test case
    for (const testCase of testCases) {
        // runTestCase is from TestRunner.js: stores pass, fail, or execution-errors
        const before = await runTestCase({ language, sourceCode: originalCode, testCase, timeoutMs }); // stores the results before
        const after = await runTestCase({ language, sourceCode: suggestedCode, testCase, timeoutMs }); // stores the results after
        const beforeStatus = before.status;
        const afterStatus = after.status;

        if (beforeStatus === 'execution_error' || afterStatus === 'execution_error') incomplete = true;

        // comparison starts with default vallue 'no change' and gets reassigned if specific
        // conditions are met as the code compares the before and after statuses
        let comparison = 'No change';
        if (beforeStatus === 'fail' && afterStatus === 'pass') comparison = 'Fixed';
        else if (beforeStatus === 'pass' && afterStatus !== 'pass') {
            comparison = 'Possible regression'; // such as here
            regressions.push(testCase.name);
        } else if (beforeStatus !== afterStatus) comparison = 'Changed'; // and here

        tests.push({ name: testCase.name, before, after, comparison });
    }

    const previouslyFailing = tests.filter((test) =>
        test.before.status === 'fail' || test.before.status === 'execution_error'
    );
    const fixesResolved = previouslyFailing.every((test) => test.after.status === 'pass');
    const success = !incomplete && previouslyFailing.length > 0 && fixesResolved && regressions.length === 0;

    // returns test name, before status, after status, possible regression/incomplete, success, and a warning.
    return {
        tests,
        regressions,
        incomplete,
        success,
        warning: success
            ? null
            : incomplete
                ? 'Validation is incomplete because one or more test runs encountered an execution error.'
                : previouslyFailing.length === 0
                    ? 'Validation cannot confirm the fix because no previously failing test was identified.'
                    : 'The correction is not marked successful because required test evidence did not pass.'
    };
}

module.exports = { validateFix };
