import { Request, Response } from "express";
import { ResponseResult } from "../../../types/types.js";
import { ChoosTekUser, ChoosTekUserType } from "../../../models/ChoosTekUser.js";

// Return the current account's safe profile fields after checking its status.
export const getLoggedInUserController = async (
  req: Request,
  res: Response<ResponseResult<Omit<ChoosTekUserType, "password">>>
) => {
  try {
    const userId = req.user.id;
    console.log(userId);
    const userInfo = await ChoosTekUser.findOne({ _id: userId });

    if (!userInfo) {
      return res.status(404).json({
        message: "User not found",
        success: false,
        status: 404,
      });
    }

    if (userInfo.isArchived === true) {
      return res.status(401).json({
        message: "User is not Active!",
        success: false,
        status: 401,
      });
    }

    if (userInfo.isEnabled === false) {
      return res.status(401).json({
        message: "User is not Active",
        success: false,
        status: 401,
      });
    }
    res.status(200).json({
      message: "User found successfully",
      status: 200,
      success: true,
      data: {
        firstName: userInfo.firstName,
        lastName: userInfo.lastName,
        email: userInfo.email,
        phoneNumber: userInfo.phoneNumber,
        role: userInfo.role,
        country: userInfo.country,
        pcUsage: userInfo.pcUsage ?? "",
        pcPriorities: userInfo.pcPriorities ?? "",
        pcBudget: userInfo.pcBudget ?? null,
        isEnabled: userInfo.isEnabled ?? true,
        isArchived: userInfo.isArchived ?? false,
      },
    });
  } catch (e) {
    return res.status(500).json({
      success: false,
      message: "Error occurred while handling the request, please try again later.",
      status: 500,
    });
  }
};
