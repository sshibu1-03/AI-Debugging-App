// Expected statuses for the shared test-results response.
const STATUSES = new Set(['pass', 'fail', 'error', 'not_run']);

// Check one code version's outcome.
// Missing results stay marked as not run.
function normalizeOutcome(value) {
    if (value == null) {
        return {
            status: 'not_run',
            actualOutput: '',
            error: ''
        };
    }

    if (typeof value !== 'object' || !STATUSES.has(value.status)) {
        throw new Error('The server returned an invalid test status.');
    }

    // Output and error details must be text before the view displays them.
    for (const field of ['actualOutput', 'error']) {
        if (value[field] != null && typeof value[field] !== 'string') {
            throw new Error(`The server returned invalid ${field} details.`);
        }
    }

    return {
        status: value.status,
        actualOutput: value.actualOutput ?? '',
        error: value.error ?? ''
    };
}

// Match the original and corrected code results to the submitted tests.
export function normalizeValidationResults(response, testCases) {
    if (!response || !Array.isArray(response.results)) {
        throw new Error('The server did not return a test-results array.');
    }

    const expectedIds = new Set(testCases.map(test => test.id));
    const byId = new Map();

    // Reject unknown or repeated IDs so results cannot be assigned
    // to the wrong test.
    for (const result of response.results) {
        if (
            !result ||
            !expectedIds.has(result.testId) ||
            byId.has(result.testId)
        ) {
            throw new Error(
                'The server returned an unknown or duplicate test ID.'
            );
        }

        byId.set(result.testId, {
            before: normalizeOutcome(result.before),
            after: normalizeOutcome(result.after)
        });
    }

    // Keep the user's test order, even if the server returns another order.
    // A missing result must never be treated as a passing test.
    return testCases.map(test => ({
        ...test,
        before: byId.get(test.id)?.before ?? normalizeOutcome(null),
        after: byId.get(test.id)?.after ?? normalizeOutcome(null)
    }));
}
// THIS FILE IS CURRENTLY NOT USED ! ! !
// requires the controller to call it
export class ValidationResult {
    constructor({ tests = [], success = false, incomplete = false, regressions = [], warning = null } = {}) {
        this.tests = Array.from(tests); // stores all of the tests in an array
        this.success = Boolean(success); // returns T/F if the test passes
        this.incomplete = Boolean(incomplete); // returns T/F whether if a test case could pass before fix but failed after
        this.regressions = Array.from(regressions); // stores regression names 
        this.warning = warning; // warning text
    }

    static fromResponse(response) {
        return new ValidationResult(response);
    }
}
