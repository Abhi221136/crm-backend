const Deal = require('../models/Deals');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/deals';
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

// Create Deal with file upload support
exports.createDeal = async (req, res) => {
  try {
    const dealData = {
      ...req.body
    };

    // Handle file attachments if present
    if (req.files && req.files.length > 0) {
      dealData.attachments = req.files.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        path: file.path,
        size: file.size,
        mimetype: file.mimetype,
        uploadedBy: req.body.dealOwner || 'Unknown'
      }));
    }

    const deal = new Deal(dealData);
    await deal.save();

    res.status(201).json({
      success: true,
      message: 'Deal created successfully',
      data: deal
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Get All Deals
exports.getAllDeals = async (req, res) => {
  try {
    const { 
      stage, 
      priority, 
      dealOwner, 
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = 1,
      limit = 50
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (stage && stage !== 'all') filter.stage = stage;
    if (priority && priority !== 'all') filter.priority = priority;
    if (dealOwner && dealOwner !== 'all') filter.dealOwner = dealOwner;
    
    // Search functionality
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { dealOwner: { $regex: search, $options: 'i' } },
        { contact: { $regex: search, $options: 'i' } }
      ];
    }

    // Execute query with pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const deals = await Deal.find(filter)
      .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Return direct array
    res.json(deals);
    
  } catch (error) {
    res.status(500).json([]);
  }
};

// Get Deal by ID
exports.getDealById = async (req, res) => {
  try {
    const deal = await Deal.findById(req.params.id);
    
    if (!deal) {
      return res.status(404).json({ 
        success: false,
        error: 'Deal not found' 
      });
    }

    res.json({
      success: true,
      data: deal
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Update Deal
exports.updateDeal = async (req, res) => {
  try {
    const dealId = req.params.id;
    const updateData = { ...req.body };
    
    // Handle stage change with close date
    if (updateData.stage === 'Closed Won' || updateData.stage === 'Closed Lost') {
      updateData.actualCloseDate = new Date();
      if (updateData.stage === 'Closed Won') {
        updateData.actualValue = updateData.value || 0;
        updateData.probability = 100;
      } else {
        updateData.probability = 0;
        updateData.isLost = true;
      }
    }

    // Handle file attachments if present
    if (req.files && req.files.length > 0) {
      const newAttachments = req.files.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        path: file.path,
        size: file.size,
        mimetype: file.mimetype,
        uploadedBy: req.body.dealOwner || 'Unknown'
      }));
      
      // Add to existing attachments
      updateData.$push = { attachments: { $each: newAttachments } };
    }

    const updated = await Deal.findByIdAndUpdate(
      dealId, 
      updateData, 
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ 
        success: false,
        error: 'Deal not found' 
      });
    }

    res.json({
      success: true,
      message: 'Deal updated successfully',
      data: updated
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Add note to deal
exports.addNote = async (req, res) => {
  try {
    const { dealId } = req.params;
    const { note, userName } = req.body;

    const deal = await Deal.findByIdAndUpdate(
      dealId,
      {
        $push: {
          notes: {
            user: userName || 'Anonymous',
            note: note,
            createdAt: new Date()
          }
        }
      },
      { new: true }
    );

    if (!deal) {
      return res.status(404).json({ 
        success: false,
        error: 'Deal not found' 
      });
    }

    res.json({
      success: true,
      message: 'Note added successfully',
      data: deal
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Delete Deal
exports.deleteDeal = async (req, res) => {
  try {
    const deal = await Deal.findById(req.params.id);
    
    if (!deal) {
      return res.status(404).json({ 
        success: false,
        error: 'Deal not found' 
      });
    }

    // Delete associated files
    if (deal.attachments && deal.attachments.length > 0) {
      deal.attachments.forEach(attachment => {
        try {
          if (fs.existsSync(attachment.path)) {
            fs.unlinkSync(attachment.path);
          }
        } catch (err) {
          // Silent fail for file deletion
        }
      });
    }

    await Deal.findByIdAndDelete(req.params.id);
    
    res.json({ 
      success: true,
      message: 'Deal and associated files deleted successfully' 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Get Deal Statistics
exports.getDealStats = async (req, res) => {
  try {
    const stats = await Deal.aggregate([
      {
        $group: {
          _id: '$stage',
          count: { $sum: 1 },
          totalValue: { $sum: '$value' },
          avgProbability: { $avg: '$probability' }
        }
      }
    ]);

    const totalDeals = await Deal.countDocuments();
    const totalValue = await Deal.aggregate([
      { $group: { _id: null, total: { $sum: '$value' } } }
    ]);

    res.json({
      success: true,
      data: {
        stageStats: stats,
        totalDeals,
        totalValue: totalValue[0]?.total || 0
      }
    });
  } catch (error) {
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

// Bulk update deals (useful for drag-drop stage changes)
exports.bulkUpdateDeals = async (req, res) => {
  try {
    const { updates } = req.body;
    
    const bulkOps = updates.map(update => ({
      updateOne: {
        filter: { _id: update.id },
        update: { 
          ...update,
          ...(update.stage === 'Closed Won' ? { actualCloseDate: new Date(), probability: 100 } : {}),
          ...(update.stage === 'Closed Lost' ? { actualCloseDate: new Date(), probability: 0, isLost: true } : {})
        }
      }
    }));

    await Deal.bulkWrite(bulkOps);
    
    // Return updated deals
    const dealIds = updates.map(u => u.id);
    const updatedDeals = await Deal.find({ _id: { $in: dealIds } });

    res.json({
      success: true,
      message: 'Deals updated successfully',
      data: updatedDeals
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