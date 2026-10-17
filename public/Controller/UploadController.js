// cite: https://www.javascripttutorial.net/web-apis/javascript-filereader/
// UploadController.js: Handles multi-file source uploads and selection
 export class UploadController {
 	
	// leave alone
	constructor() {
		this.fileInput = document.getElementById('sourceFiles');
	}

	getSelectedFiles() {
 		return Array.from(this.fileInput.files).map(file => ({
			name: file.name,
			size: file.size,
			type: file.type
		}));
	}

	// checks if there is a file
	checkFile(file) {
		if (!file) { 
			throw new Error("Error! File not provided.");
		} 
		return true;
	}

	// cite: https://developer.mozilla.org/en-US/docs/Web/API/FileReader
	// https://developer.mozilla.org/en-US/docs/Web/API/FileReader/readAsText
	// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
	readFile(file) {
		try {
 			checkFile(file);
		} catch (error) {
			return reject(error); // exit
		}
    
		// acts as a placeholder
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
      
			// reads succeeds
			reader.onload = () => {
				resolve(reader.result); // contents of file becomes text string
			};
      
			// read fails
			reader.onerror = () => {
				reject(new Error("Error! Failed to read file."));
			};
      
			reader.readAsText(file); 
		});
    
	}
}
