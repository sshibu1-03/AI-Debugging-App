// Coordinates input payload and updates UI view fields
export class ApiController {
    static updateFaultLocation(file, func, line) {
        document.getElementById('faultFile').textContent = file;
        document.getElementById('faultFunction').textContent = func;
        document.getElementById('faultLine').textContent = line;
    }

    static setExplanation(text) {
        document.getElementById('aiExplanation').textContent = text;
    }

// Story 13: Display original and suggested source code.
static showSuggestedFix(originalCode, suggestedCode) {
    const original = document.getElementById('originalCode');
    const suggested = document.getElementById('suggestedFix');
    const message = document.getElementById('fixMessage');
    const copyButton = document.getElementById('copyFixButton');

    // Display the original code.
    original.textContent = originalCode || 'No original code available.';

    // Display the AI suggested correction.
    if (typeof suggestedCode === 'string' && suggestedCode.trim()) {
        suggested.textContent = suggestedCode;
        message.textContent = 'Review the suggested changes before using them.';
        copyButton.disabled = false;
    } else {
        suggested.textContent = 'No fix generated yet.';
        message.textContent = 'No suggested correction is available.';
        copyButton.disabled = true;
    }

    // Copy only the suggested correction.
    copyButton.onclick = async () => {
        try {
            await navigator.clipboard.writeText(suggestedCode);
            message.textContent = 'Suggested fix copied.';
        } catch (error) {
            message.textContent = 'Unable to copy the suggested fix.';
        }
    };
}


    // Sends the bug report to the server and returns { explanation, locations }.
    static async analyze(payload) {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed.');
        }
        return data;
    }

    // Fills the AI Recommendation panel with the server's result.
    static showResult(result) {
    this.setExplanation(result.explanation);

    // Story 13: Show code comparison.
    this.showSuggestedFix(
        result.originalCode,
        result.suggestedFix?.fixedCode
    );

        const [first, ...others] = result.locations;
        if (first) {
            this.updateFaultLocation(
                first.file,
                first.method || 'Unknown',
                first.line ? `Line ${first.line}` : 'Unknown'
            );
            document.getElementById('faultReason').textContent = first.reason;
        } else {
            this.updateFaultLocation('Not identified', '-', '-');
            document.getElementById('faultReason').textContent = '';
        }

        const list = document.getElementById('otherLocations');
        list.innerHTML = '';
        others.forEach((loc) => {
            const item = document.createElement('li');
            const where = [loc.file, loc.method, loc.line ? `line ${loc.line}` : null]
                .filter(Boolean)
                .join(' · ');
            item.textContent = `${where}: ${loc.reason}`;
            list.appendChild(item);
        });
    }

// Story 17: Request validation from the backend.
static async validate(payload) {
    const response = await fetch('/api/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || 'Validation failed.');
    }

    return data;
}

// Story 17: Display original and corrected code test results.
static showValidationResults(result) {
    const before = document.getElementById('testsBefore');
    const after = document.getElementById('testsAfter');
    const tableBody = document.getElementById('testComparisonBody');
    const message = document.getElementById('validationMessage');

    const tests = result.tests || [];

    tableBody.replaceChildren();

    if (tests.length === 0) {
        before.textContent = 'No test results';
        after.textContent = 'No test results';
        message.textContent = 'No validation evidence available.';
        return;
    }

    const getStatus = (test, key) => {
        const value = test[key];
        return typeof value === 'string'
            ? value.toLowerCase()
            : (value?.status || 'unknown').toLowerCase();
    };

    const countPassed = (key) =>
        tests.filter(test => getStatus(test, key) === 'pass').length;

    before.textContent =
        `${countPassed('before')} of ${tests.length} tests passed`;

    after.textContent =
        `${countPassed('after')} of ${tests.length} tests passed`;

    tests.forEach((test, index) => {
        const beforeStatus = getStatus(test, 'before');
        const afterStatus = getStatus(test, 'after');

        let comparison = 'No change';

        if (beforeStatus === 'fail' && afterStatus === 'pass') {
            comparison = 'Fixed';
        } else if (beforeStatus === 'pass' && afterStatus !== 'pass') {
            comparison = 'Possible regression';
        } else if (beforeStatus !== afterStatus) {
            comparison = 'Changed';
        }

        const row = document.createElement('tr');

        [
            test.name || `Test ${index + 1}`,
            beforeStatus,
            afterStatus,
            comparison
        ].forEach(value => {
            const cell = document.createElement('td');
            cell.textContent = value;
            row.appendChild(cell);
        });

        tableBody.appendChild(row);
    });

    message.textContent =
        'Validation results displayed for original and suggested code.';
}

    // Display the developer's decision for the current suggestion.
    static showDecision(message, decision = '') {
        const status = document.getElementById('decisionMessage');
        status.textContent = message;
        status.dataset.decision = decision;
        status.classList.toggle('text-secondary', !decision);
        status.classList.toggle('text-success', decision === 'accepted');
        status.classList.toggle('text-danger', decision === 'rejected');
    }

    // Shows a message under the Analyze button (red when it is an error).
    static setStatus(message, isError) {
        const status = document.getElementById('submissionStatus');
        status.textContent = message;
        status.classList.toggle('text-danger', isError);
    }

    // Disables the Analyze button and shows a spinner while waiting.
    static setLoading(isLoading) {
        const button = document.getElementById('analyzeButton');
        button.disabled = isLoading;
        button.innerHTML = isLoading
            ? '<span class="spinner-border spinner-border-sm me-2"></span>Analyzing...'
            : 'Analyze Bug';
    }
}