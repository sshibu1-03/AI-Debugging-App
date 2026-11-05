// Main entry point wiring controllers together
import { BugController } from './BugController.js';
import { UploadController } from './UploadController.js';
import { ApiController } from './api_controller.js';

document.addEventListener('DOMContentLoaded', () => {
    const bugCtrl = new BugController();
    const uploadCtrl = new UploadController();
    const analyzeBtn = document.getElementById('analyzeButton');

    analyzeBtn.addEventListener('click', () => {
        if (!bugCtrl.validate()) return;

        const bugData = bugCtrl.getBugData();
        const files = uploadCtrl.getSelectedFiles();

        // Handle failing tests input for validation panel.
        const failingTests = document.getElementById('failingTests').value;
        document.getElementById('testsBefore').textContent = failingTests ? `Failed: ${failingTests}` : 'No failing tests provided.';

        // Mock simulated response for Sprint 1 demonstration
        ApiController.updateFaultLocation('main.py', 'process_data', 'Line 28');

        // Simulated AI response for testing the explanation feature.
        // Replace this with the real AI response when integrated.
        const aiResponse = {
            explanation: `Analyzed bug for ${bugData.language}. Processed ${files.length} uploaded file(s). This is a demonstration response, not a verified diagnosis.`
        };

        // Validate and display the AI explanation.
        ApiController.setExplanation(aiResponse);

        document.getElementById('submissionStatus').textContent =
            'Sprint 1 inputs captured successfully!';
    });
});
