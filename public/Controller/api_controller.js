import { ResponseParser } from './responseParser.js';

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