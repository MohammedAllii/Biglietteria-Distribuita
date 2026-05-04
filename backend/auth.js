const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("./models/User");

const JWT_SECRET = "secret-key";

// 🔐 TOKEN
function generateToken(user) {
  return jwt.sign(
    {
      userId: user._id,
      username: user.username,
      role: user.role   // ✅ IMPORTANT
    },
    JWT_SECRET,
    { expiresIn: "24h" }
  );
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

// 🔐 AUTH MIDDLEWARE
function authenticate(req, res, next) {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) return res.status(401).json({ message: "No token" });

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
}

// ✅ ROLE MIDDLEWARE (IMPORTANT)
function authorizeRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({
        message: "Access denied: insufficient permissions"
      });
    }
    next();
  };
}

// ---------------- REGISTER
async function register(req, res) {
  try {
    const { username, email, password, role } = req.body;

    const exist = await User.findOne({ username });
    if (exist) return res.status(400).json({ message: "User exists" });

    const hashed = await bcrypt.hash(password, 10);

    const user = await User.create({
      username,
      email,
      password: hashed,
      role: role || "cliente" // default
    });

    const token = generateToken(user);

    res.json({ token, user });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
}

// ---------------- LOGIN
async function login(req, res) {
  try {
    const { username, password } = req.body;

    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ message: "Invalid" });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ message: "Invalid" });

    const token = generateToken(user);

    res.json({ token, user });
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
}

module.exports = {
  authenticate,
  authorizeRole, // ✅ EXPORT !!!
  register,
  login,
  verifyToken
};