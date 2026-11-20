// THIS FILE IS CURRENTLY NOT USED ! ! !
// requires the controller to call it
export class ValidationResult {
    constructor({ tests = [], success = false, incomplete = false, regressions = [], warning = null } = {}) {
        this.tests = Array.from(tests); // stores all of the tests in an array
        this.success = Boolean(success); // returns T/F if the test passes
        this.incomplete = Boolean(incomplete); // returns T/F whether if a test case could pass before fix but failed after
        this.regressions = Array.from(regressions); // stores regression names 
        this.warning = warning; // warning text
    }

    static fromResponse(response) {
        return new ValidationResult(response);
    }
}
