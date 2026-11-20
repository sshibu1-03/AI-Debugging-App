const STATUS_LABELS = {
    pass: 'Passed',
    fail: 'Failed',
    error: 'Execution error',
    not_run: 'Not run'
};

export class ValidationView {
    constructor() {
        // Add Story 18 below the existing comparison panel.
        this.section = document.createElement('section');
        this.section.className = 'border-top mt-3 pt-3';
        this.section.setAttribute('aria-labelledby', 'failedTestsHeading');

        this.section.innerHTML = `
            <h4 id="failedTestsHeading" class="h6 fw-bold">
                Previously Failing Tests
            </h4>

            <p id="failedTestsSummary"
               class="small"
               role="status"
               aria-live="polite"></p>

            <div id="failedTestsTable" class="table-responsive" hidden>
                <table class="table table-sm align-top small">
                    <caption>
                        Outcomes for tests that failed or encountered an
                        execution error on the original code.
                    </caption>
                    <thead>
                        <tr>
                            <th scope="col">Test</th>
                            <th scope="col">Before Fix</th>
                            <th scope="col">After Fix</th>
                        </tr>
                    </thead>
                    <tbody id="failedTestsRows"></tbody>
                </table>
            </div>
        `;

        document.getElementById('testsBefore')
            .closest('.card-body')
            .appendChild(this.section);

        this.summary = document.getElementById('failedTestsSummary');
        this.table = document.getElementById('failedTestsTable');
        this.rows = document.getElementById('failedTestsRows');

        this.reset();
    }

    // Clear old results when inputs change or another validation starts.
    reset(
        message = 'Run validation to check which original failures were addressed.'
    ) {
        this.rows.replaceChildren();
        this.table.hidden = true;
        this.summary.className = 'small text-secondary';
        this.summary.textContent = message;
    }

    // Story 18 focuses on failures and execution errors from the original code.
    render(results) {
        const failed = results.filter(test =>
            ['fail', 'error'].includes(test.before.status)
        );

        const incomplete = results.some(test =>
            test.before.status === 'not_run' ||
            test.after.status === 'not_run'
        );

        this.rows.replaceChildren();
        this.table.hidden = failed.length === 0;

        for (const test of failed) {
            const row = document.createElement('tr');
            const name = document.createElement('th');

            name.scope = 'row';
            name.className = 'text-break';
            name.textContent = test.name;

            this.appendText(name, 'Input', test.input);
            this.appendText(name, 'Expected output', test.expectedOutput);

            row.append(
                name,
                this.outcomeCell(test.before),
                this.outcomeCell(test.after)
            );

            this.rows.appendChild(row);
        }

        // These counts describe original failures only.
        // They do not approve the correction or claim overall success.
        const count = status =>
            failed.filter(test => test.after.status === status).length;

        let message = failed.length
            ? `${failed.length} previously failing test(s): ` +
              `${count('pass')} now pass, ` +
              `${count('fail')} still fail, ` +
              `${count('error')} have execution errors, ` +
              `${count('not_run')} were not run after the fix.`
            : 'No original test failures were reported.';

        if (incomplete) {
            message +=
                ' Some test evidence is missing; validation is incomplete.';
        }

        this.summary.textContent = message;

        const needsAttention = incomplete ||
            failed.some(test => test.after.status !== 'pass');

        this.summary.className = needsAttention
            ? 'small text-warning-emphasis'
            : 'small text-secondary';
    }

    // Display the runner's status, captured output, and error details.
    outcomeCell(outcome) {
        const cell = document.createElement('td');
        const status = document.createElement('strong');

        status.textContent = STATUS_LABELS[outcome.status];
        status.className = outcome.status === 'pass'
            ? 'text-success'
            : outcome.status === 'not_run'
                ? 'text-secondary'
                : 'text-danger';

        cell.appendChild(status);

        if (outcome.status !== 'not_run') {
            this.appendText(cell, 'Output', outcome.actualOutput);
        }

        if (outcome.error) {
            this.appendText(cell, 'Details', outcome.error);
        }

        return cell;
    }

    // Preserve whitespace and display user-provided content as plain text.
    appendText(parent, label, value) {
        const title = document.createElement('div');
        title.className = 'text-secondary fw-normal mt-2';
        title.textContent = label;

        const content = document.createElement('pre');
        content.className = 'fw-normal mb-0';
        content.style.whiteSpace = 'pre-wrap';
        content.style.overflowWrap = 'anywhere';
        content.textContent = value === '' ? '(empty)' : value;

        parent.append(title, content);
    }
}