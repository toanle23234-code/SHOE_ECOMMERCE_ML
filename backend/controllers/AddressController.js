const { sql, getPool } = require("../config/db");

const getDefaultAddress = async (req, res) => {
    try {
        const pool = await getPool();
        let result = await pool
            .request()
            .input("userId", sql.Int, req.user.userId)
            .query(`
                SELECT TOP (1)
                       RecipientName, Phone, Province, District, Ward, Detail
                FROM dbo.UserAddresses
                WHERE UserId = @userId
                ORDER BY IsDefault DESC, CreatedAt DESC, UserAddressId DESC
            `);
        let row = result.recordset[0];
        if (!row) {
            result = await pool
                .request()
                .input("userId", sql.Int, req.user.userId)
                .query(`
                    SELECT TOP (1)
                           RecipientName, Phone, Province, District, Ward,
                           AddressDetail AS Detail
                    FROM dbo.Orders
                    WHERE UserId = @userId
                    ORDER BY CreatedAt DESC, OrderId DESC
                `);
            row = result.recordset[0];
        }
        return res.status(200).json({
            success: true,
            address: row
                ? {
                      recipientName: row.RecipientName,
                      phone: row.Phone,
                      province: row.Province,
                      district: row.District,
                      ward: row.Ward,
                      addressDetail: row.Detail
                  }
                : null
        });
    } catch (error) {
        console.error("Default address lookup failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve the saved shipping address."
        });
    }
};

module.exports = { getDefaultAddress };
