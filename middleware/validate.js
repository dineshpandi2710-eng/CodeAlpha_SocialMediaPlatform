const { body, param, query, validationResult } = require('express-validator');
const mongoose = require('mongoose');

/**
 * Middleware to return formatted 400 errors if express-validator finds issues.
 */
function handleValidationErrors(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array({ onlyFirstError: true }).map((err) => ({
    field: err.path,
    message: err.msg,
  }));

  return res.status(400).json({
    success: false,
    message: errors[0]?.message || 'Validation failed.',
    errors,
  });
}

const validateObjectId = (paramName = 'id') => [
  param(paramName)
    .custom((val) => mongoose.isValidObjectId(val))
    .withMessage(`Invalid ${paramName} format.`),
  handleValidationErrors,
];

const registerValidation = [
  body('fullName')
    .trim()
    .notEmpty()
    .withMessage('Full name is required.')
    .isLength({ min: 2, max: 60 })
    .withMessage('Full name must be between 2 and 60 characters.'),
  body('username')
    .trim()
    .toLowerCase()
    .notEmpty()
    .withMessage('Username is required.')
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters.')
    .matches(/^[a-z0-9._]+$/)
    .withMessage('Username may only contain letters, numbers, dots, and underscores.'),
  body('email')
    .trim()
    .toLowerCase()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Please enter a valid email address.'),
  body('password')
    .notEmpty()
    .withMessage('Password is required.')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be at least 6 characters long.'),
  handleValidationErrors,
];

const loginValidation = [
  body('identifier')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Email or username is required.'),
  body('email')
    .optional()
    .trim(),
  body('password')
    .notEmpty()
    .withMessage('Password is required.'),
  (req, res, next) => {
    const idValue = (req.body.identifier || req.body.email || '').trim();
    if (!idValue) {
      return res.status(400).json({
        success: false,
        message: 'Email or username is required.',
      });
    }
    req.body.identifier = idValue.toLowerCase();
    return handleValidationErrors(req, res, next);
  },
];

const updateProfileValidation = [
  body('fullName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage('Full name must be between 2 and 60 characters.'),
  body('username')
    .optional()
    .trim()
    .toLowerCase()
    .isLength({ min: 3, max: 30 })
    .withMessage('Username must be between 3 and 30 characters.')
    .matches(/^[a-z0-9._]+$/)
    .withMessage('Username may only contain letters, numbers, dots, and underscores.'),
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Bio cannot exceed 200 characters.'),
  body('location')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Location cannot exceed 60 characters.'),
  body('website')
    .optional()
    .trim()
    .isLength({ max: 120 })
    .withMessage('Website URL cannot exceed 120 characters.')
    .custom((val) => {
      if (!val) return true;
      try {
        const normalized = val.startsWith('http://') || val.startsWith('https://') ? val : `https://${val}`;
        const parsed = new URL(normalized);
        return ['http:', 'https:'].includes(parsed.protocol);
      } catch (_err) {
        throw new Error('Please enter a valid website URL.');
      }
    }),
  handleValidationErrors,
];

const updatePostValidation = [
  body('caption')
    .optional()
    .trim()
    .isLength({ max: 2200 })
    .withMessage('Caption cannot exceed 2200 characters.'),
  body('location')
    .optional()
    .trim()
    .isLength({ max: 80 })
    .withMessage('Location cannot exceed 80 characters.'),
  handleValidationErrors,
];

const commentValidation = [
  body('text')
    .trim()
    .notEmpty()
    .withMessage('Comment text cannot be empty.')
    .isLength({ min: 1, max: 1000 })
    .withMessage('Comment cannot exceed 1000 characters.'),
  handleValidationErrors,
];

const searchValidation = [
  query('q')
    .optional()
    .trim()
    .isLength({ max: 60 })
    .withMessage('Search query is too long.'),
  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  validateObjectId,
  registerValidation,
  loginValidation,
  updateProfileValidation,
  updatePostValidation,
  commentValidation,
  searchValidation,
};
