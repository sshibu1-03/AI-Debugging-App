import { ResponseParser } from './responseParser.js';

// Coordinates input payload and updates UI view fields.
export class ApiController {
    static updateFaultLocation(file, func, line) {
        document.getElementById('faultFile').textContent = file;
        document.getElementById('faultFunction').textContent = func;
        document.getElementById('faultLine').textContent = line;
    }

    // Displays the explanation provided by the AI.
    static setExplanation(response) {
        const panel = document.getElementById('aiExplanation');
        const badge = document.getElementById('aiSuggestionBadge');

        try {
            const parsed = ResponseParser.parse(response);

            panel.textContent = parsed.explanation;
            panel.classList.remove('text-danger');
            panel.classList.add('text-secondary');

            if (badge) {
                badge.hidden = false;
            }

            return true;
        } catch (error) {
            // Show an error instead of leaving the panel blank.
            panel.textContent = error.message ||
                'Unable to display the AI explanation.';

            panel.classList.remove('text-secondary');
            panel.classList.add('text-danger');

            if (badge) {
                badge.hidden = true;
            }

            return false;
        }
    }
}
