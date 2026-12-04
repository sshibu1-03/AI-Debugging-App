import {
    MAX_TEST_CASES,
    MAX_TEST_FILE_BYTES,
    normalizeTestCase,
    parseTestCases,
    validateTestCases
} from '../model/TestCase.js';

export class UploadController {

    constructor() {
        // Use the source input's ID so JSON test uploads stay separate.
        this.fileInput = document.getElementById('sourceFiles');
        this.fileList = document.getElementById('sourceFileList');
        this.selectedFiles = Array.from(this.fileInput?.files || []);

        // Keep the in-memory selection authoritative; the input mirrors it.
        this.fileInput?.addEventListener('change', () => {
            this.selectedFiles = Array.from(this.fileInput.files);
            this.renderSourceFiles(); // forces a re-render of the file list when the user changes file list
        });
        this.renderSourceFiles();

        // Tests stay in memory for this page. IDs remain stable when tests are removed.
        this.testCases = [];
        this.nextTestId = 1;
        this.importingTests = false;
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
        return [...this.selectedFiles];
    }

    // boolean to disable the file input and remove buttons when analysis is being ran
    setSourceFilesDisabled(disabled) {
        if (this.fileInput) {
            this.fileInput.disabled = disabled;
        }

        this.fileList?.querySelectorAll('button').forEach(button => {
            button.disabled = disabled;
        });
    }

    // render selected source files with preview and removal
    renderSourceFiles() {
        if (!this.fileList) return; // if no list, return

        // clear the existing list and get the selected files
        // so it can be freshly rebuilt w/o duplicates
        this.fileList.replaceChildren();
        const files = this.getSelectedFiles();

        // grabs HTML element to display number of files
        const count = document.getElementById('sourceFileCount');
        if (count) {
            count.textContent = `${files.length} selected`;
        }

        // placeholder message when no files are selected
        const emptyMessage = document.getElementById('noSourceFiles');
        if (emptyMessage) {
            emptyMessage.hidden = files.length > 0;
        }

        // loops through each selected file and
        // creates a list item with a preview button and remove button
        files.forEach((file, index) => {
            const item = document.createElement('li');
            item.className = 'border rounded p-3 mb-2';

            const header = document.createElement('div');
            header.className =
                'd-flex justify-content-between align-items-start gap-2';

            // preview button for each file 
            const previewButton = document.createElement('button');
            previewButton.type = 'button';
            previewButton.className = 'btn btn-link p-0 text-break text-start';
            previewButton.textContent = file.name;
            previewButton.setAttribute('aria-expanded', 'false');

            const preview = document.createElement('pre');
            preview.className = 'small bg-light rounded p-2 mt-2 mb-0';
            preview.style.whiteSpace = 'pre-wrap';
            preview.style.overflowWrap = 'anywhere';
            preview.hidden = true;

            // when clicked, it allows the user to see the contents of the file in a text block
            previewButton.addEventListener('click', async () => {
                const isOpening = preview.hidden;
                preview.hidden = !isOpening;
                previewButton.setAttribute('aria-expanded', String(isOpening));

                if (!isOpening || preview.dataset.loaded === 'true') return;

                preview.textContent = 'Reading file...';
                try {
                    const content = await this.readFile(file);
                    preview.textContent = typeof content === 'string'
                        ? content
                        : '';
                    preview.dataset.loaded = 'true';
                } catch (error) {
                    preview.textContent = `Unable to read file: ${error.message}`;
                }
            });

            // remove button for each file
            const removeButton = document.createElement('button');
            removeButton.type = 'button';
            removeButton.className = 'btn btn-outline-danger btn-sm flex-shrink-0';
            removeButton.textContent = 'Remove';
            removeButton.setAttribute('aria-label', `Remove ${file.name}`);
            removeButton.addEventListener('click', () => {
                this.removeSelectedFile(index);
            });

            // appends the preview and remove buttons to the list item
            // and then appends the list item to the file list
            header.append(previewButton, removeButton);
            item.append(header, preview);
            this.fileList.appendChild(item);
        });
    }

