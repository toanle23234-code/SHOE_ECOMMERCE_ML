-- Assign distinct Pexels catalog photos to the 35 demo shoes.
-- These are illustrative stock images, not verified photos of the named products.
-- Run after the base catalog and seed-demo-products.sql.

SET NOCOUNT ON;
SET XACT_ABORT ON;

DECLARE @ProductImages TABLE (
    ProductName NVARCHAR(200) NOT NULL PRIMARY KEY,
    ImageUrl NVARCHAR(2048) NOT NULL
);

INSERT INTO @ProductImages (ProductName, ImageUrl)
VALUES
    (N'Cloud Runner 02', N'https://images.pexels.com/photos/34400923/pexels-photo-34400923.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Trail Light', N'https://images.pexels.com/photos/14212621/pexels-photo-14212621.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Road Pace', N'https://images.pexels.com/photos/36878331/pexels-photo-36878331.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Tempo Flex', N'https://images.pexels.com/photos/6705219/pexels-photo-6705219.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Everyday Court', N'https://images.pexels.com/photos/18715662/pexels-photo-18715662.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Street Pace', N'https://images.pexels.com/photos/18834257/pexels-photo-18834257.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'City Move', N'https://images.pexels.com/photos/29541465/pexels-photo-29541465.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Retro Edge', N'https://images.pexels.com/photos/2529147/pexels-photo-2529147.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Daily Form', N'https://images.pexels.com/photos/14212624/pexels-photo-14212624.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Office Walk', N'https://images.pexels.com/photos/6050912/pexels-photo-6050912.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Minimal Step', N'https://images.pexels.com/photos/2286871/pexels-photo-2286871.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Active Move', N'https://images.pexels.com/photos/13525579/pexels-photo-13525579.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Bloom Walk', N'https://images.pexels.com/photos/39030789/pexels-photo-39030789.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Luna Street', N'https://images.pexels.com/photos/31078822/pexels-photo-31078822.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Soft Form', N'https://images.pexels.com/photos/3619802/pexels-photo-3619802.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Daily Ease', N'https://images.pexels.com/photos/20066686/pexels-photo-20066686.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'City Petal', N'https://images.pexels.com/photos/4271584/pexels-photo-4271584.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Urban Pace', N'https://images.pexels.com/photos/6540983/pexels-photo-6540983.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Core Street', N'https://images.pexels.com/photos/27113469/pexels-photo-27113469.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Metro Form', N'https://images.pexels.com/photos/9521278/pexels-photo-9521278.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Active Court', N'https://images.pexels.com/photos/39282138/pexels-photo-39282138.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Everyday Knit', N'https://images.pexels.com/photos/26587826/pexels-photo-26587826.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Aero Runner 03', N'https://images.pexels.com/photos/36506070/pexels-photo-36506070.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Tempo Cloud', N'https://images.pexels.com/photos/6746706/pexels-photo-6746706.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Road Sprint', N'https://images.pexels.com/photos/1670766/pexels-photo-1670766.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Trail Breeze', N'https://images.pexels.com/photos/27008321/pexels-photo-27008321.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Stride Light', N'https://images.pexels.com/photos/6322602/pexels-photo-6322602.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Office Ease', N'https://images.pexels.com/photos/16539680/pexels-photo-16539680.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Form Classic', N'https://images.pexels.com/photos/20216689/pexels-photo-20216689.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Modern Walk', N'https://images.pexels.com/photos/5191109/pexels-photo-5191109.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Soft Leather', N'https://images.pexels.com/photos/966058/pexels-photo-966058.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Weekend Move', N'https://images.pexels.com/photos/28381500/pexels-photo-28381500.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Slow Sunday', N'https://images.pexels.com/photos/3763869/pexels-photo-3763869.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'City Stroll', N'https://images.pexels.com/photos/6050925/pexels-photo-6050925.jpeg?auto=compress&cs=tinysrgb&w=900'),
    (N'Comfort Lane', N'https://images.pexels.com/photos/6748322/pexels-photo-6748322.jpeg?auto=compress&cs=tinysrgb&w=900');

IF (SELECT COUNT(*) FROM @ProductImages) <> 35
    THROW 51000, N'Image map must contain exactly 35 products.', 1;

IF EXISTS (
    SELECT 1
    FROM @ProductImages AS mapping
    LEFT JOIN dbo.Products AS product
        ON product.Name = mapping.ProductName
    WHERE product.ProductId IS NULL
)
    THROW 51001, N'One or more mapped products do not exist. Run the catalog seeds first.', 1;

IF EXISTS (
    SELECT product.Name
    FROM dbo.Products AS product
    INNER JOIN @ProductImages AS mapping
        ON mapping.ProductName = product.Name
    GROUP BY product.Name
    HAVING COUNT(*) > 1
)
    THROW 51002, N'Product names in the image map must be unique in the catalog.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    ;WITH RankedImages AS (
        SELECT
            image.ProductImageId,
            image.ProductId,
            ROW_NUMBER() OVER (
                PARTITION BY image.ProductId
                ORDER BY image.DisplayOrder, image.ProductImageId
            ) AS ImageRank
        FROM dbo.ProductImages AS image
    )
    UPDATE image
    SET image.ImageUrl = mapping.ImageUrl
    FROM dbo.ProductImages AS image
    INNER JOIN RankedImages AS ranked
        ON ranked.ProductImageId = image.ProductImageId
       AND ranked.ImageRank = 1
    INNER JOIN dbo.Products AS product
        ON product.ProductId = image.ProductId
    INNER JOIN @ProductImages AS mapping
        ON mapping.ProductName = product.Name
    WHERE image.ImageUrl <> mapping.ImageUrl;

    INSERT INTO dbo.ProductImages (ProductId, ImageUrl, DisplayOrder)
    SELECT product.ProductId, mapping.ImageUrl, 0
    FROM @ProductImages AS mapping
    INNER JOIN dbo.Products AS product
        ON product.Name = mapping.ProductName
    WHERE NOT EXISTS (
        SELECT 1
        FROM dbo.ProductImages AS image
        WHERE image.ProductId = product.ProductId
    );

    IF EXISTS (
        SELECT primaryImage.ImageUrl
        FROM @ProductImages AS mapping
        INNER JOIN dbo.Products AS product
            ON product.Name = mapping.ProductName
        CROSS APPLY (
            SELECT TOP (1) image.ImageUrl
            FROM dbo.ProductImages AS image
            WHERE image.ProductId = product.ProductId
            ORDER BY image.DisplayOrder, image.ProductImageId
        ) AS primaryImage
        GROUP BY primaryImage.ImageUrl
        HAVING COUNT(*) > 1
    )
        THROW 51003, N'Primary product images are not unique after update.', 1;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;

SELECT
    COUNT(*) AS ProductsWithPrimaryImage,
    COUNT(DISTINCT primaryImage.ImageUrl) AS DistinctPrimaryImages
FROM @ProductImages AS mapping
INNER JOIN dbo.Products AS product
    ON product.Name = mapping.ProductName
CROSS APPLY (
    SELECT TOP (1) image.ImageUrl
    FROM dbo.ProductImages AS image
    WHERE image.ProductId = product.ProductId
    ORDER BY image.DisplayOrder, image.ProductImageId
) AS primaryImage;
