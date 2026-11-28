const { body, validationResult } = require('express-validator')

function handleValidationErrors(req, res, next) {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
        return res.status(400).json({ message: "Validation error", errors: errors.array() });
    }

    next();
}

const createProductValidators = [
    body('title')
        .isString()
        .trim()
        .notEmpty()
        .withMessage("title is required"),
    body("description")
        .optional()
        .isString()
        .withMessage('description must be a string')
        .trim()
        .isLength({ max: 500 })
        .withMessage('description max length is 500 characters'),
    body("priceAmount")
        .notEmpty()
        .withMessage("price amount is required")
        .bail()
        .isFloat({ gt: 0 })
        .withMessage('price amount must be a number > 0'),
    body("priceCurrency")
        .optional()
        .isIn(['USD', "INR"])
        .withMessage("price currency must be USD or INR"),
    handleValidationErrors
]

module.exports = { createProductValidators }