    // Remove one reviewed file while preserving the order of the remaining files.
    removeSelectedFile(index) {
        if (
            !Number.isInteger(index) ||
            index < 0 ||
            index >= this.selectedFiles.length
        ) {
            throw new RangeError('Source file selection is out of date.');
        }

        const remainingFiles = this.selectedFiles.filter(
            (_, fileIndex) => fileIndex !== index
        );
        const dataTransfer = new DataTransfer();

        remainingFiles.forEach(file => dataTransfer.items.add(file));
        this.fileInput.files = dataTransfer.files;
        this.selectedFiles = remainingFiles;
        this.fileInput.dispatchEvent(
            new Event('change', { bubbles: true })
        );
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
    async readSelectedFiles(files = this.getSelectedFiles()) {
        return Promise.all(
            files.map(async (file) => ({
                name: file.name,
                content: await this.readFile(file)
            }))
        );
    }

    // Called once by app.js after the page loads to connect the test-case controls.
    initializeTestCases() {
        this.testPanel = document.getElementById('testCasePanel');
        this.reviewCheckbox = document.getElementById('testCasesReviewed');

        // Manual entries use the same validation rules as tests imported from JSON.
        document.getElementById('addTestCaseButton').addEventListener('click', () => {
            try {
                this.addTestCases([normalizeTestCase({
                    name: document.getElementById('testCaseName').value,
                    input: document.getElementById('testCaseInput').value,
                    expectedOutput: document.getElementById('testCaseExpected').value
                })]);

                this.clearTestDraft();
                this.setTestStatus('Test added. Review it below.');
            } catch (error) {
                this.setTestStatus(error.message, true);
            }
        });

        document.getElementById('clearTestDraftButton').addEventListener('click', () => {
            this.clearTestDraft();
            this.setTestStatus('Test entry cleared.');
        });

        document.getElementById('testCaseFiles').addEventListener('change', event => {
            this.importTestFiles(Array.from(event.target.files));
        });

        for (const id of ['testCaseName', 'testCaseInput', 'testCaseExpected']) {
            document.getElementById(id).addEventListener('input', () => {
                this.testsChanged();
            });
        }

        // Enter in the name field adds the test instead of submitting the bug form.
        document.getElementById('testCaseName').addEventListener('keydown', event => {
            if (event.key === 'Enter') {
                event.preventDefault();
                document.getElementById('addTestCaseButton').click();
            }
        });

        this.reviewCheckbox.addEventListener('change', () => {
            document.dispatchEvent(new Event('testcases:changed'));
        });

        this.renderTestCases();
    }

    // Add valid tests to the review list and select them by default.
    addTestCases(values) {
        if (this.testCases.length + values.length > MAX_TEST_CASES) {
            throw new Error(`Keep no more than ${MAX_TEST_CASES} tests in the review list.`);
        }

        const additions = values.map((value, index) => ({
            id: `test-${this.nextTestId + index}`,
            ...normalizeTestCase(value)
        }));

        // Validate the whole import before changing the review list.
        validateTestCases([...this.testCases, ...additions]);

        this.nextTestId += additions.length;
        this.testCases.push(
            ...additions.map(test => ({ ...test, selected: true }))
        );

        this.renderTestCases();
        this.testsChanged();
    }

    // Import the selected JSON files together; an invalid file rejects the new batch.
    async importTestFiles(files) {
        if (files.length === 0) return;

        this.importingTests = true;

        // Pause editing while files are read so the review list stays consistent.
        this.testPanel.disabled = true;
        this.testsChanged();
        this.setTestStatus('Reading test files...');

        try {
            if (files.length > MAX_TEST_CASES) {
                throw new Error(`Select no more than ${MAX_TEST_CASES} JSON files.`);
            }

            const imported = [];

            for (const file of files) {
                if (!file.name.toLowerCase().endsWith('.json')) {
                    throw new Error(`${file.name}: select a .json test file.`);
                }

                if (file.size > MAX_TEST_FILE_BYTES) {
                    throw new Error(`${file.name}: test files must be 64 KB or smaller.`);
                }

                try {
                    imported.push(
                        ...parseTestCases(await this.readFile(file))
                    );
                } catch (error) {
                    throw new Error(`${file.name}: ${error.message}`);
                }
            }

            this.addTestCases(imported);
            this.setTestStatus(`${imported.length} test(s) imported. Review them below.`);
        } catch (error) {
            this.setTestStatus(error.message, true);
        } finally {
            // Reset the picker so the same file can be selected again after editing it.
            document.getElementById('testCaseFiles').value = '';

            this.importingTests = false;
            this.testPanel.disabled = false;
            this.testsChanged();
        }
    }

    // Detect unfinished input so a test is not silently left out of validation.
    hasTestDraft() {
        return ['testCaseName', 'testCaseInput', 'testCaseExpected']
            .some(id => document.getElementById(id).value !== '');
    }

    // Clear the entry fields without removing tests already in the review list.
    clearTestDraft() {
        for (const id of ['testCaseName', 'testCaseInput', 'testCaseExpected']) {
            document.getElementById(id).value = '';
        }

        this.testsChanged();
    }

    // Return selected tests only after the user confirms their review.
    getReviewedTestCases() {
        if (this.importingTests) {
            throw new Error('Wait for the test files to finish loading.');
        }

        if (this.hasTestDraft()) {
            throw new Error('Add or clear the test you are editing first.');
        }

        const tests = validateTestCases(
            this.testCases.filter(test => test.selected)
        );

        if (!this.reviewCheckbox.checked) {
            throw new Error('Review the selected tests and check the confirmation box.');
        }

        return tests;
    }

    // Any edit requires a fresh review and tells the validation UI to clear old results.
    testsChanged() {
        this.reviewCheckbox.checked = false;
        document.dispatchEvent(new Event('testcases:changed'));
    }

    // Show feedback in the test section; the existing analysis status stays separate.
    setTestStatus(message, isError = false) {
        const status = document.getElementById('testCaseStatus');

        status.textContent = message;
        status.classList.toggle('text-danger', isError);
    }

    // Build the review list with selection, removal, input, and expected-output details.
    renderTestCases() {
        const list = document.getElementById('testCaseList');
        list.replaceChildren();

        document.getElementById('testCaseCount').textContent =
            `${this.testCases.filter(test => test.selected).length} selected / ${this.testCases.length} added`;

        document.getElementById('noTestCases').hidden =
            this.testCases.length > 0;

        this.reviewCheckbox.disabled = this.testCases.length === 0;

        for (const test of this.testCases) {
            const item = document.createElement('li');
            item.className = 'border rounded p-3 mb-2';

            const header = document.createElement('div');
            header.className =
                'd-flex justify-content-between align-items-start gap-2';

            const label = document.createElement('label');
            label.className = 'form-check-label fw-semibold text-break';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'form-check-input me-2';
            checkbox.checked = test.selected;

            checkbox.addEventListener('change', () => {
                test.selected = checkbox.checked;

                document.getElementById('testCaseCount').textContent =
                    `${this.testCases.filter(value => value.selected).length} selected / ${this.testCases.length} added`;

                this.testsChanged();
            });

            // Render names as text so imported HTML-like strings are not interpreted.
            label.append(
                checkbox,
                document.createTextNode(test.name)
            );

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'btn btn-outline-danger btn-sm';
            remove.textContent = 'Remove';
            remove.setAttribute('aria-label', `Remove ${test.name}`);

            remove.addEventListener('click', () => {
                this.testCases = this.testCases.filter(
                    value => value.id !== test.id
                );

                this.renderTestCases();
                this.testsChanged();
            });

            header.append(label, remove);
            item.appendChild(header);

            for (const [title, value] of [
                ['Input', test.input],
                ['Expected output', test.expectedOutput]
            ]) {
                const caption = document.createElement('div');
                caption.className = 'small text-secondary mt-2';
                caption.textContent = title;

                const content = document.createElement('pre');
                content.className = 'small bg-light rounded p-2 mb-0';

                // Keep line breaks visible and show output as text, not HTML.
                content.style.whiteSpace = 'pre-wrap';
                content.style.overflowWrap = 'anywhere';
                content.textContent = value === '' ? '(empty)' : value;

                item.append(caption, content);
            }

            list.appendChild(item);
        }
    }
}