import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    teacher_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    learner_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    skill_name: { type: String, required: true },
    scheduled_at: { type: Date, required: true },
    duration_minutes: { type: Number, default: 60 },
    status: {
      type: String,
      enum: ["scheduled", "completed", "cancelled"],
      default: "scheduled",
    },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Session = mongoose.model("Session", sessionSchema);
