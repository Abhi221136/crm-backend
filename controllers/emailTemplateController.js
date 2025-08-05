// crmnewBack/controllers/emailTemplateController.js - COMPLETE REPLACEMENT
const EmailTemplate = require('../models/EmailTemplate');

// Get all email templates
const getAllTemplates = async (req, res) => {
  try {
    // Check if user exists (using req.userId from your existing middleware)
    if (!req.userId) {
      return res.status(401).json({ message: 'User authentication required' });
    }

    const templates = await EmailTemplate.find({ createdBy: req.userId })
      .sort({ createdAt: -1 });
    
    res.status(200).json(templates);
  } catch (error) {
    console.error('Error fetching templates:', error);
    res.status(500).json({ message: 'Failed to fetch templates', error: error.message });
  }
};

// Get single template
const getTemplate = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: 'User authentication required' });
    }

    const template = await EmailTemplate.findOne({
      _id: req.params.id,
      createdBy: req.userId
    });

    if (!template) {
      return res.status(404).json({ message: 'Template not found' });
    }

    res.status(200).json(template);
  } catch (error) {
    console.error('Error fetching template:', error);
    res.status(500).json({ message: 'Failed to fetch template', error: error.message });
  }
};

// Create new template
const createTemplate = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: 'User authentication required' });
    }

    const { name, subject, body, category, isActive } = req.body;

    // Validation
    if (!name || !subject || !body) {
      return res.status(400).json({ 
        message: 'Name, subject, and body are required' 
      });
    }

    // Check if template name already exists
    const existingTemplate = await EmailTemplate.findOne({
      name,
      createdBy: req.userId
    });

    if (existingTemplate) {
      return res.status(400).json({ 
        message: 'Template with this name already exists' 
      });
    }

    // Extract variables from template body
    const variableMatches = body.match(/\{\{([^}]+)\}\}/g);
    const variables = variableMatches ? 
      [...new Set(variableMatches.map(match => match.slice(2, -2).trim()))]
        .map(name => ({ name, description: `Dynamic ${name} value` })) : [];

    const template = new EmailTemplate({
      name,
      subject,
      body,
      category: category || 'General',
      isActive: isActive !== undefined ? isActive : true,
      variables,
      createdBy: req.userId
    });

    const savedTemplate = await template.save();
    res.status(201).json(savedTemplate);
  } catch (error) {
    console.error('Error creating template:', error);
    res.status(500).json({ message: 'Failed to create template', error: error.message });
  }
};

// Update template
const updateTemplate = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: 'User authentication required' });
    }

    const { name, subject, body, category, isActive } = req.body;

    const template = await EmailTemplate.findOne({
      _id: req.params.id,
      createdBy: req.userId
    });

    if (!template) {
      return res.status(404).json({ message: 'Template not found' });
    }

    // Check if new name conflicts with existing template
    if (name && name !== template.name) {
      const existingTemplate = await EmailTemplate.findOne({
        name,
        createdBy: req.userId,
        _id: { $ne: req.params.id }
      });

      if (existingTemplate) {
        return res.status(400).json({ 
          message: 'Template with this name already exists' 
        });
      }
    }

    // Extract variables from updated body
    const bodyToAnalyze = body || template.body;
    const variableMatches = bodyToAnalyze.match(/\{\{([^}]+)\}\}/g);
    const variables = variableMatches ? 
      [...new Set(variableMatches.map(match => match.slice(2, -2).trim()))]
        .map(name => ({ name, description: `Dynamic ${name} value` })) : [];

    // Update fields
    template.name = name || template.name;
    template.subject = subject || template.subject;
    template.body = body || template.body;
    template.category = category || template.category;
    template.isActive = isActive !== undefined ? isActive : template.isActive;
    template.variables = variables;

    const updatedTemplate = await template.save();
    res.status(200).json(updatedTemplate);
  } catch (error) {
    console.error('Error updating template:', error);
    res.status(500).json({ message: 'Failed to update template', error: error.message });
  }
};

// Delete template
const deleteTemplate = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: 'User authentication required' });
    }

    const template = await EmailTemplate.findOneAndDelete({
      _id: req.params.id,
      createdBy: req.userId
    });

    if (!template) {
      return res.status(404).json({ message: 'Template not found' });
    }

    res.status(200).json({ message: 'Template deleted successfully' });
  } catch (error) {
    console.error('Error deleting template:', error);
    res.status(500).json({ message: 'Failed to delete template', error: error.message });
  }
};

// Search templates
const searchTemplates = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: 'User authentication required' });
    }

    const { q, category } = req.query;
    let query = { createdBy: req.userId };

    if (category && category !== 'all') {
      query.category = category;
    }

    if (q) {
      query.$text = { $search: q };
    }

    const templates = await EmailTemplate.find(query)
      .sort({ createdAt: -1 });

    res.status(200).json(templates);
  } catch (error) {
    console.error('Error searching templates:', error);
    res.status(500).json({ message: 'Failed to search templates', error: error.message });
  }
};

// Get template categories
const getCategories = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: 'User authentication required' });
    }

    const categories = await EmailTemplate.distinct('category', {
      createdBy: req.userId
    });

    const defaultCategories = ['General', 'Welcome', 'Follow-up', 'Proposal', 'Thank You', 'Reminder'];
    const allCategories = [...new Set([...defaultCategories, ...categories])];

    res.status(200).json(allCategories);
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ message: 'Failed to fetch categories', error: error.message });
  }
};

// Duplicate template
const duplicateTemplate = async (req, res) => {
  try {
    if (!req.userId) {
      return res.status(401).json({ message: 'User authentication required' });
    }

    const originalTemplate = await EmailTemplate.findOne({
      _id: req.params.id,
      createdBy: req.userId
    });

    if (!originalTemplate) {
      return res.status(404).json({ message: 'Template not found' });
    }

    const duplicatedTemplate = new EmailTemplate({
      name: `${originalTemplate.name} (Copy)`,
      subject: originalTemplate.subject,
      body: originalTemplate.body,
      category: originalTemplate.category,
      isActive: originalTemplate.isActive,
      variables: originalTemplate.variables,
      createdBy: req.userId
    });

    const savedTemplate = await duplicatedTemplate.save();
    res.status(201).json(savedTemplate);
  } catch (error) {
    console.error('Error duplicating template:', error);
    res.status(500).json({ message: 'Failed to duplicate template', error: error.message });
  }
};

module.exports = {
  getAllTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  searchTemplates,
  getCategories,
  duplicateTemplate
};