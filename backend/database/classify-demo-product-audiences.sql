-- The original demo shoes are not marked for a specific gender in their catalog data.
-- Classify them as unisex so they appear under the dedicated unisex filter.
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    UPDATE dbo.Products
    SET Audience = N'unisex'
    WHERE Brand = N'BƯỚC Demo'
      AND Audience = N'unspecified'
      AND Name IN (
          N'Cloud Runner 02',
          N'Trail Light',
          N'Road Pace',
          N'Tempo Flex',
          N'Everyday Court',
          N'Street Pace',
          N'City Move',
          N'Retro Edge',
          N'Daily Form',
          N'Office Walk',
          N'Minimal Step',
          N'Active Move',
          N'Aero Runner 03',
          N'Tempo Cloud',
          N'Road Sprint',
          N'Trail Breeze',
          N'Stride Light',
          N'Office Ease',
          N'Form Classic',
          N'Modern Walk',
          N'Soft Leather',
          N'Weekend Move',
          N'Slow Sunday',
          N'City Stroll',
          N'Comfort Lane'
      );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0
        ROLLBACK TRANSACTION;
    THROW;
END CATCH;

SELECT Audience, COUNT(*) AS ProductCount
FROM dbo.Products
WHERE IsActive = 1
GROUP BY Audience
ORDER BY Audience;
