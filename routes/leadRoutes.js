const express = require('express');
const router = express.Router();
const leadController = require('../controllers/leadController');
const userMiddleware = require('../middlewares/UserCheck');

// Apply authentication middleware to all routes
router.use(userMiddleware);

// Basic CRUD routes
router.post('/createLead', leadController.createLead);
router.get('/getAllLead', leadController.getAllLead); // Keep for backward compatibility
router.get('/getAllLeads', leadController.getAllLeads); // New enhanced version with pagination
router.get('/getLead/:id', leadController.getLeadById);
router.put('/updateLead/:id', leadController.updateLead);
router.delete('/deleteLead/:id', leadController.deleteLead);

// NEW: Follow-up routes
router.post('/addFollowUp/:id', leadController.addFollowUp);

// Statistics and analytics
router.get('/stats', leadController.getLeadsStats);
router.get('/recent-activity', leadController.getRecentActivity);

// Status-based operations
router.get('/status/:status', leadController.getLeadsByStatus);
router.put('/change-status/:id', leadController.changeLeadStatus);

// Communication tracking
router.post('/communication/:id', leadController.addCommunication);

// Bulk operations
router.put('/bulk-update', leadController.bulkUpdateLeads);
router.delete('/bulk-delete', leadController.bulkDeleteLeads);
router.put('/assign', leadController.assignLeads);

// Import/Export functionality
router.get('/export', leadController.exportLeads);
router.post('/import', leadController.importLeads);

// Search functionality
router.get('/search', leadController.searchLeads);

module.exports = router;