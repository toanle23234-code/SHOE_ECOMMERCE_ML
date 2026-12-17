const { randomBytes } = require("crypto");
const { sql, getPool } = require("../config/db");

class RequestError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const requiredText = (body, key, maxLength) => {
    const value = body[key];
    if (
        typeof value !== "string" ||
        value.trim().length === 0 ||
        value.trim().length > maxLength
    ) {
        throw new RequestError(
            400,
            `${key} is required and must be at most ${maxLength} characters.`
        );
    }
    return value.trim();
};

const validateOrder = (body) => {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw new RequestError(400, "A JSON order object is required.");
    }
    if (body.paymentMethod !== undefined && body.paymentMethod !== "COD") {
        throw new RequestError(400, "Only COD payment is supported.");
    }

    const sessionId = requiredText(body, "sessionId", 128);
    const recipientName = requiredText(body, "recipientName", 150);
    const phone = requiredText(body, "phone", 30);
    const province = requiredText(body, "province", 100);
    const district = requiredText(body, "district", 100);
    const ward = requiredText(body, "ward", 100);
    const addressDetail = requiredText(body, "addressDetail", 300);
    const note = body.note === undefined ? "" : body.note;
    if (typeof note !== "string" || note.length > 1000) {
        throw new RequestError(400, "note must be a string of at most 1000 characters.");
    }
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) {
        throw new RequestError(400, "items must contain between 1 and 50 entries.");
    }

    const seenItems = new Set();
    const items = body.items.map((item, index) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
            throw new RequestError(400, `items[${index}] must be an object.`);
        }
        const productId = Number(item.productId);
        if (
            !Number.isSafeInteger(productId) ||
            productId <= 0 ||
            productId > 2147483647
        ) {
            throw new RequestError(400, `items[${index}].productId must be a positive integer.`);
        }
        if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 100) {
            throw new RequestError(400, `items[${index}].quantity must be between 1 and 100.`);
        }
        const size = requiredText(item, "size", 20);
        const color = item.color === undefined ? "" : item.color;
        if (typeof color !== "string" || color.trim().length > 50) {
            throw new RequestError(400, `items[${index}].color must be a string of at most 50 characters.`);
        }
        const normalizedColor = color.trim();
        const key = `${productId}\u0000${size.toLocaleLowerCase()}\u0000${normalizedColor.toLocaleLowerCase()}`;
        if (seenItems.has(key)) {
            throw new RequestError(400, "Duplicate product variants are not allowed in items.");
        }
        seenItems.add(key);
        return { productId, quantity: item.quantity, size, color: normalizedColor };
    });

    return {
        sessionId,
        recipientName,
        phone,
        province,
        district,
        ward,
        addressDetail,
        note: note.trim(),
        items: items.sort(
            (left, right) =>
                left.productId - right.productId ||
                left.size.localeCompare(right.size) ||
                left.color.localeCompare(right.color)
        )
    };
};

const getOrderItems = async (pool, orderIds) => {
    if (orderIds.length === 0) {
        return new Map();
    }
    const request = pool.request();
    const parameters = orderIds.map((orderId, index) => {
        const name = `orderId${index}`;
        request.input(name, sql.Int, orderId);
        return `@${name}`;
    });
    const result = await request.query(`
        SELECT OrderItemId, OrderId, ProductId, ProductName, Image,
               Size, Color, Price, Quantity, Subtotal
        FROM dbo.OrderItems
        WHERE OrderId IN (${parameters.join(", ")})
        ORDER BY OrderItemId
    `);
    const itemsByOrder = new Map();
    for (const row of result.recordset) {
        const items = itemsByOrder.get(row.OrderId) || [];
        items.push({
            itemId: row.OrderItemId,
            productId: row.ProductId,
            productName: row.ProductName,
            image: row.Image,
            size: row.Size,
            color: row.Color,
            price: Number(row.Price),
            quantity: row.Quantity,
            subtotal: Number(row.Subtotal)
        });
        itemsByOrder.set(row.OrderId, items);
    }
    return itemsByOrder;
};

