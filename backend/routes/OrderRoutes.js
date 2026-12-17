const express = require("express");
const OrderController = require("../controllers/OrderController");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.post("/", requireAuth, OrderController.createOrder);
router.get("/", requireAuth, OrderController.getMyOrders);
router.get("/admin", requireAuth, requireAdmin, OrderController.getAdminOrders);
router.patch("/:id/cancel", requireAuth, OrderController.cancelMyOrder);

module.exports = router;
