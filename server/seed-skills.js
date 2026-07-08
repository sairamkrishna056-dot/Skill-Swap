import "dotenv/config";
import mongoose from "mongoose";
import { connectDatabase } from "./db.js";
import { User } from "./models/User.js";
import { Skill } from "./models/Skill.js";

const skillSeeds = [
  {
    email: "test79662961@example.com",
    name: "JavaScript Programming",
    category: "Programming",
    level: "advanced",
    is_teaching: true,
    is_learning: false,
  },
  {
    email: "test79662961@example.com",
    name: "TypeScript Fundamentals",
    category: "Programming",
    level: "intermediate",
    is_teaching: true,
    is_learning: true,
  },
  {
    email: "test2124677375@example.com",
    name: "Graphic Design",
    category: "Design",
    level: "intermediate",
    is_teaching: true,
    is_learning: false,
  },
  {
    email: "test2124677375@example.com",
    name: "Figma Prototyping",
    category: "Design",
    level: "advanced",
    is_teaching: true,
    is_learning: true,
  },
  {
    email: "teacher1132746944@example.com",
    name: "Spanish Conversation",
    category: "Languages",
    level: "expert",
    is_teaching: true,
    is_learning: false,
  },
  {
    email: "teacher1132746944@example.com",
    name: "English Grammar",
    category: "Languages",
    level: "intermediate",
    is_teaching: true,
    is_learning: true,
  },
  {
    email: "learner331612123@example.com",
    name: "Guitar Basics",
    category: "Music",
    level: "beginner",
    is_teaching: true,
    is_learning: true,
  },
  {
    email: "teacher1053304770@example.com",
    name: "Digital Marketing",
    category: "Business",
    level: "advanced",
    is_teaching: true,
    is_learning: false,
  },
  {
    email: "teacher1053304770@example.com",
    name: "Content Writing",
    category: "Writing",
    level: "intermediate",
    is_teaching: true,
    is_learning: true,
  },
  {
    email: "learner1577687343@example.com",
    name: "Photography",
    category: "Photography",
    level: "beginner",
    is_teaching: true,
    is_learning: false,
  },
  {
    email: "learner1577687343@example.com",
    name: "Photo Editing",
    category: "Photography",
    level: "intermediate",
    is_teaching: true,
    is_learning: true,
  },
  {
    email: "manojkolla7@gmail.com",
    name: "Python Programming",
    category: "Programming",
    level: "expert",
    is_teaching: true,
    is_learning: false,
  },
  {
    email: "manojkolla7@gmail.com",
    name: "Data Analysis",
    category: "Programming",
    level: "advanced",
    is_teaching: true,
    is_learning: true,
  },
  {
    email: "manojkolla7@gmail.com",
    name: "South Indian Cooking",
    category: "Cooking",
    level: "intermediate",
    is_teaching: true,
    is_learning: true,
  },
];

async function seedSkills() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required");
  }

  await connectDatabase(process.env.MONGO_URI);

  let inserted = 0;
  let updated = 0;
  const missingUsers = new Set();

  for (const seed of skillSeeds) {
    const user = await User.findOne({ email: seed.email.toLowerCase() });
    if (!user) {
      missingUsers.add(seed.email.toLowerCase());
      continue;
    }

    const result = await Skill.updateOne(
      { user_id: user._id, name: seed.name },
      {
        $set: {
          user_id: user._id,
          name: seed.name,
          category: seed.category,
          level: seed.level,
          is_teaching: seed.is_teaching,
          is_learning: seed.is_learning,
        },
      },
      { upsert: true }
    );

    if (result.upsertedCount > 0) {
      inserted += 1;
    } else if (result.modifiedCount > 0) {
      updated += 1;
    }
  }

  const skillCount = await Skill.countDocuments();

  console.log(
    JSON.stringify(
      {
        inserted,
        updated,
        totalSkills: skillCount,
        missingUsers: Array.from(missingUsers),
      },
      null,
      2
    )
  );

  await mongoose.disconnect();
}

seedSkills().catch(async (error) => {
  console.error("Failed to seed skills", error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});