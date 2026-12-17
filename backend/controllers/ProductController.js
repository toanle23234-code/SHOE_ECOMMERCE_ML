const { sql, getPool } = require("../config/db");
const { recommendProducts } = require("../services/productRecommendations");

const productColumns = `
    ProductId,
    Name,
    Brand,
    Category,
    Audience,
    Description,
    Price,
    SalePrice,
    RatingAverage,
    RatingCount,
    IsActive,
    CreatedAt,
    UpdatedAt
`;

const mapProduct = (row) => ({
    ProductId: row.ProductId,
    _id: String(row.ProductId),
    name: row.Name,
    brand: row.Brand,
    category: row.Category,
    audience: row.Audience,
    description: row.Description,
    price: Number(row.Price),
    salePrice: row.SalePrice === null ? null : Number(row.SalePrice),
    images: [],
    variants: [],
    ratingAverage: Number(row.RatingAverage),
    ratingCount: row.RatingCount,
    isActive: row.IsActive,
    createdAt: row.CreatedAt,
    updatedAt: row.UpdatedAt
});

const attachProductRelations = async (pool, productRows) => {
    if (productRows.length === 0) {
        return [];
    }

    const bindProductIds = (request) =>
        productRows
            .map((product, index) => {
                const parameter = `productId${index}`;
                request.input(parameter, sql.Int, product.ProductId);
                return `@${parameter}`;
            })
            .join(", ");

    const variantRequest = pool.request();
    const variantIds = bindProductIds(variantRequest);
    const imageRequest = pool.request();
    const imageIds = bindProductIds(imageRequest);

    const [variantResult, imageResult] = await Promise.all([
        variantRequest.query(`
            SELECT ProductId, Size, Color, Stock, Sku
            FROM dbo.ProductVariants
            WHERE ProductId IN (${variantIds})
            ORDER BY ProductVariantId
        `),
        imageRequest.query(`
            SELECT ProductId, ImageUrl
            FROM dbo.ProductImages
            WHERE ProductId IN (${imageIds})
            ORDER BY DisplayOrder, ProductImageId
        `)
    ]);

    const variantsByProduct = new Map();
    for (const variant of variantResult.recordset) {
        const key = String(variant.ProductId);
        const variants = variantsByProduct.get(key) || [];
        variants.push({
            size: variant.Size,
            color: variant.Color,
            stock: variant.Stock,
            sku: variant.Sku
        });
        variantsByProduct.set(key, variants);
    }

    const imagesByProduct = new Map();
    for (const image of imageResult.recordset) {
        const key = String(image.ProductId);
        const images = imagesByProduct.get(key) || [];
        images.push(image.ImageUrl);
        imagesByProduct.set(key, images);
    }

    return productRows.map((row) => {
        const { ProductId, ...product } = row;
        const key = String(ProductId);
        return {
            ...product,
            variants: variantsByProduct.get(key) || [],
            images: imagesByProduct.get(key) || []
        };
    });
};

const findProduct = async (pool, productId, activeOnly = true) => {
    const request = pool.request().input("productId", sql.Int, productId);
    const activeFilter = activeOnly ? "AND IsActive = 1" : "";
    const result = await request.query(`
        SELECT ${productColumns}
        FROM dbo.Products
        WHERE ProductId = @productId ${activeFilter}
    `);

    if (result.recordset.length === 0) {
        return null;
    }

    const products = await attachProductRelations(
        pool,
        result.recordset.map(mapProduct)
    );
    return products[0];
};

const buildFilters = ({ keyword, category, brand }) => {
    const conditions = ["IsActive = 1"];
    const normalized = {
        keyword: typeof keyword === "string" ? keyword.trim() : "",
        category: typeof category === "string" ? category.trim() : "",
        brand: typeof brand === "string" ? brand.trim() : ""
    };

    if (normalized.keyword) {
        conditions.push("(CHARINDEX(@keyword, Name) > 0 OR CHARINDEX(@keyword, Brand) > 0)");
    }
    if (normalized.category) {
        conditions.push("Category = @category");
    }
    if (normalized.brand) {
        conditions.push("Brand = @brand");
    }

    return {
        where: conditions.join(" AND "),
        normalized
    };
};

const bindFilters = (request, filters) => {
    if (filters.keyword) {
        request.input("keyword", sql.NVarChar(200), filters.keyword);
    }
    if (filters.category) {
        request.input("category", sql.NVarChar(80), filters.category);
    }
    if (filters.brand) {
        request.input("brand", sql.NVarChar(120), filters.brand);
    }
};

