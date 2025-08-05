const Task = require('../models/Tasks');
const User = require('../models/User');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/tasks';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
  fileFilter: (req, file, cb) => {
    // Allow common file types
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|txt|xlsx|xls|ppt|pptx/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only allowed file types are permitted'));
    }
  }
});

// Create Task with file upload support
exports.createTask = async (req, res) => {
  try {
    const taskData = {
      ...req.body
    };

    // Handle file attachments if present
    if (req.files && req.files.length > 0) {
      taskData.attachments = req.files.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        path: file.path,
        size: file.size,
        mimetype: file.mimetype,
        uploadedBy: req.body.owner || 'Unknown'
      }));
    }

    const task = new Task(taskData);
    await task.save();

    res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: task
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Get All Tasks - Frontend expects direct array
exports.getTasks = async (req, res) => {
  try {
    const { 
      status, 
      priority, 
      assignedTo, 
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 50
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;
    if (assignedTo && assignedTo !== 'all') filter.assignedTo = assignedTo;
    
    // Search functionality
    if (search) {
      filter.$or = [
        { subject: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { owner: { $regex: search, $options: 'i' } }
      ];
    }

    // Execute query with pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const tasks = await Task.find(filter)
      .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Return direct array - Frontend expects this format
    res.json(tasks);
    
  } catch (error) {
    // Even in error, return empty array
    res.status(500).json([]);
  }
};

// Get detailed tasks with pagination info (separate endpoint)
exports.getTasksDetailed = async (req, res) => {
  try {
    const { 
      status, 
      priority, 
      assignedTo, 
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 50
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (status && status !== 'all') filter.status = status;
    if (priority && priority !== 'all') filter.priority = priority;
    if (assignedTo && assignedTo !== 'all') filter.assignedTo = assignedTo;
    
    // Search functionality
    if (search) {
      filter.$or = [
        { subject: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { owner: { $regex: search, $options: 'i' } }
      ];
    }

    // Execute query with pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const tasks = await Task.find(filter)
      .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const totalTasks = await Task.countDocuments(filter);

    // Get task statistics
    const stats = await Task.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        tasks,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalTasks / parseInt(limit)),
          totalTasks,
          hasNext: skip + tasks.length < totalTasks,
          hasPrev: parseInt(page) > 1
        },
        stats: stats.reduce((acc, item) => {
          acc[item._id] = item.count;
          return acc;
        }, {})
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message,
      data: {
        tasks: [],
        pagination: {},
        stats: {}
      }
    });
  }
};

// Update Task (including status changes and file additions)
exports.updateTask = async (req, res) => {
  try {
    const taskId = req.params.id;
    const updateData = { ...req.body };
    
    // Handle status change with completion date
    if (updateData.status === 'Completed' && req.body.status !== 'Completed') {
      updateData.completedDate = new Date();
      updateData.progress = 100;
    }

    // Handle file attachments if present
    if (req.files && req.files.length > 0) {
      const newAttachments = req.files.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        path: file.path,
        size: file.size,
        mimetype: file.mimetype,
        uploadedBy: req.body.owner || 'Unknown'
      }));
      
      // Add to existing attachments
      updateData.$push = { attachments: { $each: newAttachments } };
    }

    const updated = await Task.findByIdAndUpdate(
      taskId, 
      updateData, 
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ 
        success: false,
        error: 'Task not found' 
      });
    }

    res.json({
      success: true,
      message: 'Task updated successfully',
      data: updated
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Add comment to task
exports.addComment = async (req, res) => {
  try {
    const { taskId } = req.params;
    const { comment, userName } = req.body;

    const task = await Task.findByIdAndUpdate(
      taskId,
      {
        $push: {
          comments: {
            user: userName || 'Anonymous',
            comment: comment,
            createdAt: new Date()
          }
        }
      },
      { new: true }
    );

    if (!task) {
      return res.status(404).json({ 
        success: false,
        error: 'Task not found' 
      });
    }

    res.json({
      success: true,
      message: 'Comment added successfully',
      data: task
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Delete Task
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    
    if (!task) {
      return res.status(404).json({ 
        success: false,
        error: 'Task not found' 
      });
    }

    // Delete associated files
    if (task.attachments && task.attachments.length > 0) {
      task.attachments.forEach(attachment => {
        try {
          if (fs.existsSync(attachment.path)) {
            fs.unlinkSync(attachment.path);
          }
        } catch (err) {
          // Silent fail for file deletion
        }
      });
    }

    await Task.findByIdAndDelete(req.params.id);
    
    res.json({ 
      success: true,
      message: 'Task and associated files deleted successfully' 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Get all users for assignment dropdown
exports.getUsers = async (req, res) => {
  try {
    const users = await User.find({}, 'name email picture').sort({ name: 1 });
    res.json(users);
  } catch (error) {
    res.status(500).json([]);
  }
};

// Bulk update tasks (useful for drag-drop status changes)
exports.bulkUpdateTasks = async (req, res) => {
  try {
    const { updates } = req.body; // Array of {id, status, priority, etc.}
    
    const bulkOps = updates.map(update => ({
      updateOne: {
        filter: { _id: update.id },
        update: { 
          ...update,
          ...(update.status === 'Completed' ? { completedDate: new Date(), progress: 100 } : {})
        }
      }
    }));

    await Task.bulkWrite(bulkOps);
    
    // Return updated tasks
    const taskIds = updates.map(u => u.id);
    const updatedTasks = await Task.find({ _id: { $in: taskIds } });

    res.json({
      success: true,
      message: 'Tasks updated successfully',
      data: updatedTasks
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message,
      data: []
    });
  }
};

// Export multer upload middleware
exports.upload = upload;