const mapOrder = (row, itemsByOrder) => ({
    orderId: row.OrderId,
    orderCode: row.OrderCode,
    totalAmount: Number(row.TotalAmount),
    orderStatus: row.OrderStatus,
    createdAt: row.CreatedAt,
    recipientName: row.RecipientName,
    phone: row.Phone,
    province: row.Province,
    district: row.District,
    ward: row.Ward,
    addressDetail: row.AddressDetail,
    note: row.Note,
    paymentMethod: row.PaymentMethod,
    paymentStatus: row.PaymentStatus,
    ...(row.UserId === undefined ? {} : { userId: row.UserId }),
    ...(row.FullName === undefined ? {} : { customerName: row.FullName }),
    ...(row.Email === undefined ? {} : { customerEmail: row.Email }),
    items: itemsByOrder.get(row.OrderId) || []
});

const createOrder = async (req, res) => {
    let order;
    try {
        order = validateOrder(req.body);
    } catch (error) {
        return res.status(error.status || 400).json({
            success: false,
            message: error.message
        });
    }

    let transaction;
    let transactionStarted = false;
    try {
        const pool = await getPool();
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        transactionStarted = true;

        const pricedItems = [];
        let totalCents = 0;
        for (const item of order.items) {
            const productResult = await transaction
                .request()
                .input("productId", sql.Int, item.productId)
                .input("size", sql.NVarChar(20), item.size)
                .input("color", sql.NVarChar(50), item.color)
                .query(`
                    SELECT p.ProductId, p.Name, p.Price, p.SalePrice,
                           v.ProductVariantId, v.Stock,
                           COALESCE(image.ImageUrl, N'') AS Image
                    FROM dbo.Products AS p WITH (UPDLOCK, HOLDLOCK)
                    INNER JOIN dbo.ProductVariants AS v WITH (UPDLOCK, HOLDLOCK)
                        ON v.ProductId = p.ProductId
                    OUTER APPLY (
                        SELECT TOP (1) ImageUrl
                        FROM dbo.ProductImages
                        WHERE ProductId = p.ProductId
                        ORDER BY DisplayOrder, ProductImageId
                    ) AS image
                    WHERE p.ProductId = @productId
                      AND p.IsActive = 1
                      AND v.Size = @size
                      AND v.Color = @color
                    ORDER BY v.ProductVariantId
                `);
            if (productResult.recordset.length > 1) {
                throw new RequestError(
                    409,
                    `Product ${item.productId} has duplicate variants for the selected size and color.`
                );
            }
            const product = productResult.recordset[0];
            if (!product) {
                throw new RequestError(
                    409,
                    `Product ${item.productId} is unavailable for the selected size and color.`
                );
            }
            if (product.Stock < item.quantity) {
                throw new RequestError(
                    409,
                    `Insufficient stock for product ${item.productId} (${item.size}, ${item.color}).`
                );
            }

            const price = Number(
                product.SalePrice === null ? product.Price : product.SalePrice
            );
            const priceCents = Math.round(price * 100);
            const subtotalCents = priceCents * item.quantity;
            if (!Number.isSafeInteger(subtotalCents)) {
                throw new RequestError(400, "Order total is outside the supported range.");
            }
            totalCents += subtotalCents;
            pricedItems.push({
                ...item,
                productVariantId: product.ProductVariantId,
                productName: product.Name,
                image: product.Image,
                price: priceCents / 100,
                subtotal: subtotalCents / 100
            });
        }
        if (!Number.isSafeInteger(totalCents) || totalCents > 999999999999) {
            throw new RequestError(400, "Order total is outside the supported range.");
        }

        for (const item of pricedItems) {
            const stockResult = await transaction
                .request()
                .input("productVariantId", sql.Int, item.productVariantId)
                .input("quantity", sql.Int, item.quantity)
                .query(`
                    UPDATE dbo.ProductVariants
                    SET Stock = Stock - @quantity
                    WHERE ProductVariantId = @productVariantId AND Stock >= @quantity
                `);
            if (stockResult.rowsAffected[0] !== 1) {
                throw new RequestError(409, "Stock changed while placing the order. Please retry.");
            }
        }

        const orderCode = `ORD-${Date.now().toString(36).toUpperCase()}-${randomBytes(5)
            .toString("hex")
            .toUpperCase()}`;
        const inserted = await transaction
            .request()
            .input("userId", sql.Int, req.user.userId)
            .input("sessionId", sql.NVarChar(128), order.sessionId)
            .input("orderCode", sql.NVarChar(50), orderCode)
            .input("recipientName", sql.NVarChar(150), order.recipientName)
            .input("phone", sql.NVarChar(30), order.phone)
            .input("province", sql.NVarChar(100), order.province)
            .input("district", sql.NVarChar(100), order.district)
            .input("ward", sql.NVarChar(100), order.ward)
            .input("addressDetail", sql.NVarChar(300), order.addressDetail)
            .input("totalAmount", sql.Decimal(12, 2), totalCents / 100)
            .input("note", sql.NVarChar(1000), order.note)
            .query(`
                DECLARE @createdOrder TABLE (
                    OrderId INT,
                    OrderCode NVARCHAR(50),
                    TotalAmount DECIMAL(12, 2),
                    OrderStatus NVARCHAR(20),
                    CreatedAt DATETIME2(3)
                );
                INSERT INTO dbo.Orders (
                    UserId, SessionId, OrderCode, RecipientName, Phone,
                    Province, District, Ward, AddressDetail, TotalAmount,
                    PaymentMethod, PaymentStatus, OrderStatus, Note
                )
                OUTPUT INSERTED.OrderId, INSERTED.OrderCode, INSERTED.TotalAmount,
                       INSERTED.OrderStatus, INSERTED.CreatedAt
                    INTO @createdOrder
                VALUES (
                    @userId, @sessionId, @orderCode, @recipientName, @phone,
                    @province, @district, @ward, @addressDetail, @totalAmount,
                    N'COD', N'UNPAID', N'PENDING', @note
                )
                SELECT OrderId, OrderCode, TotalAmount, OrderStatus, CreatedAt
                FROM @createdOrder
            `);
        const orderRow = inserted.recordset[0];

        for (const item of pricedItems) {
            await transaction
                .request()
                .input("orderId", sql.Int, orderRow.OrderId)
                .input("productId", sql.Int, item.productId)
                .input("productVariantId", sql.Int, item.productVariantId)
                .input("productName", sql.NVarChar(200), item.productName)
                .input("image", sql.NVarChar(2048), item.image)
                .input("size", sql.NVarChar(20), item.size)
                .input("color", sql.NVarChar(50), item.color)
                .input("price", sql.Decimal(12, 2), item.price)
                .input("quantity", sql.Int, item.quantity)
                .input("subtotal", sql.Decimal(12, 2), item.subtotal)
                .query(`
                    INSERT INTO dbo.OrderItems (
                        OrderId, ProductId, ProductVariantId, ProductName, Image, Size, Color,
                        Price, Quantity, Subtotal
                    )
                    VALUES (
                        @orderId, @productId, @productVariantId, @productName, @image, @size, @color,
                        @price, @quantity, @subtotal
                    )
                `);
        }

        await transaction
            .request()
            .input("userId", sql.Int, req.user.userId)
            .input("recipientName", sql.NVarChar(150), order.recipientName)
            .input("phone", sql.NVarChar(30), order.phone)
            .input("province", sql.NVarChar(100), order.province)
            .input("district", sql.NVarChar(100), order.district)
            .input("ward", sql.NVarChar(100), order.ward)
            .input("detail", sql.NVarChar(300), order.addressDetail)
            .query(`
                SELECT UserId
                FROM dbo.Users WITH (UPDLOCK, HOLDLOCK)
                WHERE UserId = @userId;

                DECLARE @addressId INT;
                SELECT TOP (1) @addressId = UserAddressId
                FROM dbo.UserAddresses WITH (UPDLOCK, HOLDLOCK)
                WHERE UserId = @userId AND IsDefault = 1
                ORDER BY UserAddressId DESC;

                IF @addressId IS NULL
                BEGIN
                    INSERT INTO dbo.UserAddresses (
                        UserId, RecipientName, Phone, Province, District,
                        Ward, Detail, IsDefault
                    )
                    VALUES (
                        @userId, @recipientName, @phone, @province, @district,
                        @ward, @detail, 1
                    );
                END
                ELSE
                BEGIN
                    UPDATE dbo.UserAddresses
                    SET IsDefault = 0
                    WHERE UserId = @userId
                      AND IsDefault = 1
                      AND UserAddressId <> @addressId;

                    UPDATE dbo.UserAddresses
                    SET RecipientName = @recipientName,
                        Phone = @phone,
                        Province = @province,
                        District = @district,
                        Ward = @ward,
                        Detail = @detail
                    WHERE UserAddressId = @addressId
                      AND UserId = @userId;
                END
            `);

        await transaction.commit();
        transactionStarted = false;
        const createdOrder = {
            orderId: orderRow.OrderId,
            orderCode: orderRow.OrderCode,
            totalAmount: Number(orderRow.TotalAmount),
            orderStatus: orderRow.OrderStatus,
            createdAt: orderRow.CreatedAt,
            items: pricedItems.map((item) => ({
                productId: item.productId,
                productName: item.productName,
                image: item.image,
                size: item.size,
                color: item.color,
                price: item.price,
                quantity: item.quantity,
                subtotal: item.subtotal
            }))
        };
        return res.status(201).json({ success: true, order: createdOrder });
    } catch (error) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("Order rollback failed:", rollbackError.message);
            }
        }
        if (error instanceof RequestError) {
            return res.status(error.status).json({
                success: false,
                message: error.message
            });
        }
        console.error("Order creation failed:", error.message);
        if (
            error.number === 207 &&
            typeof error.message === "string" &&
            error.message.includes("ProductVariantId")
        ) {
            return res.status(500).json({
                success: false,
                message: "Database schema is outdated. Run backend/database/schema.sql to add OrderItems.ProductVariantId."
            });
        }
        if (
            error.number === 208 &&
            typeof error.message === "string" &&
            error.message.includes("UserAddresses")
        ) {
            return res.status(500).json({
                success: false,
                message: "Database schema is missing UserAddresses. Run backend/database/schema.sql."
            });
        }
        return res.status(500).json({
            success: false,
            message: "Unable to place order."
        });
    }
};

