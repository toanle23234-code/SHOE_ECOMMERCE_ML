const sql = require("mssql");

let connectionPromise;

const getPool = async () => {
    if (connectionPromise) {
        return connectionPromise;
    }

    const requiredVariables = ["DB_SERVER", "DB_NAME", "DB_USER", "DB_PASSWORD"];
    const missingVariables = requiredVariables.filter(
        (name) => process.env[name] === undefined
    );

    if (missingVariables.length > 0) {
        throw new Error(
            `Thieu cau hinh SQL Server: ${missingVariables.join(", ")}`
        );
    }

    const options = {
        encrypt: process.env.DB_ENCRYPT === "true",
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERT === "true"
    };

    if (process.env.DB_INSTANCE) {
        options.instanceName = process.env.DB_INSTANCE;
    }

    const config = {
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        server: process.env.DB_SERVER,
        database: process.env.DB_NAME,
        options,
        pool: {
            max: 10,
            min: 0,
            idleTimeoutMillis: 30000
        }
    };

    if (!process.env.DB_INSTANCE) {
        const port = Number(process.env.DB_PORT || 1433);
        if (!Number.isInteger(port) || port < 1 || port > 65535) {
            throw new Error("DB_PORT phai la mot cong TCP hop le.");
        }
        config.port = port;
    }

    connectionPromise = new sql.ConnectionPool(config)
        .connect()
        .catch((error) => {
            connectionPromise = undefined;
            throw error;
        });

    return connectionPromise;
};

const closePool = async () => {
    if (!connectionPromise) {
        return;
    }

    const pool = await connectionPromise;
    await pool.close();
    connectionPromise = undefined;
};

module.exports = {
    sql,
    getPool,
    closePool
};