const validateRelations = (body) => {
    if (body.audience !== undefined && !["unspecified", "men", "women", "unisex"].includes(body.audience)) {
        throw new Error("audience phai la unspecified, men, women hoac unisex.");
    }

    if (body.images !== undefined) {
        if (
            !Array.isArray(body.images) ||
            body.images.some((image) => typeof image !== "string")
        ) {
            throw new Error("images phai la danh sach chuoi.");
        }
    }

    if (body.variants !== undefined) {
        if (
            !Array.isArray(body.variants) ||
            body.variants.some(
                (variant) =>
                    !variant ||
                    typeof variant !== "object" ||
                    Array.isArray(variant)
            )
        ) {
            throw new Error("variants phai la danh sach doi tuong.");
        }
    }
};

const insertProductRelations = async (
    transaction,
    productId,
    images = [],
    variants = []
) => {
    for (const [index, image] of images.entries()) {
        await transaction
            .request()
            .input("productId", sql.Int, productId)
            .input("imageUrl", sql.NVarChar(2048), image)
            .input("displayOrder", sql.Int, index)
            .query(`
                INSERT INTO dbo.ProductImages (ProductId, ImageUrl, DisplayOrder)
                VALUES (@productId, @imageUrl, @displayOrder)
            `);
    }

    for (const variant of variants) {
        await transaction
            .request()
            .input("productId", sql.Int, productId)
            .input("size", sql.NVarChar(20), variant.size)
            .input("color", sql.NVarChar(50), variant.color)
            .input("stock", sql.Int, variant.stock)
            .input("sku", sql.NVarChar(64), variant.sku || null)
            .query(`
                INSERT INTO dbo.ProductVariants (ProductId, Size, Color, Stock, Sku)
                VALUES (@productId, @size, @color, @stock, @sku)
            `);
    }
};

const parseProductId = (value) => {
    const productId = Number(value);
    return Number.isSafeInteger(productId) && productId > 0
        ? productId
        : null;
};

const getProducts = async (req, res) => {
    try {
        const currentPage = Math.max(1, parseInt(req.query.page, 10) || 1);
        const perPage = Math.min(
            100,
            Math.max(1, parseInt(req.query.limit, 10) || 12)
        );
        const filters = buildFilters(req.query);
        const pool = await getPool();

        const productsRequest = pool.request();
        bindFilters(productsRequest, filters.normalized);
        productsRequest
            .input("offset", sql.Int, (currentPage - 1) * perPage)
            .input("limit", sql.Int, perPage);

        const [productsResult, countResult] = await Promise.all([
            productsRequest.query(`
                SELECT ${productColumns}
                FROM dbo.Products
                WHERE ${filters.where}
                ORDER BY CreatedAt DESC, ProductId DESC
                OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY
            `),
            (() => {
                const countRequest = pool.request();
                bindFilters(countRequest, filters.normalized);
                return countRequest.query(`
                    SELECT COUNT(1) AS total
                    FROM dbo.Products
                    WHERE ${filters.where}
                `);
            })()
        ]);

        const products = await attachProductRelations(
            pool,
            productsResult.recordset.map(mapProduct)
        );
        const total = countResult.recordset[0].total;

        res.status(200).json({
            success: true,
            message: "Lay danh sach san pham thanh cong!",
            currentPage,
            limit: perPage,
            total,
            totalPages: Math.ceil(total / perPage),
            products
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Loi khi lay danh sach san pham!",
            error: error.message
        });
    }
};