const getOrders = async (req, res, isAdmin) => {
    const requestedLimit = Number(req.query.limit || 100);
    if (!Number.isInteger(requestedLimit) || requestedLimit < 1) {
        return res.status(400).json({
            success: false,
            message: "limit must be a positive integer."
        });
    }
    const limit = Math.min(requestedLimit, 100);
    try {
        const pool = await getPool();
        const request = pool.request().input("limit", sql.Int, limit);
        const userFilter = isAdmin ? "" : "WHERE o.UserId = @userId";
        if (!isAdmin) {
            request.input("userId", sql.Int, req.user.userId);
        }
        const result = await request.query(`
            SELECT TOP (@limit)
                   o.OrderId, o.UserId, o.OrderCode, o.RecipientName, o.Phone,
                   o.Province, o.District, o.Ward, o.AddressDetail, o.TotalAmount,
                   o.PaymentMethod, o.PaymentStatus, o.OrderStatus, o.Note, o.CreatedAt,
                   u.FullName, u.Email
            FROM dbo.Orders AS o
            INNER JOIN dbo.Users AS u ON u.UserId = o.UserId
            ${userFilter}
            ORDER BY o.CreatedAt DESC, o.OrderId DESC
        `);
        const itemsByOrder = await getOrderItems(
            pool,
            result.recordset.map((row) => row.OrderId)
        );
        return res.status(200).json({
            success: true,
            orders: result.recordset.map((row) => mapOrder(row, itemsByOrder))
        });
    } catch (error) {
        console.error("Order history lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve orders."
        });
    }
};

