const { sql, getPool } = require("../config/db");
const { runPurchaseIntentModel } = require("../services/purchaseIntentMl");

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

const clientCreatableEvents = allowedEvents.filter(
    (eventType) => eventType !== "purchase"
);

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
    customer:
        row.UserId === null
            ? null
            : {
                  fullName: row.CustomerName || "",
                  email: row.CustomerEmail || ""
              },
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
        sessionId,
        product,
        eventType,
        searchKeyword,
        quantity = 1,
        duration = 0,
        source = "other",
        device = "unknown",
        clientEventId,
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

    if (!clientCreatableEvents.includes(eventType)) {
        return res.status(400).json({
            success: false,
            message: "Loai hanh vi khong hop le!"
        });
    }

    if (
        clientEventId !== undefined &&
        (typeof clientEventId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientEventId))
    ) {
        return res.status(400).json({
            success: false,
            message: "clientEventId phai la UUID hop le."
        });
    }

    const productId = parseOptionalId(product);
    if (productId === undefined) {
        return res.status(400).json({
            success: false,
            message: "product phai la ID so nguyen duong."
        });
    }
    const userId = req.user ? req.user.userId : null;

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

    const storedMetadata = clientEventId
        ? { ...metadata, clientEventId }
        : metadata;

    try {
        const pool = await getPool();
        const result = await pool
            .request()
            .input("userId", sql.Int, userId)
            .input("sessionId", sql.NVarChar(128), sessionId.trim())
            .input("clientEventId", sql.NVarChar(36), clientEventId || null)
            .input("productId", sql.Int, productId)
            .input("eventType", sql.NVarChar(40), eventType)
            .input("searchKeyword", sql.NVarChar(200), searchKeyword || "")
            .input("quantity", sql.Int, quantity)
            .input("duration", sql.Int, duration)
            .input("source", sql.NVarChar(30), source)
            .input("device", sql.NVarChar(20), device)
            .input("metadata", sql.NVarChar(sql.MAX), JSON.stringify(storedMetadata))
            .query(`
                DECLARE @behaviorId BIGINT;
                DECLARE @insertedIds TABLE (BehaviorId BIGINT);
                DECLARE @lockResult INT;
                DECLARE @lockResource NVARCHAR(255);

                BEGIN TRY
                    BEGIN TRANSACTION;

                    IF @clientEventId IS NOT NULL
                    BEGIN
                        SET @lockResource = CONCAT(N'behavior-event:', @clientEventId);
                        EXEC @lockResult = sys.sp_getapplock
                            @Resource = @lockResource,
                            @LockMode = N'Exclusive',
                            @LockOwner = N'Transaction',
                            @LockTimeout = 5000;

                        IF @lockResult < 0
                            THROW 51000, N'Could not lock behavior event for idempotent insert.', 1;

                        SELECT @behaviorId = BehaviorId
                        FROM dbo.BehaviorEvents
                        WHERE JSON_VALUE(Metadata, '$.clientEventId') = @clientEventId;
                    END;

                    IF @behaviorId IS NULL
                    BEGIN
                        INSERT INTO dbo.BehaviorEvents (
                            UserId, SessionId, ProductId, EventType, SearchKeyword,
                            Quantity, Duration, Source, Device, Metadata
                        )
                        OUTPUT INSERTED.BehaviorId INTO @insertedIds
                        VALUES (
                            @userId, @sessionId, @productId, @eventType, @searchKeyword,
                            @quantity, @duration, @source, @device, @metadata
                        );

                        SELECT @behaviorId = BehaviorId FROM @insertedIds;
                    END;

                    COMMIT TRANSACTION;
                    SELECT @behaviorId AS BehaviorId;
                END TRY
                BEGIN CATCH
                    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
                    THROW;
                END CATCH;
            `);

        const inserted = await pool
            .request()
            .input("behaviorId", sql.BigInt, result.recordset[0].BehaviorId)
            .query(`
                SELECT
                    b.BehaviorId, b.UserId, b.SessionId, b.ProductId, p.Name AS ProductName,
                    b.EventType, b.SearchKeyword, b.Quantity, b.Duration, b.Source,
                    b.Device, b.EventTime, b.Metadata,
                    u.FullName AS CustomerName, u.Email AS CustomerEmail
                FROM dbo.BehaviorEvents AS b
                LEFT JOIN dbo.Products AS p ON p.ProductId = b.ProductId
                LEFT JOIN dbo.Users AS u ON u.UserId = b.UserId
                WHERE b.BehaviorId = @behaviorId
            `);

        return res.status(201).json({
            success: true,
            message: "Ghi nhan hanh vi thanh cong!",
            behavior: mapBehavior(inserted.recordset[0])
        });
    } catch (error) {
        console.error("Behavior event storage failed:", error.message);
        return res.status(500).json({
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

    const days = Number(req.query.days || 30);
    if (![7, 30, 90, 365].includes(days)) {
        return res.status(400).json({
            success: false,
            message: "days must be one of 7, 30, 90, or 365."
        });
    }

    const currentPage = Math.max(1, parseInt(req.query.page, 10) || 1);
    const perPage = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const dataConditions = [
        "b.EventTime >= DATEADD(day, -@days, SYSUTCDATETIME())"
    ];
    const countConditions = [
        "EventTime >= DATEADD(day, -@days, SYSUTCDATETIME())"
    ];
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
        request.input("days", sql.Int, days);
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

        const summaryRequest = pool.request().input("days", sql.Int, days);
        const intentRequest = pool
            .request()
            .input("days", sql.Int, days)
            .input("limit", sql.Int, 20);
        const topProductsRequest = pool
            .request()
            .input("days", sql.Int, days)
            .input("limit", sql.Int, 8);
        const mlDataRequest = pool.request().input("days", sql.Int, days);

        const [dataResult, countResult, summaryResult, intentResult, topProductsResult, mlDataResult] =
            await Promise.all([
            dataRequest.query(`
                SELECT
                    b.BehaviorId, b.UserId, b.SessionId, b.ProductId, p.Name AS ProductName,
                    b.EventType, b.SearchKeyword, b.Quantity, b.Duration, b.Source,
                    b.Device, b.EventTime, b.Metadata,
                    u.FullName AS CustomerName, u.Email AS CustomerEmail
                FROM dbo.BehaviorEvents AS b
                LEFT JOIN dbo.Products AS p ON p.ProductId = b.ProductId
                LEFT JOIN dbo.Users AS u ON u.UserId = b.UserId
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
            })(),
            summaryRequest.query(`
                SELECT
                    COUNT(1) AS totalEvents,
                    COUNT(DISTINCT SessionId) AS activeSessions,
                    COUNT(DISTINCT UserId) AS identifiedCustomers,
                    COALESCE(SUM(CASE WHEN EventType = N'view_product' THEN 1 ELSE 0 END), 0) AS productViews,
                    COALESCE(SUM(CASE WHEN EventType = N'add_to_cart' THEN Quantity ELSE 0 END), 0) AS cartAdds,
                    COALESCE(SUM(CASE WHEN EventType = N'remove_from_cart' THEN Quantity ELSE 0 END), 0) AS cartRemovals,
                    COALESCE(SUM(CASE WHEN EventType = N'add_to_favorite' THEN 1 ELSE 0 END), 0) AS favoriteAdds,
                    COALESCE(SUM(CASE WHEN EventType = N'remove_from_favorite' THEN 1 ELSE 0 END), 0) AS favoriteRemovals,
                    COALESCE(SUM(CASE WHEN EventType IN (N'checkout', N'purchase') AND ProductId IS NULL THEN 1 ELSE 0 END), 0) AS checkouts
                FROM dbo.BehaviorEvents
                WHERE EventTime >= DATEADD(day, -@days, SYSUTCDATETIME())
            `),
            intentRequest.query(`
                WITH SessionActivity AS (
                    SELECT
                        b.UserId,
                        b.SessionId,
                        COUNT(1) AS eventCount,
                        MAX(b.EventTime) AS lastActivity,
                        SUM(CASE WHEN b.EventType = N'view_product' THEN 1 ELSE 0 END) AS productViews,
                        SUM(CASE WHEN b.EventType = N'add_to_cart' THEN b.Quantity ELSE 0 END) AS cartAdds,
                        SUM(CASE WHEN b.EventType = N'remove_from_cart' THEN b.Quantity ELSE 0 END) AS cartRemovals,
                        SUM(CASE WHEN b.EventType = N'add_to_favorite' THEN 1 ELSE 0 END) AS favoriteAdds,
                        SUM(CASE WHEN b.EventType = N'remove_from_favorite' THEN 1 ELSE 0 END) AS favoriteRemovals,
                        SUM(CASE WHEN b.EventType = N'checkout' AND b.ProductId IS NULL THEN 1 ELSE 0 END) AS checkouts,
                        SUM(CASE WHEN b.EventType = N'purchase' AND b.ProductId IS NULL THEN 1 ELSE 0 END) AS purchases,
                        SUM(CASE
                            WHEN b.EventType IN (N'view_product', N'search') THEN 1
                            WHEN b.EventType = N'add_to_favorite' THEN 3
                            WHEN b.EventType = N'remove_from_favorite' THEN -2
                            WHEN b.EventType = N'add_to_cart' THEN 5 * b.Quantity
                            WHEN b.EventType = N'remove_from_cart' THEN -3 * b.Quantity
                            WHEN b.EventType = N'checkout' AND b.ProductId IS NULL THEN 8
                            WHEN b.EventType = N'purchase' AND b.ProductId IS NULL THEN 10
                            ELSE 0
                        END) AS rawIntentScore
                    FROM dbo.BehaviorEvents AS b
                    WHERE b.EventTime >= DATEADD(day, -@days, SYSUTCDATETIME())
                    GROUP BY b.UserId, b.SessionId
                )
                SELECT TOP (@limit)
                    activity.UserId AS userId,
                    u.FullName AS customerName,
                    u.Email AS customerEmail,
                    activity.SessionId AS sessionId,
                    activity.eventCount,
                    activity.lastActivity,
                    activity.productViews,
                    activity.cartAdds,
                    activity.cartRemovals,
                    activity.favoriteAdds,
                    activity.favoriteRemovals,
                    activity.checkouts,
                    activity.purchases,
                    CASE
                        WHEN activity.rawIntentScore > 100 THEN 100
                        WHEN activity.rawIntentScore < 0 THEN 0
                        ELSE activity.rawIntentScore
                    END AS intentScore,
                    CASE
                        WHEN activity.rawIntentScore >= 15 THEN N'high'
                        WHEN activity.rawIntentScore >= 8 THEN N'medium'
                        ELSE N'low'
                    END AS intentLevel
                FROM SessionActivity AS activity
                LEFT JOIN dbo.Users AS u ON u.UserId = activity.UserId
                WHERE activity.rawIntentScore > 0
                   OR activity.lastActivity >= DATEADD(minute, -30, SYSUTCDATETIME())
                ORDER BY activity.rawIntentScore DESC, activity.lastActivity DESC
            `),
            topProductsRequest.query(`
                WITH ProductInteractions AS (
                    SELECT
                        b.ProductId,
                        b.EventType,
                        b.Quantity
                    FROM dbo.BehaviorEvents AS b
                    WHERE b.EventTime >= DATEADD(day, -@days, SYSUTCDATETIME())
                      AND b.ProductId IS NOT NULL
                      AND b.EventType IN (
                          N'view_product', N'add_to_cart', N'remove_from_cart',
                          N'add_to_favorite', N'remove_from_favorite', N'checkout', N'purchase'
                      )
                      AND (
                          b.EventType <> N'purchase'
                          OR COALESCE(JSON_VALUE(b.Metadata, '$.orderStatus'), N'') <> N'CANCELLED'
                      )

                    UNION ALL

                    SELECT items.ProductId, N'purchase', items.Quantity
                    FROM dbo.OrderItems AS items
                    INNER JOIN dbo.Orders AS orders ON orders.OrderId = items.OrderId
                    WHERE orders.CreatedAt >= DATEADD(day, -@days, SYSUTCDATETIME())
                      AND orders.OrderStatus <> N'CANCELLED'
                )
                SELECT TOP (@limit)
                    interactions.ProductId AS productId,
                    p.Name AS productName,
                    SUM(CASE WHEN interactions.EventType = N'view_product' THEN 1 ELSE 0 END) AS productViews,
                    SUM(CASE WHEN interactions.EventType = N'add_to_cart' THEN interactions.Quantity ELSE 0 END) AS cartAdds,
                    SUM(CASE WHEN interactions.EventType = N'remove_from_cart' THEN interactions.Quantity ELSE 0 END) AS cartRemovals,
                    SUM(CASE WHEN interactions.EventType = N'add_to_favorite' THEN 1 ELSE 0 END) AS favoriteAdds,
                    SUM(CASE WHEN interactions.EventType = N'remove_from_favorite' THEN 1 ELSE 0 END) AS favoriteRemovals,
                    SUM(CASE WHEN interactions.EventType = N'purchase' THEN interactions.Quantity ELSE 0 END) AS purchases,
                    SUM(CASE
                        WHEN interactions.EventType = N'view_product' THEN 1
                        WHEN interactions.EventType = N'add_to_favorite' THEN 3
                        WHEN interactions.EventType = N'remove_from_favorite' THEN -2
                        WHEN interactions.EventType = N'add_to_cart' THEN 4 * interactions.Quantity
                        WHEN interactions.EventType = N'remove_from_cart' THEN -3 * interactions.Quantity
                        WHEN interactions.EventType = N'checkout' THEN 5 * interactions.Quantity
                        WHEN interactions.EventType = N'purchase' THEN 6 * interactions.Quantity
                        ELSE 0
                    END) AS interestScore
                FROM ProductInteractions AS interactions
                INNER JOIN dbo.Products AS p ON p.ProductId = interactions.ProductId
                GROUP BY interactions.ProductId, p.Name
                HAVING SUM(CASE
                    WHEN interactions.EventType = N'view_product' THEN 1
                    WHEN interactions.EventType = N'add_to_favorite' THEN 3
                    WHEN interactions.EventType = N'remove_from_favorite' THEN -2
                    WHEN interactions.EventType = N'add_to_cart' THEN 4 * interactions.Quantity
                    WHEN interactions.EventType = N'remove_from_cart' THEN -3 * interactions.Quantity
                    WHEN interactions.EventType = N'checkout' THEN 5 * interactions.Quantity
                    WHEN interactions.EventType = N'purchase' THEN 6 * interactions.Quantity
                    ELSE 0
                END) > 0
                ORDER BY interestScore DESC, productViews DESC, cartAdds DESC
            `),
            mlDataRequest.query(`
                WITH SessionActivity AS (
                    SELECT
                        SessionId,
                        MIN(CASE
                            WHEN EventType IN (N'add_to_cart', N'checkout', N'purchase') THEN EventTime
                        END) AS FirstIntentTime,
                        MAX(EventTime) AS LastEventTime
                    FROM dbo.BehaviorEvents
                    WHERE EventTime >= DATEADD(day, -@days, SYSUTCDATETIME())
                    GROUP BY SessionId
                ),
                SessionFeatures AS (
                    SELECT
                        b.SessionId,
                        SUM(CASE WHEN b.EventType = N'page_view' THEN 1 ELSE 0 END) AS pageViews,
                        SUM(CASE WHEN b.EventType = N'view_product' THEN 1 ELSE 0 END) AS productViews,
                        SUM(CASE WHEN b.EventType = N'search' THEN 1 ELSE 0 END) AS searches,
                        SUM(CASE WHEN b.EventType = N'add_to_favorite' THEN 1 ELSE 0 END) AS favorites
                    FROM dbo.BehaviorEvents AS b
                    INNER JOIN SessionActivity AS activity ON activity.SessionId = b.SessionId
                    WHERE b.EventTime >= DATEADD(day, -@days, SYSUTCDATETIME())
                      AND (
                          activity.FirstIntentTime IS NULL
                          OR b.EventTime < activity.FirstIntentTime
                      )
                    GROUP BY b.SessionId
                )
                SELECT TOP (5000)
                    activity.SessionId AS sessionId,
                    CASE
                        WHEN activity.LastEventTime < DATEADD(minute, -30, SYSUTCDATETIME())
                            THEN CAST(0 AS bit)
                        ELSE CAST(1 AS bit)
                    END AS isActive,
                    CASE WHEN activity.FirstIntentTime IS NULL THEN 0 ELSE 1 END AS intentLabel,
                    COALESCE(features.pageViews, 0) AS pageViews,
                    COALESCE(features.productViews, 0) AS productViews,
                    COALESCE(features.searches, 0) AS searches,
                    COALESCE(features.favorites, 0) AS favorites
                FROM SessionActivity AS activity
                LEFT JOIN SessionFeatures AS features ON features.SessionId = activity.SessionId
                ORDER BY activity.LastEventTime DESC
            `)
        ]);

        const trainingSessions = mlDataResult.recordset
            .filter((row) => !row.isActive)
            .map((row) => ({
                label: Number(row.intentLabel),
                page_views: Number(row.pageViews),
                product_views: Number(row.productViews),
                searches: Number(row.searches),
                favorites: Number(row.favorites)
            }));
        const activeSessions = mlDataResult.recordset
            .filter((row) => row.isActive && !row.intentLabel)
            .map((row) => ({
                sessionId: row.sessionId,
                page_views: Number(row.pageViews),
                product_views: Number(row.productViews),
                searches: Number(row.searches),
                favorites: Number(row.favorites)
            }));
        let mlResult;
        try {
            mlResult = await runPurchaseIntentModel(trainingSessions, activeSessions);
        } catch (error) {
            console.error("Purchase-intent ML failed:", error.message);
            mlResult = {
                status: "unavailable",
                trainingSessions: trainingSessions.length,
                positiveSessions: trainingSessions.filter((row) => row.label === 1).length,
                negativeSessions: trainingSessions.filter((row) => row.label === 0).length,
                scoredSessions: 0,
                predictions: [],
                warning: null,
                message: "Không thể kết nối dịch vụ AI. Kiểm tra AI service và cấu hình backend."
            };
        }

        const mlScores = new Map(
            (mlResult.predictions || []).map((prediction) => [
                prediction.sessionId,
                prediction.score
            ])
        );
        const intentSessions = intentResult.recordset.map((session) => ({
            ...session,
            mlScore: mlScores.has(session.sessionId)
                ? mlScores.get(session.sessionId)
                : null,
            mlAlreadySignaled: session.cartAdds > 0 || session.checkouts > 0 || session.purchases > 0
        }));
        const total = countResult.recordset[0].total;
        return res.status(200).json({
            success: true,
            total,
            currentPage,
            totalPages: Math.ceil(total / perPage),
            summary: summaryResult.recordset[0],
            intentSessions,
            ml: {
                status: mlResult.status,
                algorithm: mlResult.algorithm || null,
                modelVersion: mlResult.modelVersion || null,
                trainedAt: mlResult.trainedAt || null,
                trainingSessions: mlResult.trainingSessions,
                positiveSessions: mlResult.positiveSessions,
                negativeSessions: mlResult.negativeSessions,
                scoredSessions: mlResult.scoredSessions,
                predictions: mlResult.predictions || [],
                warning: mlResult.warning,
                message: mlResult.message
            },
            topProducts: topProductsResult.recordset,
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
