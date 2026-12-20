/**
 * Comprehensive Automated Test Suite for PulseLoop (CodeAlpha_SocialMediaPlatform)
 * Spins up an isolated in-memory MongoDB + live Express + Socket.io server on a random port.
 *
 * Run with: npm test
 */
const assert = require('node:assert/strict');
const http = require('node:http');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_key_for_codealpha_suite';
process.env.USE_IN_MEMORY_DB = 'true';

const { connectInMemoryDB, disconnectDB } = require('../config/db');
const { seedDatabase } = require('../utils/seedData');
const { createApp, attachSocketIO } = require('../server');

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

let server;
let baseUrl;
let passed = 0;

async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✅ ${name}`);
}

async function api(path, { method = 'GET', token, body, formData } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: payload,
  });

  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data };
}

async function runTests() {
  console.log('\n🧪 Starting PulseLoop End-to-End API Test Suite...\n');
  await connectInMemoryDB();
  await seedDatabase({ reset: true });

  const app = createApp();
  server = http.createServer(app);
  attachSocketIO(server, app);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    let aliceToken = '';
    let aliceId = '';
    let bobToken = '';
    let bobId = '';
    let createdPostId = '';
    let createdCommentId = '';

    await test('Health check endpoint returns 200 ok', async () => {
      const { status, data } = await api('/api/health');
      assert.equal(status, 200);
      assert.equal(data.status, 'ok');
    });

    await test('Protected routes reject unauthenticated requests (401)', async () => {
      const { status } = await api('/api/posts');
      assert.equal(status, 401);
      const me = await api('/api/auth/me');
      assert.equal(me.status, 401);
    });

    await test('Frontend HTML pages serve cleanly', async () => {
      for (const route of ['/', '/login', '/register', '/create', '/profile', '/search', '/notifications']) {
        const res = await fetch(`${baseUrl}${route}`);
        assert.equal(res.status, 200, `Expected 200 for ${route}`);
        const html = await res.text();
        assert.ok(html.includes('PulseLoop'), `Expected PulseLoop title in ${route}`);
      }
    });

    await test('Register Alice & Bob and never expose passwords', async () => {
      const r1 = await api('/api/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Alice Walker',
          username: 'alice.test',
          email: 'alice@test.dev',
          password: 'Password123!',
        },
      });
      assert.equal(r1.status, 201);
      assert.ok(r1.data.token);
      assert.equal(r1.data.user.password, undefined);
      aliceToken = r1.data.token;
      aliceId = r1.data.user._id;

      const r2 = await api('/api/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Bob Carter',
          username: 'bob.test',
          email: 'bob@test.dev',
          password: 'Password123!',
        },
      });
      assert.equal(r2.status, 201);
      bobToken = r2.data.token;
      bobId = r2.data.user._id;
    });

    await test('Duplicate registration rejected (409) & invalid input rejected (400)', async () => {
      const dup = await api('/api/auth/register', {
        method: 'POST',
        body: {
          fullName: 'Alice Dup',
          username: 'alice.test',
          email: 'alice2@test.dev',
          password: 'Password123!',
        },
      });
      assert.equal(dup.status, 409);

      const bad = await api('/api/auth/register', {
        method: 'POST',
        body: {
          fullName: 'A',
          username: 'bad user!!',
          email: 'not-an-email',
          password: '123',
        },
      });
      assert.equal(bad.status, 400);
    });

    await test('Login works with email and username, rejects wrong password', async () => {
      const okEmail = await api('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'maya@pulseloop.dev', password: 'Password123!' },
      });
      assert.equal(okEmail.status, 200);
      assert.ok(okEmail.data.token);

      const okUser = await api('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'maya.patel', password: 'Password123!' },
      });
      assert.equal(okUser.status, 200);

      const fail = await api('/api/auth/login', {
        method: 'POST',
        body: { identifier: 'maya@pulseloop.dev', password: 'WrongPassword!' },
      });
      assert.equal(fail.status, 401);
    });

    await test('Home feed loads seeded posts sorted latest-first', async () => {
      const { status, data } = await api('/api/posts', { token: aliceToken });
      assert.equal(status, 200);
      assert.ok(data.posts.length >= 5);
      for (let i = 1; i < data.posts.length; i += 1) {
        const prev = new Date(data.posts[i - 1].createdAt).getTime();
        const curr = new Date(data.posts[i].createdAt).getTime();
        assert.ok(prev >= curr, 'Posts should be ordered newest first');
      }
    });

    await test('Create post with real PNG image upload succeeds', async () => {
      const fd = new FormData();
      fd.append('caption', 'Automated test photo post #CodeAlpha');
      fd.append('location', 'Test Lab');
      fd.append('image', new Blob([TINY_PNG], { type: 'image/png' }), 'test-image.png');

      const { status, data } = await api('/api/posts', {
        method: 'POST',
        token: aliceToken,
        formData: fd,
      });
      assert.equal(status, 201);
      assert.ok(data.post.image.startsWith('/uploads/posts/'));
      createdPostId = data.post._id;
    });

    await test('Reject invalid non-image file upload (400)', async () => {
      const fd = new FormData();
      fd.append('caption', 'Bad upload test');
      fd.append('image', new Blob(['hello world'], { type: 'text/plain' }), 'notes.txt');

      const { status } = await api('/api/posts', {
        method: 'POST',
        token: aliceToken,
        formData: fd,
      });
      assert.equal(status, 400);
    });

    await test('Reject empty post (no image and no caption)', async () => {
      const fd = new FormData();
      fd.append('caption', '   ');
      const { status } = await api('/api/posts', {
        method: 'POST',
        token: aliceToken,
        formData: fd,
      });
      assert.equal(status, 400);
    });

    await test('Ownership protection: Bob cannot edit or delete Alice\'s post (403)', async () => {
      const editRes = await api(`/api/posts/${createdPostId}`, {
        method: 'PUT',
        token: bobToken,
        body: { caption: 'Hacked caption' },
      });
      assert.equal(editRes.status, 403);

      const delRes = await api(`/api/posts/${createdPostId}`, {
        method: 'DELETE',
        token: bobToken,
      });
      assert.equal(delRes.status, 403);
    });

    await test('Owner Alice can edit her own post', async () => {
      const { status, data } = await api(`/api/posts/${createdPostId}`, {
        method: 'PUT',
        token: aliceToken,
        body: { caption: 'Updated test caption ✨', location: 'Updated City' },
      });
      assert.equal(status, 200);
      assert.equal(data.post.caption, 'Updated test caption ✨');
      assert.equal(data.post.isEdited, true);
    });

    await test('Like and unlike toggle prevents duplicates', async () => {
      const like1 = await api(`/api/posts/${createdPostId}/like`, {
        method: 'POST',
        token: bobToken,
      });
      assert.equal(like1.status, 200);
      assert.equal(like1.data.isLiked, true);
      assert.equal(like1.data.likesCount, 1);

      const unlike = await api(`/api/posts/${createdPostId}/like`, {
        method: 'POST',
        token: bobToken,
      });
      assert.equal(unlike.status, 200);
      assert.equal(unlike.data.isLiked, false);
      assert.equal(unlike.data.likesCount, 0);

      // Re-like so notification check sees it
      const like2 = await api(`/api/posts/${createdPostId}/like`, {
        method: 'POST',
        token: bobToken,
      });
      assert.equal(like2.data.likesCount, 1);
    });

    await test('Comment creation, ownership protection, and deletion work', async () => {
      const add = await api(`/api/posts/${createdPostId}/comments`, {
        method: 'POST',
        token: bobToken,
        body: { text: 'Nice automated post, Alice!' },
      });
      assert.equal(add.status, 201);
      assert.equal(add.data.comment.author.username, 'bob.test');
      assert.equal(add.data.commentsCount, 1);
      createdCommentId = add.data.comment._id;

      // Alice cannot delete Bob's comment
      const forbid = await api(`/api/comments/${createdCommentId}`, {
        method: 'DELETE',
        token: aliceToken,
      });
      assert.equal(forbid.status, 403);

      // Bob can delete his own comment
      const okDel = await api(`/api/comments/${createdCommentId}`, {
        method: 'DELETE',
        token: bobToken,
      });
      assert.equal(okDel.status, 200);
      assert.equal(okDel.data.commentsCount, 0);
    });

    await test('Follow system prevents self-follow and duplicate follows, tracks lists', async () => {
      const selfFollow = await api(`/api/users/${aliceId}/follow`, {
        method: 'POST',
        token: aliceToken,
      });
      assert.equal(selfFollow.status, 400);

      const follow = await api(`/api/users/${aliceId}/follow`, {
        method: 'POST',
        token: bobToken,
      });
      assert.equal(follow.status, 200);
      assert.equal(follow.data.followersCount, 1);

      const dupFollow = await api(`/api/users/${aliceId}/follow`, {
        method: 'POST',
        token: bobToken,
      });
      assert.equal(dupFollow.status, 409);

      const followersList = await api(`/api/users/${aliceId}/followers`, { token: aliceToken });
      assert.equal(followersList.status, 200);
      assert.equal(followersList.data.count, 1);
      assert.equal(followersList.data.users[0].username, 'bob.test');

      const followingList = await api(`/api/users/${bobId}/following`, { token: bobToken });
      assert.equal(followingList.status, 200);
      assert.equal(followingList.data.count, 1);
      assert.equal(followingList.data.users[0].username, 'alice.test');

      const unfollow = await api(`/api/users/${aliceId}/follow`, {
        method: 'DELETE',
        token: bobToken,
      });
      assert.equal(unfollow.status, 200);
      assert.equal(unfollow.data.followersCount, 0);
    });

    await test('Search finds users by username and full name', async () => {
      const byUsername = await api('/api/users/search?q=maya.p', { token: aliceToken });
      assert.equal(byUsername.status, 200);
      assert.ok(byUsername.data.users.some((u) => u.username === 'maya.patel'));

      const byName = await api('/api/users/search?q=arjun', { token: aliceToken });
      assert.equal(byName.status, 200);
      assert.ok(byName.data.users.some((u) => u.username === 'arjun.rao'));
    });

    await test('Update own profile updates bio, location, and website', async () => {
      const { status, data } = await api('/api/users/profile', {
        method: 'PUT',
        token: aliceToken,
        body: {
          bio: 'Full-stack intern building cool apps 🚀',
          location: 'Chennai, India',
          website: 'pulseloop.dev',
        },
      });
      assert.equal(status, 200);
      assert.equal(data.user.bio, 'Full-stack intern building cool apps 🚀');
      assert.equal(data.user.website, 'https://pulseloop.dev');
    });

    await test('Notifications are generated for likes and can be marked read', async () => {
      const list = await api('/api/notifications', { token: aliceToken });
      assert.equal(list.status, 200);
      assert.ok(list.data.notifications.some((n) => n.type === 'like'));
      assert.ok(list.data.unreadCount >= 1);

      const markAll = await api('/api/notifications/read-all', {
        method: 'PATCH',
        token: aliceToken,
      });
      assert.equal(markAll.status, 200);
      assert.equal(markAll.data.unreadCount, 0);
    });

    await test('Owner Alice can delete her own post', async () => {
      const del = await api(`/api/posts/${createdPostId}`, {
        method: 'DELETE',
        token: aliceToken,
      });
      assert.equal(del.status, 200);

      const check = await api(`/api/posts/${createdPostId}`, { token: aliceToken });
      assert.equal(check.status, 404);
    });

    console.log(`\n🎉 All ${passed} automated tests passed successfully!\n`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await disconnectDB();
  }
}

runTests().catch((err) => {
  console.error('\n❌ Test failed:', err);
  process.exit(1);
});