const getProductRecommendations = async (req, res) => {
    const rawSessionId = req.query.sessionId;
    if (
        rawSessionId !== undefined &&
        (typeof rawSessionId !== "string" ||
            rawSessionId.trim().length === 0 ||
            rawSessionId.length > 128)
    ) {
        return res.status(400).json({
            success: false,
            message: "sessionId phai la chuoi khong rong va toi da 128 ky tu."
        });
    }

    const rawLimit = req.query.limit === undefined ? 4 : Number(req.query.limit);
    if (!Number.isInteger(rawLimit) || rawLimit < 1) {
        return res.status(400).json({
            success: false,
            message: "limit phai la so nguyen duong."
        });
    }

    try {
        const pool = await getPool();
        const sessionId =
            typeof rawSessionId === "string" ? rawSessionId.trim() : "";
        const userId = req.user ? req.user.userId : null;
        const eventRequest = sessionId || userId
            ? pool
                .request()
                .input("sessionId", sql.NVarChar(128), sessionId)
                .input("userId", sql.Int, userId)
                .query(`
                    WITH ProductInteractions AS (
                        SELECT
                            b.ProductId,
                            b.EventType,
                            b.Quantity,
                            b.EventTime,
                            b.BehaviorId
                        FROM dbo.BehaviorEvents AS b
                        WHERE b.EventTime >= DATEADD(day, -90, SYSUTCDATETIME())
                          AND (
                              (@sessionId <> N'' AND b.SessionId = @sessionId)
                              OR (@userId IS NOT NULL AND b.UserId = @userId)
                          )
                          AND b.ProductId IS NOT NULL
                          AND b.EventType IN (
                              N'view_product', N'add_to_favorite', N'remove_from_favorite',
                              N'add_to_cart', N'remove_from_cart', N'checkout', N'purchase'
                          )
                          AND (
                              b.EventType <> N'purchase'
                              OR COALESCE(JSON_VALUE(b.Metadata, '$.orderStatus'), N'') <> N'CANCELLED'
                          )

                        UNION ALL

                        SELECT
                            items.ProductId,
                            N'purchase',
                            items.Quantity,
                            orders.CreatedAt,
                            CONVERT(BIGINT, items.OrderItemId)
                        FROM dbo.OrderItems AS items
                        INNER JOIN dbo.Orders AS orders ON orders.OrderId = items.OrderId
                        WHERE orders.CreatedAt >= DATEADD(day, -90, SYSUTCDATETIME())
                          AND orders.OrderStatus <> N'CANCELLED'
                          AND (
                              (@sessionId <> N'' AND orders.SessionId = @sessionId)
                              OR (@userId IS NOT NULL AND orders.UserId = @userId)
                          )
                    )
                    SELECT TOP (200)
                        ProductId AS productId,
                        EventType AS eventType,
                        Quantity AS quantity
                    FROM ProductInteractions
                    ORDER BY EventTime DESC, BehaviorId DESC
                `)
            : Promise.resolve({ recordset: [] });
        const productsRequest = pool
            .request()
            .input("candidateLimit", sql.Int, 500);

        const [eventResult, productsResult] = await Promise.all([
            eventRequest,
            productsRequest.query(`
                SELECT TOP (@candidateLimit) ${productColumns}
                FROM dbo.Products
                WHERE IsActive = 1
                ORDER BY RatingAverage DESC, RatingCount DESC, CreatedAt DESC
            `)
        ]);
        const candidates = await attachProductRelations(
            pool,
            productsResult.recordset.map(mapProduct)
        );
        const recommendations = recommendProducts(
            candidates,
            eventResult.recordset,
            Math.min(rawLimit, 20)
        );

        return res.status(200).json({
            success: true,
            algorithm: recommendations.algorithm,
            personalized: recommendations.personalized,
            preferenceProfile: recommendations.preferenceProfile,
            products: recommendations.products
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Khong the tao danh sach goi y san pham!",
            error: error.message
        });
    }
};

const getProductById = async (req, res) => {
    const productId = parseProductId(req.params.id);
    if (productId === null) {
        return res.status(400).json({
            success: false,
            message: "ID san pham khong hop le!"
        });
    }

    try {
        const pool = await getPool();
        const product = await findProduct(pool, productId);

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Khong tim thay san pham!"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Lay chi tiet san pham thanh cong!",
            product
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Loi khi lay chi tiet san pham!",
            error: error.message
        });
    }
};

const createProduct = async (req, res) => {
    const body = req.body || {};
    let transaction;
    let transactionStarted = false;

    try {
        validateRelations(body);
        const pool = await getPool();
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        transactionStarted = true;

        const result = await transaction
            .request()
            .input("name", sql.NVarChar(200), body.name)
            .input("brand", sql.NVarChar(120), body.brand)
            .input("category", sql.NVarChar(80), body.category)
            .input("audience", sql.NVarChar(12), body.audience ?? "unspecified")
            .input("description", sql.NVarChar(sql.MAX), body.description || "")
            .input("price", sql.Decimal(12, 2), body.price)
            .input("salePrice", sql.Decimal(12, 2), body.salePrice ?? null)
            .input("ratingAverage", sql.Decimal(3, 2), body.ratingAverage ?? 0)
            .input("ratingCount", sql.Int, body.ratingCount ?? 0)
            .query(`
                INSERT INTO dbo.Products (
                    Name, Brand, Category, Audience, Description, Price, SalePrice,
                    RatingAverage, RatingCount
                )
                OUTPUT INSERTED.ProductId
                VALUES (
                    @name, @brand, @category, @audience, @description, @price, @salePrice,
                    @ratingAverage, @ratingCount
                )
            `);

        const productId = result.recordset[0].ProductId;
        await insertProductRelations(
            transaction,
            productId,
            body.images || [],
            body.variants || []
        );
        await transaction.commit();
        transactionStarted = false;

        const product = await findProduct(pool, productId);
        return res.status(201).json({
            success: true,
            message: "Them san pham thanh cong!",
            product
        });
    } catch (error) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("Khong the rollback transaction:", rollbackError.message);
            }
        }
        return res.status(400).json({
            success: false,
            message: "Khong the them san pham!",
            error: error.message
        });
    }
};

