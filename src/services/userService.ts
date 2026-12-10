import { UserModel } from "../models/User.js";
import { Types } from "mongoose";
import {
  HttpError,
  checkId,
  escapeRegex,
  getPagination,
} from "../utils/serviceHelpres.js";
import type { PaginationQuery } from "../utils/serviceHelpres.js";

export interface CreateUserInput {
  username: string;
  email: string;
  password: string;
  profile: {
    firstName: string;
    lastName: string;
    bio?: string;
  };
}

export interface UpdateUserInput {
  username?: string;
  email?: string;
  profile?: {
    firstName?: string;
    lastName?: string;
    bio?: string;
  };
}

export async function getUsers(query: PaginationQuery = {}) {
  const { page, limit, skip } = getPagination(query);

  const users = await UserModel.find()
    .select("-password")
    .sort({ _id: -1 })
    .skip(skip)
    .limit(limit);

  const total = await UserModel.countDocuments();

  return {
    users,
    meta: { page, limit, total },
  };
}

export async function getUserById(id: string) {
  checkId(id);

  return UserModel.findById(id)
    .select("-password")
    .populate("followers", "username profile")
    .populate("following", "username profile");
}

export async function createUser(input: CreateUserInput) {
  const user = await UserModel.create({
    username: input.username,
    email: input.email,
    password: input.password,
    profile: {
      firstName: input.profile?.firstName,
      lastName: input.profile?.lastName,
      bio: input.profile?.bio,
    },
  });

  return UserModel.findById(user._id).select("-password").orFail();
}

export async function updateUser(id: string, input: UpdateUserInput) {
  checkId(id);

  const update: Record<string, string> = {};

  if (input.username !== undefined) {
    update.username = input.username;
  }
  if (input.email !== undefined) {
    update.email = input.email;
  }
  if (input.profile?.firstName !== undefined) {
    update["profile.firstName"] = input.profile.firstName;
  }
  if (input.profile?.lastName !== undefined) {
    update["profile.lastName"] = input.profile.lastName;
  }
  if (input.profile?.bio !== undefined) {
    update["profile.bio"] = input.profile.bio;
  }
  if (Object.keys(update).length === 0) {
    return getUserById(id);
  }

  return UserModel.findByIdAndUpdate(
    id,
    { $set: update },
    {
      returnDocument: "after",
      runValidators: true,
    },
  ).select("-password");
}

export async function followUser(targetId: string, followerId: string) {
  checkId(targetId);
  checkId(followerId);

  if (new Types.ObjectId(targetId).equals(followerId)) {
    throw new HttpError(400, "Cannot follow yourself");
  }

  const target = await UserModel.exists({ _id: targetId });
  const follower = await UserModel.exists({ _id: followerId });

  if (!target || !follower) {
    throw new HttpError(404, "User not found");
  }

  await UserModel.findByIdAndUpdate(followerId, {
    $addToSet: { following: targetId },
  });

  await UserModel.findByIdAndUpdate(targetId, {
    $addToSet: { followers: followerId },
  });

  return getUserById(targetId);
}

export async function unfollowUser(targetId: string, followerId: string) {
  checkId(targetId);
  checkId(followerId);

  const target = await UserModel.exists({ _id: targetId });
  const follower = await UserModel.exists({ _id: followerId });

  if (!target || !follower) {
    throw new HttpError(404, "User not found");
  }

  await UserModel.findByIdAndUpdate(followerId, {
    $pull: { following: targetId },
  });

  await UserModel.findByIdAndUpdate(targetId, {
    $pull: { followers: followerId },
  });

  return getUserById(targetId);
}

export async function getUserFollowers(id: string) {
  checkId(id);

  const user = await UserModel.findById(id)
    .select("-password")
    .populate("followers", "username profile");

  return user?.followers ?? null;
}

export async function getUserFollowing(id: string) {
  checkId(id);

  const user = await UserModel.findById(id)
    .select("-password")
    .populate("following", "username profile");

  return user?.following ?? null;
}

export async function searchUsers(search: string) {
  const text = escapeRegex(search.trim());

  if (!text) {
    return [];
  }

  return UserModel.find({
    $or: [
      { username: { $regex: text, $options: "i" } },
      { "profile.firstName": { $regex: text, $options: "i" } },
      { "profile.lastName": { $regex: text, $options: "i" } },
    ],
  })
    .select("-password")
    .limit(20);
}
