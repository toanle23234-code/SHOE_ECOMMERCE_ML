-- BƯỚC / Aero Drift. Demo prices (VND) and stock. Only insert new models.
SET XACT_ABORT ON;
DECLARE @models TABLE (Code CHAR(2), Name NVARCHAR(200), Color NVARCHAR(50), Price INT, Photo NVARCHAR(2048));
INSERT INTO @models VALUES
    ('01', N'Polar Glide', N'Xám băng', 1290000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_111544_6033edfa-72b6-4565-bea5-98af606a7577.png&w=3504&q=85#drift-01'),
    ('02', N'Wave Shift', N'Xanh biển', 1490000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_071531_25726926-dfbe-42fd-9a1b-4d359b7cbfd6.png&w=3504&q=85#drift-02'),
    ('03', N'Moss Trail', N'Xanh ô liu', 1190000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_071531_25726926-dfbe-42fd-9a1b-4d359b7cbfd6.png&w=3504&q=85#drift-03'),
    ('04', N'Volt Surge', N'Xanh neon', 1590000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_064931_d6df0d15-119a-4b3c-92ab-fa3f5edaa476.png&w=1600&q=85#drift-04'),
    ('05', N'Dune Pacer', N'Be cát', 990000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_071531_25726926-dfbe-42fd-9a1b-4d359b7cbfd6.png&w=3504&q=85#drift-05'),
    ('06', N'Aero Drift', N'Cam đất', 1390000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_111544_6033edfa-72b6-4565-bea5-98af606a7577.png&w=3504&q=85#drift-06'),
    ('07', N'Reef Dash', N'Đỏ san hô', 1250000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_111544_6033edfa-72b6-4565-bea5-98af606a7577.png&w=3504&q=85#drift-07'),
    ('08', N'Bloom Rise', N'Hồng phấn', 890000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_071531_25726926-dfbe-42fd-9a1b-4d359b7cbfd6.png&w=3504&q=85#drift-08'),
    ('09', N'Ruby Pulse', N'Đỏ rượu', 1490000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_071531_25726926-dfbe-42fd-9a1b-4d359b7cbfd6.png&w=3504&q=85#drift-09'),
    ('10', N'Lilac Float', N'Tím nhạt', 1190000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_111544_6033edfa-72b6-4565-bea5-98af606a7577.png&w=3504&q=85#drift-10'),
    ('11', N'Dusk Racer', N'Xanh navy', 1690000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_111544_6033edfa-72b6-4565-bea5-98af606a7577.png&w=3504&q=85#drift-11'),
    ('12', N'Mono Flux', N'Đen trắng', 1090000, N'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261206_071531_25726926-dfbe-42fd-9a1b-4d359b7cbfd6.png&w=3504&q=85#drift-12');

DECLARE @added TABLE (Id INT, Name NVARCHAR(200));
BEGIN TRANSACTION;
INSERT INTO dbo.Products (Name, Brand, Category, Audience, Description, Price)
OUTPUT inserted.ProductId, inserted.Name INTO @added
SELECT m.Name, N'BƯỚC Aero', N'Giày chạy bộ', 'unisex',
    CONCAT(m.Name, N' phối màu ', LOWER(m.Color), N', thân dệt thoáng nhẹ và đế xốp êm. Phù hợp chạy bộ và đi lại hằng ngày.'), m.Price
FROM @models m
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.Products p WITH (UPDLOCK, HOLDLOCK)
    WHERE p.Brand = N'BƯỚC Aero' AND p.Name = m.Name
) AND NOT EXISTS (
    SELECT 1 FROM dbo.ProductVariants v WHERE v.Sku LIKE CONCAT('BUOC-AERO-', m.Code, '-%')
);
INSERT INTO dbo.ProductImages (ProductId, ImageUrl, DisplayOrder)
SELECT a.Id, m.Photo, 0 FROM @added a JOIN @models m ON m.Name = a.Name;
INSERT INTO dbo.ProductVariants (ProductId, Size, Color, Stock, Sku)
SELECT a.Id, CONVERT(NVARCHAR(20), s.Size), m.Color, 3 + (s.Size + CAST(m.Code AS INT)) % 6,
       CONCAT('BUOC-AERO-', m.Code, '-', s.Size)
FROM @added a JOIN @models m ON m.Name = a.Name
CROSS JOIN (VALUES (36),(37),(38),(39),(40),(41),(42),(43),(44)) s(Size);
COMMIT;
SELECT COUNT(*) AS AddedModels FROM @added;
