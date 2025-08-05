const Lead = require('../models/Lead');

// Create new lead with proper history initialization
exports.createLead = async (req, res) => {
  try {
    const leadData = {
      ...req.body,
      status: req.body.status || 'New',
      source: req.body.source || 'Online',
      owner: req.body.assignedTo || req.body.owner || '',
      lastContactDate: new Date(),
      createdBy: req.body.createdBy || 'System',
      assignedTo: req.body.assignedTo || ''
    };

    // Create new lead (pre-save middleware will handle history)
    const newLead = new Lead(leadData);
    const savedLead = await newLead.save();
    
    res.status(201).json(savedLead);
  } catch (error) {
    console.error('Error creating lead:', error);
    res.status(400).json({ error: error.message });
  }
};

// Get all leads with optional filtering and pagination
exports.getAllLeads = async (req, res) => {
  try {
    const {
      status,
      source,
      owner,
      assignedTo,
      label,
      page = 1,
      limit = 100,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      search
    } = req.query;

    // Build filter object
    const filter = {};
    
    if (status && status !== 'all' && status !== 'All Labels') {
      filter.status = status;
    }
    
    if (source && source !== 'all') {
      filter.source = source;
    }
    
    if (owner && owner !== 'all') {
      filter.owner = owner;
    }
    
    if (assignedTo && assignedTo !== 'all') {
      filter.assignedTo = assignedTo;
    }
    
    if (label && label !== 'all') {
      filter.label = label;
    }

    // Add search functionality
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { company: { $regex: search, $options: 'i' } },
        { assignedTo: { $regex: search, $options: 'i' } }
      ];
    }

    // Calculate pagination
    const skip = (page - 1) * limit;
    
    // Build sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    // Execute query with virtuals
    const leads = await Lead.find(filter)
      .sort(sort)
      .skip(parseInt(skip))
      .limit(parseInt(limit));

    // Get total count for pagination
    const total = await Lead.countDocuments(filter);

    res.json({
      leads,
      pagination: {
        current: parseInt(page),
        pages: Math.ceil(total / limit),
        total,
        limit: parseInt(limit)
      }
    });

  } catch (error) {
    console.error('Error fetching leads:', error);
    res.status(500).json({ error: error.message });
  }
};

// For backward compatibility - return just the leads array with virtuals
exports.getAllLead = async (req, res) => {
  try {
    const leads = await Lead.find().sort({ createdAt: -1 });
    res.json(leads);
  } catch (error) {
    console.error('Error fetching leads:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get a single lead by ID with full data
exports.getLeadById = async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });
    
    res.json(lead);
  } catch (error) {
    console.error('Error fetching lead:', error);
    res.status(500).json({ error: error.message });
  }
};

// Update a lead with proper history tracking
exports.updateLead = async (req, res) => {
  try {
    const leadId = req.params.id;
    const updateData = req.body;
    
    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    // Handle status change with history
    if (updateData.status && updateData.status !== lead.status) {
      const oldStatus = lead.status;
      
      // Add to stage history manually for updates
      lead.stageHistory.push({
        stage: oldStatus,
        changedAt: new Date(),
        changedBy: updateData.updatedBy || req.user?.name || 'System',
        action: `Status changed from ${oldStatus} to ${updateData.status}`
      });
      
      updateData.lastContactDate = new Date();
    }

    // Sync owner field with assignedTo for backward compatibility
    if (updateData.assignedTo && !updateData.owner) {
      updateData.owner = updateData.assignedTo;
    }

    // Update all fields
    Object.keys(updateData).forEach(key => {
      if (updateData[key] !== undefined && key !== 'stageHistory') {
        lead[key] = updateData[key];
      }
    });

    const updatedLead = await lead.save();
    res.json(updatedLead);
  } catch (error) {
    console.error('Error updating lead:', error);
    res.status(400).json({ error: error.message });
  }
};

// Delete a lead
exports.deleteLead = async (req, res) => {
  try {
    const deletedLead = await Lead.findByIdAndDelete(req.params.id);
    if (!deletedLead) return res.status(404).json({ error: 'Lead not found' });
    res.json({ message: 'Lead deleted successfully', deletedLead });
  } catch (error) {
    console.error('Error deleting lead:', error);
    res.status(500).json({ error: error.message });
  }
};

// CRITICAL: Add follow-up endpoint
exports.addFollowUp = async (req, res) => {
  try {
    const { note, date } = req.body;
    const leadId = req.params.id;
    
    if (!note || !date) {
      return res.status(400).json({ error: 'Note and date are required' });
    }
    
    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }
    
    // Use the model method to add follow-up
    const createdBy = req.user?.name || 'Current User';
    await lead.addFollowUp(note, date, createdBy);
    
    // Fetch updated lead with virtuals
    const updatedLead = await Lead.findById(leadId);
    
    res.json(updatedLead);
    
  } catch (error) {
    console.error('Error adding follow-up:', error);
    res.status(500).json({ error: 'Failed to add follow-up: ' + error.message });
  }
};

