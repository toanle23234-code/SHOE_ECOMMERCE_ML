const requestTimeoutMilliseconds = 15000;

const runPurchaseIntentModel = async (trainingSessions, activeSessions) => {
    const serviceUrl = (
        process.env.AI_SERVICE_URL || "http://127.0.0.1:8000"
    ).replace(/\/+$/, "");
    const apiKey = process.env.AI_SERVICE_API_KEY;
    if (!apiKey) {
        throw new Error("AI_SERVICE_API_KEY is required to call the AI service.");
    }

    let response;
    try {
        response = await fetch(
            `${serviceUrl}/v1/purchase-intent/train-and-score`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-API-Key": apiKey
                },
                body: JSON.stringify({ trainingSessions, activeSessions }),
                signal: AbortSignal.timeout(requestTimeoutMilliseconds)
            }
        );
    } catch (error) {
        if (error.name === "TimeoutError") {
            throw new Error("AI service request exceeded the 15 second time limit.");
        }
        throw new Error(`Unable to reach AI service: ${error.message}`);
    }

    const responseText = await response.text();
    let result;
    try {
        result = JSON.parse(responseText);
    } catch (error) {
        throw new Error(`AI service returned invalid JSON: ${error.message}`);
    }

    if (!response.ok) {
        const detail = result && typeof result.detail === "string"
            ? result.detail
            : `HTTP ${response.status}`;
        throw new Error(`AI service request failed: ${detail}`);
    }
    if (
        !result ||
        typeof result.status !== "string" ||
        !Array.isArray(result.predictions)
    ) {
        throw new Error("AI service returned an invalid prediction response.");
    }
    return result;
};

module.exports = { runPurchaseIntentModel };
