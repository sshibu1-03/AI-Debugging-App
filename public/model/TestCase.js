// Shared checks for tests entered in the form or imported from JSON.
// Keep these limits and the name-length check in sync with upload.html.
export const MAX_TEST_CASES = 25;
export const MAX_TEST_FILE_BYTES = 64 * 1024;
const MAX_TEXT_LENGTH = 4000;

// Check one test and return the fields used by the controller and API payload.
export function normalizeTestCase(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error('Each test must be an object with a name, input, and expectedOutput.');
    }

    const name = typeof value.name === 'string' ? value.name.trim() : '';

    if (!name || name.length > 100) {
        throw new Error('Give each test a name between 1 and 100 characters.');
    }

    // Empty strings are valid for programs that need no input or print nothing.
    for (const field of ['input', 'expectedOutput']) {
        if (typeof value[field] !== 'string' || value[field].length > MAX_TEXT_LENGTH) {
            throw new Error(`${name}: ${field} must be text of at most ${MAX_TEXT_LENGTH} characters.`);
        }
    }

    // Whitespace can change a program's input or output, so only trim the name.
    return {
        name,
        input: value.input,
        expectedOutput: value.expectedOutput
    };
}

// Read an uploaded JSON array. The controller assigns IDs when adding the tests.
export function parseTestCases(text) {
    let values;

    try {
        values = JSON.parse(text);
    } catch {
        throw new Error('The test file must contain a valid JSON array.');
    }

    if (!Array.isArray(values) || values.length === 0 || values.length > MAX_TEST_CASES) {
        throw new Error(`Provide an array containing 1 to ${MAX_TEST_CASES} tests.`);
    }

    // Apply the same field checks used for manually entered tests.
    return values.map(normalizeTestCase);
}

// Check the complete list, including duplicate names and IDs, before using it.
export function validateTestCases(values) {
    if (!Array.isArray(values) || values.length === 0 || values.length > MAX_TEST_CASES) {
        throw new Error(`Select between 1 and ${MAX_TEST_CASES} tests.`);
    }

    const ids = new Set();
    const names = new Set();

    return values.map(value => {
        const test = normalizeTestCase(value);

        // Treat names such as "Empty input" and "empty input" as duplicates.
        const nameKey = test.name.toLowerCase();

        // Stable IDs let the results view match each outcome to its original test.
        if (typeof value.id !== 'string' || !value.id.trim() || ids.has(value.id)) {
            throw new Error('Each test must have a unique ID. Remove the duplicate and add it again.');
        }

        if (names.has(nameKey)) {
            throw new Error(`A test named "${test.name}" already exists. Use a different name.`);
        }

        ids.add(value.id);
        names.add(nameKey);

        // Return only test data; selection and other UI state stay in the controller.
        return { id: value.id, ...test };
    });
}
export class TestCase {
    constructor({ name, input = [], expected = null, function: functionName = null, code = null } = {}) {
        this.name = String(name || '').trim();
        this.input = input;
        this.expected = expected;
        this.function = functionName ? String(functionName) : null;
        this.code = code ? String(code) : null;
    }

    // checks if input is a valid testCase for the program
    validate() {
        if (!this.name) return 'Test case name is required.';
        if (this.code) return null;
        if (!this.function) return `Test "${this.name}" requires a function name or test code.`;
        if (!Array.isArray(this.input)) return `Test "${this.name}" has invalid input.`;
        if (this.expected === null || this.expected === undefined) return `Test "${this.name}" requires an expected result.`;
        return null;
    }

    // converts it JSON text so it can be saved or sent over
    toJSON() {
        return {
            name: this.name,
            input: this.input,
            expected: this.expected,
            function: this.function,
            code: this.code
        };
    }

    // takes the raw JSON text and converts it into a TestCase object
    static parseJson(text) {
        const parsed = JSON.parse(text);
        const cases = Array.isArray(parsed) ? parsed : parsed.testCases;
        if (!Array.isArray(cases)) throw new Error('Test cases must be a JSON array.');
        return cases.map((test) => new TestCase(test));
    }
}
