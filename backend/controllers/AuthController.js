const { sql, getPool } = require("../config/db");
const {
    createSession,
    hashPassword,
    verifyPassword
} = require("../utils/auth");

const toPublicUser = (row) => ({
    userId: row.UserId,
    fullName: row.FullName,
    email: row.Email,
    role: row.Role
});

const validateCredentials = (body, isRegistration) => {
    const errors = [];
    if (
        isRegistration &&
        (typeof body.fullName !== "string" ||
            body.fullName.trim().length === 0 ||
            body.fullName.trim().length > 150)
    ) {
        errors.push("fullName is required and must be at most 150 characters.");
    }

    if (
        isRegistration &&
        body.phone !== undefined &&
        (typeof body.phone !== "string" || body.phone.trim().length > 30)
    ) {
        errors.push("phone must be a string of at most 30 characters.");
    }

    if (
        typeof body.email !== "string" ||
        body.email.trim().length > 320 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
    ) {
        errors.push("A valid email is required.");
    }

    if (
        typeof body.password !== "string" ||
        body.password.length < 8 ||
        body.password.length > 128
    ) {
        errors.push("password must be between 8 and 128 characters.");
    }
    return errors;
};

const register = async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const errors = validateCredentials(body, true);
    if (errors.length) {
        return res.status(400).json({ success: false, message: errors.join(" ") });
    }

    const fullName = body.fullName.trim();
    const email = body.email.trim().toLowerCase();
    try {
        const passwordHash = await hashPassword(body.password);
        const pool = await getPool();
        const result = await pool
            .request()
            .input("fullName", sql.NVarChar(150), fullName)
            .input("email", sql.NVarChar(320), email)
            .input("passwordHash", sql.NVarChar(255), passwordHash)
            .input("phone", sql.NVarChar(30), body.phone ? body.phone.trim() : "")
            .query(`
                INSERT INTO dbo.Users (FullName, Email, PasswordHash, Phone, Role)
                OUTPUT INSERTED.UserId, INSERTED.FullName, INSERTED.Email, INSERTED.Role
                VALUES (@fullName, @email, @passwordHash, @phone, N'customer')
            `);

        const user = toPublicUser(result.recordset[0]);
        const token = createSession(user);
        return res.status(201).json({ success: true, token, user });
    } catch (error) {
        if (error.number === 2601 || error.number === 2627) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }
        console.error("Registration failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to register account."
        });
    }
};

const login = async (req, res) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const errors = validateCredentials(body, false);
    if (errors.length) {
        return res.status(400).json({ success: false, message: errors.join(" ") });
    }

    try {
        const pool = await getPool();
        const result = await pool
            .request()
            .input("email", sql.NVarChar(320), body.email.trim().toLowerCase())
            .query(`
                SELECT UserId, FullName, Email, PasswordHash, Role
                FROM dbo.Users
                WHERE Email = @email AND IsActive = 1
            `);
        const row = result.recordset[0];
        if (!row || !(await verifyPassword(body.password, row.PasswordHash))) {
            return res.status(401).json({
                success: false,
                message: "Email or password is incorrect."
            });
        }
        if (!["customer", "admin"].includes(row.Role)) {
            return res.status(403).json({
                success: false,
                message: "This account role is not permitted."
            });
        }

        const user = toPublicUser(row);
        const token = createSession(user);
        return res.status(200).json({ success: true, token, user });
    } catch (error) {
        console.error("Login failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to log in."
        });
    }
};

const me = (req, res) =>
    res.status(200).json({ success: true, user: req.user });

module.exports = { register, login, me };
