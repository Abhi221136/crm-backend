const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const userMiddleware = require('../middlewares/UserCheck');

// Apply authentication middleware to all routes
router.use(userMiddleware);

// Task CRUD routes
router.post('/', taskController.upload.array('attachments', 10), taskController.createTask);
router.get('/alltasks', taskController.getTasks);
router.put('/:id', taskController.upload.array('attachments', 10), taskController.updateTask);
router.delete('/:id', taskController.deleteTask);

// Additional routes for enhanced functionality
router.get('/users', taskController.getUsers);
router.post('/:taskId/comments', taskController.addComment);
router.put('/bulk-update', taskController.bulkUpdateTasks);

// File download route
router.get('/files/:filename', userMiddleware, (req, res) => {
  const path = require('path');
  const fs = require('fs');
  
  const filename = req.params.filename;
  const filepath = path.join(__dirname, '../uploads/tasks', filename);
  
  // Check if file exists
  if (!fs.existsSync(filepath)) {
    return res.status(404).json({ error: 'File not found' });
  }
  
  // Send file
  res.download(filepath);
});

module.exports = router;