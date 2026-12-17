-- Adds demo color options so every BƯỚC Demo shoe has three colors.
-- New color stock is illustrative; replace it with real inventory before launch.
-- Safe to rerun: existing size/color combinations are not duplicated.

SET XACT_ABORT ON;

DECLARE @AdditionalColors TABLE (
    ProductName NVARCHAR(200) NOT NULL,
    ColorKey INT NOT NULL,
    ColorName NVARCHAR(50) NOT NULL,
    PRIMARY KEY (ProductName, ColorName)
);

INSERT INTO @AdditionalColors (ProductName, ColorKey, ColorName)
VALUES
    (N'Active Move', 1, N'Xám'),
    (N'Active Move', 2, N'Trắng'),
    (N'Minimal Step', 1, N'Be'),
    (N'Minimal Step', 2, N'Xanh navy'),
    (N'Office Walk', 1, N'Đen'),
    (N'Office Walk', 2, N'Be'),
    (N'Daily Form', 1, N'Hồng phấn'),
    (N'Daily Form', 2, N'Be'),
    (N'Retro Edge', 1, N'Trắng'),
    (N'Retro Edge', 2, N'Xanh navy'),
    (N'City Move', 1, N'Trắng'),
    (N'City Move', 2, N'Đỏ đô'),
    (N'Street Pace', 1, N'Đen'),
    (N'Street Pace', 2, N'Xanh navy'),
    (N'Everyday Court', 1, N'Xám'),
    (N'Everyday Court', 2, N'Đỏ đô'),
    (N'Tempo Flex', 1, N'Đen'),
    (N'Tempo Flex', 2, N'Trắng'),
    (N'Road Pace', 1, N'Đen'),
    (N'Road Pace', 2, N'Xanh dương'),
    (N'Trail Light', 1, N'Xanh rêu'),
    (N'Trail Light', 2, N'Nâu'),
    (N'Cloud Runner 02', 1, N'Trắng'),
    (N'Cloud Runner 02', 2, N'Đỏ đô'),
    (N'Bloom Walk', 3, N'Be'),
    (N'Luna Street', 3, N'Trắng'),
    (N'Soft Form', 3, N'Đen'),
    (N'Daily Ease', 3, N'Trắng'),
    (N'City Petal', 3, N'Đen'),
    (N'Urban Pace', 3, N'Xám'),
    (N'Core Street', 3, N'Đỏ đô'),
    (N'Metro Form', 3, N'Xám'),
    (N'Active Court', 3, N'Xanh navy'),
    (N'Everyday Knit', 3, N'Xanh rêu'),
    (N'Aero Runner 03', 3, N'Xám'),
    (N'Tempo Cloud', 3, N'Xanh navy'),
    (N'Road Sprint', 3, N'Đen'),
    (N'Trail Breeze', 3, N'Trắng'),
    (N'Stride Light', 3, N'Be'),
    (N'Office Ease', 3, N'Trắng'),
    (N'Form Classic', 3, N'Xám'),
    (N'Modern Walk', 3, N'Đen'),
    (N'Soft Leather', 3, N'Nâu'),
    (N'Weekend Move', 3, N'Xanh dương'),
    (N'Slow Sunday', 3, N'Trắng'),
    (N'City Stroll', 3, N'Xanh navy'),
    (N'Comfort Lane', 3, N'Đen');

BEGIN TRY
    BEGIN TRANSACTION;

    INSERT INTO dbo.ProductVariants (ProductId, Size, Color, Stock, Sku)
    SELECT
        product.ProductId,
        sizeOption.Size,
        additionalColor.ColorName,
        4 + ((product.ProductId + TRY_CONVERT(INT, sizeOption.Size) + additionalColor.ColorKey) % 4),
        CONCAT(N'DEMO-3C-', product.ProductId, N'-', sizeOption.Size, N'-', additionalColor.ColorKey)
    FROM @AdditionalColors AS additionalColor
    INNER JOIN dbo.Products AS product
        ON product.Name = additionalColor.ProductName
       AND product.Brand = N'BƯỚC Demo'
       AND product.IsActive = 1
    INNER JOIN (
        SELECT DISTINCT ProductId, Size
        FROM dbo.ProductVariants
    ) AS sizeOption
        ON sizeOption.ProductId = product.ProductId
    WHERE TRY_CONVERT(INT, sizeOption.Size) IS NOT NULL
      AND NOT EXISTS (
          SELECT 1
          FROM dbo.ProductVariants AS existingVariant
          WHERE existingVariant.ProductId = product.ProductId
            AND existingVariant.Size = sizeOption.Size
            AND existingVariant.Color = additionalColor.ColorName
      );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;

SELECT
    product.Name,
    COUNT(DISTINCT variant.Color) AS ColorCount,
    COUNT(variant.ProductVariantId) AS SizeColorVariants
FROM dbo.Products AS product
LEFT JOIN dbo.ProductVariants AS variant
    ON variant.ProductId = product.ProductId
WHERE product.Brand = N'BƯỚC Demo'
  AND product.IsActive = 1
GROUP BY product.Name
ORDER BY product.Name;
