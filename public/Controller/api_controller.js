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
}