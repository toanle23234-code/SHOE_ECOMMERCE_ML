const { sql, getPool } = require("../config/db");

const allowedEvents = [
    "page_view",
    "search",
    "view_product",
    "add_to_cart",
    "remove_from_cart",
    "add_to_favorite",
    "remove_from_favorite",
    "checkout",
    "purchase"
];

const allowedSources = [
    "homepage",
    "search",
    "category",
    "recommendation",
    "direct",
    "other"
];

const allowedDevices = ["desktop", "mobile", "tablet", "unknown"];

const parseOptionalId = (value) => {
    if (value === undefined || value === null || value === "") {
        return null;
    }

    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : undefined;
};

const mapBehavior = (row) => ({
    _id: String(row.BehaviorId),
    user: row.UserId === null ? null : String(row.UserId),
    sessionId: row.SessionId,
    product:
        row.ProductId === null
            ? null
            : {
                  _id: String(row.ProductId),
                  name: row.ProductName
              },
    eventType: row.EventType,
    searchKeyword: row.SearchKeyword,
    quantity: row.Quantity,
    duration: row.Duration,
    source: row.Source,
    device: row.Device,
    eventTime: row.EventTime,
    metadata: row.Metadata ? JSON.parse(row.Metadata) : {}
});

const createBehavior = async (req, res) => {
    const body = req.body || {};
    const {
        user,
        sessionId,
        product,
        eventType,
        searchKeyword,
        quantity = 1,
        duration = 0,
        source = "other",
        device = "unknown",
        metadata = {}
    } = body;

    if (
        typeof sessionId !== "string" ||
        sessionId.trim().length === 0 ||
        sessionId.length > 128
    ) {
        return res.status(400).json({
            success: false,
            message: "sessionId la bat buoc va toi da 128 ky tu."
        });
    }

    if (!allowedEvents.includes(eventType)) {
        return res.status(400).json({
            success: false,
            message: "Loai hanh vi khong hop le!"
        });
    }

    const userId = parseOptionalId(user);
    const productId = parseOptionalId(product);
    if (userId === undefined || productId === undefined) {
        return res.status(400).json({
            success: false,
            message: "user va product phai la ID so nguyen duong."
        });
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
        return res.status(400).json({
            success: false,
            message: "quantity phai la so nguyen lon hon 0."
        });
    }

    if (!Number.isInteger(duration) || duration < 0) {
        return res.status(400).json({
            success: false,
            message: "duration phai la so nguyen khong am."
        });
    }

    if (!allowedSources.includes(source) || !allowedDevices.includes(device)) {
        return res.status(400).json({
            success: false,
            message: "source hoac device khong hop le."
        });
    }

    if (metadata === null || typeof metadata !== "object" || Array.isArray(metadata)) {
        return res.status(400).json({
            success: false,
            message: "metadata phai la mot doi tuong JSON."
        });
    }

    try {
        const pool = await getPool();
        const result = await pool
            .request()
            .input("userId", sql.Int, userId)
            .input("sessionId", sql.NVarChar(128), sessionId.trim())
            .input("productId", sql.Int, productId)
            .input("eventType", sql.NVarChar(40), eventType)
            .input("searchKeyword", sql.NVarChar(200), searchKeyword || "")
            .input("quantity", sql.Int, quantity)
            .input("duration", sql.Int, duration)
            .input("source", sql.NVarChar(30), source)
            .input("device", sql.NVarChar(20), device)
            .input("metadata", sql.NVarChar(sql.MAX), JSON.stringify(metadata))
            .query(`
                INSERT INTO dbo.BehaviorEvents (
                    UserId, SessionId, ProductId, EventType, SearchKeyword,
                    Quantity, Duration, Source, Device, Metadata
                )
                OUTPUT INSERTED.BehaviorId
                VALUES (
                    @userId, @sessionId, @productId, @eventType, @searchKeyword,
                    @quantity, @duration, @source, @device, @metadata
                )
            `);

        const inserted = await pool
            .request()
            .input("behaviorId", sql.BigInt, result.recordset[0].BehaviorId)
            .query(`
                SELECT
                    b.BehaviorId, b.UserId, b.SessionId, b.ProductId, p.Name AS ProductName,
                    b.EventType, b.SearchKeyword, b.Quantity, b.Duration, b.Source,
                    b.Device, b.EventTime, b.Metadata
                FROM dbo.BehaviorEvents AS b
                LEFT JOIN dbo.Products AS p ON p.ProductId = b.ProductId
                WHERE b.BehaviorId = @behaviorId
            `);

        return res.status(201).json({
            success: true,
            message: "Ghi nhan hanh vi thanh cong!",
            behavior: mapBehavior(inserted.recordset[0])
        });
    } catch (error) {
        return res.status(400).json({
            success: false,
            message: "Khong the ghi nhan hanh vi!",
            error: error.message
        });
    }
};

const getBehaviors = async (req, res) => {
    const sessionId =
        typeof req.query.sessionId === "string" ? req.query.sessionId.trim() : "";
    const eventType =
        typeof req.query.eventType === "string" ? req.query.eventType : "";

    if (eventType && !allowedEvents.includes(eventType)) {
        return res.status(400).json({
            success: false,
            message: "Loai hanh vi khong hop le!"
        });
    }

    const currentPage = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const dataConditions = [];
    const countConditions = [];
    if (sessionId) {
        dataConditions.push("b.SessionId = @sessionId");
        countConditions.push("SessionId = @sessionId");
    }
    if (eventType) {
        dataConditions.push("b.EventType = @eventType");
        countConditions.push("EventType = @eventType");
    }
    const dataWhere = dataConditions.length
        ? `WHERE ${dataConditions.join(" AND ")}`
        : "";
    const countWhere = countConditions.length
        ? `WHERE ${countConditions.join(" AND ")}`
        : "";

    const bindFilters = (request) => {
        if (sessionId) {
            request.input("sessionId", sql.NVarChar(128), sessionId);
        }
        if (eventType) {
            request.input("eventType", sql.NVarChar(40), eventType);
        }
    };

    try {
        const pool = await getPool();
        const dataRequest = pool.request();
        bindFilters(dataRequest);
        dataRequest
            .input("offset", sql.Int, (currentPage - 1) * perPage)
            .input("limit", sql.Int, perPage);

        const [dataResult, countResult] = await Promise.all([
            dataRequest.query(`
                SELECT
                    b.BehaviorId, b.UserId, b.SessionId, b.ProductId, p.Name AS ProductName,
                    b.EventType, b.SearchKeyword, b.Quantity, b.Duration, b.Source,
                    b.Device, b.EventTime, b.Metadata
                FROM dbo.BehaviorEvents AS b
                LEFT JOIN dbo.Products AS p ON p.ProductId = b.ProductId
                ${dataWhere}
                ORDER BY b.EventTime DESC, b.BehaviorId DESC
                OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
            `),
            (() => {
                const countRequest = pool.request();
                bindFilters(countRequest);
                return countRequest.query(`
                    SELECT COUNT(1) AS total
                    FROM dbo.BehaviorEvents
                    ${countWhere}
                `);
            })()
        ]);

        const total = countResult.recordset[0].total;
        return res.status(200).json({
            success: true,
            total,
            currentPage,
            totalPages: Math.ceil(total / perPage),
            behaviors: dataResult.recordset.map(mapBehavior)
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Loi khi lay danh sach hanh vi!",
            error: error.message
        });
    }
};

module.exports = {
    createBehavior,
    getBehaviors
};
