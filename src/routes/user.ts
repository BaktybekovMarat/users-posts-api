import { Router } from "express";
import {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  searchUsers,
  followUser,
  unfollowUser,
  getUserFollowers,
  getUserFollowing,
} from "../services/userService.js";
import { HttpError } from "../utils/serviceHelpres.js";

const router = Router();

const getString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

router.get("/", async (req, res) => {
  const result = await getUsers({
    page: getString(req.query.page),
    limit: getString(req.query.limit),
  });

  res.status(200).json({
    success: true,
    data: result.users,
    meta: result.meta,
  });
});

router.get("/search", async (req, res) => {
  const users = await searchUsers(getString(req.query.q) ?? "");
  res.status(200).json({ success: true, data: users });
});

router.get("/:id", async (req, res) => {
  const user = await getUserById(req.params.id);
  if (!user) throw new HttpError(404, "User not found");

  res.status(200).json({ success: true, data: user });
});

router.post("/", async (req, res) => {
  const user = await createUser(req.body ?? {});
  res.status(201).json({ success: true, data: user });
});

router.patch("/:id", async (req, res) => {
  const user = await updateUser(req.params.id, req.body ?? {});
  if (!user) throw new HttpError(404, "User not found");

  res.status(200).json({ success: true, data: user });
});

router.post("/:id/follow", async (req, res) => {
  const user = await followUser(req.params.id, req.body?.userId);
  res.status(200).json({ success: true, data: user });
});

router.delete("/:id/follow", async (req, res) => {
  const user = await unfollowUser(req.params.id, req.body?.userId);
  res.status(200).json({ success: true, data: user });
});

router.get("/:id/followers", async (req, res) => {
  const followers = await getUserFollowers(req.params.id);
  if (followers === null) throw new HttpError(404, "User not found");

  res.status(200).json({ success: true, data: followers });
});

router.get("/:id/following", async (req, res) => {
  const following = await getUserFollowing(req.params.id);
  if (following === null) throw new HttpError(404, "User not found");

  res.status(200).json({ success: true, data: following });
});

export default router;