// Get leads statistics
exports.getLeadsStats = async (req, res) => {
  try {
    const formattedStats = {
      total: 0,
      byStatus: {},
      bySource: {},
      byOwner: {},
      byAssignedTo: {}
    };

    // Get status statistics
    const statusStats = await Lead.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    statusStats.forEach(stat => {
      formattedStats.byStatus[stat._id] = stat.count;
      formattedStats.total += stat.count;
    });

    // Get source statistics
    const sourceStats = await Lead.aggregate([
      { $group: { _id: '$source', count: { $sum: 1 } } }
    ]);

    sourceStats.forEach(stat => {
      formattedStats.bySource[stat._id] = stat.count;
    });

    // Get owner statistics
    const ownerStats = await Lead.aggregate([
      { $group: { _id: '$owner', count: { $sum: 1 } } }
    ]);

    ownerStats.forEach(stat => {
      formattedStats.byOwner[stat._id] = stat.count;
    });

    // Get assignedTo statistics
    const assignedToStats = await Lead.aggregate([
      { $match: { assignedTo: { $ne: null, $ne: '' } } },
      { $group: { _id: '$assignedTo', count: { $sum: 1 } } }
    ]);

    assignedToStats.forEach(stat => {
      formattedStats.byAssignedTo[stat._id] = stat.count;
    });

    res.json(formattedStats);
  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({ error: error.message });
  }
};

// Add communication to a lead
exports.addCommunication = async (req, res) => {
  try {
    const { type, content } = req.body;
    const leadId = req.params.id;
    
    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    // Use the model method
    const createdBy = req.user?.name || req.body.createdBy || 'System';
    await lead.addCommunication(type, content, createdBy);
    
    res.json(lead);
  } catch (error) {
    console.error('Error adding communication:', error);
    res.status(400).json({ error: error.message });
  }
};

// Change lead status with proper history
exports.changeLeadStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const leadId = req.params.id;
    
    const lead = await Lead.findById(leadId);
    if (!lead) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    // Use the model method for proper handling
    const userId = req.user?.name || 'System';
    await lead.changeStatus(status, userId);
    
    res.json(lead);
  } catch (error) {
    console.error('Error changing status:', error);
    res.status(400).json({ error: error.message });
  }
};

// Bulk operations
exports.bulkUpdateLeads = async (req, res) => {
  try {
    const { leadIds, updateData } = req.body;
    
    // For bulk updates, we'll update each lead individually to trigger history
    const results = [];
    
    for (const leadId of leadIds) {
      try {
        const lead = await Lead.findById(leadId);
        if (lead) {
          // Handle status change
          if (updateData.status && updateData.status !== lead.status) {
            lead.stageHistory.push({
              stage: lead.status,
              changedAt: new Date(),
              changedBy: req.user?.name || 'System',
              action: `Bulk status change from ${lead.status} to ${updateData.status}`
            });
          }
          
          // Sync owner with assignedTo if provided
          if (updateData.assignedTo && !updateData.owner) {
            updateData.owner = updateData.assignedTo;
          }
          
          // Update fields
          Object.keys(updateData).forEach(key => {
            if (updateData[key] !== undefined) {
              lead[key] = updateData[key];
            }
          });
          
          await lead.save();
          results.push(lead._id);
        }
      } catch (error) {
        console.error(`Error updating lead ${leadId}:`, error);
      }
    }
    
    res.json({
      message: `${results.length} leads updated successfully`,
      modifiedCount: results.length
    });
  } catch (error) {
    console.error('Error bulk updating leads:', error);
    res.status(400).json({ error: error.message });
  }
};

exports.bulkDeleteLeads = async (req, res) => {
  try {
    const { leadIds } = req.body;
    
    const result = await Lead.deleteMany({
      _id: { $in: leadIds }
    });
    
    res.json({
      message: `${result.deletedCount} leads deleted successfully`,
      deletedCount: result.deletedCount
    });
  } catch (error) {
    console.error('Error bulk deleting leads:', error);
    res.status(400).json({ error: error.message });
  }
};

