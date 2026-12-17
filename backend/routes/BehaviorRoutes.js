
const express = require("express");
const router = express.Router();

const BehaviorController = require("../controllers/BehaviorController");
const { optionalAuth, requireAuth, requireAdmin } = require("../middleware/auth");

router.get("/", requireAuth, requireAdmin, BehaviorController.getBehaviors);

router.post("/", optionalAuth, BehaviorController.createBehavior);

module.exports = router;
