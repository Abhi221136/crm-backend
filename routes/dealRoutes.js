const express = require('express');
const router = express.Router();
const dealController = require('../controllers/DealController');
const userMiddleware = require('../middlewares/UserCheck');

// Apply authentication middleware to all routes
router.use(userMiddleware);

// Deal CRUD routes
router.post('/createDeal', dealController.upload.array('attachments', 10), dealController.createDeal);
router.get('/getAllDeals', dealController.getAllDeals);
router.get('/getDeal/:id', dealController.getDealById);
router.put('/updateDeal/:id', dealController.upload.array('attachments', 10), dealController.updateDeal);
router.delete('/deleteDeal/:id', dealController.deleteDeal);

// Additional routes for enhanced functionality
router.post('/:dealId/notes', dealController.addNote);
router.get('/stats', dealController.getDealStats);
router.put('/bulk-update', dealController.bulkUpdateDeals);

// File download route
router.get('/files/:filename', userMiddleware, (req, res) => {
  const path = require('path');
  const fs = require('fs');
  
  const filename = req.params.filename;
  const filepath = path.join(__dirname, '../uploads/deals', filename);
  
  // Check if file exists
  if (!fs.existsSync(filepath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  
  // Send file
  res.download(filepath);
});

module.exports = router;