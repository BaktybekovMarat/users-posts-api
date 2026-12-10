import { Schema, model } from "mongoose";
import type { Model, Types } from "mongoose";
export interface PostDatas {
  title: string;
  content: string;
  author: Types.ObjectId;
  likes: Types.ObjectId[];
  comments: {
    text: string;
    author: Types.ObjectId;
  }[];
  excerpt?: string | null;
  status: "draft" | "published";
  publishedAt: Date | null;
  tags: string[];
  categories: string[];
  views: number;
}
interface PostStatics {
  findByAuthor: (authorId: Types.ObjectId) => Promise<PostDatas[]>;
  findPopular: () => Promise<PostDatas[]>;
}
interface PostMethods {
  generateExcerpt: () => string;
  addComment: (authorId: Types.ObjectId, text: string) => void;
  toggleLike: (userId: Types.ObjectId) => void;
}
interface PostVirtuals {
  likesCount: number;
  commentsCount: number;
  readingTime: number;
}
type PostModelType = Model<PostDatas, {}, PostMethods, PostVirtuals> &
  PostStatics;

const postSchema = new Schema<
  PostDatas,
  PostModelType,
  PostMethods,
  {},
  PostVirtuals,
  PostStatics
>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 20,
    },
    content: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    likes: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    comments: [
      {
        text: {
          type: String,
          required: true,
          trim: true,
        },
        author: {
          type: Schema.Types.ObjectId,
          required: true,
          ref: "User",
        },
      },
    ],
    excerpt: String,
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    tags: {
      type: [String],
      default: [],
    },

    categories: {
      type: [String],
      default: [],
    },

    views: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    statics: {
      findByAuthor(authorId) {
        return this.find({ author: authorId });
      },
      findPopular() {
        return this.find({ status: "published" }).sort({ views: -1 }).limit(10);
      },
    },
    methods: {
      generateExcerpt(): string {
        return this.content.slice(0, 150);
      },
      addComment(author, text) {
        this.comments.push({ author, text });
      },
      toggleLike(userId) {
        const isLiked = this.likes.some((id) => id.equals(userId));
        if (isLiked) {
          this.likes = this.likes.filter((id) => !id.equals(userId));
        } else {
          this.likes.push(userId);
        }
      },
    },
    virtuals: {
      likesCount: {
        get(): number {
          return this.likes.length;
        },
      },
      commentsCount: {
        get(): number {
          return this.comments.length;
        },
      },
      readingTime: {
        get(): number {
          const content = this.content.trim();

          if (!content) return 0;

          const words = content.split(/\s+/);

          return Math.ceil(words.length / 200);
        },
      },
    },
    toJSON: { virtuals: true },
  },
);

postSchema.pre("save", function () {
  if (this.isModified("content")) {
    this.excerpt = this.generateExcerpt();
  }
  if (this.status === "published" && this.publishedAt === null) {
    this.publishedAt = new Date();
  }
});

postSchema.index({ author: 1 });

postSchema.index({
  status: 1,
  publishedAt: -1,
});

export const PostModel = model<PostDatas, PostModelType>("Post", postSchema);
