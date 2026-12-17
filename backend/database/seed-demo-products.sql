-- Demo catalog seed: adds 23 sample shoes to the 12 products currently in the store.
-- Prices, images, and variant stock are illustrative; replace them with real store data before launch.
-- Safe to rerun: missing products are added and demo audience classifications are refreshed.
-- Existing product images and size/color variants are left unchanged.
-- Run seed-third-colors.sql after this file to ensure three colors per demo product.
-- Run seed-unique-product-images.sql after this file to assign distinct catalog photos.

SET XACT_ABORT ON;

DECLARE @DemoProducts TABLE (
    SeedKey VARCHAR(3) NOT NULL PRIMARY KEY,
    Name NVARCHAR(200) NOT NULL,
    Category NVARCHAR(80) NOT NULL,
    Description NVARCHAR(MAX) NOT NULL,
    Price DECIMAL(12, 2) NOT NULL,
    ImageUrl NVARCHAR(2048) NOT NULL,
    MinSize INT NOT NULL,
    MaxSize INT NOT NULL,
    ColorA NVARCHAR(50) NOT NULL,
    ColorB NVARCHAR(50) NOT NULL
);

INSERT INTO @DemoProducts (
    SeedKey, Name, Category, Description, Price, ImageUrl,
    MinSize, MaxSize, ColorA, ColorB
)
VALUES
    ('P01', N'Bloom Walk', N'Giày thời trang', N'Mẫu demo nhẹ nhàng cho nữ, phù hợp đi làm và đi dạo hằng ngày.', 1590000, N'https://images.pexels.com/photos/39030789/pexels-photo-39030789.jpeg?auto=compress&cs=tinysrgb&w=900', 35, 40, N'Hồng phấn', N'Trắng'),
    ('P02', N'Luna Street', N'Sneaker', N'Sneaker demo dành cho nữ, đế êm và dễ phối với trang phục thường ngày.', 1690000, N'https://images.pexels.com/photos/31078822/pexels-photo-31078822.jpeg?auto=compress&cs=tinysrgb&w=900', 35, 40, N'Be', N'Đen'),
    ('P03', N'Soft Form', N'Giày thể thao', N'Giày thể thao demo cho nữ, thiết kế thoáng nhẹ cho đi bộ và vận động nhẹ.', 1790000, N'https://images.pexels.com/photos/3619802/pexels-photo-3619802.jpeg?auto=compress&cs=tinysrgb&w=900', 35, 41, N'Trắng', N'Xanh rêu'),
    ('P04', N'Daily Ease', N'Giày thời trang', N'Phom dáng nữ thanh lịch, phù hợp ngày dài ở văn phòng hoặc dạo phố.', 1850000, N'https://images.pexels.com/photos/20066686/pexels-photo-20066686.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 41, N'Be', N'Nâu'),
    ('P05', N'City Petal', N'Sneaker', N'Sneaker demo nữ năng động, êm chân khi đi học, đi làm và đi dạo.', 1650000, N'https://images.pexels.com/photos/4271584/pexels-photo-4271584.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 41, N'Hồng phấn', N'Xám'),
    ('P06', N'Urban Pace', N'Sneaker', N'Sneaker demo nam kiểu dáng gọn, phù hợp đi làm và di chuyển trong thành phố.', 1790000, N'https://images.pexels.com/photos/6540983/pexels-photo-6540983.jpeg?auto=compress&cs=tinysrgb&w=900', 39, 45, N'Đen', N'Trắng'),
    ('P07', N'Core Street', N'Sneaker', N'Sneaker demo nam cổ thấp, dễ phối đồ khi đi làm hoặc đi dạo cuối tuần.', 1890000, N'https://images.pexels.com/photos/27113469/pexels-photo-27113469.jpeg?auto=compress&cs=tinysrgb&w=900', 39, 45, N'Xanh navy', N'Trắng'),
    ('P08', N'Metro Form', N'Giày thời trang', N'Giày nam demo phong cách tối giản, phù hợp trang phục công sở và gặp gỡ thường ngày.', 1990000, N'https://images.pexels.com/photos/9521278/pexels-photo-9521278.jpeg?auto=compress&cs=tinysrgb&w=900', 39, 45, N'Đen', N'Nâu'),
    ('P09', N'Active Court', N'Giày thể thao', N'Giày thể thao demo nam, đế chắc và linh hoạt cho đi bộ hoặc hoạt động nhẹ.', 1850000, N'https://images.pexels.com/photos/39282138/pexels-photo-39282138.jpeg?auto=compress&cs=tinysrgb&w=900', 39, 45, N'Trắng', N'Đỏ đô'),
    ('P10', N'Everyday Knit', N'Giày thể thao', N'Giày nam demo chất liệu lưới thoáng, thoải mái khi di chuyển cả ngày.', 1750000, N'https://images.pexels.com/photos/26587826/pexels-photo-26587826.jpeg?auto=compress&cs=tinysrgb&w=900', 39, 45, N'Xám', N'Đen'),
    ('P11', N'Aero Runner 03', N'Giày chạy bộ', N'Giày chạy bộ demo nhẹ, hỗ trợ bước chạy trên đường bằng và máy chạy.', 2190000, N'https://images.pexels.com/photos/36506070/pexels-photo-36506070.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 45, N'Xanh navy', N'Trắng'),
    ('P12', N'Tempo Cloud', N'Giày chạy bộ', N'Giày chạy bộ demo đệm êm cho buổi tập nhẹ và những chặng chạy hằng ngày.', 2290000, N'https://images.pexels.com/photos/6746706/pexels-photo-6746706.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 45, N'Đen', N'Đỏ đô'),
    ('P13', N'Road Sprint', N'Giày chạy bộ', N'Giày chạy bộ demo gọn nhẹ, phù hợp luyện tập trên đường phố.', 2050000, N'https://images.pexels.com/photos/1670766/pexels-photo-1670766.jpeg?auto=compress&cs=tinysrgb&w=900', 37, 45, N'Xám', N'Trắng'),
    ('P14', N'Trail Breeze', N'Giày chạy bộ', N'Giày chạy bộ demo đế bám cho đường dạo và địa hình nhẹ.', 2390000, N'https://images.pexels.com/photos/27008321/pexels-photo-27008321.jpeg?auto=compress&cs=tinysrgb&w=900', 38, 45, N'Xanh rêu', N'Đen'),
    ('P15', N'Stride Light', N'Giày chạy bộ', N'Giày chạy bộ demo thoáng nhẹ, phù hợp tập luyện thường xuyên.', 1990000, N'https://images.pexels.com/photos/6322602/pexels-photo-6322602.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 44, N'Trắng', N'Xanh dương'),
    ('P16', N'Office Ease', N'Giày thời trang', N'Giày demo êm chân cho ngày làm việc dài, kiểu dáng lịch sự và dễ phối.', 1590000, N'https://images.pexels.com/photos/16539680/pexels-photo-16539680.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 44, N'Đen', N'Nâu'),
    ('P17', N'Form Classic', N'Giày thời trang', N'Giày demo phong cách cổ điển cho môi trường công sở và các dịp thường ngày.', 1890000, N'https://images.pexels.com/photos/20216689/pexels-photo-20216689.jpeg?auto=compress&cs=tinysrgb&w=900', 37, 45, N'Nâu', N'Đen'),
    ('P18', N'Modern Walk', N'Sneaker', N'Sneaker demo gọn gàng, kết hợp sự thoải mái khi đi làm và đi dạo.', 1690000, N'https://images.pexels.com/photos/5191109/pexels-photo-5191109.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 44, N'Be', N'Trắng'),
    ('P19', N'Soft Leather', N'Giày thời trang', N'Giày demo phong cách thanh lịch, ưu tiên cảm giác êm khi đứng và đi lại.', 2150000, N'https://images.pexels.com/photos/966058/pexels-photo-966058.jpeg?auto=compress&cs=tinysrgb&w=900', 35, 43, N'Đen', N'Be'),
    ('P20', N'Weekend Move', N'Giày thể thao', N'Giày demo nhẹ và thoải mái cho những chuyến đi bộ, dạo phố cuối tuần.', 1550000, N'https://images.pexels.com/photos/28381500/pexels-photo-28381500.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 45, N'Xanh rêu', N'Trắng'),
    ('P21', N'Slow Sunday', N'Giày thời trang', N'Giày demo êm chân, phù hợp đi dạo thư thả và sử dụng hằng ngày.', 1490000, N'https://images.pexels.com/photos/3763869/pexels-photo-3763869.jpeg?auto=compress&cs=tinysrgb&w=900', 35, 42, N'Hồng phấn', N'Be'),
    ('P22', N'City Stroll', N'Sneaker', N'Sneaker demo đa dụng cho những buổi đi bộ và khám phá thành phố.', 1690000, N'https://images.pexels.com/photos/6050925/pexels-photo-6050925.jpeg?auto=compress&cs=tinysrgb&w=900', 37, 45, N'Đen', N'Xám'),
    ('P23', N'Comfort Lane', N'Giày thể thao', N'Giày demo đế êm, phù hợp đi bộ nhẹ nhàng và di chuyển thường nhật.', 1590000, N'https://images.pexels.com/photos/6748322/pexels-photo-6748322.jpeg?auto=compress&cs=tinysrgb&w=900', 36, 44, N'Trắng', N'Nâu');

BEGIN TRY
    BEGIN TRANSACTION;

    INSERT INTO dbo.Products (Name, Brand, Category, Audience, Description, Price)
    SELECT
        demo.Name,
        N'BƯỚC Demo',
        demo.Category,
        CASE
            WHEN demo.SeedKey BETWEEN 'P01' AND 'P05' THEN N'women'
            WHEN demo.SeedKey BETWEEN 'P06' AND 'P10' THEN N'men'
            ELSE N'unisex'
        END,
        demo.Description,
        demo.Price
    FROM @DemoProducts AS demo
    WHERE NOT EXISTS (
        SELECT 1
        FROM dbo.Products AS existing
        WHERE existing.Name = demo.Name
          AND existing.Brand = N'BƯỚC Demo'
    );

    UPDATE product
    SET Audience = CASE
        WHEN demo.SeedKey BETWEEN 'P01' AND 'P05' THEN N'women'
        WHEN demo.SeedKey BETWEEN 'P06' AND 'P10' THEN N'men'
        ELSE N'unisex'
    END
    FROM dbo.Products AS product
    INNER JOIN @DemoProducts AS demo
        ON demo.Name = product.Name
    WHERE product.Brand = N'BƯỚC Demo'
      AND product.Audience <> CASE
          WHEN demo.SeedKey BETWEEN 'P01' AND 'P05' THEN N'women'
          WHEN demo.SeedKey BETWEEN 'P06' AND 'P10' THEN N'men'
          ELSE N'unisex'
      END;

    INSERT INTO dbo.ProductImages (ProductId, ImageUrl, DisplayOrder)
    SELECT product.ProductId, demo.ImageUrl, 0
    FROM @DemoProducts AS demo
    INNER JOIN dbo.Products AS product
        ON product.Name = demo.Name
       AND product.Brand = N'BƯỚC Demo'
    WHERE NOT EXISTS (
        SELECT 1
        FROM dbo.ProductImages AS existingImage
        WHERE existingImage.ProductId = product.ProductId
    );

    INSERT INTO dbo.ProductVariants (ProductId, Size, Color, Stock, Sku)
    SELECT
        product.ProductId,
        CONVERT(NVARCHAR(20), sizes.SizeValue),
        colors.ColorName,
        4 + ((CONVERT(INT, RIGHT(demo.SeedKey, 2)) + sizes.SizeValue + colors.ColorOrder) % 4),
        CONCAT(N'DEMO-', demo.SeedKey, N'-', sizes.SizeValue, N'-', colors.ColorOrder)
    FROM @DemoProducts AS demo
    INNER JOIN dbo.Products AS product
        ON product.Name = demo.Name
       AND product.Brand = N'BƯỚC Demo'
    CROSS APPLY (VALUES
        (35), (36), (37), (38), (39), (40),
        (41), (42), (43), (44), (45)
    ) AS sizes(SizeValue)
    CROSS APPLY (VALUES
        (1, demo.ColorA),
        (2, demo.ColorB)
    ) AS colors(ColorOrder, ColorName)
    WHERE sizes.SizeValue BETWEEN demo.MinSize AND demo.MaxSize
      AND NOT EXISTS (
          SELECT 1
          FROM dbo.ProductVariants AS existingVariant
          WHERE existingVariant.ProductId = product.ProductId
            AND existingVariant.Size = CONVERT(NVARCHAR(20), sizes.SizeValue)
            AND existingVariant.Color = colors.ColorName
      );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;

SELECT COUNT(*) AS TotalActiveProducts
FROM dbo.Products
WHERE IsActive = 1;

SELECT
    product.Name,
    product.Category,
    COUNT(variant.ProductVariantId) AS SizeColorVariants
FROM dbo.Products AS product
LEFT JOIN dbo.ProductVariants AS variant
    ON variant.ProductId = product.ProductId
WHERE product.Brand = N'BƯỚC Demo'
GROUP BY product.Name, product.Category
ORDER BY product.Name;
