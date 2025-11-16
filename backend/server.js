const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB Connection
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/face-training";
mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ["patient", "admin"], default: "patient" },
  createdAt: { type: Date, default: Date.now },
});

// Session Schema
const sessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  username: { type: String, required: true },
  sessionDate: { type: Date, default: Date.now },
  sessionDuration: { type: Number, default: 0 }, // seconds
  mouthOpens: { type: Number, default: 0 },
  bestStreak: { type: Number, default: 0 },
  leftTurns: { type: Number, default: 0 },
  rightTurns: { type: Number, default: 0 },
  centerTime: { type: Number, default: 0 },
  calibration: {
    calibratedMax: { type: Number, default: null },
    requiredFraction: { type: Number, default: 0.85 },
  },
});

const User = mongoose.model("User", userSchema);
const Session = mongoose.model("Session", sessionSchema);

// Create default admin user on startup
async function createDefaultAdmin() {
  try {
    const adminExists = await User.findOne({ username: "Testink" });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash("linking", 10);
      await User.create({
        username: "Testink",
        password: hashedPassword,
        role: "admin",
      });
      console.log("✅ Default admin created (Testink/linking)");
    }
  } catch (error) {
    console.error("Error creating admin:", error);
  }
}
createDefaultAdmin();

// JWT Secret
const JWT_SECRET =
  process.env.JWT_SECRET || "your-secret-key-change-in-production";

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const token = req.headers["authorization"]?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Access denied" });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: "Invalid token" });
    req.user = user;
    next();
  });
};

// Routes

// Register
app.post("/api/auth/register", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: "Username and password required" });
    }

    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ error: "Username already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      username,
      password: hashedPassword,
      role: "patient",
    });

    const token = jwt.sign(
      { id: user._id, username: user.username, role: user.role },
      JWT_SECRET
    );
    res.json({ token, username: user.username, role: user.role });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user._id, username: user.username, role: user.role },
      JWT_SECRET
    );
    res.json({ token, username: user.username, role: user.role });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Save Session Data
app.post("/api/sessions", authenticateToken, async (req, res) => {
  try {
    const sessionData = {
      userId: req.user.id,
      username: req.user.username,
      ...req.body,
    };

    const session = await Session.create(sessionData);
    res.json({ success: true, sessionId: session._id });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get User's Sessions
app.get("/api/sessions", authenticateToken, async (req, res) => {
  try {
    const sessions = await Session.find({ userId: req.user.id }).sort({
      sessionDate: -1,
    });
    res.json(sessions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get User's Statistics
app.get("/api/stats", authenticateToken, async (req, res) => {
  try {
    const sessions = await Session.find({ userId: req.user.id });

    const stats = {
      totalSessions: sessions.length,
      totalMouthOpens: sessions.reduce((sum, s) => sum + s.mouthOpens, 0),
      bestStreak: Math.max(...sessions.map((s) => s.bestStreak), 0),
      totalLeftTurns: sessions.reduce((sum, s) => sum + s.leftTurns, 0),
      totalRightTurns: sessions.reduce((sum, s) => sum + s.rightTurns, 0),
      totalCenterTime: sessions.reduce((sum, s) => sum + s.centerTime, 0),
      lastSession: sessions.length > 0 ? sessions[0].sessionDate : null,
    };

    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Get All Patients
app.get("/api/admin/patients", authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }

    const patients = await User.find({ role: "patient" }).select("-password");
    res.json(patients);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Get All Sessions
app.get("/api/admin/sessions", authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ error: "Admin access required" });
    }

    const sessions = await Session.find()
      .populate("userId", "username")
      .sort({ sessionDate: -1 })
      .limit(100);

    res.json(sessions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin: Get Patient Sessions
app.get(
  "/api/admin/patients/:username/sessions",
  authenticateToken,
  async (req, res) => {
    try {
      if (req.user.role !== "admin") {
        return res.status(403).json({ error: "Admin access required" });
      }

      const sessions = await Session.find({
        username: req.params.username,
      }).sort({ sessionDate: -1 });

      res.json(sessions);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", message: "Server is running" });
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
