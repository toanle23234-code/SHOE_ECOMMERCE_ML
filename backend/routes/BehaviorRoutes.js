
const express = require("express");
const router = express.Router();

const BehaviorController = require("../controllers/BehaviorController");

// GET: Lấy danh sách hành vi
router.get("/", BehaviorController.getBehaviors);

// POST: Ghi nhận hành vi
router.post("/", BehaviorController.createBehavior);

module.exports = router;
