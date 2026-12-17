-- Chay script nay trong database shoe_ecommerce tren SQL Server.

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Users (
        UserId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Users PRIMARY KEY,
        FullName NVARCHAR(150) NOT NULL,
        Email NVARCHAR(320) NOT NULL,
        PasswordHash NVARCHAR(255) NOT NULL,
        Phone NVARCHAR(30) NOT NULL CONSTRAINT DF_Users_Phone DEFAULT N'',
        Avatar NVARCHAR(2048) NOT NULL CONSTRAINT DF_Users_Avatar DEFAULT N'',
        Role NVARCHAR(20) NOT NULL CONSTRAINT DF_Users_Role DEFAULT N'customer',
        IsActive BIT NOT NULL CONSTRAINT DF_Users_IsActive DEFAULT 1,
        CreatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_Users_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_Users_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_Users_Email UNIQUE (Email),
        CONSTRAINT CK_Users_Role CHECK (Role IN (N'customer', N'admin'))
    );
END;
GO

IF OBJECT_ID(N'dbo.UserAddresses', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserAddresses (
        UserAddressId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_UserAddresses PRIMARY KEY,
        UserId INT NOT NULL,
        RecipientName NVARCHAR(150) NOT NULL,
        Phone NVARCHAR(30) NOT NULL,
        Province NVARCHAR(100) NOT NULL CONSTRAINT DF_UserAddresses_Province DEFAULT N'',
        District NVARCHAR(100) NOT NULL CONSTRAINT DF_UserAddresses_District DEFAULT N'',
        Ward NVARCHAR(100) NOT NULL CONSTRAINT DF_UserAddresses_Ward DEFAULT N'',
        Detail NVARCHAR(300) NOT NULL CONSTRAINT DF_UserAddresses_Detail DEFAULT N'',
        IsDefault BIT NOT NULL CONSTRAINT DF_UserAddresses_IsDefault DEFAULT 0,
        CreatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_UserAddresses_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_UserAddresses_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId)
    );
END;
GO

IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Products (
        ProductId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Products PRIMARY KEY,
        Name NVARCHAR(200) NOT NULL,
        Brand NVARCHAR(120) NOT NULL,
        Category NVARCHAR(80) NOT NULL,
        Description NVARCHAR(MAX) NOT NULL CONSTRAINT DF_Products_Description DEFAULT N'',
        Price DECIMAL(12,2) NOT NULL,
        SalePrice DECIMAL(12,2) NULL,
        RatingAverage DECIMAL(3,2) NOT NULL CONSTRAINT DF_Products_RatingAverage DEFAULT 0,
        RatingCount INT NOT NULL CONSTRAINT DF_Products_RatingCount DEFAULT 0,
        IsActive BIT NOT NULL CONSTRAINT DF_Products_IsActive DEFAULT 1,
        CreatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_Products_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_Products_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT CK_Products_Category CHECK (
            Category IN (N'Giày thể thao', N'Sneaker', N'Giày chạy bộ', N'Giày đá bóng', N'Giày thời trang', N'Khác')
        ),
        CONSTRAINT CK_Products_Price CHECK (Price >= 0),
        CONSTRAINT CK_Products_SalePrice CHECK (SalePrice IS NULL OR SalePrice >= 0),
        CONSTRAINT CK_Products_RatingAverage CHECK (RatingAverage >= 0 AND RatingAverage <= 5),
        CONSTRAINT CK_Products_RatingCount CHECK (RatingCount >= 0)
    );
END;
GO

IF COL_LENGTH(N'dbo.Products', N'Audience') IS NULL
BEGIN
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;

    ALTER TABLE dbo.Products
        ADD Audience NVARCHAR(12) NOT NULL CONSTRAINT DF_Products_Audience DEFAULT N'unspecified'
        CONSTRAINT CK_Products_Audience CHECK (Audience IN (N'unspecified', N'men', N'women', N'unisex'));

    EXEC sys.sp_executesql N'
        UPDATE dbo.Products
        SET Audience = CASE
            WHEN Name LIKE N''Giày nam · %'' THEN N''men''
            WHEN Name LIKE N''Giày nữ · %'' THEN N''women''
            ELSE N''unspecified''
        END
        WHERE Name LIKE N''Giày nam · %'' OR Name LIKE N''Giày nữ · %'';';

    COMMIT TRANSACTION;
END;
GO

