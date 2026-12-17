const express = require("express");
const AddressController = require("../controllers/AddressController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/default", requireAuth, AddressController.getDefaultAddress);

module.exports = router;
