import { Schema, model } from "mongoose";
import bcrypt from "bcrypt";

const userSchema = new Schema(
  {
    username: {
      type: String,
      required: true,
      minLength: 5,
      maxLength: 20,
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email address"],
    },
    password: {
      type: String,
      required: true,
      minlength: 8,
      select: false,
    },
    profile: {
      firstName: {
        type: String,
        required: true,
        trim: true,
        minLength: 2,
        maxLength: 20,
      },
      lastName: {
        type: String,
        required: true,
        trim: true,
        minLength: 2,
        maxLength: 20,
      },
      bio: {
        type: String,
      },
    },
    followers: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    following: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    virtuals: {
      fullName: {
        get() {
          return `${this.profile?.firstName ?? ""} ${this.profile?.lastName ?? ""}`.trim();
        },
      },
      followersCount: {
        get() {
          return this.followers?.length ?? 0;
        },
      },
      followingCount: {
        get() {
          return this.following?.length ?? 0;
        },
      },
    },
    toJSON: { virtuals: true },
  },
);


userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});
export const UserModel = model("User", userSchema);