IF OBJECT_ID(N'dbo.ProductVariants', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ProductVariants (
        ProductVariantId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_ProductVariants PRIMARY KEY,
        ProductId INT NOT NULL,
        Size NVARCHAR(20) NOT NULL,
        Color NVARCHAR(50) NOT NULL,
        Stock INT NOT NULL CONSTRAINT DF_ProductVariants_Stock DEFAULT 0,
        Sku NVARCHAR(64) NULL,
        CONSTRAINT FK_ProductVariants_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
        CONSTRAINT CK_ProductVariants_Stock CHECK (Stock >= 0)
    );
END;
GO

IF OBJECT_ID(N'dbo.ProductImages', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ProductImages (
        ProductImageId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_ProductImages PRIMARY KEY,
        ProductId INT NOT NULL,
        ImageUrl NVARCHAR(2048) NOT NULL,
        DisplayOrder INT NOT NULL CONSTRAINT DF_ProductImages_DisplayOrder DEFAULT 0,
        CONSTRAINT FK_ProductImages_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
        CONSTRAINT CK_ProductImages_DisplayOrder CHECK (DisplayOrder >= 0)
    );
END;
GO

IF OBJECT_ID(N'dbo.Orders', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Orders (
        OrderId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Orders PRIMARY KEY,
        UserId INT NOT NULL,
        SessionId NVARCHAR(128) NULL,
        OrderCode NVARCHAR(50) NOT NULL,
        RecipientName NVARCHAR(150) NOT NULL,
        Phone NVARCHAR(30) NOT NULL,
        Province NVARCHAR(100) NOT NULL CONSTRAINT DF_Orders_Province DEFAULT N'',
        District NVARCHAR(100) NOT NULL CONSTRAINT DF_Orders_District DEFAULT N'',
        Ward NVARCHAR(100) NOT NULL CONSTRAINT DF_Orders_Ward DEFAULT N'',
        AddressDetail NVARCHAR(300) NOT NULL CONSTRAINT DF_Orders_AddressDetail DEFAULT N'',
        TotalAmount DECIMAL(12,2) NOT NULL,
        ShippingFee DECIMAL(12,2) NOT NULL CONSTRAINT DF_Orders_ShippingFee DEFAULT 0,
        Discount DECIMAL(12,2) NOT NULL CONSTRAINT DF_Orders_Discount DEFAULT 0,
        PaymentMethod NVARCHAR(30) NOT NULL CONSTRAINT DF_Orders_PaymentMethod DEFAULT N'COD',
        PaymentStatus NVARCHAR(20) NOT NULL CONSTRAINT DF_Orders_PaymentStatus DEFAULT N'UNPAID',
        OrderStatus NVARCHAR(20) NOT NULL CONSTRAINT DF_Orders_OrderStatus DEFAULT N'PENDING',
        Note NVARCHAR(1000) NOT NULL CONSTRAINT DF_Orders_Note DEFAULT N'',
        CreatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_Orders_CreatedAt DEFAULT SYSUTCDATETIME(),
        UpdatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_Orders_UpdatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT UQ_Orders_OrderCode UNIQUE (OrderCode),
        CONSTRAINT FK_Orders_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
        CONSTRAINT CK_Orders_Amounts CHECK (
            TotalAmount >= 0 AND ShippingFee >= 0 AND Discount >= 0
        ),
        CONSTRAINT CK_Orders_PaymentMethod CHECK (
            PaymentMethod IN (N'COD', N'BANK_TRANSFER', N'ONLINE')
        ),
        CONSTRAINT CK_Orders_PaymentStatus CHECK (
            PaymentStatus IN (N'UNPAID', N'PAID', N'REFUNDED')
        ),
        CONSTRAINT CK_Orders_OrderStatus CHECK (
            OrderStatus IN (N'PENDING', N'CONFIRMED', N'PROCESSING', N'SHIPPING', N'DELIVERED', N'CANCELLED')
        )
    );
END;
GO

IF COL_LENGTH(N'dbo.Orders', N'SessionId') IS NULL
BEGIN
    ALTER TABLE dbo.Orders
        ADD SessionId NVARCHAR(128) NULL;
END;
GO

IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrderItems (
        OrderItemId INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_OrderItems PRIMARY KEY,
        OrderId INT NOT NULL,
        ProductId INT NOT NULL,
        ProductName NVARCHAR(200) NOT NULL,
        Image NVARCHAR(2048) NOT NULL CONSTRAINT DF_OrderItems_Image DEFAULT N'',
        Size NVARCHAR(20) NOT NULL,
        Color NVARCHAR(50) NOT NULL,
        Price DECIMAL(12,2) NOT NULL,
        Quantity INT NOT NULL,
        Subtotal DECIMAL(12,2) NOT NULL,
        CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId) REFERENCES dbo.Orders(OrderId),
        CONSTRAINT FK_OrderItems_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
        CONSTRAINT CK_OrderItems_Values CHECK (
            Price >= 0 AND Quantity > 0 AND Subtotal >= 0
        )
    );
END;
GO

IF COL_LENGTH(N'dbo.OrderItems', N'ProductVariantId') IS NULL
BEGIN
    ALTER TABLE dbo.OrderItems
        ADD ProductVariantId INT NULL;
END;
GO

IF OBJECT_ID(N'dbo.BehaviorEvents', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BehaviorEvents (
        BehaviorId BIGINT IDENTITY(1,1) NOT NULL CONSTRAINT PK_BehaviorEvents PRIMARY KEY,
        UserId INT NULL,
        SessionId NVARCHAR(128) NOT NULL,
        ProductId INT NULL,
        EventType NVARCHAR(40) NOT NULL,
        SearchKeyword NVARCHAR(200) NOT NULL CONSTRAINT DF_BehaviorEvents_SearchKeyword DEFAULT N'',
        Quantity INT NOT NULL CONSTRAINT DF_BehaviorEvents_Quantity DEFAULT 1,
        Duration INT NOT NULL CONSTRAINT DF_BehaviorEvents_Duration DEFAULT 0,
        Source NVARCHAR(30) NOT NULL CONSTRAINT DF_BehaviorEvents_Source DEFAULT N'other',
        Device NVARCHAR(20) NOT NULL CONSTRAINT DF_BehaviorEvents_Device DEFAULT N'unknown',
        EventTime DATETIME2(3) NOT NULL CONSTRAINT DF_BehaviorEvents_EventTime DEFAULT SYSUTCDATETIME(),
        Metadata NVARCHAR(MAX) NULL,
        CreatedAt DATETIME2(3) NOT NULL CONSTRAINT DF_BehaviorEvents_CreatedAt DEFAULT SYSUTCDATETIME(),
        CONSTRAINT FK_BehaviorEvents_Users FOREIGN KEY (UserId) REFERENCES dbo.Users(UserId),
        CONSTRAINT FK_BehaviorEvents_Products FOREIGN KEY (ProductId) REFERENCES dbo.Products(ProductId),
        CONSTRAINT CK_BehaviorEvents_EventType CHECK (
            EventType IN (
                N'page_view', N'search', N'view_product', N'add_to_cart',
                N'remove_from_cart', N'add_to_favorite', N'remove_from_favorite',
                N'checkout', N'purchase'
            )
        ),
        CONSTRAINT CK_BehaviorEvents_Quantity CHECK (Quantity > 0),
        CONSTRAINT CK_BehaviorEvents_Duration CHECK (Duration >= 0),
        CONSTRAINT CK_BehaviorEvents_Source CHECK (
            Source IN (N'homepage', N'search', N'category', N'recommendation', N'direct', N'other')
        ),
        CONSTRAINT CK_BehaviorEvents_Device CHECK (
            Device IN (N'desktop', N'mobile', N'tablet', N'unknown')
        ),
        CONSTRAINT CK_BehaviorEvents_Metadata CHECK (
            Metadata IS NULL OR ISJSON(Metadata) = 1
        )
    );
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_BehaviorEvents_Session_EventTime'
      AND object_id = OBJECT_ID(N'dbo.BehaviorEvents')
)
    CREATE INDEX IX_BehaviorEvents_Session_EventTime
        ON dbo.BehaviorEvents (SessionId, EventTime DESC);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_BehaviorEvents_EventType_EventTime'
      AND object_id = OBJECT_ID(N'dbo.BehaviorEvents')
)
    CREATE INDEX IX_BehaviorEvents_EventType_EventTime
        ON dbo.BehaviorEvents (EventType, EventTime DESC);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Products_Active_Category_Brand'
      AND object_id = OBJECT_ID(N'dbo.Products')
)
    CREATE INDEX IX_Products_Active_Category_Brand
        ON dbo.Products (IsActive, Category, Brand);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Orders_User_CreatedAt'
      AND object_id = OBJECT_ID(N'dbo.Orders')
)
    CREATE INDEX IX_Orders_User_CreatedAt
        ON dbo.Orders (UserId, CreatedAt DESC);
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Orders_Session_CreatedAt'
      AND object_id = OBJECT_ID(N'dbo.Orders')
)
    CREATE INDEX IX_Orders_Session_CreatedAt
        ON dbo.Orders (SessionId, CreatedAt DESC)
        WHERE SessionId IS NOT NULL;
GO

CREATE OR ALTER TRIGGER dbo.TR_Orders_RecordPurchaseBehavior
ON dbo.Orders
AFTER INSERT
AS
BEGIN
    SET NOCOUNT ON;

    INSERT INTO dbo.BehaviorEvents (
        UserId, SessionId, ProductId, EventType, SearchKeyword,
        Quantity, Duration, Source, Device, Metadata
    )
    SELECT
        newOrders.UserId,
        newOrders.SessionId,
        NULL,
        N'purchase',
        N'',
        1,
        0,
        N'other',
        N'unknown',
        CONCAT(N'{"orderId":', CONVERT(NVARCHAR(20), newOrders.OrderId), N'}')
    FROM inserted AS newOrders
    WHERE NULLIF(LTRIM(RTRIM(newOrders.SessionId)), N'') IS NOT NULL
      AND newOrders.OrderStatus <> N'CANCELLED';
END;
GO

