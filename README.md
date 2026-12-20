# PulseLoop — CodeAlpha Social Media Platform

**Project Name:** `CodeAlpha_SocialMediaPlatform`  
A modern, full-stack social media web application inspired by **Instagram**, **Facebook**, and **Threads**, built with **Node.js, Express.js, MongoDB, Mongoose, JWT, bcrypt, Socket.io**, and responsive **HTML / CSS / JavaScript**.

---

## ✨ Features

### Core User Flows
- **Authentication & Security** — Register, login (via email or username), logout, secure `bcryptjs` password hashing, JWT authentication, and protected frontend & API routes.
- **Home Feed** — Explore **All** posts or **Following** feed, sorted newest-first, with avatars, captions (highlighted `#hashtags` and clickable `@mentions`), timestamps, locations, active creators strip, quick composer, and pagination.
- **Create, Edit & Delete Posts** — Drag-and-drop image upload (JPEG, PNG, GIF, WebP up to 5 MB) with live preview, optional location, caption editing, Threads-style text-only posts, and strict owner-only edit/delete authorization.
- **Like System** — Like/unlike toggle with instant UI feedback, double-click image heart-burst animation, live Socket.io updates, and atomic MongoDB `$addToSet`/`$pull` duplicate prevention.
- **Comment System** — Add comments inline, display author avatars/names/timestamps, delete own comments, and sync comment counts across clients in real time.
- **User Profiles** — Profile picture upload, full name, `@username`, bio, location, website, post/followers/following counts, Grid View & Feed View toggle, Edit Profile modal, and Followers/Following list modals.
- **Follow System** — Follow/unfollow users across profiles, search results, suggestions rail, and follower modals. Prevents self-following and duplicate follows.
- **Search & Discovery** — Live debounced search by username or full name with one-click follow/unfollow directly from search results.
- **Real-Time Notifications** — Instant alerts via **Socket.io** for likes, comments, and new followers, with live unread badge, category tabs (`All`, `Likes`, `Comments`, `Follows`), mark-as-read, and mark-all-read.

### Security & Validation
- Input validation via `express-validator` on every API endpoint.
- Secure HTTP headers with `helmet` and Content Security Policy.
- API and auth rate limiting via `express-rate-limit`.
- Passwords hashed with `bcryptjs` and excluded from queries (`select: false` + `toJSON` stripping).
- Strict server-side ownership checks (`403 Forbidden`) for editing/deleting posts and comments.
- Strict image upload validation (MIME type + file extension + 5 MB size limit) with safe cleanup.
- Frontend XSS escaping (`escapeHtml`) before rendering user-generated content.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 (Custom Design System, Responsive Grid/Flex), Vanilla JavaScript |
| **Backend** | Node.js, Express.js |
| **Database** | MongoDB, Mongoose ODM |
| **Auth & Security** | JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `express-validator` |
| **File Uploads** | `multer` (disk storage under `uploads/` with MIME/extension/size checks) |
| **Real-Time** | Socket.io (live notifications, likes, comments, new-post indicator) |

---

## 📁 Folder Structure

```text
CodeAlpha_SocialMediaPlatform/
├── config/
│   └── db.js                   # MongoDB & optional in-memory connection helper
├── controllers/
│   ├── authController.js       # Register, login, getMe, logout
│   ├── userController.js       # Search, suggestions, profiles, edit, follow/unfollow
│   ├── postController.js       # Feed, create, edit, delete, like/unlike
│   ├── commentController.js    # Get, create, delete comments
│   └── notificationController.js # List, unread count, mark read, delete
├── middleware/
│   ├── auth.js                 # JWT HTTP & Socket.io auth middleware
│   ├── upload.js               # Multer image upload & validation
│   ├── validate.js             # express-validator rules
│   └── errorHandler.js         # 404 & global error handler
├── models/
│   ├── User.js                 # User schema (followers/following refs, bcrypt hook)
│   ├── Post.js                 # Post schema (author, caption, image, likes, commentsCount)
│   ├── Comment.js              # Comment schema (post, author, text)
│   └── Notification.js         # Notification schema (recipient, sender, type, isRead)
├── routes/
│   ├── authRoutes.js
│   ├── userRoutes.js
│   ├── postRoutes.js
│   ├── commentRoutes.js
│   └── notificationRoutes.js
├── utils/
│   ├── generateToken.js        # JWT signing helper
│   ├── notify.js               # Notification creator + Socket.io emitter
│   ├── seedData.js             # Demo users, posts, comments, notifications seeder
│   └── seed.js                 # CLI seed script (npm run seed)
├── uploads/
│   ├── avatars/                # Uploaded & demo profile pictures
│   └── posts/                  # Uploaded & demo post images
├── public/
│   ├── css/styles.css          # Complete modern UI & responsive layout
│   ├── js/                     # Modular frontend JavaScript
│   ├── index.html              # Home Feed (protected)
│   ├── login.html              # Login page
│   ├── register.html           # Registration page
│   ├── create.html             # Create Post page (protected)
│   ├── profile.html            # User Profile page (protected)
│   ├── search.html             # Search & Discover page (protected)
│   └── notifications.html      # Notifications page (protected)
├── tests/
│   └── api.test.js             # Automated end-to-end API test suite
├── .env.example                # Environment variable template
├── .gitignore
├── package.json
├── server.js                   # Express + Socket.io entry point
└── README.md
```

---

## 🚀 Beginner-Friendly Setup Guide

