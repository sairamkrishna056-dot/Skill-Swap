import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { connectDatabase } from "./db.js";
import { User } from "./models/User.js";
import { Skill } from "./models/Skill.js";
import { Session } from "./models/Session.js";
import { authMiddleware } from "./middleware/auth.js";

const app = express();
const port = process.env.PORT || 4000;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "2mb" }));

function toProfile(userDoc) {
  return {
    id: String(userDoc._id),
    email: userDoc.email,
    full_name: userDoc.full_name,
    location: userDoc.location,
    bio: userDoc.bio || "",
    avatar_url: userDoc.avatar_url || "",
    created_at: userDoc.createdAt?.toISOString(),
    updated_at: userDoc.updatedAt?.toISOString(),
  };
}

function toUser(userDoc) {
  return {
    id: String(userDoc._id),
    email: userDoc.email,
  };
}

function signToken(userDoc) {
  return jwt.sign(
    { id: String(userDoc._id), email: userDoc.email },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/auth/register", async (req, res) => {
  try {
    const { name, email, password, location } = req.body;

    if (!name || !email || !password || !location) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ message: "Email already in use" });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const userDoc = await User.create({
      full_name: name,
      email: email.toLowerCase(),
      password_hash,
      location,
    });

    const token = signToken(userDoc);
    return res.status(201).json({ token, user: toUser(userDoc), profile: toProfile(userDoc) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to register", detail: error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const userDoc = await User.findOne({ email: email.toLowerCase() });
    if (!userDoc) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const matches = await bcrypt.compare(password, userDoc.password_hash);
    if (!matches) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = signToken(userDoc);
    return res.json({ token, user: toUser(userDoc), profile: toProfile(userDoc) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to sign in", detail: error.message });
  }
});

app.get("/api/auth/me", authMiddleware, async (req, res) => {
  try {
    const userDoc = await User.findById(req.user.id);
    if (!userDoc) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ user: toUser(userDoc), profile: toProfile(userDoc) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch user", detail: error.message });
  }
});

app.get("/api/badges/me", authMiddleware, async (req, res) => {
  try {
    const [
      skillCount,
      teachingSkillCount,
      learningSkillCount,
      distinctCategories,
      teacherSessionCount,
      learnerSessionCount,
      completedSessionCount,
    ] = await Promise.all([
      Skill.countDocuments({ user_id: req.user.id }),
      Skill.countDocuments({ user_id: req.user.id, is_teaching: true }),
      Skill.countDocuments({ user_id: req.user.id, is_learning: true }),
      Skill.distinct("category", { user_id: req.user.id }),
      Session.countDocuments({ teacher_id: req.user.id }),
      Session.countDocuments({ learner_id: req.user.id }),
      Session.countDocuments({
        $or: [{ teacher_id: req.user.id }, { learner_id: req.user.id }],
        status: "completed",
      }),
    ]);

    const totalSessions = teacherSessionCount + learnerSessionCount;
    const categoryCount = distinctCategories.length;
    const totalPoints =
      skillCount * 100 +
      teachingSkillCount * 150 +
      learningSkillCount * 50 +
      categoryCount * 120 +
      completedSessionCount * 75 +
      totalSessions * 25;

    const progressById = {
      newcomer: skillCount > 0 || totalSessions > 0 ? 100 : 0,
      rising_star: Math.min(100, Math.round((totalPoints / 500) * 100)),
      skilled_learner: Math.min(100, Math.round((totalPoints / 1000) * 100)),
      knowledge_seeker: Math.min(100, Math.round((totalPoints / 2500) * 100)),
      skill_master: Math.min(100, Math.round((totalPoints / 5000) * 100)),
      grandmaster: Math.min(100, Math.round((totalPoints / 10000) * 100)),
      streak_warrior: Math.min(100, Math.round((completedSessionCount / 30) * 100)),
      community_hero: Math.min(100, Math.round((completedSessionCount / 100) * 100)),
      speed_learner: Math.min(100, Math.round((skillCount / 20) * 100)),
      mentor_supreme: Math.min(100, Math.round((completedSessionCount / 200) * 100)),
      innovation_pioneer: Math.min(100, Math.round((skillCount / 5) * 100)),
      wave_rider: Math.min(100, Math.round((totalSessions / 20) * 100)),
      summer_scholar: Math.min(100, Math.round((completedSessionCount / 30) * 100)),
    };

    const earnedBadgeIds = new Set();
    if (skillCount > 0 || totalSessions > 0) earnedBadgeIds.add("newcomer");
    if (totalPoints >= 500) earnedBadgeIds.add("rising_star");
    if (totalPoints >= 1000) earnedBadgeIds.add("skilled_learner");
    if (totalPoints >= 2500) earnedBadgeIds.add("knowledge_seeker");
    if (totalPoints >= 5000) earnedBadgeIds.add("skill_master");
    if (totalPoints >= 10000) earnedBadgeIds.add("grandmaster");
    if (completedSessionCount >= 30) earnedBadgeIds.add("streak_warrior");
    if (completedSessionCount >= 100) earnedBadgeIds.add("community_hero");
    if (skillCount >= 20) earnedBadgeIds.add("speed_learner");
    if (completedSessionCount >= 200) earnedBadgeIds.add("mentor_supreme");
    if (skillCount >= 5) earnedBadgeIds.add("innovation_pioneer");
    if (totalSessions >= 20) earnedBadgeIds.add("wave_rider");
    if (completedSessionCount >= 30) earnedBadgeIds.add("summer_scholar");

    return res.json({
      stats: {
        skillCount,
        teachingSkillCount,
        learningSkillCount,
        categoryCount,
        teacherSessionCount,
        learnerSessionCount,
        completedSessionCount,
        totalSessions,
        totalPoints,
      },
      earnedBadgeIds: Array.from(earnedBadgeIds),
      progressById,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch badge summary", detail: error.message });
  }
});

app.put("/api/profile", authMiddleware, async (req, res) => {
  try {
    const updates = {};
    const allowed = ["full_name", "location", "bio", "avatar_url"];

    for (const key of allowed) {
      if (typeof req.body[key] !== "undefined") {
        updates[key] = req.body[key];
      }
    }

    const userDoc = await User.findByIdAndUpdate(req.user.id, updates, { new: true });
    if (!userDoc) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({ profile: toProfile(userDoc) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update profile", detail: error.message });
  }
});

app.get("/api/skills/public", async (req, res) => {
  try {
    const { excludeUserId } = req.query;
    const where = { is_teaching: true };

    if (excludeUserId) {
      where.user_id = { $ne: excludeUserId };
    }

    const skillDocs = await Skill.find(where).sort({ createdAt: -1 }).populate("user_id", "full_name location bio avatar_url");

    const data = skillDocs
      .filter((s) => s.user_id)
      .map((s) => ({
        id: String(s._id),
        name: s.name,
        category: s.category,
        level: s.level,
        is_teaching: s.is_teaching,
        is_learning: s.is_learning,
        user_id: String(s.user_id._id),
        profiles: {
          id: String(s.user_id._id),
          full_name: s.user_id.full_name,
          location: s.user_id.location,
          bio: s.user_id.bio || "",
          avatar_url: s.user_id.avatar_url || "",
        },
      }));

    return res.json({ skills: data });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch skills", detail: error.message });
  }
});

app.get("/api/skills/me", authMiddleware, async (req, res) => {
  try {
    const skillDocs = await Skill.find({ user_id: req.user.id }).sort({ createdAt: -1 });
    return res.json({ skills: skillDocs.map((s) => ({
      id: String(s._id),
      name: s.name,
      category: s.category,
      level: s.level,
      is_teaching: s.is_teaching,
      is_learning: s.is_learning,
    })) });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch skills", detail: error.message });
  }
});

app.post("/api/skills", authMiddleware, async (req, res) => {
  try {
    const { name, category, level, is_teaching, is_learning } = req.body;
    if (!name || !category) {
      return res.status(400).json({ message: "name and category are required" });
    }

    const skillDoc = await Skill.create({
      user_id: req.user.id,
      name,
      category,
      level,
      is_teaching: !!is_teaching,
      is_learning: !!is_learning,
    });

    return res.status(201).json({ skill: {
      id: String(skillDoc._id),
      name: skillDoc.name,
      category: skillDoc.category,
      level: skillDoc.level,
      is_teaching: skillDoc.is_teaching,
      is_learning: skillDoc.is_learning,
    } });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create skill", detail: error.message });
  }
});

app.delete("/api/skills/:id", authMiddleware, async (req, res) => {
  try {
    const deleted = await Skill.findOneAndDelete({ _id: req.params.id, user_id: req.user.id });
    if (!deleted) {
      return res.status(404).json({ message: "Skill not found" });
    }

    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete skill", detail: error.message });
  }
});

app.post("/api/sessions", authMiddleware, async (req, res) => {
  try {
    const { learner_email, skill_name, scheduled_at, duration_minutes, notes } = req.body;

    if (!learner_email || !skill_name || !scheduled_at) {
      return res.status(400).json({ message: "learner_email, skill_name, and scheduled_at are required" });
    }

    const learner = await User.findOne({ email: String(learner_email).toLowerCase() });
    if (!learner) {
      return res.status(404).json({ message: "Learner not found" });
    }

    const parsedDate = new Date(scheduled_at);
    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({ message: "scheduled_at must be a valid date" });
    }

    const sessionDoc = await Session.create({
      teacher_id: req.user.id,
      learner_id: learner._id,
      skill_name,
      scheduled_at: parsedDate,
      duration_minutes: Number(duration_minutes) || 60,
      notes: notes || "",
    });

    return res.status(201).json({
      session: {
        id: String(sessionDoc._id),
        scheduled_at: sessionDoc.scheduled_at.toISOString(),
        duration_minutes: sessionDoc.duration_minutes,
        status: sessionDoc.status,
        notes: sessionDoc.notes,
        teacher_id: String(sessionDoc.teacher_id),
        learner_id: String(sessionDoc.learner_id),
        skill_name: sessionDoc.skill_name,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to create session", detail: error.message });
  }
});

app.get("/api/sessions/me", authMiddleware, async (req, res) => {
  try {
    const sessionDocs = await Session.find({
      $or: [{ teacher_id: req.user.id }, { learner_id: req.user.id }],
    })
      .sort({ scheduled_at: -1 })
      .populate("teacher_id", "full_name avatar_url")
      .populate("learner_id", "full_name avatar_url");

    const sessions = sessionDocs.map((session) => {
      const isTeacher = String(session.teacher_id?._id) === req.user.id;
      const other = isTeacher ? session.learner_id : session.teacher_id;

      return {
        id: String(session._id),
        scheduled_at: session.scheduled_at.toISOString(),
        duration_minutes: session.duration_minutes,
        status: session.status,
        notes: session.notes,
        teacher_id: String(session.teacher_id?._id),
        learner_id: String(session.learner_id?._id),
        skill_name: session.skill_name,
        other_user_name: other?.full_name || "Unknown User",
        other_user_avatar: other?.avatar_url || "",
        is_teacher: isTeacher,
      };
    });

    return res.json({ sessions });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch sessions", detail: error.message });
  }
});

app.patch("/api/sessions/:id/status", authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    if (!["completed", "cancelled"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const session = await Session.findOneAndUpdate(
      {
        _id: req.params.id,
        $or: [{ teacher_id: req.user.id }, { learner_id: req.user.id }],
      },
      { status },
      { new: true }
    );

    if (!session) {
      return res.status(404).json({ message: "Session not found" });
    }

    return res.json({ ok: true });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update session", detail: error.message });
  }
});

async function start() {
  await connectDatabase(process.env.MONGO_URI);
  app.listen(port, () => {
    console.log(`API server running on http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
