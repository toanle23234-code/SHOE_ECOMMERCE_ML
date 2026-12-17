
const express = require("express");
const router = express.Router();
const { requireAuth, requireAdmin, optionalAuth } = require("../middleware/auth");

const {
    getProducts,
    getProductRecommendations,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct
} = require("../controllers/ProductController");

// Lấy danh sách sản phẩm
router.get("/", getProducts);

// Gợi ý theo phiên hoặc xếp hạng chất lượng catalog khi chưa có lịch sử
router.get("/recommendations", optionalAuth, getProductRecommendations);

// Lấy chi tiết sản phẩm
router.get("/:id", getProductById);

// Thêm sản phẩm
router.post("/", requireAuth, requireAdmin, createProduct);

// Cập nhật sản phẩm
router.put("/:id", requireAuth, requireAdmin, updateProduct);

// Xóa sản phẩm
router.delete("/:id", requireAuth, requireAdmin, deleteProduct);

// Xuất Router
module.exports = router;
