const {
    createHash,
    randomBytes,
    scrypt: scryptCallback,
    timingSafeEqual
} = require("crypto");
const { promisify } = require("util");

const scrypt = promisify(scryptCallback);
const sessions = new Map();
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

const hashPassword = async (password) => {
    const salt = randomBytes(16);
    const derivedKey = await scrypt(password, salt, 64);
    return `scrypt$${salt.toString("base64url")}$${derivedKey.toString("base64url")}`;
};

const verifyPassword = async (password, passwordHash) => {
    if (typeof passwordHash !== "string") {
        return false;
    }

    const [algorithm, saltValue, keyValue, extra] = passwordHash.split("$");
    if (algorithm !== "scrypt" || !saltValue || !keyValue || extra !== undefined) {
        return false;
    }

    try {
        const salt = Buffer.from(saltValue, "base64url");
        const expectedKey = Buffer.from(keyValue, "base64url");
        if (salt.length !== 16 || expectedKey.length !== 64) {
            return false;
        }
        const actualKey = await scrypt(password, salt, expectedKey.length);
        return timingSafeEqual(actualKey, expectedKey);
    } catch (error) {
        return false;
    }
};

const createSession = (user) => {
    const now = Date.now();
    for (const [key, session] of sessions) {
        if (session.expiresAt <= now) {
            sessions.delete(key);
        }
    }

    const token = randomBytes(32).toString("base64url");
    sessions.set(createHash("sha256").update(token).digest("hex"), {
        user,
        expiresAt: now + SESSION_TTL_MS
    });
    return token;
};

const getSession = (token) => {
    const key = createHash("sha256").update(token).digest("hex");
    const session = sessions.get(key);
    if (!session) {
        return null;
    }
    if (session.expiresAt <= Date.now()) {
        sessions.delete(key);
        return null;
    }
    return session;
};

module.exports = {
    hashPassword,
    verifyPassword,
    createSession,
    getSession,
    SESSION_TTL_MS
};
