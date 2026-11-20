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

    // Story 14: connect test entry, JSON import, and review controls.
    uploadCtrl.initializeTestCases();

    // Story 18: connect validation requests and previously failing tests.
    const validationCtrl = new ValidationController(uploadCtrl);

    // Stories 17, 19, 20: fill the comparison table, regression warning,
    // and the verified / not verified message when validation finishes
    document.addEventListener('validation:completed', (event) => {
        const data = event.detail;
        ApiController.showValidationResults({ tests: data.results });

        document.getElementById('regressionWarning').textContent =
            data.regressions.length > 0
                ? `Potential regressions: ${data.regressions.join(', ')}`
                : 'No regressions found.';
        document.getElementById('regressionWarning').classList.toggle('text-danger', data.regressions.length > 0);
        document.getElementById('regressionWarning').classList.toggle('text-success', data.regressions.length === 0);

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

        if (uploadCtrl.getSelectedFiles().length === 0) {
            ApiController.setStatus(
                'Please select at least one source file.',
                true
            );
            return;
        }

        const bugData = bugCtrl.getBugData();

        // Keep the existing failing-test notes in the comparison panel.
        const failingTests = document.getElementById('failingTests').value;

        document.getElementById('testsBefore').textContent = failingTests
            ? `Failed: ${failingTests}`
            : 'No failing tests provided.';

        ApiController.setLoading(true);
        ApiController.setStatus(
            'Analyzing your bug... this can take up to a minute.',
            false
        );

        // Clear old validation evidence before analyzing the current source.
        const analysisRevision = validationCtrl.beginAnalysis();

        try {
            const files = await uploadCtrl.readSelectedFiles();

            const result = await ApiController.analyze({
                ...bugData,
                failingTests,
                files
            });

            ApiController.showResult(result);

            // Use the correction when the analysis API returns one.
            validationCtrl.setAnalysis(
                { ...bugData, failingTests, files },
                result,
                analysisRevision
            );

            ApiController.setStatus(
                'Analysis complete. Review the AI recommendation.',
                false
            );
        } catch (err) {
            ApiController.setStatus(err.message, true);
        } finally {
            ApiController.setLoading(false);
        }
    });
});