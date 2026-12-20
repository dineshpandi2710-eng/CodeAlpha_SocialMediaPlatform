const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Post = require('../models/Post');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');

const AVATAR_SPECS = [
  { file: 'demo-avatar-maya.svg', initials: 'MP', c1: '#2563eb', c2: '#7c3aed' },
  { file: 'demo-avatar-arjun.svg', initials: 'AR', c1: '#4f46e5', c2: '#06b6d4' },
  { file: 'demo-avatar-sophia.svg', initials: 'SC', c1: '#7c3aed', c2: '#ec4899' },
  { file: 'demo-avatar-liam.svg', initials: 'LB', c1: '#0ea5e9', c2: '#6366f1' },
  { file: 'demo-avatar-aisha.svg', initials: 'AK', c1: '#8b5cf6', c2: '#2563eb' },
];

function ensureDemoAvatars() {
  const avatarsDir = path.join(__dirname, '..', 'uploads', 'avatars');
  if (!fs.existsSync(avatarsDir)) {
    fs.mkdirSync(avatarsDir, { recursive: true });
  }

  for (const spec of AVATAR_SPECS) {
    const filePath = path.join(avatarsDir, spec.file);
    if (!fs.existsSync(filePath)) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${spec.c1}"/>
      <stop offset="100%" stop-color="${spec.c2}"/>
    </linearGradient>
    <radialGradient id="shine" cx="30%" cy="22%" r="65%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.32"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="200" height="200" fill="url(#g)"/>
  <circle cx="155" cy="175" r="90" fill="#ffffff" fill-opacity="0.09"/>
  <rect width="200" height="200" fill="url(#shine)"/>
  <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle"
        font-family="Inter, Segoe UI, Arial, sans-serif" font-size="74" font-weight="700"
        fill="#ffffff" letter-spacing="1">${spec.initials}</text>
</svg>`;
      fs.writeFileSync(filePath, svg, 'utf8');
    }
  }
}

/**
 * Fallback placeholder generator only if a demo-post-*.png image is missing.
 */
function ensureFallbackPostImage(baseName, title, c1, c2) {
  const postsDir = path.join(__dirname, '..', 'uploads', 'posts');
  if (!fs.existsSync(postsDir)) {
    fs.mkdirSync(postsDir, { recursive: true });
  }
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    const candidate = `${baseName}${ext}`;
    if (fs.existsSync(path.join(postsDir, candidate))) {
      return `/uploads/posts/${candidate}`;
    }
  }
  const svgName = `${baseName}.svg`;
  const svgPath = path.join(postsDir, svgName);
  if (!fs.existsSync(svgPath)) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="900" fill="url(#bg)"/>
  <circle cx="240" cy="220" r="240" fill="#ffffff" fill-opacity="0.1"/>
  <circle cx="960" cy="680" r="280" fill="#ffffff" fill-opacity="0.12"/>
  <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle"
        font-family="Inter, Segoe UI, Arial, sans-serif" font-size="56" font-weight="700"
        fill="#ffffff" fill-opacity="0.92">${title}</text>
</svg>`;
    fs.writeFileSync(svgPath, svg, 'utf8');
  }
  return `/uploads/posts/${svgName}`;
}

