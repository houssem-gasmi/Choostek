import mongoose from "mongoose";

// Store reset tokens so the password-reset flow can validate and consume emailed links.
const ResetPasswordTokenSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true,
  },

  email: {
    type: String,
    required: true,
  },
});

export const ResetPasswordToken = mongoose.model("Link", ResetPasswordTokenSchema);
