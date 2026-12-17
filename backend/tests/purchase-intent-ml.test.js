const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { runPurchaseIntentModel } = require("../services/purchaseIntentMl");

const startMockAiService = (handler) =>
    new Promise((resolve, reject) => {
        const server = http.createServer(handler);
        server.once("error", reject);
        server.listen(0, "127.0.0.1", () => {
            resolve({
                server,
                url: `http://127.0.0.1:${server.address().port}`
            });
        });
    });

const closeServer = (server) =>
    new Promise((resolve, reject) => {
        server.close((error) => {
            if (error) reject(error);
            else resolve();
        });
    });

const setAiServiceEnvironment = (url, key) => {
    const previousUrl = process.env.AI_SERVICE_URL;
    const previousKey = process.env.AI_SERVICE_API_KEY;
    process.env.AI_SERVICE_URL = url;
    if (key === undefined) delete process.env.AI_SERVICE_API_KEY;
    else process.env.AI_SERVICE_API_KEY = key;
    return () => {
        if (previousUrl === undefined) delete process.env.AI_SERVICE_URL;
        else process.env.AI_SERVICE_URL = previousUrl;
        if (previousKey === undefined) delete process.env.AI_SERVICE_API_KEY;
        else process.env.AI_SERVICE_API_KEY = previousKey;
    };
};

test("AI service receives de-identified session features and returns scores", async () => {
    let receivedPath;
    let receivedKey;
    let receivedBody;
    const { server, url } = await startMockAiService(async (request, response) => {
        receivedPath = request.url;
        receivedKey = request.headers["x-api-key"];
        const chunks = [];
        for await (const chunk of request) chunks.push(chunk);
        receivedBody = JSON.parse(Buffer.concat(chunks).toString());
        response.writeHead(200, { "Content-Type": "application/json" });
        response.end(JSON.stringify({
            status: "trained",
            predictions: [{ sessionId: "active-1", score: 0.62 }]
        }));
    });
    const restoreEnvironment = setAiServiceEnvironment(url, "test-secret");

    try {
        const trainingSessions = [{ label: 0, page_views: 1 }];
        const activeSessions = [{ sessionId: "active-1", product_views: 2 }];
        const result = await runPurchaseIntentModel(trainingSessions, activeSessions);

        assert.equal(receivedPath, "/v1/purchase-intent/train-and-score");
        assert.equal(receivedKey, "test-secret");
        assert.deepEqual(receivedBody, { trainingSessions, activeSessions });
        assert.equal(result.predictions[0].score, 0.62);
    } finally {
        restoreEnvironment();
        await closeServer(server);
    }
});

test("AI service errors are surfaced to the behavior controller", async () => {
    const { server, url } = await startMockAiService((_request, response) => {
        response.writeHead(503, { "Content-Type": "application/json" });
        response.end(JSON.stringify({ detail: "model unavailable" }));
    });
    const restoreEnvironment = setAiServiceEnvironment(url, "test-secret");

    try {
        await assert.rejects(
            runPurchaseIntentModel([], []),
            /AI service request failed: model unavailable/
        );
    } finally {
        restoreEnvironment();
        await closeServer(server);
    }
});

test("AI service calls require an API key", async () => {
    const restoreEnvironment = setAiServiceEnvironment(
        "http://127.0.0.1:1",
        undefined
    );
    try {
        await assert.rejects(
            runPurchaseIntentModel([], []),
            /AI_SERVICE_API_KEY is required/
        );
    } finally {
        restoreEnvironment();
    }
});
