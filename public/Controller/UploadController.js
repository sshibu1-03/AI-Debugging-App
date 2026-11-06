
export class UploadController {

    constructor() {
        this.fileInput = document.querySelector('input[type="file"]');
    }

    // Check if the file is valid
    checkFile(file) {
        if (!file) {
            throw new Error("No file selected.");
        }
        return true;
    }

    // Return all selected files
    getSelectedFiles() {
        if (!this.fileInput) {
            return [];
        }

        return Array.from(this.fileInput.files);
    }

    // Read one file and return its contents
    readFile(file) {
        return new Promise((resolve, reject) => {
            try {
                this.checkFile(file);
            } catch (error) {
                return reject(error);
            }

            const reader = new FileReader();

            reader.onload = () => {
                resolve(reader.result);
            };

            reader.onerror = () => {
                reject(new Error("Error! Failed to read file."));
            };

            reader.readAsText(file);
        });
    }

    // Read all selected files
    async readSelectedFiles() {
        const files = this.getSelectedFiles();

        return Promise.all(
            files.map(async (file) => ({
                name: file.name,
                content: await this.readFile(file)
            }))
        );
    }
}