const getMyOrders = (req, res) => getOrders(req, res, false);
const getAdminOrders = (req, res) => getOrders(req, res, true);

const cancelMyOrder = async (req, res) => {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0 || orderId > 2147483647) {
        return res.status(400).json({
            success: false,
            message: "Order ID must be a positive integer."
        });
    }

    let transaction;
    let transactionStarted = false;
    try {
        const pool = await getPool();
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        transactionStarted = true;

        const orderResult = await transaction
            .request()
            .input("orderId", sql.Int, orderId)
            .input("userId", sql.Int, req.user.userId)
            .query(`
                SELECT OrderId, OrderStatus, SessionId
                FROM dbo.Orders WITH (UPDLOCK, HOLDLOCK)
                WHERE OrderId = @orderId AND UserId = @userId
            `);
        const order = orderResult.recordset[0];
        if (!order) {
            throw new RequestError(404, "Order not found.");
        }
        if (order.OrderStatus !== "PENDING") {
            throw new RequestError(
                409,
                "Only orders with PENDING status can be cancelled."
            );
        }

        const itemsResult = await transaction
            .request()
            .input("orderId", sql.Int, orderId)
            .query(`
                SELECT ProductId, ProductVariantId, Size, Color, Quantity
                FROM dbo.OrderItems
                WHERE OrderId = @orderId
            `);

        for (const item of itemsResult.recordset) {
            let variantId = item.ProductVariantId;
            if (variantId === null) {
                const variantResult = await transaction
                    .request()
                    .input("productId", sql.Int, item.ProductId)
                    .input("size", sql.NVarChar(20), item.Size)
                    .input("color", sql.NVarChar(50), item.Color)
                    .query(`
                        SELECT ProductVariantId
                        FROM dbo.ProductVariants WITH (UPDLOCK, HOLDLOCK)
                        WHERE ProductId = @productId AND Size = @size AND Color = @color
                    `);
                if (variantResult.recordset.length !== 1) {
                    throw new RequestError(
                        409,
                        "This order's inventory variant can no longer be identified safely. Please contact the store."
                    );
                }
                variantId = variantResult.recordset[0].ProductVariantId;
            }

            const restoreResult = await transaction
                .request()
                .input("variantId", sql.Int, variantId)
                .input("productId", sql.Int, item.ProductId)
                .input("size", sql.NVarChar(20), item.Size)
                .input("color", sql.NVarChar(50), item.Color)
                .input("quantity", sql.Int, item.Quantity)
                .query(`
                    UPDATE dbo.ProductVariants
                    SET Stock = Stock + @quantity
                    WHERE ProductVariantId = @variantId
                      AND ProductId = @productId
                      AND Size = @size
                      AND Color = @color
                `);
            if (restoreResult.rowsAffected[0] !== 1) {
                throw new RequestError(
                    409,
                    "The ordered inventory variant has changed and could not be restored. Please contact the store."
                );
            }
        }

        await transaction
            .request()
            .input("orderId", sql.Int, orderId)
            .input("userId", sql.Int, req.user.userId)
            .query(`
                UPDATE dbo.Orders
                SET OrderStatus = N'CANCELLED', UpdatedAt = SYSUTCDATETIME()
                WHERE OrderId = @orderId
                  AND UserId = @userId
                  AND OrderStatus = N'PENDING'
            `);

        if (order.SessionId) {
            await transaction
                .request()
                .input("sessionId", sql.NVarChar(128), order.SessionId)
                .input("orderId", sql.Int, orderId)
                .query(`
                    UPDATE dbo.BehaviorEvents
                    SET Metadata = JSON_MODIFY(
                            CASE WHEN ISJSON(Metadata) = 1 THEN Metadata ELSE N'{}' END,
                            '$.orderStatus',
                            N'CANCELLED'
                        )
                    WHERE SessionId = @sessionId
                      AND EventType = N'purchase'
                      AND JSON_VALUE(Metadata, '$.orderId') = CONVERT(NVARCHAR(20), @orderId)
                `);
        }

        await transaction.commit();
        transactionStarted = false;
        return res.status(200).json({
            success: true,
            message: "Order cancelled successfully.",
            orderId,
            orderStatus: "CANCELLED"
        });
    } catch (error) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("Order cancellation rollback failed:", rollbackError.message);
            }
        }
        if (error instanceof RequestError) {
            return res.status(error.status).json({
                success: false,
                message: error.message
            });
        }
        console.error("Order cancellation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to cancel order."
        });
    }
};

module.exports = {
    createOrder,
    getMyOrders,
    getAdminOrders,
    cancelMyOrder,
    validateOrder,
    RequestError
};