// Assign leads to owner
exports.assignLeads = async (req, res) => {
  try {
    const { leadIds, owner } = req.body;
    
    if (!owner || !owner.trim()) {
      return res.status(400).json({ error: 'Owner name is required' });
    }
    
    // Update each lead individually to trigger history
    const results = [];
    
    for (const leadId of leadIds) {
      try {
        const lead = await Lead.findById(leadId);
        if (lead) {
          // Add assignment history
          lead.stageHistory.push({
            stage: lead.status,
            changedAt: new Date(),
            changedBy: req.user?.name || 'System',
            action: `Lead assigned to ${owner.trim()}`
          });
          
          lead.owner = owner.trim();
          lead.assignedTo = owner.trim();
          await lead.save();
          results.push(lead._id);
        }
      } catch (error) {
        // Silent error for individual lead assignment failures
      }
    }
    
    res.json({
      message: `${results.length} leads assigned to ${owner.trim()}`,
      modifiedCount: results.length
    });
  } catch (error) {
    console.error('Error assigning leads:', error);
    res.status(400).json({ error: error.message });
  }
};

// Get leads by status (for kanban view)
exports.getLeadsByStatus = async (req, res) => {
  try {
    const { status } = req.params;
    const leads = await Lead.find({ status }).sort({ createdAt: -1 });
    res.json(leads);
  } catch (error) {
    console.error('Error fetching leads by status:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get leads by assignedTo
exports.getLeadsByAssignedTo = async (req, res) => {
  try {
    const { assignedTo } = req.params;
    const leads = await Lead.find({ assignedTo }).sort({ createdAt: -1 });
    res.json(leads);
  } catch (error) {
    console.error('Error fetching leads by assignedTo:', error);
    res.status(500).json({ error: error.message });
  }
};

// Export leads to CSV
exports.exportLeads = async (req, res) => {
  try {
    const { leadIds } = req.query;
    let filter = {};
    
    if (leadIds) {
      filter._id = { $in: leadIds.split(',') };
    }
    
    const leads = await Lead.find(filter).lean();
    
    const csvData = leads.map(lead => ({
      Name: lead.name,
      Email: lead.email,
      Phone: lead.phone,
      Company: lead.company,
      Status: lead.status,
      Source: lead.source,
      'Created By': lead.createdBy || '',
      'Assigned To': lead.assignedTo || lead.owner || '',
      Label: lead.label,
      Reference: lead.reference || '',
      Address: lead.address || '',
      'Created Date': new Date(lead.createdAt).toLocaleDateString(),
      'Last Contact': lead.lastContactDate ? new Date(lead.lastContactDate).toLocaleDateString() : '',
      Notes: lead.notes || ''
    }));
    
    res.json(csvData);
  } catch (error) {
    console.error('Error exporting leads:', error);
    res.status(500).json({ error: error.message });
  }
};

// Import leads from CSV
exports.importLeads = async (req, res) => {
  try {
    const { leads } = req.body;
    
    if (!leads || !Array.isArray(leads) || leads.length === 0) {
      return res.status(400).json({ error: 'No leads data provided' });
    }
    
    const createdLeads = [];
    const errors = [];
    
    for (let i = 0; i < leads.length; i++) {
      try {
        if (!leads[i].name || !leads[i].email) {
          errors.push({
            row: i + 1,
            error: 'Name and Email are required fields',
            data: leads[i]
          });
          continue;
        }
        
        const leadData = {
          ...leads[i],
          status: leads[i].status || 'New',
          source: leads[i].source || 'Import',
          owner: leads[i].assignedTo || leads[i].owner || '',
          createdBy: leads[i].createdBy || 'Import',
          assignedTo: leads[i].assignedTo || ''
        };
        
        const newLead = new Lead(leadData);
        const savedLead = await newLead.save();
        createdLeads.push(savedLead);
      } catch (error) {
        errors.push({
          row: i + 1,
          error: error.message,
          data: leads[i]
        });
      }
    }
    
    res.json({
      message: `${createdLeads.length} leads imported successfully`,
      imported: createdLeads.length,
      errors: errors.length,
      errorDetails: errors
    });
  } catch (error) {
    console.error('Error importing leads:', error);
    res.status(400).json({ error: error.message });
  }
};

// Search leads
exports.searchLeads = async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query) {
      return res.status(400).json({ error: 'Search query is required' });
    }
    
    const leads = await Lead.find({
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } },
        { phone: { $regex: query, $options: 'i' } },
        { company: { $regex: query, $options: 'i' } },
        { assignedTo: { $regex: query, $options: 'i' } },
        { notes: { $regex: query, $options: 'i' } }
      ]
    }).limit(20);
    
    res.json(leads);
  } catch (error) {
    console.error('Error searching leads:', error);
    res.status(500).json({ error: error.message });
  }
};

// Get recent leads activity
exports.getRecentActivity = async (req, res) => {
  try {
    const recentLeads = await Lead.find()
      .sort({ updatedAt: -1 })
      .limit(10)
      .select('name email status updatedAt assignedTo lastContactDate');
    
    res.json(recentLeads);
  } catch (error) {
    console.error('Error fetching recent activity:', error);
    res.status(500).json({ error: error.message });
  }
};