const mongoose = require("mongoose");

const EventSchema = new mongoose.Schema({
  name: String,
  description: String,
  start: Number,
  end: Number,
  totalSeats: Number,

  seats: {
    type: Object,
    default: {}
  },

  tickets: {
    type: Object,
    default: {}
  },

  blockchain: {
    type: Array,
    default: []
  },

  createdBy: String,
  createdAt: {
    type: Number,
    default: Date.now
  }
});

// ✅ FIX ICI
module.exports = mongoose.models.Event || mongoose.model("Event", EventSchema);