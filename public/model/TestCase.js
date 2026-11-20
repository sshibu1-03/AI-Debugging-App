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
