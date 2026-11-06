<<<<<<< HEAD
// Loads secret settings (API key, etc.) from the .env file.
require("dotenv").config();   

=======
>>>>>>> 5ee6e91e75e88a6322210fba034580dee4f4d3b8
// Imports the modules needed to run the server and load files.
const express = require("express");
const path = require("path");
const fs = require("fs");
<<<<<<< HEAD
const apiRouter = require("./routes/api");
=======
const apiRoutes = require('./routes/api');
>>>>>>> 5ee6e91e75e88a6322210fba034580dee4f4d3b8

// Creates the Express application and sets the server port.
const app = express();
const PORT = process.env.PORT || 3000;

// Defines the location of the public folder.
const publicPath = path.join(__dirname, "public");

// Allows the browser to load CSS, images, and other public files.
app.use(express.static(publicPath, { index: false }));
app.use(express.json({ limit: '2mb' }));
app.use('/api', apiRoutes);

// Lets the server read JSON request bodies (up to 2 MB for source files).
app.use(express.json({ limit: "2mb" }));

// Connects the API routes, so routes/api.js "/analyze" becomes "/api/analyze".
app.use("/api", apiRouter);  

// Loads the main webpage when a user visits the website.
app.get("/", (req, res) => {

    // Reads the main HTML file.
    const index = fs.readFileSync(
        path.join(publicPath, "index.html"),
        "utf8"
    );

    // Reads the bug input template.
    const upload = fs.readFileSync(
        path.join(publicPath, "view/templates/upload.html"),
        "utf8"
    );

    // Reads the AI recommendation template.
    const bug = fs.readFileSync(
        path.join(publicPath, "view/templates/bug.html"),
        "utf8"
    );

    // Inserts both HTML templates into the main webpage.
    const page = index
        .replace("<!-- UPLOAD_TEMPLATE -->", upload)
        .replace("<!-- BUG_TEMPLATE -->", bug);

    // Sends the completed webpage to the user's browser.
    res.send(page);

});

// Starts the server and displays the website address in the terminal.
app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
