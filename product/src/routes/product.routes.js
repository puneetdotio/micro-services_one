const express = require("express");
const multer = require("multer");
const productModel = require("../models/product.model");
const { uploadProductImage } = require("../services/imagekit.service");
const { createProductValidators, getPrice } = require("../validators/product.validator");
const createAuthMiddleware = require("../middlewares/auth.middleware");
const productController = require("../controllers/product.controller")

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

router.post("/", createAuthMiddleware(['admin', 'seller']),
    upload.array("images", 5),
    createProductValidators,
    productController.createProduct);

// GET /api/products
router.get("/", productController.getProducts)



router.patch("/:id", createAuthMiddleware(["seller"]), productController.updateProduct)
router.delete("/:id", createAuthMiddleware(["seller"]), productController.deleteProduct);

router.get("/seller", createAuthMiddleware(["seller"]), productController.getProductsBySeller)

// GET /api/products/:id
router.get("/:id", productController.getProductById);

module.exports = router;