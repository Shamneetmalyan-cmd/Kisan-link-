import { createServer } from 'node:http';
import pg from 'pg';
import nodemailer from 'nodemailer';
import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const uploadDir = join(root, 'server', 'uploads');
mkdirSync(uploadDir, { recursive: true });

function loadEnv() {
  const file = join(root, '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2');
  }
}
loadEnv();

const { Pool } = pg;
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required. Copy .env.example to .env and start PostgreSQL with docker compose.');
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL_SIZE || 20), idleTimeoutMillis: 30000, connectionTimeoutMillis: 10000, ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false' } : undefined });
const smtpHost = process.env.SMTP_HOST?.trim();
const smtpUser = process.env.SMTP_USER?.trim();
const smtpPassword = process.env.SMTP_PASSWORD;
const smtpFrom = process.env.SMTP_FROM?.trim() || smtpUser;
const mailTransport = smtpHost && smtpFrom && Boolean(smtpUser) === Boolean(smtpPassword)
  ? nodemailer.createTransport({
      host: smtpHost,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      ...(smtpUser ? { auth: { user: smtpUser, pass: smtpPassword } } : {})
    })
  : null;
const scryptAsync = promisify(scrypt);
const pgQuery = async (sql, params = []) => {
  let index = 0;
  const normalized = sql.trim().replace(/^INSERT OR IGNORE INTO/i, 'INSERT INTO').replace(/\?/g, () => `$${++index}`);
  const query = /^INSERT OR IGNORE INTO/i.test(sql.trim()) ? `${normalized} ON CONFLICT DO NOTHING` : normalized;
  return pool.query(query, params);
};
const db = {
  prepare(sql) {
    return {
      get: async (...params) => (await pgQuery(sql, params)).rows[0],
      all: async (...params) => (await pgQuery(sql, params)).rows,
      run: async (...params) => pgQuery(sql, params)
    };
  },
  exec: async (sql) => pool.query(sql),
  close: () => pool.end()
};
await db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT,
    name TEXT NOT NULL DEFAULT '', avatar TEXT NOT NULL DEFAULT '', bio TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT '', district TEXT NOT NULL DEFAULT '',
    crops TEXT NOT NULL DEFAULT '[]', language TEXT NOT NULL DEFAULT 'en',
    interests TEXT NOT NULL DEFAULT '[]', role TEXT NOT NULL DEFAULT 'user',
    is_expert BOOLEAN NOT NULL DEFAULT FALSE, is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS password_reset_codes (
    email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at BIGINT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0, sent_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL, image TEXT, kind TEXT NOT NULL DEFAULT 'post', category TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, is_removed BOOLEAN NOT NULL DEFAULT FALSE
  );
  CREATE TABLE IF NOT EXISTS likes (
    post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY(post_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS follows (
    follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    followed_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY(follower_id, followed_id), CHECK(follower_id <> followed_id)
  );
  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    from_user_id TEXT REFERENCES users(id) ON DELETE SET NULL, type TEXT NOT NULL,
    message TEXT NOT NULL, read BOOLEAN NOT NULL DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY, from_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    to_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, read BOOLEAN NOT NULL DEFAULT FALSE
  );
  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY, reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL, target_id TEXT NOT NULL, reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS schemes (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, category TEXT NOT NULL,
    states TEXT NOT NULL DEFAULT '[]', crops TEXT NOT NULL DEFAULT '[]', eligibility TEXT NOT NULL DEFAULT '',
    steps TEXT NOT NULL DEFAULT '[]', official_url TEXT NOT NULL, updated_at DATE NOT NULL DEFAULT CURRENT_DATE
  );
  CREATE TABLE IF NOT EXISTS listings (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type TEXT NOT NULL, title TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', quantity TEXT NOT NULL DEFAULT '',
    price NUMERIC(12,2), unit TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '',
    image TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP, status TEXT NOT NULL DEFAULT 'active'
  );
  CREATE TABLE IF NOT EXISTS resources (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, type TEXT NOT NULL, description TEXT NOT NULL,
    url TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', language TEXT NOT NULL DEFAULT 'en'
  );
  CREATE INDEX IF NOT EXISTS posts_created_idx ON posts(created_at DESC);
  CREATE INDEX IF NOT EXISTS messages_pair_idx ON messages(from_user_id, to_user_id, created_at);
  CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires_at);
  CREATE INDEX IF NOT EXISTS follows_followed_idx ON follows(followed_id, follower_id);
  CREATE INDEX IF NOT EXISTS comments_post_created_idx ON comments(post_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS reports_open_created_idx ON reports(status, created_at DESC);
  CREATE INDEX IF NOT EXISTS active_users_name_idx ON users(name) WHERE is_blocked=FALSE AND role<>'admin';
  CREATE INDEX IF NOT EXISTS users_joined_idx ON users(joined_at DESC);
  CREATE INDEX IF NOT EXISTS schemes_title_idx ON schemes(title);
`);
await db.exec(`
  ALTER TABLE users ADD COLUMN IF NOT EXISTS state TEXT NOT NULL DEFAULT '';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS district TEXT NOT NULL DEFAULT '';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS crops TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'en';
  ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT FALSE;
  CREATE INDEX IF NOT EXISTS posts_user_created_idx ON posts(user_id, created_at DESC) WHERE is_removed=FALSE;
  CREATE INDEX IF NOT EXISTS messages_recipient_unread_idx ON messages(to_user_id, from_user_id) WHERE read=FALSE;
  CREATE INDEX IF NOT EXISTS listings_active_created_idx ON listings(created_at DESC) WHERE status='active';
`);

const id = () => randomBytes(12).toString('hex');
const hashToken = (token) => createHash('sha256').update(token).digest('hex');
const hashPassword = async (password, salt = randomBytes(16).toString('hex')) => `${salt}:${(await scryptAsync(password, salt, 64)).toString('hex')}`;
async function verifyPassword(password, encoded) {
  if (!encoded?.includes(':')) return false;
  const [salt, hex] = encoded.split(':');
  const expected = Buffer.from(hex, 'hex');
  const actual = await scryptAsync(password, salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
const parseJson = (value, fallback = []) => { try { return JSON.parse(value || ''); } catch { return fallback; } };
const cookieName = 'km_session';
const isProduction = process.env.NODE_ENV === 'production';

const userCount = Number((await db.prepare('SELECT COUNT(*) AS count FROM users').get()).count);
if (userCount === 0) {
  const seeds = [
    ['farmer-rajesh', 'rajesh@example.com', 'Rajesh Kumar', 'Telangana', 'Organic farmer growing wheat and rice with sustainable practices.', 'https://images.unsplash.com/photo-1554454188-f84071b1695f?w=200&q=80', ['Organic Farming', 'Soil Health', 'Wheat']],
    ['farmer-priya', 'priya@example.com', 'Priya Sharma', 'Punjab', 'I use drip irrigation and share practical ideas from my farm.', 'https://images.unsplash.com/photo-1624403857559-45631afd84fc?w=200&q=80', ['Water Conservation', 'Drip Irrigation', 'Wheat']],
    ['farmer-amit', 'amit@example.com', 'Amit Patel', 'Gujarat', 'Community organizer helping farmers learn from each other.', 'https://images.unsplash.com/photo-1622615875737-0d959726e947?w=200&q=80', ['Community', 'Crop Management', 'Cotton']]
  ];
  const insertUser = db.prepare('INSERT OR IGNORE INTO users (id,email,name,location,state,bio,avatar,interests,crops) VALUES (?,?,?,?,?,?,?,?,?)');
  for (const [userId, email, name, location, bio, avatar, interests] of seeds) await insertUser.run(userId, email, name, location, location, bio, avatar, JSON.stringify(interests), JSON.stringify(interests.filter((interest) => ['Wheat', 'Cotton'].includes(interest))));
  const insertPost = db.prepare('INSERT OR IGNORE INTO posts (id,user_id,content,image,kind,category,created_at) VALUES (?,?,?,?,?,?,?)');
  await insertPost.run('seed-post-1', 'farmer-rajesh', 'Our organic wheat harvest is in. Happy to share what worked for us this season.', 'https://images.unsplash.com/photo-1625246333195-78d9c38ad449?w=1000&q=85', 'post', 'Wheat', new Date(Date.now() - 7200000).toISOString());
  await insertPost.run('seed-post-2', 'farmer-priya', 'Farmers using drip irrigation: what filter and maintenance routine has worked well for you?', null, 'question', 'Irrigation', new Date(Date.now() - 18000000).toISOString());
  await insertPost.run('seed-post-3', 'farmer-amit', 'We held a soil health workshop this week. What soil questions should we cover next time?', 'https://images.unsplash.com/photo-1574943320219-553eb213f72d?w=1000&q=85', 'post', 'Soil Health', new Date(Date.now() - 86400000).toISOString());
  const schemeInsert = db.prepare('INSERT OR IGNORE INTO schemes (id,title,description,category,states,crops,eligibility,steps,official_url,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const schemes = [
    ['pm-kisan', 'PM-KISAN', 'Income support scheme for eligible landholding farmer families. Check current rules and status on the official portal.', 'Income support', [], [], 'Eligibility and exclusions are determined by the official scheme rules. Verify your land and identity details on the portal.', ['Open the official PM-KISAN portal', 'Review eligibility and required documents', 'Use the beneficiary services to check or apply'], 'https://pmkisan.gov.in/', '2026-01-01'],
    ['pmfby', 'Pradhan Mantri Fasal Bima Yojana', 'Crop insurance information and enrollment services for notified crops and areas.', 'Crop insurance', [], [], 'Coverage depends on notified crops, location, season and current enrollment window.', ['Check notified crops and enrollment dates', 'Contact your bank, insurer or local agriculture office', 'Keep land and sowing details ready'], 'https://pmfby.gov.in/', '2026-01-01'],
    ['soil-health', 'Soil Health Card', 'Soil testing and nutrient recommendations through the Government of India soil health programme.', 'Soil health', [], [], 'Contact a soil testing laboratory or local agriculture office to confirm services in your area.', ['Find a nearby soil testing laboratory', 'Submit a soil sample as instructed', 'Use the card recommendations with local expert advice'], 'https://soilhealth.dac.gov.in/', '2026-01-01'],
    ['kcc', 'Kisan Credit Card', 'Information about institutional credit access for eligible farmers and allied activities.', 'Credit', [], [], 'Banks assess eligibility, documents and credit limits under current guidelines.', ['Contact your bank or cooperative', 'Ask for the current KCC application checklist', 'Submit identity, land or activity details as requested'], 'https://www.myscheme.gov.in/schemes/kcc', '2026-01-01']
  ];
  for (const row of schemes) await schemeInsert.run(row[0], row[1], row[2], row[3], JSON.stringify(row[4]), JSON.stringify(row[5]), row[6], JSON.stringify(row[7]), row[8], new Date().toISOString().slice(0, 10));
  const resourceInsert = db.prepare('INSERT OR IGNORE INTO resources (id,title,type,description,url,category,language) VALUES (?,?,?,?,?,?,?)');
  const resources = [
    ['resource-soil', 'Soil Health Card portal', 'Official portal', 'Soil testing information and recommendations from the national programme.', 'https://soilhealth.dac.gov.in/', 'Soil health', 'en'],
    ['resource-icar', 'ICAR farmer advisories', 'Learning', 'Find agriculture research, advisories and information published by ICAR institutes.', 'https://icar.org.in/', 'Crop guidance', 'en'],
    ['resource-imd', 'IMD weather services', 'Weather', 'Official weather forecasts and warnings from the India Meteorological Department.', 'https://mausam.imd.gov.in/', 'Weather', 'en'],
    ['resource-agmarknet', 'AGMARKNET market information', 'Market data', 'Government market price information and agricultural marketing resources.', 'https://agmarknet.gov.in/', 'Markets', 'en'],
    ['resource-myscheme', 'MyScheme agriculture benefits', 'Official portal', 'Search government schemes and review eligibility information.', 'https://www.myscheme.gov.in/', 'Schemes', 'en']
  ];
  for (const row of resources) await resourceInsert.run(...row);
}

if (!(await db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get())) {
  const adminEmail = process.env.ADMIN_EMAIL || (!isProduction ? 'admin@kisanmilan.local' : '');
  const adminPassword = process.env.ADMIN_PASSWORD || (!isProduction ? 'KisanMilanDemo!26' : '');
  if (isProduction && (!adminEmail || adminPassword.length < 12)) throw new Error('Production requires ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters.');
  if (adminEmail && adminPassword.length >= 10) {
    await db.prepare("INSERT OR IGNORE INTO users (id,email,password_hash,name,location,state,role,joined_at) VALUES ('admin-root',?,?,?,?,?,'admin',?)")
      .run(adminEmail.toLowerCase(), await hashPassword(adminPassword), 'KisanMilan Admin', 'India', 'India', new Date().toISOString());
    if (!process.env.ADMIN_PASSWORD && !isProduction) console.log(`Development admin: ${adminEmail} / ${adminPassword}`);
  }
}

function dateKeyInZone(value, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date(value));
  const part = (type) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

async function shapeUsers(rows, includePrivate = false) {
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const [followerRows, followingRows, postRows] = await Promise.all([
    db.prepare('SELECT followed_id AS id,COUNT(*) AS count FROM follows WHERE followed_id=ANY(?) GROUP BY followed_id').all(ids),
    db.prepare('SELECT follower_id AS id,COUNT(*) AS count FROM follows WHERE follower_id=ANY(?) GROUP BY follower_id').all(ids),
    db.prepare('SELECT user_id AS id,COUNT(*) AS count FROM posts WHERE user_id=ANY(?) AND is_removed=FALSE GROUP BY user_id').all(ids)
  ]);
  const counts = (items) => new Map(items.map((item) => [item.id, Number(item.count)]));
  const followers = counts(followerRows), following = counts(followingRows), postCounts = counts(postRows);
  return rows.map((row) => ({
    id: row.id, name: row.name, email: includePrivate ? row.email : undefined,
    avatar: row.avatar, bio: row.bio, location: row.location, state: row.state, district: row.district,
    crops: parseJson(row.crops), language: row.language, interests: parseJson(row.interests),
    followers: followers.get(row.id) || 0, following: following.get(row.id) || 0, followingUsers: [],
    posts: [], postCount: postCounts.get(row.id) || 0, isBlocked: Boolean(row.is_blocked), isExpert: Boolean(row.is_expert),
    mustChangePassword: includePrivate ? Boolean(row.must_change_password) : undefined,
    role: row.role, joinedDate: row.joined_at ? dateKeyInZone(row.joined_at, 'Asia/Kolkata') : ''
  }));
}
const shapeUser = async (row, includePrivate = false) => {
  const user = (await shapeUsers(row ? [row] : [], includePrivate))[0] || null;
  if (user && includePrivate) user.followingUsers = (await db.prepare('SELECT followed_id FROM follows WHERE follower_id=?').all(user.id)).map((item) => item.followed_id);
  return user;
};

async function shapePosts(rows, viewerId) {
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const [authors, likes, recentComments, commentCounts] = await Promise.all([
    db.prepare('SELECT id,name,avatar,email,is_expert FROM users WHERE id=ANY(?)').all(rows.map((row) => row.user_id)),
    db.prepare('SELECT post_id,COUNT(*) AS count,COALESCE(BOOL_OR(user_id=?),FALSE) AS liked FROM likes WHERE post_id=ANY(?) GROUP BY post_id').all(viewerId, ids),
    db.prepare(`SELECT selected.*,u.name,u.avatar FROM (SELECT c.*,ROW_NUMBER() OVER (PARTITION BY c.post_id ORDER BY c.created_at DESC) AS row_num FROM comments c WHERE c.post_id=ANY(?)) selected JOIN users u ON u.id=selected.user_id WHERE selected.row_num<=20 ORDER BY selected.post_id,selected.created_at`).all(ids),
    db.prepare('SELECT post_id,COUNT(*) AS count FROM comments WHERE post_id=ANY(?) GROUP BY post_id').all(ids)
  ]);
  const authorById = new Map(authors.map((author) => [author.id, author]));
  const likeByPost = new Map(likes.map((item) => [item.post_id, item]));
  const countByPost = new Map(commentCounts.map((item) => [item.post_id, Number(item.count)]));
  const commentsByPost = new Map();
  for (const comment of recentComments) {
    const list = commentsByPost.get(comment.post_id) || [];
    list.push({ id: comment.id, userId: comment.user_id, author: comment.name, avatar: comment.avatar, text: comment.text, timestamp: comment.created_at });
    commentsByPost.set(comment.post_id, list);
  }
  return rows.map((row) => {
    const author = authorById.get(row.user_id), like = likeByPost.get(row.id);
    return { id: row.id, userId: row.user_id,
      author: { name: author?.name || 'Farmer', username: author?.email?.split('@')[0] || 'farmer', avatar: author?.avatar || '', isExpert: Boolean(author?.is_expert) },
      content: row.content, image: row.image || undefined, likes: like?.liked ? [viewerId] : [], likeCount: Number(like?.count || 0),
      comments: commentsByPost.get(row.id) || [], commentCount: countByPost.get(row.id) || 0, timestamp: row.created_at,
      kind: row.kind, category: row.category, liked: Boolean(like?.liked), isExpert: Boolean(author?.is_expert) };
  });
}
const shapePost = async (row, viewerId) => (await shapePosts(row ? [row] : [], viewerId))[0] || null;

function parseCookies(req) {
  const result = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key) result[key] = decodeURIComponent(value.join('='));
  }
  return result;
}

async function authenticate(req) {
  const token = parseCookies(req)[cookieName];
  if (!token) return null;
  const session = await db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?').get(hashToken(token), Date.now());
  if (!session) return null;
  const user = await db.prepare('SELECT * FROM users WHERE id=?').get(session.user_id);
  return user && !user.is_blocked ? user : null;
}

function send(res, status, body, headers = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'content-type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", ...headers });
  res.end(text);
}

async function setSession(res, userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
  await db.prepare('INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)').run(hashToken(token), userId, expiresAt);
  res.setHeader('Set-Cookie', `${cookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30 * 24 * 60 * 60}${isProduction ? '; Secure' : ''}`);
}

async function body(req, maxBytes = 5_500_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error('Request is too large. Reduce image size and try again.'), { status: 413 });
    chunks.push(chunk);
  }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw Object.assign(new Error('Please send valid JSON.'), { status: 400 }); }
}

function cleanText(value, max = 2000) { return String(value ?? '').trim().slice(0, max); }
async function findAccountByIdentifier(identifier) {
  if (identifier.includes('@')) return await db.prepare('SELECT * FROM users WHERE LOWER(email)=?').get(identifier);
  const matches = await db.prepare(`SELECT * FROM users
    WHERE LOWER(name)=? OR LOWER(SPLIT_PART(email,'@',1))=? LIMIT 2`).all(identifier, identifier);
  return matches.length === 1 ? matches[0] : null;
}
async function persistImage(image) {
  if (!image) return null;
  const value = String(image);
  if (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value)) throw Object.assign(new Error('Please upload a PNG, JPG, WEBP or GIF image.'), { status: 400 });
  if (value.length > 4_300_000) throw Object.assign(new Error('Image must be smaller than 3 MB.'), { status: 413 });
  const mime = value.slice(5, value.indexOf(';'));
  const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[mime];
  const bytes = Buffer.from(value.slice(value.indexOf(',') + 1), 'base64');
  const key = `${new Date().toISOString().slice(0, 10)}/${randomBytes(18).toString('hex')}.${extension}`;
  const publicBase = process.env.S3_PUBLIC_URL?.replace(/\/$/, '');
  const endpoint = process.env.S3_ENDPOINT;
  const bucket = process.env.S3_BUCKET;
  const accessKey = process.env.S3_ACCESS_KEY;
  const secretKey = process.env.S3_SECRET_KEY;
  if (endpoint && bucket && accessKey && secretKey && publicBase) {
    const region = process.env.S3_REGION || 'auto';
    const target = new URL(endpoint);
    const canonicalUri = `${target.pathname.replace(/\/$/, '')}/${bucket}/${key}`.split('/').map((part) => encodeURIComponent(decodeURIComponent(part))).join('/');
    const requestUrl = new URL(canonicalUri, target.origin);
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = createHash('sha256').update(bytes).digest('hex');
    const canonicalHeaders = `host:${requestUrl.host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
    const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
    const canonicalRequest = `PUT\n${requestUrl.pathname}\n\n${canonicalHeaders}${signedHeaders}\n${payloadHash}`;
    const scope = `${dateStamp}/${region}/s3/aws4_request`;
    const stringToSign = `AWS4-HMAC-SHA256\n${amzDate}\n${scope}\n${createHash('sha256').update(canonicalRequest).digest('hex')}`;
    const hmac = (keyBytes, data) => createHmac('sha256', keyBytes).update(data).digest();
    const signingKey = hmac(hmac(hmac(hmac(Buffer.from(`AWS4${secretKey}`), dateStamp), region), 's3'), 'aws4_request');
    const signature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
    const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
    const response = await fetch(requestUrl, { method: 'PUT', headers: { 'content-type': mime, 'x-amz-date': amzDate, 'x-amz-content-sha256': payloadHash, authorization }, body: bytes, signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw Object.assign(new Error('Image storage is unavailable. Try again in a moment.'), { status: 502 });
    return `${publicBase}/${key}`;
  }
  if (isProduction) throw Object.assign(new Error('Photo uploads are temporarily unavailable until shared image storage is configured.'), { status: 503 });
  writeFileSync(join(uploadDir, key.replaceAll('/', '-')), bytes);
  return `/media/${key.replaceAll('/', '-')}`;
}

function removeLocalMedia(url) {
  if (typeof url !== 'string' || !url.startsWith('/media/')) return;
  const filename = url.slice('/media/'.length);
  if (!/^[A-Za-z0-9.-]+$/.test(filename)) return;
  try {
    unlinkSync(join(uploadDir, filename));
  } catch (error) {
    if (error?.code !== 'ENOENT') console.warn(`Could not remove local media ${filename}:`, error.message);
  }
}

async function notify(userId, fromUserId, type, message) {
  if (!userId || userId === fromUserId) return;
  await db.prepare('INSERT INTO notifications (id,user_id,from_user_id,type,message) VALUES (?,?,?,?,?)').run(id(), userId, fromUserId || null, type, message);
}

function schemeShape(row) {
  return { id: row.id, title: row.title, description: row.description, category: row.category,
    states: parseJson(row.states), crops: parseJson(row.crops), eligibility: row.eligibility,
    steps: parseJson(row.steps), officialUrl: row.official_url, updatedAt: row.updated_at };
}
async function listingShape(row) {
  const seller = row.seller_id ? { id: row.seller_id, name: row.seller_name, avatar: row.seller_avatar, is_expert: row.seller_is_expert } : await db.prepare('SELECT id,name,avatar,is_expert FROM users WHERE id=?').get(row.user_id);
  return { id: row.id, userId: row.user_id, seller: seller ? { id: seller.id, name: seller.name, avatar: seller.avatar, isExpert: Boolean(seller.is_expert) } : null,
    type: row.type, title: row.title, category: row.category, quantity: row.quantity, price: row.price,
    unit: row.unit, location: row.location, description: row.description, image: row.image, createdAt: row.created_at };
}

const demoMarketRows = [
  { state: 'Telangana', district: 'Nizamabad', market: 'Nizamabad', commodity: 'Paddy', variety: 'Common', minPrice: 2100, maxPrice: 2380, modalPrice: 2250, date: 'Illustrative sample' },
  { state: 'Punjab', district: 'Ludhiana', market: 'Ludhiana', commodity: 'Wheat', variety: 'Other', minPrice: 2275, maxPrice: 2450, modalPrice: 2350, date: 'Illustrative sample' },
  { state: 'Gujarat', district: 'Rajkot', market: 'Rajkot', commodity: 'Cotton', variety: 'Medium Staple', minPrice: 6900, maxPrice: 7450, modalPrice: 7200, date: 'Illustrative sample' },
  { state: 'Maharashtra', district: 'Nashik', market: 'Nashik', commodity: 'Onion', variety: 'Red', minPrice: 1100, maxPrice: 1900, modalPrice: 1500, date: 'Illustrative sample' }
];

async function marketPrices(state = '', commodity = '') {
  const resourceId = process.env.DATA_GOV_RESOURCE_ID;
  const apiKey = process.env.DATA_GOV_API_KEY;
  if (resourceId && apiKey) {
    const url = new URL(`https://api.data.gov.in/resource/${encodeURIComponent(resourceId)}`);
    url.searchParams.set('api-key', apiKey);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '100');
    if (state) url.searchParams.set('filters[state]', state);
    if (commodity) url.searchParams.set('filters[commodity]', commodity);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(9000) });
      if (response.ok) {
        const payload = await response.json();
        const records = (payload.records || []).map((record) => ({
          state: record.state || record.State || '', district: record.district || record.District || '',
          market: record.market || record.Market || '', commodity: record.commodity || record.Commodity || '',
          variety: record.variety || record.Variety || '', minPrice: Number(record.min_price ?? record.Min_Price) || null,
          maxPrice: Number(record.max_price ?? record.Max_Price) || null, modalPrice: Number(record.modal_price ?? record.Modal_Price) || null,
          date: record.arrival_date || record.Arrival_Date || record.date || ''
        }));
        return { rows: records, live: true, source: 'data.gov.in / AGMARKNET', updatedAt: new Date().toISOString(), notice: 'Wholesale modal prices; confirm quality, variety and arrival terms with the market.' };
      }
    } catch (error) { console.error('Mandi data source unavailable:', error.message); }
  }
  const filtered = demoMarketRows.filter((row) => (!state || row.state.toLowerCase().includes(state.toLowerCase())) && (!commodity || row.commodity.toLowerCase().includes(commodity.toLowerCase())));
  return { rows: filtered, live: false, source: 'Illustrative sample data', updatedAt: null, notice: 'Sample figures are for layout demonstration only, not current market prices. Configure DATA_GOV_RESOURCE_ID and DATA_GOV_API_KEY to show official AGMARKNET data.' };
}