async function seedDatabase({ reset = false } = {}) {
  ensureDemoAvatars();

  if (reset) {
    await Promise.all([
      Notification.deleteMany({}),
      Comment.deleteMany({}),
      Post.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const demoPassword = 'Password123!';

  const users = await User.create([
    {
      fullName: 'Maya Patel',
      username: 'maya.patel',
      email: 'maya@pulseloop.dev',
      password: demoPassword,
      avatar: '/uploads/avatars/demo-avatar-maya.svg',
      bio: 'Product designer & full-stack builder ✨ Sharing clean UI ideas, desk setups, and morning coffee snaps.',
      location: 'Bengaluru, India',
      website: 'https://pulseloop.dev',
      isVerified: true,
    },
    {
      fullName: 'Arjun Rao',
      username: 'arjun.rao',
      email: 'arjun@pulseloop.dev',
      password: demoPassword,
      avatar: '/uploads/avatars/demo-avatar-arjun.svg',
      bio: 'Travel photographer & backend engineer 📸 Chasing golden hours and scalable APIs.',
      location: 'Mumbai, India',
      website: 'https://github.com/codealpha',
      isVerified: true,
    },
    {
      fullName: 'Sophia Chen',
      username: 'sophia.chen',
      email: 'sophia@pulseloop.dev',
      password: demoPassword,
      avatar: '/uploads/avatars/demo-avatar-sophia.svg',
      bio: 'Cafe hopper, stationery lover & frontend dev ☕ Building delightful web experiences.',
      location: 'Singapore',
      isVerified: false,
    },
    {
      fullName: 'Liam Brooks',
      username: 'liam.brooks',
      email: 'liam@pulseloop.dev',
      password: demoPassword,
      avatar: '/uploads/avatars/demo-avatar-liam.svg',
      bio: 'Architecture nerd & minimalist traveler. Always looking up at glass facades and skies.',
      location: 'London, UK',
      isVerified: false,
    },
    {
      fullName: 'Aisha Khan',
      username: 'aisha.khan',
      email: 'aisha@pulseloop.dev',
      password: demoPassword,
      avatar: '/uploads/avatars/demo-avatar-aisha.svg',
      bio: 'Creative technologist & night-city explorer 🌃 Code, design systems & rooftop playlists.',
      location: 'Hyderabad, India',
      isVerified: true,
    },
  ]);

  const [maya, arjun, sophia, liam, aisha] = users;

  // Set up realistic follower/following graph
  const graph = [
    { user: maya, following: [arjun, sophia, aisha] },
    { user: arjun, following: [maya, liam, aisha] },
    { user: sophia, following: [maya, arjun] },
    { user: liam, following: [maya, arjun, sophia] },
    { user: aisha, following: [maya, arjun, sophia, liam] },
  ];

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  for (const edge of graph) {
    edge.user.following = edge.following.map((target) => target._id);
    for (const target of edge.following) {
      const targetDoc = userMap.get(String(target._id));
      if (!targetDoc.followers.some((id) => String(id) === String(edge.user._id))) {
        targetDoc.followers.push(edge.user._id);
      }
    }
  }
  await Promise.all(users.map((u) => u.save({ validateBeforeSave: false })));

  // Demo posts (uses real generated JPGs in uploads/posts/ when available, else SVG fallback)
  const img1 = ensureFallbackPostImage('demo-post-1', 'Workspace Vibes', '#2563eb', '#7c3aed');
  const img2 = ensureFallbackPostImage('demo-post-2', 'Coastal Golden Hour', '#3b82f6', '#9333ea');
  const img3 = ensureFallbackPostImage('demo-post-3', 'Morning Brew', '#4f46e5', '#7c3aed');
  const img4 = ensureFallbackPostImage('demo-post-4', 'Modern Architecture', '#1d4ed8', '#6d28d9');
  const img5 = ensureFallbackPostImage('demo-post-5', 'City Rooftop Nights', '#2563eb', '#6366f1');

  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000);

  const posts = await Post.create([
    {
      author: aisha._id,
      caption: 'Wrapped up the evening sprint with rooftop city lights and lo-fi beats 🌃 Nothing beats seeing real-time updates click into place! #CodeAlpha #WebDev #NightVibes',
      image: img5,
      location: 'HITEC City, Hyderabad',
      likes: [maya._id, arjun._id, sophia._id],
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(2),
    },
    {
      author: liam._id,
      caption: 'Caught the most unreal blue-to-purple reflection across the museum facade just before dusk. Clean geometry always inspires my UI grids. #Architecture #Minimalism #Design',
      image: img4,
      location: 'South Bank, London',
      likes: [maya._id, aisha._id],
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(6),
    },
    {
      author: sophia._id,
      caption: 'Slow Sunday morning checklist: iced latte, flaky croissant, fresh notebook, and zero meeting notifications ☕📓 What are you building this week? #CoffeeTime #Weekend',
      image: img3,
      location: 'Tiong Bahru, Singapore',
      likes: [maya._id, arjun._id, liam._id, aisha._id],
      createdAt: hoursAgo(14),
      updatedAt: hoursAgo(14),
    },
    {
      author: arjun._id,
      caption: 'Hiked up before sunset and watched the mist roll over the coastal ridge in shades of cobalt and violet 🌄 Forever grateful for weekends outdoors. #Travel #Photography',
      image: img2,
      location: 'Western Ghats, India',
      likes: [maya._id, sophia._id, aisha._id],
      createdAt: hoursAgo(26),
      updatedAt: hoursAgo(26),
    },
    {
      author: maya._id,
      caption: 'Fresh desk setup for launching PulseLoop 🚀 Shipping clean Node.js + MongoDB + Socket.io architecture for the #CodeAlpha internship! Drop your thoughts below 👇 #FullStack #MERN',
      image: img1,
      location: 'Indiranagar, Bengaluru',
      likes: [arjun._id, sophia._id, liam._id, aisha._id],
      createdAt: hoursAgo(40),
      updatedAt: hoursAgo(40),
    },
    {
      author: maya._id,
      caption: 'Quick dev tip for anyone building their first social app: always pair atomic MongoDB operators ($addToSet / $pull) with strict server-side ownership checks. Clean code scales smoothly! 💡 #NodeJS #MongoDB #Tips',
      image: '',
      location: 'Bengaluru, India',
      likes: [arjun._id, liam._id],
      createdAt: hoursAgo(56),
      updatedAt: hoursAgo(56),
    },
  ]);

  const [postRooftop, postArch, postCafe, postSunset, postDesk, postTip] = posts;

  // Create sample comments
  const comments = await Comment.create([
    {
      post: postRooftop._id,
      author: maya._id,
      text: 'The skyline bokeh is unreal! That color palette feels so calming ✨',
      createdAt: hoursAgo(1.5),
    },
    {
      post: postRooftop._id,
      author: arjun._id,
      text: 'Awesome shot! What lens did you shoot this with?',
      createdAt: hoursAgo(1),
    },
    {
      post: postArch._id,
      author: sophia._id,
      text: 'Obsessed with those geometric shadows on the white concrete!',
      createdAt: hoursAgo(4),
    },
    {
      post: postCafe._id,
      author: aisha._id,
      text: 'Brb craving an iced latte and a croissant now ☕🥐',
      createdAt: hoursAgo(10),
    },
    {
      post: postSunset._id,
      author: liam._id,
      text: 'Incredible depth in those misty ridges. Definitely adding this trail to my list!',
      createdAt: hoursAgo(20),
    },
    {
      post: postDesk._id,
      author: arjun._id,
      text: 'Super crisp setup! Congrats on shipping PulseLoop 🔥',
      createdAt: hoursAgo(34),
    },
    {
      post: postDesk._id,
      author: sophia._id,
      text: 'Love the blue and purple ambient vibe. The UI looks super polished!',
      createdAt: hoursAgo(30),
    },
    {
      post: postTip._id,
      author: aisha._id,
      text: '100% agree — $addToSet saved me from duplicate like bugs before 🙌',
      createdAt: hoursAgo(48),
    },
  ]);

  // Sync accurate comment counts on posts
  for (const p of posts) {
    const count = await Comment.countDocuments({ post: p._id });
    p.commentsCount = count;
    await p.save();
  }

  // Create sample notifications for Maya (easy demo login)
  await Notification.create([
    {
      recipient: maya._id,
      sender: aisha._id,
      type: 'like',
      post: postDesk._id,
      message: `${aisha.fullName} liked your post`,
      isRead: false,
      createdAt: hoursAgo(3),
    },
    {
      recipient: maya._id,
      sender: arjun._id,
      type: 'comment',
      post: postDesk._id,
      comment: comments[5]._id,
      message: `${arjun.fullName} commented: "Super crisp setup! Congrats on shipping PulseLoop 🔥"`,
      isRead: false,
      createdAt: hoursAgo(2.5),
    },
    {
      recipient: maya._id,
      sender: liam._id,
      type: 'follow',
      message: `${liam.fullName} started following you`,
      isRead: false,
      createdAt: hoursAgo(5),
    },
    {
      recipient: maya._id,
      sender: sophia._id,
      type: 'comment',
      post: postDesk._id,
      comment: comments[6]._id,
      message: `${sophia.fullName} commented: "Love the blue and purple ambient vibe. The UI looks super polished!"`,
      isRead: true,
      createdAt: hoursAgo(29),
    },
  ]);

  return { users, posts, comments };
}

async function seedIfEmpty() {
  ensureDemoAvatars();
  const existingUsers = await User.countDocuments();
  if (existingUsers === 0) {
    console.log('🌱 Database is empty — seeding demo users, posts, comments, and notifications...');
    await seedDatabase({ reset: false });
    console.log('✅ Demo data seeded! Login with maya@pulseloop.dev / Password123!');
  }
}

module.exports = { seedDatabase, seedIfEmpty, ensureDemoAvatars };