const updateProduct = async (req, res) => {
    const productId = parseProductId(req.params.id);
    if (productId === null) {
        return res.status(400).json({
            success: false,
            message: "ID san pham khong hop le!"
        });
    }

    const body = req.body || {};
    const fields = [
        { name: "name", column: "Name", type: sql.NVarChar(200) },
        { name: "brand", column: "Brand", type: sql.NVarChar(120) },
        { name: "category", column: "Category", type: sql.NVarChar(80) },
        { name: "audience", column: "Audience", type: sql.NVarChar(12) },
        { name: "description", column: "Description", type: sql.NVarChar(sql.MAX) },
        { name: "price", column: "Price", type: sql.Decimal(12, 2) },
        { name: "salePrice", column: "SalePrice", type: sql.Decimal(12, 2) },
        { name: "ratingAverage", column: "RatingAverage", type: sql.Decimal(3, 2) },
        { name: "ratingCount", column: "RatingCount", type: sql.Int },
        { name: "isActive", column: "IsActive", type: sql.Bit }
    ];

    let transaction;
    let transactionStarted = false;

    try {
        validateRelations(body);
        const assignments = [];
        const pool = await getPool();
        transaction = new sql.Transaction(pool);
        await transaction.begin();
        transactionStarted = true;

        const request = transaction.request().input("productId", sql.Int, productId);
        for (const field of fields) {
            if (Object.prototype.hasOwnProperty.call(body, field.name)) {
                const parameter = `value_${field.name}`;
                request.input(parameter, field.type, body[field.name]);
                assignments.push(`${field.column} = @${parameter}`);
            }
        }

        if (
            !assignments.length &&
            body.images === undefined &&
            body.variants === undefined
        ) {
            await transaction.rollback();
            transactionStarted = false;
            return res.status(400).json({
                success: false,
                message: "Khong co truong hop le de cap nhat."
            });
        }

        assignments.push("UpdatedAt = SYSUTCDATETIME()");
        const updateResult = await request.query(`
            UPDATE dbo.Products
            SET ${assignments.join(", ")}
            WHERE ProductId = @productId AND IsActive = 1
        `);

        if (updateResult.rowsAffected[0] === 0) {
            await transaction.rollback();
            transactionStarted = false;
            return res.status(404).json({
                success: false,
                message: "Khong tim thay san pham!"
            });
        }

        if (body.images !== undefined) {
            await transaction
                .request()
                .input("productId", sql.Int, productId)
                .query("DELETE FROM dbo.ProductImages WHERE ProductId = @productId");
            await insertProductRelations(
                transaction,
                productId,
                body.images,
                []
            );
        }

        if (body.variants !== undefined) {
            await transaction
                .request()
                .input("productId", sql.Int, productId)
                .query("DELETE FROM dbo.ProductVariants WHERE ProductId = @productId");
            await insertProductRelations(
                transaction,
                productId,
                [],
                body.variants
            );
        }

        await transaction.commit();
        transactionStarted = false;

        const product = await findProduct(pool, productId);
        return res.status(200).json({
            success: true,
            message: "Cap nhat san pham thanh cong!",
            product
        });
    } catch (error) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("Khong the rollback transaction:", rollbackError.message);
            }
        }
        return res.status(400).json({
            success: false,
            message: "Khong the cap nhat san pham!",
            error: error.message
        });
    }
};

const deleteProduct = async (req, res) => {
    const productId = parseProductId(req.params.id);
    if (productId === null) {
        return res.status(400).json({
            success: false,
            message: "ID san pham khong hop le!"
        });
    }

    try {
        const pool = await getPool();
        const result = await pool
            .request()
            .input("productId", sql.Int, productId)
            .query(`
                UPDATE dbo.Products
                SET IsActive = 0, UpdatedAt = SYSUTCDATETIME()
                WHERE ProductId = @productId AND IsActive = 1
            `);

        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({
                success: false,
                message: "Khong tim thay san pham!"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Xoa san pham thanh cong!"
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Loi khi xoa san pham!",
            error: error.message
        });
    }
};

module.exports = {
    getProducts,
    getProductRecommendations,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct
};
