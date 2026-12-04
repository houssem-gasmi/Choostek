import * as bcrypt from "bcrypt";
import { Request, Response } from "express";
import { ResponseResult, ResponseWithToken } from "../../../types/types.js";
import { ChoosTekUser } from "../../../models/ChoosTekUser.js";
import { sendMail } from "../../../services/mailingService.js";
import { logger } from "../../../config/loggerSetup.js";
import validator from "validator";
import jwt from "jsonwebtoken";  // Import jsonwebtoken to create a token

// Validate the registration form, persist a hashed-password customer, then start a session.
export const registerChoosTekUserController = async (
  req: Request,
  res: Response<ResponseResult<ResponseWithToken>> 
) => {
  try {
    const { firstName, lastName, email, password, confirmPassword, phoneNumber, country } = req.body;

    if (![firstName, lastName, email, password, confirmPassword, phoneNumber, country]
      .every((value) => typeof value === "string" && value.trim().length > 0)) {
      return res.status(400).json({
        message: "Please complete all required fields",
        status: 400,
        success: false,
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
        status: 400,
        success: false,
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
        status: 400,
        success: false,
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!validator.isEmail(normalizedEmail)) {
      return res.status(400).json({
        message: "Invalid email format",
        status: 400,
        success: false,
      });
    }

    // Check if user exists
    const userExists = await ChoosTekUser.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({
        message: "User with this email already exists",
        status: 400,
        success: false,
      });
    }

    // Store only the bcrypt hash; the submitted password is never persisted as-is.
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user (default role is "Customer")
    const newUser = await ChoosTekUser.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "Customer", // Default role as "Customer"
      phoneNumber: phoneNumber.trim(),
      country: country.trim(),
    });

    logger.info("New user created successfully");

    // Send welcome email
    try {
      await sendMail("Welcome to ChoosTek", `${newUser.firstName} Welcome to ChoosTek PC Builder`, newUser.email);
      logger.info("Welcome mail sent successfully");
    } catch (emailError) {
      logger.error("Failed to send welcome email", emailError);
    }

    // Create JWT token
    const token = jwt.sign(
      {
        id: newUser._id,
        email: newUser.email,
        role: newUser.role,
      },
      process.env.JWT_SECRET as string, 
      { expiresIn: "1d" } 
    );
    res.cookie("token", token, {
      path: "/",
      httpOnly: true,
      maxAge: 1000 * 86400,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    });
    logger.info("JWT token generated for new user");

    // Return user data with token
    res.status(200).json({
      message: "User registered successfully",
      status: 200,
      success: true,
      data: {
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        email: newUser.email,
        phoneNumber: newUser.phoneNumber,
        role: newUser.role,
        isEnabled: newUser.isEnabled,
        isArchived: newUser.isArchived,
        country: newUser.country,
        token, // Send the generated token back to the user
      },
    });
  } catch (error: unknown) {
    // Check if the error is an instance of Error
    if (error instanceof Error) {
      logger.error("Error during registration:", error.message, { error });
    } else {
      logger.error("Unknown error during registration", { error });
    }

    // Respond with a generic error message
    res.status(500).json({
      message: "An error occurred while processing your request. Please try again later.",
      status: 500,
      success: false,
    });
  }
};
