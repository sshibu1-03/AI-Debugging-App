// Main entry point wiring controllers together.
import { BugController } from './BugController.js';
import { UploadController } from './UploadController.js';
import { ApiController } from './api_controller.js';
import { ValidationController } from './ValidationController.js';
import { TestCase } from '../model/TestCase.js';

let validationContext = null;

document.addEventListener('DOMContentLoaded', () => {
    const bugCtrl = new BugController();
    const uploadCtrl = new UploadController();

    // Story 14: Connect test entry, JSON import, and review controls.
    uploadCtrl.initializeTestCases();

    // Story 18: Connect validation requests and previous failing tests.
    const validationCtrl = new ValidationController(uploadCtrl);

    // Story 21: Store decision in the current page session.
    let currentSuggestion = null;
    let developerDecision = null;

    const acceptButton = document.getElementById('acceptFixButton');
    const rejectButton = document.getElementById('rejectFixButton');

    // Enable decision buttons only when a valid correction exists.
    function setSuggestion(fix) {
        const code = typeof fix === 'string'
            ? fix
            : fix?.fixedCode ?? fix?.code;

        currentSuggestion =
            typeof code === 'string' && code.trim()
                ? code
                : null;

        developerDecision = null;

        acceptButton.disabled = !currentSuggestion;
        rejectButton.disabled = !currentSuggestion;

        ApiController.showDecision(
            currentSuggestion
                ? 'Review the correction and choose Accept or Reject.'
                : 'No suggestion available to accept or reject.'
        );
    }

    validationCtrl.onAnalysisCleared = () => setSuggestion(null);

    // Story 21: Accept correction.
    acceptButton.addEventListener('click', () => {
        if (!currentSuggestion || developerDecision) return;

        developerDecision = 'accepted';

        ApiController.showDecision(
            'Suggestion accepted for this page session. ' +
            'This does not mean the fix has passed testing.',
            'accepted'
        );

        acceptButton.disabled = true;
        rejectButton.disabled = true;
    });

    // Story 22: Reject correction.
    rejectButton.addEventListener('click', () => {
        if (!currentSuggestion || developerDecision) return;

        developerDecision = 'rejected';

        ApiController.showDecision(
            'Suggestion rejected for this page session. ' +
            'The original source code was not changed.',
            'rejected'
        );

        acceptButton.disabled = true;
        rejectButton.disabled = true;
    });

        // Story 20: Clear old validation results whenever the tests change
    // or a new validation starts, so an old verdict is never shown as current.
    document.addEventListener('validation:reset', () => {
        document.getElementById('testsBefore').textContent = 'Not tested';
        document.getElementById('testsAfter').textContent = 'Not tested';

        const regressionWarning = document.getElementById('regressionWarning');
        regressionWarning.textContent = 'Potential regressions will be shown here after validation.';
        regressionWarning.classList.add('text-danger');
        regressionWarning.classList.remove('text-success');

        const tableBody = document.getElementById('testComparisonBody');
        const row = document.createElement('tr');
        const cell = document.createElement('td');
        cell.colSpan = 4;
        cell.className = 'text-secondary text-center';
        cell.textContent = 'No validation results available.';
        row.appendChild(cell);
        tableBody.replaceChildren(row);

        const message = document.getElementById('validationMessage');
        message.textContent = 'Validation has not been run yet.';
        message.classList.remove('text-success', 'text-danger');
    });
    
    // Stories 17, 19, 20: Display validation results.
    document.addEventListener('validation:completed', (event) => {
        const data = event.detail;

        ApiController.showValidationResults({
            tests: data.results
        });

        const regressionWarning =
            document.getElementById('regressionWarning');

        regressionWarning.textContent =
            data.regressions.length > 0
                ? `Potential regressions: ${data.regressions.join(', ')}`
                : 'No regressions found.';

        regressionWarning.classList.toggle(
            'text-danger',
            data.regressions.length > 0
        );

        regressionWarning.classList.toggle(
            'text-success',
            data.regressions.length === 0
        );

        const message = document.getElementById('validationMessage');

        message.textContent = data.success
            ? 'Fix verified: every previously failing test now passes and nothing regressed.'
            : `Fix not verified: ${data.warning}`;

        message.classList.toggle('text-success', data.success);
        message.classList.toggle('text-danger', !data.success);
    });

    const analyzeBtn = document.getElementById('analyzeButton');

    analyzeBtn.addEventListener('click', async () => {
        if (!bugCtrl.validate()) return;

        const selectedFiles = uploadCtrl.getSelectedFiles();
        if (selectedFiles.length === 0) {
            ApiController.setStatus(
                'Please select at least one source file.',
                true
            );
            return;
        }

        const bugData = bugCtrl.getBugData();
        const failingTests =
            document.getElementById('failingTests').value;

        document.getElementById('testsBefore').textContent =
            failingTests
                ? `Failed: ${failingTests}`
                : 'No failing tests provided.';

        ApiController.setLoading(true);
        uploadCtrl.setSourceFilesDisabled(true);
        ApiController.setStatus(
            'Analyzing your bug... this can take up to a minute.',
            false
        );

        // Clear old validation evidence.
        const analysisRevision = validationCtrl.beginAnalysis();

        try {
            const files = await uploadCtrl.readSelectedFiles(selectedFiles);

            if (analysisRevision !== validationCtrl.analysisRevision) {
                ApiController.setStatus('The report changed. Click Analyze Bug again.', false);
                return;
            }

            const result = await ApiController.analyze({
                ...bugData,
                failingTests,
                files
            });

            if (analysisRevision !== validationCtrl.analysisRevision) {
                ApiController.setStatus('The report changed. Click Analyze Bug again.', false);
                return;
            }

            ApiController.showResult(result);

            // Story 21: Enable decision buttons when a fix is available.
            setSuggestion(result.suggestedFix);

            // Preserve existing validation workflow.
            validationCtrl.setAnalysis(
                { ...bugData, failingTests, files },
                result,
                analysisRevision
            );

            // Story 25: Provide guidance after analysis.
            ApiController.setStatus(
                'Analysis complete. Review the diagnosis and suggested fix on the right.',
                false
            );

            // Story 25: Move focus to the results.
            const resultsHeading =
                document.getElementById('analysisResultsHeading');

            if (resultsHeading) {
                resultsHeading.focus({ preventScroll: true });

                const reduceMotion = window.matchMedia(
                    '(prefers-reduced-motion: reduce)'
                ).matches;

                resultsHeading.scrollIntoView({
                    behavior: reduceMotion ? 'auto' : 'smooth',
                    block: 'start'
                });
            }

        } catch (err) {
            ApiController.setStatus(err.message, true);
        } finally {
            ApiController.setLoading(false);
            uploadCtrl.setSourceFilesDisabled(false);
        }
    });
});