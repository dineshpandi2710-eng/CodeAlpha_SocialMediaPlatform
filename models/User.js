const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [60, 'Full name cannot exceed 60 characters'],
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      lowercase: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [30, 'Username cannot exceed 30 characters'],
      match: [
        /^[a-z0-9._]+$/,
        'Username may only contain lowercase letters, numbers, dots, and underscores',
      ],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    avatar: {
      type: String,
      default: '',
      trim: true,
    },
    bio: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Bio cannot exceed 200 characters'],
    },
    location: {
      type: String,
      default: '',
      trim: true,
      maxlength: [60, 'Location cannot exceed 60 characters'],
    },
    website: {
      type: String,
      default: '',
      trim: true,
      maxlength: [120, 'Website URL cannot exceed 120 characters'],
    },
    followers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    following: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      virtuals: true,
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.index({ fullName: 1 });
userSchema.index({ createdAt: -1 });

// Hash password before saving if it was modified
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    return next();
  } catch (err) {
    return next(err);
  }
});

// Compare plain-text password against stored hash
userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Return safe public profile object
userSchema.methods.toPublicProfile = function toPublicProfile(currentUserId = null) {
  const followersList = Array.isArray(this.followers) ? this.followers : [];
  const followingList = Array.isArray(this.following) ? this.following : [];
  const currentIdStr = currentUserId ? String(currentUserId) : null;

  return {
    _id: this._id,
    id: this._id,
    fullName: this.fullName,
    username: this.username,
    avatar: this.avatar,
    bio: this.bio,
    location: this.location,
    website: this.website,
    isVerified: this.isVerified,
    followersCount: followersList.length,
    followingCount: followingList.length,
    isFollowing: currentIdStr
      ? followersList.some((fid) => String(fid._id || fid) === currentIdStr)
      : false,
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
