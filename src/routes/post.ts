
import { Router } from "express";
import {
  getPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  addComment,
  toggleLike,
  getPostsByAuthor,
  searchPosts,
  getTrendingPosts,
} from "../services/postService.js";
import { HttpError } from "../utils/serviceHelpres.js";

const router = Router();

const getString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

router.get("/", async (req, res) => {
  const status = getString(req.query.status);
  const sort = getString(req.query.sort);
  const order = getString(req.query.order);

  const result = await getPosts({
    page: getString(req.query.page),
    limit: getString(req.query.limit),
    author: getString(req.query.author),
    tag: getString(req.query.tag),
    category: getString(req.query.category),
    search: getString(req.query.search),
    status:
      status === "draft" || status === "published"
        ? status
        : undefined,
    sort:
      sort === "title" ||
      sort === "views" ||
      sort === "publishedAt"
        ? sort
        : undefined,
    order:
      order === "asc" || order === "desc"
        ? order
        : undefined,
  });

  res.status(200).json({
    success: true,
    data: result.posts,
    meta: result.meta,
  });
});

router.get("/search", async (req, res) => {
  const result = await searchPosts(getString(req.query.q) ?? "", {
    page: getString(req.query.page),
    limit: getString(req.query.limit),
  });

  res.status(200).json({
    success: true,
    data: result.posts,
    meta: result.meta,
  });
});

router.get("/trending", async (_req, res) => {
  const posts = await getTrendingPosts();
  res.status(200).json({ success: true, data: posts });
});

router.get("/author/:authorId", async (req, res) => {
  const posts = await getPostsByAuthor(req.params.authorId);
  res.status(200).json({ success: true, data: posts });
});

router.get("/:id", async (req, res) => {
  const post = await getPostById(req.params.id);
  if (!post) throw new HttpError(404, "Post not found");

  res.status(200).json({ success: true, data: post });
});

router.post("/", async (req, res) => {
  const post = await createPost(req.body ?? {});
  res.status(201).json({ success: true, data: post });
});

router.patch("/:id", async (req, res) => {
  const post = await updatePost(
    req.params.id,
    req.body?.authorId,
    req.body ?? {},
  );

  res.status(200).json({ success: true, data: post });
});

router.delete("/:id", async (req, res) => {
  await deletePost(req.params.id, req.body?.authorId);
  res.status(204).send();
});

router.post("/:id/comments", async (req, res) => {
  const post = await addComment(
    req.params.id,
    req.body?.authorId,
    req.body?.text,
  );

  res.status(201).json({ success: true, data: post });
});

router.post("/:id/like", async (req, res) => {
  const post = await toggleLike(req.params.id, req.body?.userId);
  res.status(200).json({ success: true, data: post });
});

export default router;
