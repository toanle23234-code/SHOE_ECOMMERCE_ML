-- Remove usage and audience labels from the start of legacy product names.

SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    IF EXISTS (
        SELECT product.Brand, normalized.Name
        FROM dbo.Products AS product
        CROSS APPLY (
            SELECT LTRIM(CASE
                WHEN product.Name LIKE N'Giày nam · %'
                    THEN STUFF(product.Name, 1, LEN(N'Giày nam ·') + 1, N'')
                WHEN product.Name LIKE N'Giày nữ · %'
                    THEN STUFF(product.Name, 1, LEN(N'Giày nữ ·') + 1, N'')
                WHEN product.Name LIKE N'Đi làm · %'
                    THEN STUFF(product.Name, 1, LEN(N'Đi làm ·') + 1, N'')
                WHEN product.Name LIKE N'Đi dạo · %'
                    THEN STUFF(product.Name, 1, LEN(N'Đi dạo ·') + 1, N'')
                ELSE product.Name
            END) AS Name
        ) AS normalized
        WHERE product.Name LIKE N'Giày nam · %'
           OR product.Name LIKE N'Giày nữ · %'
           OR product.Name LIKE N'Đi làm · %'
           OR product.Name LIKE N'Đi dạo · %'
           OR (product.Brand = N'BƯỚC Demo' AND product.Name LIKE N' %')
        GROUP BY product.Brand, normalized.Name
        HAVING COUNT(*) > 1
    )
        THROW 51010, N'Removing name prefixes would create duplicate product names for a brand.', 1;

    UPDATE dbo.Products
    SET Name = LTRIM(CASE
        WHEN Name LIKE N'Giày nam · %'
            THEN STUFF(Name, 1, LEN(N'Giày nam ·') + 1, N'')
        WHEN Name LIKE N'Giày nữ · %'
            THEN STUFF(Name, 1, LEN(N'Giày nữ ·') + 1, N'')
        WHEN Name LIKE N'Đi làm · %'
            THEN STUFF(Name, 1, LEN(N'Đi làm ·') + 1, N'')
        WHEN Name LIKE N'Đi dạo · %'
            THEN STUFF(Name, 1, LEN(N'Đi dạo ·') + 1, N'')
        ELSE Name
    END)
    WHERE Name LIKE N'Giày nam · %'
       OR Name LIKE N'Giày nữ · %'
       OR Name LIKE N'Đi làm · %'
       OR Name LIKE N'Đi dạo · %'
       OR (Brand = N'BƯỚC Demo' AND Name LIKE N' %');

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;

SELECT ProductId, Name, Audience
FROM dbo.Products
WHERE Brand = N'BƯỚC Demo'
ORDER BY ProductId;
