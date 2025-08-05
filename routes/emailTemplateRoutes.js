// crmnewBack/routes/emailTemplateRoutes.js - CLEAN VERSION
const express = require('express');
const router = express.Router();
const {
  getAllTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  searchTemplates,
  getCategories,
  duplicateTemplate
} = require('../controllers/emailTemplateController');

// Import authentication middleware
const UserCheck = require('../middlewares/UserCheck');

// Apply authentication middleware to all routes
router.use(UserCheck);

// Routes
router.get('/', getAllTemplates);
router.get('/search', searchTemplates);
router.get('/categories', getCategories);
router.get('/:id', getTemplate);
router.post('/', createTemplate);
router.put('/:id', updateTemplate);
router.delete('/:id', deleteTemplate);
router.post('/:id/duplicate', duplicateTemplate);

module.exports = router;