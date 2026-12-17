
const express = require("express");
const cors = require("cors");
require("dotenv").config();

// ======================================
// 1. KẾT NỐI DATABASE
// ======================================
const { getPool } = require("./config/db");

// ======================================
// 2. IMPORT ROUTES
// ======================================
const productRoutes = require("./routes/ProductRoutes");
const behaviorRoutes = require("./routes/BehaviorRoutes");
const authRoutes = require("./routes/AuthRoutes");
const orderRoutes = require("./routes/OrderRoutes");
const addressRoutes = require("./routes/AddressRoutes");

// ======================================
// 3. KHỞI TẠO EXPRESS
// ======================================
const app = express();

// ======================================
// 4. MIDDLEWARE
// ======================================
app.use(cors());
app.use(express.json());

// ======================================
// 5. API ROUTES
// ======================================

// API quản lý sản phẩm
app.use("/api/products", productRoutes);

// API ghi nhận hành vi người dùng
app.use("/api/behaviors", behaviorRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/addresses", addressRoutes);

// ======================================
// 6. API TRANG CHỦ
// ======================================
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Backend website ban giay dang hoat dong!"
    });
});

// ======================================
// 7. API KIỂM TRA SERVER
// ======================================
app.get("/api/test", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Ket noi API thanh cong!"
    });
});

// ======================================
// 8. XỬ LÝ API KHÔNG TỒN TẠI
// ======================================
app.use((error, req, res, next) => {
    if (error && error.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Request body must contain valid JSON."
        });
    }
    if (error && error.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request body is too large."
        });
    }
    console.error("Unhandled request error:", error && error.message);
    return res.status(500).json({
        success: false,
        message: "An unexpected server error occurred."
    });
});

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Khong tim thay API: ${req.method} ${req.originalUrl}`
    });
});

// ======================================
// 9. KHỞI ĐỘNG SERVER
// ======================================
const startServer = async () => {
    try {
        await getPool();

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log("==================================");
            console.log("BACKEND WEBSITE BAN GIAY - SQL SERVER");
            console.log("==================================");
            console.log(`Server: http://localhost:${PORT}`);
            console.log(`API san pham: http://localhost:${PORT}/api/products`);
            console.log(`API hanh vi: http://localhost:${PORT}/api/behaviors`);
            console.log("==================================");
        });

    } catch (error) {
        console.error("Loi khoi dong server:", error.message);
        process.exit(1);
    }
};

startServer();
