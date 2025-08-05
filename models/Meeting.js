const mongoose = require('mongoose');

const meetingSchema = new mongoose.Schema({
  title: { type: String, required: true },
  type: { type: String, required: true },
  from: { type: Date, required: true },
  to: { type: Date, required: true },
  contact: { type: String, required: true },
  host: { type: String, required: true },
  status: { type: String, required: true },
  meetLink: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Meeting', meetingSchema);
