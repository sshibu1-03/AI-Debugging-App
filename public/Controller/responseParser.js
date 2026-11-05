export class ResponseParser {
    // Reads the AI response and checks for an explanation.
    static parse(response) {
        if (typeof response === 'string') {
            if (!response.trim()) {
                throw new Error('The AI returned an empty explanation.');
            }

            // Check whether the response is JSON or plain text.
            try {
                response = JSON.parse(response);
            } catch {
                return { explanation: response.trim() };
            }
        }

        if (!response || typeof response !== 'object' ||
            Array.isArray(response)) {
            throw new Error('The AI response could not be read.');
        }

        // Some services wrap the AI response in a result object.
        const data = response.result &&
            typeof response.result === 'object' &&
            !Array.isArray(response.result)
            ? response.result
            : response;

        const explanation = data.explanation ??
            data.reason ?? data.analysis;

        if (typeof explanation !== 'string' ||
            !explanation.trim()) {
            throw new Error(
                'The AI did not provide a readable explanation.'
            );
        }

        return {
            explanation: explanation.trim()
        };
    }
}
