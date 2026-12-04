import mongoose from "mongoose";

// Persist one-time account-link tokens with their destination email and timestamps.
const RegisterTokenSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      unique: true,
    },
    email: {
      type: String,
      required: true,
    },
  },
  { timestamps: true } // Enable timestamps to automatically add `createdAt` and `updatedAt`
);

export const RegisterToken = mongoose.model("Register-link", RegisterTokenSchema);
