const { getSession } = require("../utils/auth");

const requireAuth = (req, res, next) => {
    const authorization = req.get("authorization") || "";
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization);
    if (!match) {
        return res.status(401).json({
            success: false,
            message: "Authentication required."
        });
    }

    const session = getSession(match[1]);
    if (!session) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired bearer token."
        });
    }

    req.user = session.user;
    return next();
};

const optionalAuth = (req, res, next) => {
    const authorization = req.get("authorization") || "";
    if (!authorization) {
        return next();
    }

    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization);
    if (!match) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired bearer token."
        });
    }

    const session = getSession(match[1]);
    if (!session) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired bearer token."
        });
    }

    req.user = session.user;
    return next();
};

const requireAdmin = (req, res, next) => {
    if (!req.user || req.user.role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Administrator access required."
        });
    }
    return next();
};

module.exports = { requireAuth, optionalAuth, requireAdmin };
