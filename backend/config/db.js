const mongoose = require("mongoose");

const connectDB = async () => {
  let retries = 5;

  while (retries) {
    try {
      await mongoose.connect(process.env.MONGO_URL);
      console.log("✅ MongoDB connecté");
      break;
    } catch (err) {
      console.log("⏳ Mongo pas prêt, retry...");
      retries--;

      await new Promise(res => setTimeout(res, 3000));
    }
  }

  if (!retries) {
    console.error("❌ Impossible de se connecter à MongoDB");
    process.exit(1);
  }
};

module.exports = connectDB;