const express = require("express");
const AuthController = require("../controllers/AuthController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.post("/register", AuthController.register);
router.post("/login", AuthController.login);
router.get("/me", requireAuth, AuthController.me);

module.exports = router;
