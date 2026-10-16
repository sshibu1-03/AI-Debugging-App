
// Handles bug description and error input from the form.
export class BugController {

    // Gets the bug form when the controller is created.
    constructor() {
        this.form = document.getElementById('bugForm');
    }

    // Collects the selected language, bug description, and error information.
    getBugData() {
        return {
            language: document.getElementById('programmingLanguage').value,
            description: document.getElementById('bugDescription').value,
            errorInfo: document.getElementById('errorInfo').value
        };
    }

    // Checks that the user entered a bug description.
    validate() {
        const data = this.getBugData();

        // Displays an alert if the bug description is empty.
        if (!data.description.trim()) {
            alert('Bug description is required.');
            return false;
        }

        // Allows the application to continue when input is valid.
        return true;
    }
}
