// cite: copilot
// node.js modules
const fs = require('fs'); // create folders, write files, and delete them later
const os = require('os'); // has the OS find the system's default temporary folder
const path = require('path'); // imports path to join folder and file names
const { spawn } = require('child_process'); // launches external terminal command as bg child process

async function runTestCase({ sourceCode, testCase, timeoutMs }) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-debug-python-'));
    const sourcePath = path.join(directory, 'submitted_source.py');
    const harnessPath = path.join(directory, 'test_harness.py');

    // writes user's source code into 'submitted_source.py'
    fs.writeFileSync(sourcePath, sourceCode, 'utf8');

    // dictionary 
    const payload = JSON.stringify({
        sourcePath,
        name: testCase.name,
        input: testCase.input,
        expected: testCase.expected,
        function: testCase.function,
        code: testCase.code
    });

    // goal of this block is to dynamically generate a self-contained script
    // 'test_harness.py' that loads user's code, runs test against it, and
    // reports back to Node.js in JSON
    const harness = `
import importlib.util
import json
import traceback

payload = json.loads(${JSON.stringify(payload)})
result = {"name": payload["name"], "status": "pass", "details": ""}

try:
    spec = importlib.util.spec_from_file_location("submitted_source", payload["sourcePath"])
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)

    if payload.get("code"):
        namespace = {"module": module, "source": module}
        exec(payload["code"], namespace)
        outcome = namespace.get("result")
    else:
        function = getattr(module, payload["function"])
        outcome = function(*payload["input"])

    if payload.get("expected") is not None:
        if outcome != payload["expected"]:
            result["status"] = "fail"
            result["details"] = "Expected %s, got %s" % (
                json.dumps(payload["expected"], default=str),
                json.dumps(outcome, default=str)
            )
except Exception:
    result["status"] = "execution_error"
    result["details"] = traceback.format_exc()

print(json.dumps(result))
`;

    // saves generated script to 'test_harness.py'
    fs.writeFileSync(harnessPath, harness, 'utf8');

    // wraps child-process in a Promise
    // goal is to safely run test script in a separate bg process and convert whatever happened
    // into a single JS object
    return new Promise((resolve) => {
        const child = spawn('python', [harnessPath], {
            cwd: directory,
            env: { ...process.env, PYTHONPATH: '', PYTHONNOUSERSITE: '1' },
            windowsHide: true
        });
        let stdout = '';
        let stderr = '';
        const timer = setTimeout(() => child.kill(), timeoutMs);

        child.stdout.on('data', (chunk) => { stdout += chunk; });
        child.stderr.on('data', (chunk) => { stderr += chunk; });
        child.on('close', (code) => {
            clearTimeout(timer);
            fs.rmSync(directory, { recursive: true, force: true });
            if (code === null) {
                resolve({ name: testCase.name, status: 'execution_error', details: 'Test execution timed out.' });
            } else if (code !== 0 && !stdout.trim()) {
                resolve({ name: testCase.name, status: 'execution_error', details: stderr.trim() || `Python exited with code ${code}.` });
            } else {
                try {
                    resolve(JSON.parse(stdout.trim()));
                } catch {
                    resolve({ name: testCase.name, status: 'execution_error', details: stderr.trim() || 'Runner returned no valid result.' });
                }
            }
        });
        // triggers if Node can't start the process at all
        child.on('error', (error) => {
            clearTimeout(timer);
            fs.rmSync(directory, { recursive: true, force: true });
            resolve({ name: testCase.name, status: 'execution_error', details: error.message });
        });
    });
}

// Story 15/16: runs a whole program the way the test-case form describes it:
// copy all submitted files into a temporary folder, run the entry file,
// type the test's input into it, and capture what it prints.
async function runProgram({ files, entryFile, input, timeoutMs }) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-debug-run-'));

    for (const file of files) {
        // basename stops names like "../x.py" from escaping the temporary folder
        fs.writeFileSync(path.join(directory, path.basename(file.name)), file.content, 'utf8');
    }

    return new Promise((resolve) => {
        const child = spawn(process.env.PYTHON_CMD || 'python', [path.basename(entryFile)], {
            cwd: directory,
            env: { ...process.env, PYTHONPATH: '', PYTHONNOUSERSITE: '1' },
            windowsHide: true
        });
        let stdout = '';
        let stderr = '';
        let timedOut = false;
        const timer = setTimeout(() => { timedOut = true; child.kill(); }, timeoutMs);

        child.stdout.on('data', (chunk) => { stdout += chunk; });
        child.stderr.on('data', (chunk) => { stderr += chunk; });
        child.stdin.on('error', () => { }); // ignore programs that exit before reading input
        child.stdin.end(input || '');

        const finish = (result) => {
            clearTimeout(timer);
            fs.rmSync(directory, { recursive: true, force: true });
            resolve(result);
        };
        child.on('close', (exitCode) => finish({ exitCode, stdout, stderr, timedOut }));
        child.on('error', (error) => finish({ exitCode: null, stdout, stderr: error.message, timedOut: false }));
    });
}

// exports function so other files can require() and use it
module.exports = { runTestCase, runProgram };
