import mongoose from "mongoose";

const skillSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    level: {
      type: String,
      enum: ["beginner", "intermediate", "advanced", "expert"],
      default: "beginner",
    },
    is_teaching: { type: Boolean, default: false },
    is_learning: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Skill = mongoose.model("Skill", skillSchema);