async function weatherFor(location) {
  const query = cleanText(location, 100);
  if (!query) throw Object.assign(new Error('Add your district or town to your profile first.'), { status: 400 });
  const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
  geoUrl.searchParams.set('name', query);
  geoUrl.searchParams.set('count', '1');
  geoUrl.searchParams.set('language', 'en');
  geoUrl.searchParams.set('countryCode', 'IN');
  const geoResponse = await fetch(geoUrl, { signal: AbortSignal.timeout(9000) });
  if (!geoResponse.ok) throw Object.assign(new Error('Weather service is temporarily unavailable.'), { status: 502 });
  const geo = (await geoResponse.json()).results?.[0];
  if (!geo) throw Object.assign(new Error('We could not find that place. Add a town or district name in your profile.'), { status: 404 });
  const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
  forecastUrl.searchParams.set('latitude', geo.latitude);
  forecastUrl.searchParams.set('longitude', geo.longitude);
  forecastUrl.searchParams.set('current', 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m');
  forecastUrl.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max');
  forecastUrl.searchParams.set('timezone', 'auto');
  forecastUrl.searchParams.set('forecast_days', '5');
  const response = await fetch(forecastUrl, { signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw Object.assign(new Error('Weather service is temporarily unavailable.'), { status: 502 });
  const data = await response.json();
  const daily = { ...data.daily, weather_descriptions: (data.daily?.weather_code || []).map((code) => weatherLabels[code] || 'Weather conditions') };
  return { location: `${geo.name}${geo.admin1 ? `, ${geo.admin1}` : ''}`, current: { ...data.current, weather_description: weatherLabels[data.current?.weather_code] || 'Weather conditions' }, daily, source: 'Open-Meteo', updatedAt: data.current?.time };
}

const weatherLabels = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 80: 'Rain showers', 81: 'Rain showers', 82: 'Heavy showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail' };
const authAttempts = new Map();
const passwordResetAttempts = new Map();
const clientAddress = (req) => process.env.TRUST_PROXY === 'true' ? (req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown') : (req.socket.remoteAddress || 'unknown');

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const route = url.pathname;
  const method = req.method || 'GET';
  if (method === 'OPTIONS') return send(res, 204, '');
  const origin = req.headers.origin;
  if (isProduction && origin && !(() => {
    try { const parsed = new URL(origin); return parsed.host === (req.headers['x-forwarded-host'] || req.headers.host) && ['http:', 'https:'].includes(parsed.protocol); }
    catch { return false; }
  })()) return send(res, 403, { error: 'This request did not come from the KisanMilan site.' });
  if (route.startsWith('/api/') && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && req.headers['sec-fetch-site'] === 'cross-site') return send(res, 403, { error: 'Cross-site form submissions are not allowed.' });
  if (/^\/api\/auth\/(login|signup)$/.test(route) && method === 'POST') {
    const key = `${clientAddress(req)}:${route}`;
    const now = Date.now();
    const attempt = authAttempts.get(key) || { count: 0, reset: now + 15 * 60 * 1000 };
    if (attempt.reset < now) { attempt.count = 0; attempt.reset = now + 15 * 60 * 1000; }
    attempt.count += 1; authAttempts.set(key, attempt);
    if (attempt.count > 12) return send(res, 429, { error: 'Too many account attempts. Please wait a few minutes and try again.' }, { 'retry-after': String(Math.ceil((attempt.reset - now) / 1000)) });
  }
  if (route.startsWith('/media/')) {
    const filename = route.slice('/media/'.length);
    if (!/^[A-Za-z0-9._-]+$/.test(filename)) return send(res, 404, 'Not found');
    const file = join(uploadDir, filename);
    if (!existsSync(file)) return send(res, 404, 'Not found');
    const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' });
    return res.end(readFileSync(file));
  }
  if (route === '/api/health') {
    try { await db.exec('SELECT 1'); return send(res, 200, { ok: true, service: 'KisanMilan API' }); }
    catch { return send(res, 503, { ok: false, service: 'KisanMilan API' }); }
  }

  if (route === '/api/auth/signup' && method === 'POST') {
    const input = await body(req);
    const email = cleanText(input.email, 190).toLowerCase();
    const password = String(input.password || '');
    if (!/^\S+@\S+\.\S+$/.test(email)) return send(res, 400, { error: 'Enter a valid email address.' });
    if (password.length < 8) return send(res, 400, { error: 'Choose a password with at least 8 characters.' });
    if (await db.prepare('SELECT id FROM users WHERE email=?').get(email)) return send(res, 409, { error: 'An account with this email already exists.' });
    const userId = id();
    await db.prepare('INSERT INTO users (id,email,password_hash) VALUES (?,?,?)').run(userId, email, await hashPassword(password));
    await setSession(res, userId);
    return send(res, 201, { user: await shapeUser(await db.prepare('SELECT * FROM users WHERE id=?').get(userId), true) });
  }

  if (route === '/api/auth/login' && method === 'POST') {
    const input = await body(req);
    const identifier = cleanText(input.identifier ?? input.email, 190).toLowerCase();
    const user = await findAccountByIdentifier(identifier);
    if (!user || !(await verifyPassword(String(input.password || ''), user.password_hash))) return send(res, 401, { error: 'Email or password is incorrect.' });
    if (user.is_blocked) return send(res, 403, { error: 'This account is currently restricted. Contact the KisanMilan team.' });
    await setSession(res, user.id);
    return send(res, 200, { user: await shapeUser(user, true) });
  }

  if (route === '/api/auth/forgot-password' && method === 'POST') {
    const now = Date.now();
    const key = clientAddress(req);
    const attempt = passwordResetAttempts.get(key) || { count: 0, reset: now + 15 * 60 * 1000 };
    if (attempt.reset < now) { attempt.count = 0; attempt.reset = now + 15 * 60 * 1000; }
    attempt.count += 1; passwordResetAttempts.set(key, attempt);
    if (attempt.count > 5) return send(res, 429, { error: 'Too many reset requests. Please wait a few minutes and try again.' }, { 'retry-after': String(Math.ceil((attempt.reset - now) / 1000)) });
    const input = await body(req);
    const identifier = cleanText(input.identifier ?? input.email, 190).toLowerCase();
    if (!identifier) return send(res, 400, { error: 'Enter your email or username.' });
    if (!mailTransport) return send(res, 503, { error: 'Password reset email is not configured. Contact the KisanMilan administrator.' });

    const user = await findAccountByIdentifier(identifier);
    const email = user?.email;
    const existingCode = email ? await db.prepare('SELECT sent_at FROM password_reset_codes WHERE email=?').get(email) : null;
    if (existingCode && now - Number(existingCode.sent_at) < 60_000) {
      return send(res, 200, { message: 'If an account matches, a reset code was sent to its registered email address.' });
    }
    if (user && email) {
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      await db.prepare(`INSERT INTO password_reset_codes (email,code_hash,expires_at,attempts,sent_at)
        VALUES (?,?,?,?,?) ON CONFLICT (email) DO UPDATE SET code_hash=EXCLUDED.code_hash,
        expires_at=EXCLUDED.expires_at,attempts=0,sent_at=EXCLUDED.sent_at`)
        .run(email, await hashPassword(code), now + 10 * 60 * 1000, 0, now);
      try {
        await mailTransport.sendMail({
          from: smtpFrom,
          to: email,
          subject: 'Your KisanMilan password reset code',
          text: `Your KisanMilan password reset code is ${code}. It expires in 10 minutes. If you did not request this, you can ignore this email.`,
          html: `<p>Your KisanMilan password reset code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>This code expires in 10 minutes. If you did not request this, you can ignore this email.</p>`
        });
      } catch {
        console.error('Password reset email delivery failed. Check the SMTP provider configuration.');
      }
    }
    return send(res, 200, { message: 'If an account matches, a reset code was sent to its registered email address.' });
  }

  if (route === '/api/auth/reset-password' && method === 'POST') {
    const input = await body(req);
    const identifier = cleanText(input.identifier ?? input.email, 190).toLowerCase();
    const code = String(input.code || '').trim();
    const newPassword = String(input.newPassword || '');
    if (!identifier) return send(res, 400, { error: 'Enter your email or username.' });
    if (newPassword.length < 12) return send(res, 400, { error: 'Choose a new password with at least 12 characters.' });

    const account = await findAccountByIdentifier(identifier);
    const email = account?.email || '';
    const client = await pool.connect();
    let valid = false;
    try {
      await client.query('BEGIN');
      const reset = (await client.query('SELECT * FROM password_reset_codes WHERE email=$1 FOR UPDATE', [email])).rows[0];
      if (reset && Number(reset.expires_at) > Date.now() && reset.attempts < 5) {
        if (/^\d{6}$/.test(code) && await verifyPassword(code, reset.code_hash)) {
          if (account) {
            const update = await client.query('UPDATE users SET password_hash=$1,must_change_password=FALSE WHERE id=$2', [await hashPassword(newPassword), account.id]);
            if (update.rowCount) {
              await client.query('DELETE FROM sessions WHERE user_id=$1', [account.id]);
              await client.query('DELETE FROM password_reset_codes WHERE email=$1', [email]);
              valid = true;
            }
          }
        }
        if (!valid) await client.query('UPDATE password_reset_codes SET attempts=attempts+1 WHERE email=$1', [email]);
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    if (!valid) return send(res, 400, { error: 'The reset code is invalid or expired. Request a new code and try again.' });
    return send(res, 200, { ok: true });
  }

  if (route === '/api/auth/logout' && method === 'POST') {
    const token = parseCookies(req)[cookieName];
    if (token) await db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hashToken(token));
    return send(res, 200, { ok: true }, { 'Set-Cookie': `${cookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${isProduction ? '; Secure' : ''}` });
  }

  const current = await authenticate(req);
  if (route === '/api/auth/me' && method === 'GET') return send(res, 200, { user: current ? await shapeUser(current, true) : null });
  if (route.startsWith('/api/') && route !== '/api/auth/me' && !current) return send(res, 401, { error: 'Please sign in to continue.' });
  if (current?.must_change_password && route !== '/api/auth/change-password') {
    return send(res, 403, { error: 'Change your temporary password before continuing.' });
  }

  if (route === '/api/auth/change-password' && method === 'POST') {
    const input = await body(req);
    const currentPassword = String(input.currentPassword || '');
    const newPassword = String(input.newPassword || '');
    if (!(await verifyPassword(currentPassword, current.password_hash))) return send(res, 401, { error: 'The current password is incorrect.' });
    if (newPassword.length < 12) return send(res, 400, { error: 'Choose a new password with at least 12 characters.' });
    if (await verifyPassword(newPassword, current.password_hash)) return send(res, 400, { error: 'Choose a password you have not used for this account.' });
    await db.prepare('UPDATE users SET password_hash=?,must_change_password=FALSE WHERE id=?').run(await hashPassword(newPassword), current.id);
    const sessionToken = parseCookies(req)[cookieName];
    if (sessionToken) await db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').run(current.id, hashToken(sessionToken));
    return send(res, 200, { user: await shapeUser(await db.prepare('SELECT * FROM users WHERE id=?').get(current.id), true) });
  }

  if (route === '/api/auth/change-email' && method === 'POST') {
    const input = await body(req);
    const currentPassword = String(input.currentPassword || '');
    const newEmail = cleanText(input.newEmail, 190).toLowerCase();
    if (!(await verifyPassword(currentPassword, current.password_hash))) return send(res, 401, { error: 'The current password is incorrect.' });
    if (!/^\S+@\S+\.\S+$/.test(newEmail)) return send(res, 400, { error: 'Enter a valid email address.' });
    if (newEmail === current.email) return send(res, 400, { error: 'Enter a different email address.' });
    if (await db.prepare('SELECT id FROM users WHERE email=? AND id<>?').get(newEmail, current.id)) return send(res, 409, { error: 'That email is already connected to another account.' });
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('UPDATE users SET email=$1 WHERE id=$2', [newEmail, current.id]);
      await client.query('DELETE FROM password_reset_codes WHERE email=$1', [current.email]);
      const sessionToken = parseCookies(req)[cookieName];
      if (sessionToken) await client.query('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [current.id, hashToken(sessionToken)]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
    return send(res, 200, { user: await shapeUser(await db.prepare('SELECT * FROM users WHERE id=?').get(current.id), true) });
  }

  if (route === '/api/profile' && method === 'PUT') {
    const input = await body(req);
    const name = cleanText(input.name, 80);
    const email = cleanText(input.email, 190).toLowerCase();
    const location = cleanText(input.location, 120);
    const bio = cleanText(input.bio, 600);
    const interests = Array.isArray(input.interests) ? [...new Set(input.interests.map((item) => cleanText(item, 40)).filter(Boolean))].slice(0, 12) : [];
    if (!name || !location || interests.length < 1) return send(res, 400, { error: 'Add your name, email, location and at least one farming interest.' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return send(res, 400, { error: 'Enter a valid email address.' });
    if (await db.prepare('SELECT id FROM users WHERE email=? AND id<>?').get(email, current.id)) return send(res, 409, { error: 'That email is already connected to another account.' });
    const avatar = input.avatar ? await persistImage(input.avatar) : cleanText(input.avatarUrl, 500);
    if (avatar && !avatar.startsWith('/media/') && !/^https:\/\//.test(avatar)) return send(res, 400, { error: 'Use a secure image URL for your profile photo.' });
    const state = cleanText(input.state, 100);
    const district = cleanText(input.district, 100);
    const crops = Array.isArray(input.crops) ? [...new Set(input.crops.map((item) => cleanText(item, 40)).filter(Boolean))].slice(0, 12) : [];
    const language = ['en', 'hi', 'pa', 'te', 'gu', 'mr'].includes(input.language) ? input.language : 'en';
    await db.prepare('UPDATE users SET name=?,email=?,location=?,state=?,district=?,crops=?,language=?,bio=?,interests=?,avatar=? WHERE id=?').run(name, email, location, state, district, JSON.stringify(crops), language, bio, JSON.stringify(interests), avatar || current.avatar || '', current.id);
    return send(res, 200, { user: await shapeUser(await db.prepare('SELECT * FROM users WHERE id=?').get(current.id), true) });
  }

  if (route === '/api/users' && method === 'GET') {
    const search = cleanText(url.searchParams.get('q'), 100).toLowerCase();
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 25));
    const usersRows = await db.prepare("SELECT * FROM users WHERE role<>'admin' AND is_blocked=FALSE AND id<>? AND (LOWER(name || ' ' || location || ' ' || interests || ' ' || crops) LIKE ?) ORDER BY is_expert DESC, name LIMIT ? OFFSET ?").all(current.id, `%${search}%`, limit, (page - 1) * limit);
    const [shapedUsers, followedRows] = await Promise.all([
      shapeUsers(usersRows),
      db.prepare('SELECT followed_id FROM follows WHERE follower_id=? AND followed_id=ANY(?)').all(current.id, usersRows.map((user) => user.id))
    ]);
    const followed = new Set(followedRows.map((row) => row.followed_id));
    const users = shapedUsers.map((user) => ({ ...user, isFollowing: followed.has(user.id) }));
    return send(res, 200, { users });
  }
  const profileMatch = route.match(/^\/api\/users\/([^/]+)$/);
  if (profileMatch && method === 'GET') {
    const user = await db.prepare('SELECT * FROM users WHERE id=? AND is_blocked=FALSE').get(decodeURIComponent(profileMatch[1]));
    if (!user) return send(res, 404, { error: 'Farmer not found.' });
    const profile = await shapeUser(user, user.id === current.id);
    profile.isFollowing = Boolean(await db.prepare('SELECT 1 FROM follows WHERE follower_id=? AND followed_id=?').get(current.id, user.id));
    return send(res, 200, { user: profile });
  }
  const followMatch = route.match(/^\/api\/users\/([^/]+)\/follow$/);
  if (followMatch && (method === 'POST' || method === 'DELETE')) {
    const targetId = decodeURIComponent(followMatch[1]);
    if (targetId === current.id) return send(res, 400, { error: 'You cannot follow your own account.' });
    const target = await db.prepare('SELECT * FROM users WHERE id=? AND is_blocked=FALSE').get(targetId);
    if (!target) return send(res, 404, { error: 'Farmer not found.' });
    if (method === 'POST') {
      const followResult = await db.prepare('INSERT OR IGNORE INTO follows (follower_id,followed_id) VALUES (?,?)').run(current.id, targetId);
      if (followResult.rowCount) await notify(targetId, current.id, 'follow', `${current.name || 'A farmer'} started following you`);
    } else await db.prepare('DELETE FROM follows WHERE follower_id=? AND followed_id=?').run(current.id, targetId);
    return send(res, 200, { user: await shapeUser(target), following: method === 'POST' });
  }

  if (route === '/api/posts' && method === 'GET') {
    const kind = url.searchParams.get('kind');
    const userId = url.searchParams.get('userId');
    let query = 'SELECT p.* FROM posts p JOIN users u ON u.id=p.user_id WHERE p.is_removed=FALSE AND u.is_blocked=FALSE';
    const params = [];
    if (kind) { query += ' AND p.kind=?'; params.push(kind); }
    if (userId) { query += ' AND p.user_id=?'; params.push(userId); }
    query += ' ORDER BY p.created_at DESC LIMIT 100';
    const posts = await shapePosts(await db.prepare(query).all(...params), current.id);
    return send(res, 200, { posts });
  }
  if (route === '/api/posts' && method === 'POST') {
    const input = await body(req);
    const content = cleanText(input.content, 2000);
    if (!content) return send(res, 400, { error: 'Write something before publishing.' });
    const postId = id();
    const image = await persistImage(input.image);
    const kind = input.kind === 'question' ? 'question' : 'post';
    const category = cleanText(input.category, 60);
    await db.prepare('INSERT INTO posts (id,user_id,content,image,kind,category) VALUES (?,?,?,?,?,?)').run(postId, current.id, content, image, kind, category);
    return send(res, 201, { post: await shapePost(await db.prepare('SELECT * FROM posts WHERE id=?').get(postId), current.id) });
  }
  const likeMatch = route.match(/^\/api\/posts\/([^/]+)\/like$/);
  if (likeMatch && method === 'POST') {
    const postId = decodeURIComponent(likeMatch[1]);
    const post = await db.prepare('SELECT * FROM posts WHERE id=? AND is_removed=FALSE').get(postId);
    if (!post) return send(res, 404, { error: 'Post not found.' });
    const existing = await db.prepare('SELECT 1 FROM likes WHERE post_id=? AND user_id=?').get(postId, current.id);
    if (existing) await db.prepare('DELETE FROM likes WHERE post_id=? AND user_id=?').run(postId, current.id);
    else {
      await db.prepare('INSERT OR IGNORE INTO likes (post_id,user_id) VALUES (?,?)').run(postId, current.id);
      await notify(post.user_id, current.id, 'like', `${current.name || 'A farmer'} liked your post`);
    }
    return send(res, 200, { post: await shapePost(post, current.id), liked: !existing });
  }
  const commentsMatch = route.match(/^\/api\/posts\/([^/]+)\/comments$/);
  if (commentsMatch && method === 'POST') {
    const postId = decodeURIComponent(commentsMatch[1]);
    const post = await db.prepare('SELECT * FROM posts WHERE id=? AND is_removed=FALSE').get(postId);
    if (!post) return send(res, 404, { error: 'Post not found.' });
    const input = await body(req);
    const text = cleanText(input.text, 1000);
    if (!text) return send(res, 400, { error: 'Write a reply first.' });
    const commentId = id();
    await db.prepare('INSERT INTO comments (id,post_id,user_id,text) VALUES (?,?,?,?)').run(commentId, postId, current.id, text);
    await notify(post.user_id, current.id, 'comment', `${current.name || 'A farmer'} replied to your post`);
    return send(res, 201, { post: await shapePost(post, current.id) });
  }
  const deletePostMatch = route.match(/^\/api\/posts\/([^/]+)$/);
  if (deletePostMatch && method === 'DELETE') {
    const postId = decodeURIComponent(deletePostMatch[1]);
    const post = await db.prepare('SELECT * FROM posts WHERE id=?').get(postId);
    if (!post) return send(res, 404, { error: 'Post not found.' });
    if (current.role !== 'admin' && post.user_id !== current.id) return send(res, 403, { error: 'You can remove only your own post.' });
    await db.prepare('UPDATE posts SET is_removed=TRUE WHERE id=?').run(postId);
    return send(res, 200, { ok: true });
  }

  if (route === '/api/notifications' && method === 'GET') {
    const notifications = (await db.prepare(`SELECT n.*,u.name,u.avatar FROM notifications n LEFT JOIN users u ON u.id=n.from_user_id WHERE n.user_id=? ORDER BY n.created_at DESC LIMIT 100`).all(current.id)).map((item) => ({
      id: item.id, type: item.type, from: { name: item.name || 'KisanMilan', avatar: item.avatar || '', userId: item.from_user_id || '' },
      message: item.message, timestamp: item.created_at, read: Boolean(item.read)
    }));
    return send(res, 200, { notifications });
  }
  const readMatch = route.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (readMatch && method === 'PATCH') {
    await db.prepare('UPDATE notifications SET read=TRUE WHERE id=? AND user_id=?').run(decodeURIComponent(readMatch[1]), current.id);
    return send(res, 200, { ok: true });
  }

  if (route === '/api/conversations' && method === 'GET') {
    const users = await db.prepare("SELECT u.* FROM users u WHERE u.id<>? AND u.role<>'admin' AND u.is_blocked=FALSE AND (EXISTS (SELECT 1 FROM messages m WHERE (m.from_user_id=u.id AND m.to_user_id=?) OR (m.from_user_id=? AND m.to_user_id=u.id)) OR EXISTS (SELECT 1 FROM follows f WHERE (f.follower_id=u.id AND f.followed_id=?) OR (f.follower_id=? AND f.followed_id=u.id))) ORDER BY u.name LIMIT 100").all(current.id, current.id, current.id, current.id, current.id);
    const conversations = await Promise.all(users.map(async (user) => {
      const [last, unread, shaped] = await Promise.all([
        db.prepare(`SELECT text,created_at,from_user_id FROM messages WHERE (from_user_id=? AND to_user_id=?) OR (from_user_id=? AND to_user_id=?) ORDER BY created_at DESC LIMIT 1`).get(current.id, user.id, user.id, current.id),
        db.prepare('SELECT COUNT(*) AS count FROM messages WHERE from_user_id=? AND to_user_id=? AND read=FALSE').get(user.id, current.id),
        shapeUser(user)
      ]);
      return { user: shaped, lastMessage: last?.text || '', time: last?.created_at || '', unread: Number(unread.count) };
    }));
    return send(res, 200, { conversations });
  }
  const messageMatch = route.match(/^\/api\/messages\/([^/]+)$/);
  if (messageMatch && method === 'GET') {
    const otherId = decodeURIComponent(messageMatch[1]);
    const messages = (await db.prepare(`SELECT m.*,u.name,u.avatar FROM messages m JOIN users u ON u.id=m.from_user_id WHERE (m.from_user_id=? AND m.to_user_id=?) OR (m.from_user_id=? AND m.to_user_id=?) ORDER BY m.created_at ASC LIMIT 300`).all(current.id, otherId, otherId, current.id)).map((item) => ({
      id: item.id, text: item.text, sender: item.from_user_id === current.id ? 'me' : 'other', userId: item.from_user_id,
      name: item.name, avatar: item.avatar, timestamp: item.created_at
    }));
    await db.prepare('UPDATE messages SET read=TRUE WHERE from_user_id=? AND to_user_id=?').run(otherId, current.id);
    return send(res, 200, { messages });
  }
  if (route === '/api/messages' && method === 'POST') {
    const input = await body(req);
    const toUserId = cleanText(input.toUserId, 100);
    const text = cleanText(input.text, 2000);
    const recipient = await db.prepare("SELECT id FROM users WHERE id=? AND role<>'admin' AND is_blocked=FALSE").get(toUserId);
    if (!recipient) return send(res, 404, { error: 'Farmer not found.' });
    if (!text) return send(res, 400, { error: 'Write a message first.' });
    const messageId = id();
    await db.prepare('INSERT INTO messages (id,from_user_id,to_user_id,text) VALUES (?,?,?,?)').run(messageId, current.id, toUserId, text);
    return send(res, 201, { ok: true, id: messageId });
  }

  if (route === '/api/reports' && method === 'POST') {
    const input = await body(req);
    const targetType = ['post', 'user', 'listing', 'question'].includes(input.targetType) ? input.targetType : '';
    const targetId = cleanText(input.targetId, 100);
    const reason = cleanText(input.reason, 500);
    if (!targetType || !targetId || !reason) return send(res, 400, { error: 'Choose a reason and submit the report again.' });
    await db.prepare('INSERT INTO reports (id,reporter_id,target_type,target_id,reason) VALUES (?,?,?,?,?)').run(id(), current.id, targetType, targetId, reason);
    return send(res, 201, { ok: true });
  }

  if (route === '/api/schemes' && method === 'GET') {
    const state = cleanText(url.searchParams.get('state'), 100).toLowerCase();
    const crop = cleanText(url.searchParams.get('crop'), 60).toLowerCase();
    const schemes = (await db.prepare('SELECT * FROM schemes ORDER BY title').all()).map(schemeShape).filter((scheme) => {
      const stateMatch = !state || !scheme.states.length || scheme.states.some((item) => item.toLowerCase() === state);
      const cropMatch = !crop || !scheme.crops.length || scheme.crops.some((item) => item.toLowerCase() === crop);
      return stateMatch && cropMatch;
    });
    return send(res, 200, { schemes });
  }
  if (route === '/api/admin/schemes' && method === 'POST') {
    if (current.role !== 'admin') return send(res, 403, { error: 'Admin access is required.' });
    const input = await body(req);
    const title = cleanText(input.title, 180);
    const officialUrl = cleanText(input.officialUrl, 500);
    if (!title || !/^https:\/\//.test(officialUrl)) return send(res, 400, { error: 'Add a scheme name and a secure official URL.' });
    const schemeId = id();
    await db.prepare('INSERT INTO schemes (id,title,description,category,states,crops,eligibility,steps,official_url,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(
      schemeId, title, cleanText(input.description, 1200), cleanText(input.category, 80), JSON.stringify(input.states || []), JSON.stringify(input.crops || []),
      cleanText(input.eligibility, 1200), JSON.stringify(input.steps || []), officialUrl, new Date().toISOString().slice(0, 10));
    return send(res, 201, { scheme: schemeShape(await db.prepare('SELECT * FROM schemes WHERE id=?').get(schemeId)) });
  }

  if (route === '/api/resources' && method === 'GET') return send(res, 200, { resources: await db.prepare('SELECT * FROM resources ORDER BY title').all() });
  if (route === '/api/weather' && method === 'GET') {
    const location = cleanText(url.searchParams.get('location') || current.location, 100);
    const weather = await weatherFor(location);
    return send(res, 200, { weather });
  }
  if (route === '/api/market-prices' && method === 'GET') {
    return send(res, 200, await marketPrices(cleanText(url.searchParams.get('state'), 100), cleanText(url.searchParams.get('commodity'), 80)));
  }

  if (route === '/api/listings' && method === 'GET') {
    const type = url.searchParams.get('type');
    const search = cleanText(url.searchParams.get('q'), 100).toLowerCase();
    let query = "SELECT l.*,u.id AS seller_id,u.name AS seller_name,u.avatar AS seller_avatar,u.is_expert AS seller_is_expert FROM listings l JOIN users u ON u.id=l.user_id WHERE l.status='active'";
    const params = [];
    if (type === 'buy' || type === 'sell') { query += ' AND l.type=?'; params.push(type); }
    if (search) { query += ' AND (l.title ILIKE ? OR l.category ILIKE ? OR l.location ILIKE ? OR l.description ILIKE ?)'; params.push(...Array(4).fill(`%${search}%`)); }
    query += ' ORDER BY l.created_at DESC LIMIT 100';
    const listings = await db.prepare(query).all(...params);
    return send(res, 200, { listings: await Promise.all(listings.map(listingShape)) });
  }
  if (route === '/api/listings' && method === 'POST') {
    const input = await body(req);
    const type = input.type === 'buy' ? 'buy' : 'sell';
    const title = cleanText(input.title, 120);
    const location = cleanText(input.location || current.location, 120);
    if (!title || !location) return send(res, 400, { error: 'Add a listing title and location.' });
    const listingId = id();
    await db.prepare('INSERT INTO listings (id,user_id,type,title,category,quantity,price,unit,location,description,image) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(
      listingId, current.id, type, title, cleanText(input.category, 80), cleanText(input.quantity, 100),
      input.price === '' || input.price == null ? null : (Number.isFinite(Number(input.price)) && Number(input.price) >= 0 ? Number(input.price) : null), cleanText(input.unit, 30), location,
      cleanText(input.description, 1000), await persistImage(input.image));
    return send(res, 201, { listing: await listingShape(await db.prepare('SELECT * FROM listings WHERE id=?').get(listingId)) });
  }
  const listingMatch = route.match(/^\/api\/listings\/([^/]+)$/);
  if (listingMatch && method === 'DELETE') {
    const listing = await db.prepare('SELECT * FROM listings WHERE id=?').get(decodeURIComponent(listingMatch[1]));
    if (!listing) return send(res, 404, { error: 'Listing not found.' });
    if (current.role !== 'admin' && listing.user_id !== current.id) return send(res, 403, { error: 'You can remove only your own listing.' });
    await db.prepare("UPDATE listings SET status='removed' WHERE id=?").run(listing.id);
    return send(res, 200, { ok: true });
  }

  if (route === '/api/admin/overview' && method === 'GET') {
    if (current.role !== 'admin') return send(res, 403, { error: 'Admin access is required.' });
    const [userRows, postRows, reports, usersCount, todayUsersCount, postsCount, likesCount, commentsCount, reportCount, listingsCount] = await Promise.all([
      db.prepare("SELECT * FROM users WHERE role<>'admin' ORDER BY joined_at DESC LIMIT 100").all(),
      db.prepare('SELECT * FROM posts WHERE is_removed=FALSE ORDER BY created_at DESC LIMIT 100').all(),
      db.prepare(`SELECT r.*,u.name AS reporter_name FROM reports r JOIN users u ON u.id=r.reporter_id ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, r.created_at DESC LIMIT 100`).all(),
      db.prepare("SELECT COUNT(*) AS count FROM users WHERE role<>'admin'").get(),
      db.prepare("SELECT COUNT(*) AS count FROM users WHERE role<>'admin' AND (joined_at AT TIME ZONE 'Asia/Kolkata')::date=(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date").get(),
      db.prepare('SELECT COUNT(*) AS count FROM posts WHERE is_removed=FALSE').get(),
      db.prepare('SELECT COUNT(*) AS count FROM likes').get(),
      db.prepare('SELECT COUNT(*) AS count FROM comments').get(),
      db.prepare("SELECT COUNT(*) AS count FROM reports WHERE status='open'").get(),
      db.prepare("SELECT COUNT(*) AS count FROM listings WHERE status='active'").get()
    ]);
    const [users, posts] = await Promise.all([
      shapeUsers(userRows, true),
      shapePosts(postRows, current.id)
    ]);
    return send(res, 200, { users, posts, reports, counts: {
      users: Number(usersCount.count), todayUsers: Number(todayUsersCount.count), posts: Number(postsCount.count), likes: Number(likesCount.count), comments: Number(commentsCount.count),
      openReports: Number(reportCount.count), listings: Number(listingsCount.count)
    } });
  }
  if (route === '/api/admin/users' && method === 'GET') {
    if (current.role !== 'admin') return send(res, 403, { error: 'Admin access is required.' });
    const search = cleanText(url.searchParams.get('q'), 100).toLowerCase();
    const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit')) || 25));
    const pattern = `%${search}%`;
    const [count, rows] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS count FROM users WHERE role<>'admin' AND LOWER(name || ' ' || email || ' ' || location) LIKE ?").get(pattern),
      db.prepare("SELECT * FROM users WHERE role<>'admin' AND LOWER(name || ' ' || email || ' ' || location) LIKE ? ORDER BY joined_at DESC LIMIT ? OFFSET ?").all(pattern, limit, (page - 1) * limit)
    ]);
    return send(res, 200, { users: await shapeUsers(rows, true), total: Number(count.count), page, limit });
  }
  const deleteUserMatch = route.match(/^\/api\/admin\/users\/([^/]+)$/);
  if (deleteUserMatch && method === 'DELETE') {
    if (current.role !== 'admin') return send(res, 403, { error: 'Admin access is required.' });
    const targetId = decodeURIComponent(deleteUserMatch[1]);
    const client = await pool.connect();
    let media = [];
    try {
      await client.query('BEGIN');
      const target = (await client.query("SELECT id,email,avatar FROM users WHERE id=$1 AND role<>'admin' FOR UPDATE", [targetId])).rows[0];
      if (!target) {
        await client.query('ROLLBACK');
        return send(res, 404, { error: 'Farmer account not found.' });
      }
      const [posts, listings] = await Promise.all([
        client.query('SELECT id,image FROM posts WHERE user_id=$1', [targetId]),
        client.query('SELECT id,image FROM listings WHERE user_id=$1', [targetId])
      ]);
      const postIds = posts.rows.map((post) => post.id);
      const listingIds = listings.rows.map((listing) => listing.id);
      await client.query("DELETE FROM reports WHERE reporter_id=$1 OR (target_type='user' AND target_id=$1) OR (target_type='post' AND target_id=ANY($2::text[])) OR (target_type='listing' AND target_id=ANY($3::text[]))", [targetId, postIds, listingIds]);
      await client.query('DELETE FROM password_reset_codes WHERE email=$1', [target.email]);
      await client.query("DELETE FROM users WHERE id=$1 AND role<>'admin'", [targetId]);
      await client.query('COMMIT');
      media = [target.avatar, ...posts.rows.map((post) => post.image), ...listings.rows.map((listing) => listing.image)];
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
    for (const url of new Set(media)) removeLocalMedia(url);
    return send(res, 200, { ok: true });
  }
  const temporaryPasswordMatch = route.match(/^\/api\/admin\/users\/([^/]+)\/temporary-password$/);
  if (temporaryPasswordMatch && method === 'POST') {
    if (current.role !== 'admin') return send(res, 403, { error: 'Admin access is required.' });
    const targetId = decodeURIComponent(temporaryPasswordMatch[1]);
    const target = await db.prepare("SELECT id,email FROM users WHERE id=? AND role<>'admin'").get(targetId);
    if (!target) return send(res, 404, { error: 'Farmer account not found.' });
    const temporaryPassword = randomBytes(12).toString('base64url');
    await db.prepare('UPDATE users SET password_hash=?,must_change_password=TRUE WHERE id=?').run(await hashPassword(temporaryPassword), targetId);
    await db.prepare('DELETE FROM sessions WHERE user_id=?').run(targetId);
    return send(res, 200, { email: target.email, temporaryPassword });
  }
  const adminUserMatch = route.match(/^\/api\/admin\/users\/([^/]+)\/(block|expert)$/);
  if (adminUserMatch && method === 'PATCH') {
    if (current.role !== 'admin') return send(res, 403, { error: 'Admin access is required.' });
    const targetId = decodeURIComponent(adminUserMatch[1]);
    if (targetId === current.id) return send(res, 400, { error: 'You cannot change your own admin account here.' });
    const input = await body(req);
    if (adminUserMatch[2] === 'block') await db.prepare("UPDATE users SET is_blocked=? WHERE id=? AND role<>'admin'").run(Boolean(input.blocked), targetId);
    else await db.prepare("UPDATE users SET is_expert=? WHERE id=? AND role<>'admin'").run(Boolean(input.isExpert), targetId);
    return send(res, 200, { user: await shapeUser(await db.prepare('SELECT * FROM users WHERE id=?').get(targetId), true) });
  }
  const reportMatch = route.match(/^\/api\/admin\/reports\/([^/]+)\/resolve$/);
  if (reportMatch && method === 'PATCH') {
    if (current.role !== 'admin') return send(res, 403, { error: 'Admin access is required.' });
    await db.prepare("UPDATE reports SET status='resolved' WHERE id=?").run(decodeURIComponent(reportMatch[1]));
    return send(res, 200, { ok: true });
  }

  if (route.startsWith('/api/')) return send(res, 404, { error: 'That KisanMilan API route was not found.' });
  if (isProduction) {
    const dist = join(root, 'dist');
    const requested = route === '/' ? 'index.html' : normalize(decodeURIComponent(route).replace(/^\/+/, ''));
    const file = resolve(dist, requested);
    if (!file.startsWith(`${dist}${sep}`) && file !== join(dist, 'index.html')) return send(res, 403, 'Forbidden');
    const target = existsSync(file) ? file : join(dist, 'index.html');
    if (existsSync(target)) {
      const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
      res.writeHead(200, { 'content-type': types[extname(target)] || 'application/octet-stream', 'cache-control': target.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable' });
      return res.end(readFileSync(target));
    }
  }
  return send(res, 404, 'Not found');
}

const port = Number(process.env.API_PORT || process.env.PORT || 3001);
const authCleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, attempt] of authAttempts) if (attempt.reset <= now) authAttempts.delete(key);
  void db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(now).catch((error) => console.error('Session cleanup failed:', error.message));
}, 60 * 60 * 1000);
authCleanup.unref();
const server = createServer(async (req, res) => {
  try { await handle(req, res); }
  catch (error) {
    console.error(error);
    if (!res.headersSent) send(res, error.status || 500, { error: error.status ? error.message : error.code === '23505' ? 'That email is already registered.' : 'Something went wrong. Please try again.' });
    else res.destroy();
  }
});
server.listen(port, '0.0.0.0', () => console.log(`KisanMilan API listening on http://localhost:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(async () => { clearInterval(authCleanup); await db.close(); process.exit(0); }));
