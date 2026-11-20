// Main entry point wiring controllers together
import { BugController } from './BugController.js';
import { UploadController } from './UploadController.js';
import { ApiController } from './api_controller.js';
import { TestCase } from '../model/TestCase.js';

let validationContext = null;

document.addEventListener('DOMContentLoaded', () => {
    const bugCtrl = new BugController();
    const uploadCtrl = new UploadController();
    const analyzeBtn = document.getElementById('analyzeButton');

    analyzeBtn.addEventListener('click', async () => {
        if (!bugCtrl.validate()) return;

        if (uploadCtrl.getSelectedFiles().length === 0) {
            ApiController.setStatus('Please select at least one source file.', true);
            return;
        }

        const bugData = bugCtrl.getBugData();

        // Handle failing tests input for validation panel
        const failingTests = document.getElementById('failingTests').value;
        document.getElementById('testsBefore').textContent = failingTests ? `Failed: ${failingTests}` : 'No failing tests provided.';

        ApiController.setLoading(true);
        ApiController.setStatus('Analyzing your bug... this can take up to a minute.', false);

        try {
            const files = await uploadCtrl.readSelectedFiles();
            const result = await ApiController.analyze({ ...bugData, failingTests, files });
            ApiController.showResult(result);
            ApiController.setStatus('Analysis complete. Review the AI recommendation.', false);
        } catch (err) {
            ApiController.setStatus(err.message, true);
        } finally {
            ApiController.setLoading(false);
        }
    });
});