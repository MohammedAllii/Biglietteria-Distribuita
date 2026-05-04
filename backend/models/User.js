const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  username: String,
  email: String,
  password: String,
  role: {
    type: String,
    enum: ["cliente", "proprietario"],
    default: "cliente"
  }
});

// ✅ FIX ICI
module.exports = mongoose.models.User || mongoose.model("User", userSchema);