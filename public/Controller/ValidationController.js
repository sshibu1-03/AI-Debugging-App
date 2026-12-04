import { normalizeValidationResults } from '../model/ValidationResult.js';
import { ValidationView } from '../view/ValidationView.js';

export class ValidationController {
    constructor(uploadController) {
        this.upload = uploadController;
        this.view = new ValidationView();

        this.button = document.getElementById('validateTestsButton');
        this.entryFile = document.getElementById('validationEntryFile');
        this.status = document.getElementById('validationStatus');

        // Track requests so late responses cannot replace newer results.
        this.analysisRevision = 0;
        this.validationRevision = 0;
        this.report = null;
        this.fix = null;
        this.request = null;
        this.busy = false;

        this.button.addEventListener('click', () => this.validate());

        // Test changes clear results while keeping the analyzed source.
        document.addEventListener(
            'testcases:changed',
            () => this.resetResults()
        );

        this.entryFile.addEventListener(
            'change',
            () => this.resetResults()
        );

        // A correction belongs to the report used to generate it.
        for (const id of [
            'programmingLanguage',
            'bugDescription',
            'errorInfo',
            'failingTests'
        ]) {
            document.getElementById(id).addEventListener(
                'input',
                () => this.clearAnalysis()
            );
        }

        this.upload.fileInput.addEventListener('change', () => {
            this.updateEntryFiles();
            this.clearAnalysis();
        });

        this.updateEntryFiles();
        this.updateAvailability();
    }

    // Choose which submitted Python file the backend should launch.
    updateEntryFiles() {
        const previous = this.entryFile.value;
        const files = this.upload.getSelectedFiles();

        this.entryFile.replaceChildren();

        for (const file of files) {
            this.entryFile.add(new Option(file.name, file.name));
        }

        if (files.length === 0) {
            this.entryFile.add(
                new Option('Select source files above', '')
            );
        }

        if (files.some(file => file.name === previous)) {
            this.entryFile.value = previous;
        }

        this.entryFile.disabled = files.length === 0;
    }

    // Clear the correction when its source files or report change.
    clearAnalysis() {
        this.analysisRevision += 1;
        this.report = null;
        this.fix = null;
        this.onAnalysisCleared?.();
        this.resetResults();
    }

    // app.js keeps this revision until its analysis request completes.
    beginAnalysis() {
        this.clearAnalysis();
        return this.analysisRevision;
    }

    // Expected analysis field:
    // fix: { file: 'submitted-file.py', code: 'complete corrected source' }
    setAnalysis(report, result, revision) {
        if (revision !== this.analysisRevision) return;

        this.report = report;

        const fix = result.suggestedFix;

        this.fix = fix &&
            typeof fix.file === 'string' &&
            typeof fix.fixedCode === 'string' &&
            fix.fixedCode.trim() &&
            report.files.some(file => file.name === fix.file)
            ? { file: fix.file, code: fix.fixedCode }
            : null;

        this.resetResults();
    }

    // Cancel pending browser requests and remove stale results.
    // The user's entered tests remain available.
    resetResults() {
        this.validationRevision += 1;
        this.request?.abort();
        this.request = null;
        this.busy = false;

        this.upload.testPanel.disabled = this.upload.importingTests;

        this.view.reset();
        // Story 20: tell the page to clear any old verdict, so a "Fix verified"
        // message never stays on screen for tests that have not been validated
        document.dispatchEvent(new CustomEvent('validation:reset'));
        this.updateAvailability();
    }

    // Build the request from the analyzed source and reviewed test cases.
    getPayload() {
        if (!this.report) {
            throw new Error(
                'Analyze the current source code to get a suggested correction first.'
            );
        }

        if (!this.fix) {
            throw new Error(
                'This analysis did not return a suggested correction. ' +
                'Test validation is not available yet.'
            );
        }

        const testCases = this.upload.getReviewedTestCases();
        const names = this.report.files.map(file => file.name);

        if (new Set(names).size !== names.length) {
            throw new Error(
                'Source files must have different names before validation.'
            );
        }

        if (!names.includes(this.entryFile.value)) {
            throw new Error('Select the Python file to run.');
        }

        return {
            language: this.report.language,
            entryFile: this.entryFile.value,
            files: this.report.files,
            fix: this.fix,
            testCases
        };
    }

    // Enable validation only when the required inputs are ready.
    updateAvailability() {
        this.button.textContent = this.busy
            ? 'Validating...'
            : 'Validate Reviewed Tests';

        this.button.disabled = true;

        if (this.busy) return;

        this.status.classList.remove('text-danger');

        try {
            this.getPayload();
            this.button.disabled = false;
            this.status.textContent =
                'Ready to validate the reviewed tests against both code versions.';
        } catch (error) {
            this.status.textContent = error.message;
        }
    }

    // The backend runs the code. This controller only sends inputs
    // and displays the returned evidence.
    async validate() {
        if (this.busy) return;

        let payload;

        try {
            payload = this.getPayload();
        } catch (error) {
            this.status.textContent = error.message;
            this.status.classList.add('text-danger');
            return;
        }

        this.resetResults();

        const revision = this.validationRevision;
        const request = new AbortController();

        this.request = request;
        this.busy = true;
        this.upload.testPanel.disabled = true;

        this.updateAvailability();
        this.status.textContent =
            'Running the reviewed tests against both code versions...';

        let timedOut = false;

        // Limit browser waiting time. The backend needs its own run limits.
        const timeout = setTimeout(() => {
            timedOut = true;
            request.abort();
        }, 60000);

        try {
            const response = await fetch('/api/validate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload),
                signal: request.signal
            });

            if (response.status === 404 || response.status === 501) {
                throw new Error(
                    'Test validation is not available on this server yet. ' +
                    'Your reviewed tests are still here.'
                );
            }

            let data;

            try {
                data = await response.json();
            } catch {
                throw new Error(
                    'The server returned an unreadable validation response. ' +
                    'Please try again.'
                );
            }

            if (!response.ok) {
                throw new Error(
                    typeof data?.error === 'string'
                        ? data.error
                        : 'Test validation failed. Please try again.'
                );
            }

            // Match outcomes by test ID before displaying them.
            const results = normalizeValidationResults(
                data,
                payload.testCases
            );

            if (revision !== this.validationRevision) return;

            this.view.render(results);
            this.status.textContent =
                'Validation response received. ' +
                'Review the outcomes and any missing evidence.';

            // Other team members can use this event for their result panels.
            document.dispatchEvent(
                new CustomEvent('validation:completed', {
                    detail: { ...data, results }
                })
            );
        } catch (error) {
            if (revision !== this.validationRevision) return;

            this.view.reset(
                'Validation did not finish. No new test outcomes are available.'
            );

            this.status.textContent = timedOut
                ? 'Validation took too long. Please try again.'
                : error instanceof TypeError
                    ? 'Could not reach the validation service. Please try again.'
                    : error.message;

            this.status.classList.add('text-danger');
        } finally {
            clearTimeout(timeout);

            // Only the current request may restore these controls.
            if (revision === this.validationRevision) {
                this.request = null;
                this.busy = false;
                this.upload.testPanel.disabled = this.upload.importingTests;
                this.button.disabled = false;
                this.button.textContent = 'Validate Reviewed Tests';
            }
        }
    }
}