### Prerequisites
- **Node.js** v18 or higher — [Download Node.js](https://nodejs.org/)
- **MongoDB** (choose **Option A**, **Option B**, or **Option C** below)

---

### Step 1: Clone or Open the Project & Install Dependencies

```bash
cd CodeAlpha_SocialMediaPlatform
npm install
```

### Step 2: Create Your `.env` File

Copy `.env.example` to `.env`:

- **Windows (PowerShell):**
  ```powershell
  Copy-Item .env.example .env
  ```
- **macOS / Linux:**
  ```bash
  cp .env.example .env
  ```

Open `.env` and update `JWT_SECRET` with a strong random string:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

---

### Step 3: Configure Your Database

#### Option A — Local MongoDB (Persistent)
1. Install [MongoDB Community Server](https://www.mongodb.com/try/download/community) and make sure the `mongod` service is running.
2. Keep this in `.env`:
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/codealpha_social_media
   USE_IN_MEMORY_DB=false
   ```

#### Option B — MongoDB Atlas (Cloud & Free Tier)
1. Create a free cluster at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas).
2. Create a database user and allow your IP address (`0.0.0.0/0` for development).
3. Copy your connection string into `.env`:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/codealpha_social_media?retryWrites=true&w=majority
   USE_IN_MEMORY_DB=false
   ```

#### Option C — Quick Demo Mode (No MongoDB Install Required)
If you just want to try the app immediately without installing MongoDB:
```env
USE_IN_MEMORY_DB=true
AUTO_SEED_DEMO=true
```
> **Note:** In-memory data resets when the server stops. Use Option A or B for persistent storage.

---

### Step 4: Seed Sample Users & Posts (Optional)

When `AUTO_SEED_DEMO=true`, the server automatically seeds sample data on first start if the database is empty. You can also reset and re-seed manually anytime:

```bash
npm run seed
```

### Step 5: Run the Application

```bash
# Development mode (auto-restarts on file changes)
npm run dev

# Production / standard start
npm start
```

Open your browser and visit: **http://localhost:5000**

---

## 🔑 Demo Account Credentials

All pre-seeded demo users share the password **`Password123!`**:

| Name | Username | Email |
| :--- | :--- | :--- |
| Maya Patel *(recommended)* | `maya.patel` | `maya@pulseloop.dev` |
| Arjun Rao | `arjun.rao` | `arjun@pulseloop.dev` |
| Sophia Chen | `sophia.chen` | `sophia@pulseloop.dev` |
| Liam Brooks | `liam.brooks` | `liam@pulseloop.dev` |
| Aisha Khan | `aisha.khan` | `aisha@pulseloop.dev` |

You can click the **"Fill"** button on the login page to quickly populate Maya's credentials, or register a brand-new account!

---

## 🧪 Running Automated Tests

The included test suite spins up an isolated in-memory MongoDB server and verifies registration, login, JWT protection, image uploads, invalid upload rejection, post CRUD, ownership checks, likes, comments, follow/unfollow, search, profile editing, and notifications:

```bash
npm test
```

---

## 📡 REST API Overview

| Group | Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `POST` | `/api/auth/register` | Public | Register a new account |
| | `POST` | `/api/auth/login` | Public | Login with email or username |
| | `GET` | `/api/auth/me` | Private | Get current authenticated user |
| | `POST` | `/api/auth/logout` | Public | Acknowledge logout |
| **Users** | `GET` | `/api/users/search?q=` | Private | Search users by username or name |
| | `GET` | `/api/users/suggestions` | Private | Suggested users to follow |
| | `GET` | `/api/users/:identifier` | Private | Get profile & posts by username or ID |
| | `PUT` | `/api/users/profile` | Private | Update own profile & avatar |
| | `POST` | `/api/users/:id/follow` | Private | Follow a user |
| | `DELETE` | `/api/users/:id/follow` | Private | Unfollow a user |
| | `GET` | `/api/users/:id/followers` | Private | List user's followers |
| | `GET` | `/api/users/:id/following` | Private | List accounts user follows |
| **Posts** | `GET` | `/api/posts?feed=all\|following` | Private | Paginated home feed (newest first) |
| | `GET` | `/api/posts/:id` | Private | Single post with all comments |
| | `POST` | `/api/posts` | Private | Create post (image and/or caption) |
| | `PUT` | `/api/posts/:id` | Private | Edit own post |
| | `DELETE` | `/api/posts/:id` | Private | Delete own post |
| | `POST` | `/api/posts/:id/like` | Private | Toggle like/unlike |
| **Comments** | `GET` | `/api/posts/:postId/comments` | Private | List comments on a post |
| | `POST` | `/api/posts/:postId/comments` | Private | Add a comment |
| | `DELETE` | `/api/comments/:id` | Private | Delete own comment |
| **Notifications** | `GET` | `/api/notifications` | Private | List notifications (`?type=like\|comment\|follow`) |
| | `GET` | `/api/notifications/unread-count` | Private | Get unread count |
| | `PATCH` | `/api/notifications/:id/read` | Private | Mark one notification read |
| | `PATCH` | `/api/notifications/read-all` | Private | Mark all notifications read |
| | `DELETE` | `/api/notifications/:id` | Private | Delete a notification |
| **Health** | `GET` | `/api/health` | Public | Server health check |

---

## 📄 License

MIT License — built for the **CodeAlpha Full-Stack Development Internship**.
