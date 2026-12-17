const test = require("node:test");
const assert = require("node:assert/strict");
const {
    hashPassword,
    verifyPassword,
    createSession,
    getSession
} = require("../utils/auth");
const { optionalAuth } = require("../middleware/auth");

const createResponse = () => ({
    statusCode: 200,
    body: null,
    status(statusCode) {
        this.statusCode = statusCode;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    }
});

test("password hashes are salted and verify without storing plaintext", async () => {
    const firstHash = await hashPassword("correct horse battery staple");
    const secondHash = await hashPassword("correct horse battery staple");

    assert.notEqual(firstHash, secondHash);
    assert.equal(firstHash.includes("correct horse battery staple"), false);
    assert.equal(await verifyPassword("correct horse battery staple", firstHash), true);
    assert.equal(await verifyPassword("incorrect password", firstHash), false);
    assert.equal(await verifyPassword("anything", "not-a-valid-hash"), false);
});

test("opaque sessions return their user only for the issued bearer token", () => {
    const user = { userId: 7, fullName: "Test User", email: "test@example.com", role: "customer" };
    const token = createSession(user);

    assert.match(token, /^[A-Za-z0-9_-]{43}$/);
    assert.deepEqual(getSession(token).user, user);
    assert.equal(getSession(`${token}x`), null);
});

test("optional authentication allows anonymous behavior events", () => {
    const req = { get: () => "" };
    const res = createResponse();
    let nextCalled = false;

    optionalAuth(req, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.user, undefined);
});

test("optional authentication attaches a valid user and rejects invalid tokens", () => {
    const user = { userId: 9, fullName: "Behavior User", email: "behavior@example.com", role: "customer" };
    const token = createSession(user);
    const req = { get: () => `Bearer ${token}` };
    const res = createResponse();
    let nextCalled = false;

    optionalAuth(req, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.user, user);

    const invalidResponse = createResponse();
    let invalidNextCalled = false;
    optionalAuth(
        { get: () => "Bearer invalid" },
        invalidResponse,
        () => {
            invalidNextCalled = true;
        }
    );

    assert.equal(invalidNextCalled, false);
    assert.equal(invalidResponse.statusCode, 401);
});
