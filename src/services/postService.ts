import { Types } from "mongoose";
import type { QueryFilter } from "mongoose";
import { PostModel } from "../models/Post.js";
import type { PostDatas } from "../models/Post.js";
import { UserModel } from "../models/User.js";

import {
  HttpError,
  checkId,
  escapeRegex,
  getPagination,
} from "../utils/serviceHelpres.js";
import type { PaginationQuery } from "../utils/serviceHelpres.js";

export interface PostQuery extends PaginationQuery {
  status?: "draft" | "published";
  author?: string;
  tag?: string;
  category?: string;
  search?: string;
  sort?: "publishedAt" | "views" | "title";
  order?: "asc" | "desc";
}

export interface CreatePostInput {
  title: string;
  content: string;
  author: string;
  status?: "draft" | "published";
  tags?: string[];
  categories?: string[];
}

export interface UpdatePostInput {
  title?: string;
  content?: string;
  status?: "draft" | "published";
  tags?: string[];
  categories?: string[];
}

export async function getPosts(query: PostQuery = {}) {
  const filter: QueryFilter<PostDatas> = {};

  if (query.status) {
    filter.status = query.status;
  }
  if (query.author) {
    checkId(query.author);
    filter.author = new Types.ObjectId(query.author);
  }
  if (query.tag) {
    filter.tags = { $in: [query.tag] };
  }
  if (query.category) {
    filter.categories = { $in: [query.category] };
  }
  if (query.search?.trim()) {
    const search = escapeRegex(query.search.trim());

    filter.$or = [
      { title: { $regex: search, $options: "i" } },
      { content: { $regex: search, $options: "i" } },
    ];
  }

  const { page, limit, skip } = getPagination(query);

  const allowedSorts = ["publishedAt", "views", "title"];
  const sortBy =
    query.sort && allowedSorts.includes(query.sort)
      ? query.sort
      : "publishedAt";

  const direction = query.order === "asc" ? 1 : -1;

  const posts = await PostModel.find(filter)
    .populate("author", "username profile")
    .sort({ [sortBy]: direction })
    .skip(skip)
    .limit(limit);

  const total = await PostModel.countDocuments(filter);

  return {
    posts,
    meta: { page, limit, total },
  };
}

export async function getPostById(id: string) {
  checkId(id);

  return PostModel.findByIdAndUpdate(
    id,
    { $inc: { views: 1 } },
    { returnDocument: "after" },
  )
    .populate("author", "username profile")
    .populate("comments.author", "username");
}

export async function createPost(input: CreatePostInput) {
  checkId(input.author);

  const author = await UserModel.exists({
    _id: input.author,
  });

  if (!author) {
    throw new HttpError(404, "Author not found");
  }

  return PostModel.create({
    title: input.title,
    content: input.content,
    author: new Types.ObjectId(input.author),
    status: input.status ?? "draft",
    tags: input.tags ?? [],
    categories: input.categories ?? [],
  });
}

export async function updatePost(
  id: string,
  authorId: string,
  input: UpdatePostInput,
) {
  checkId(id);
  checkId(authorId);

  const post = await PostModel.findById(id);

  if (!post) {
    throw new HttpError(404, "Post not found");
  }

  if (!post.author.equals(authorId)) {
    throw new HttpError(403, "Only author can update post");
  }

  if (input.title !== undefined) {
    post.title = input.title;
  }
  if (input.content !== undefined) {
    post.content = input.content;
  }
  if (input.status !== undefined) {
    post.status = input.status;
  }
  if (input.tags !== undefined) {
    post.tags = input.tags;
  }
  if (input.categories !== undefined) {
    post.categories = input.categories;
  }

  await post.save();

  return post;
}

export async function deletePost(id: string, authorId: string) {
  checkId(id);
  checkId(authorId);

  const post = await PostModel.findById(id);

  if (!post) {
    throw new HttpError(404, "Post not found");
  }

  if (!post.author.equals(authorId)) {
    throw new HttpError(403, "Only author can delete post");
  }

  await PostModel.findByIdAndDelete(id);

  return true;
}

export async function addComment(
  postId: string,
  authorId: string,
  text: string,
) {
  checkId(postId);
  checkId(authorId);

  const post = await PostModel.findById(postId);

  if (!post) {
    throw new HttpError(404, "Post not found");
  }

  const author = await UserModel.exists({
    _id: authorId,
  });

  if (!author) {
    throw new HttpError(404, "User not found");
  }

  post.addComment(new Types.ObjectId(authorId), text);

  await post.save();

  return post;
}

export async function toggleLike(postId: string, userId: string) {
  checkId(postId);
  checkId(userId);

  const post = await PostModel.findById(postId);

  if (!post) {
    throw new HttpError(404, "Post not found");
  }

  const user = await UserModel.exists({
    _id: userId,
  });

  if (!user) {
    throw new HttpError(404, "User not found");
  }

  post.toggleLike(new Types.ObjectId(userId));

  await post.save();

  return post;
}

export async function getPostsByAuthor(authorId: string) {
  checkId(authorId);

  return PostModel.find({
    author: new Types.ObjectId(authorId),
  }).sort({ publishedAt: -1 });
}

export async function searchPosts(search: string, query: PaginationQuery = {}) {
  return getPosts({
    ...query,
    search,
    status: "published",
  });
}

export async function getTrendingPosts() {
  return PostModel.find({ status: "published" })
    .sort({ views: -1 })
    .limit(10)
    .populate("author", "username profile");
}
