CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  password_salt TEXT,
  email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
  avatar_url TEXT,
  bio TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('reader', 'author', 'editor', 'super_admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS user_identities (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('password', 'github')),
  provider_user_id TEXT,
  provider_email TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_identities_provider_user
ON user_identities (provider, provider_user_id);

CREATE INDEX IF NOT EXISTS idx_user_identities_user
ON user_identities (user_id);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_sessions_token_hash
ON sessions (token_hash);

CREATE TABLE IF NOT EXISTS oauth_states (
  state TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('github')),
  redirect_to TEXT NOT NULL DEFAULT '/admin',
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  summary TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
  author_id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  view_count INTEGER NOT NULL DEFAULT 0,
  published_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (author_id) REFERENCES users(id),
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_articles_slug
ON articles (slug);

CREATE INDEX IF NOT EXISTS idx_articles_status_published
ON articles (status, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_articles_category_status
ON articles (category_id, status);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  article_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (article_id) REFERENCES articles(id)
);

CREATE INDEX IF NOT EXISTS idx_comments_article_status
ON comments (article_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_comments_status_created
ON comments (status, created_at DESC);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO categories (id, name, slug, description) VALUES
  ('cat-cloudflare', 'Cloudflare', 'cloudflare', 'Serverless, edge, storage and security notes.'),
  ('cat-product', 'Product', 'product', 'Product design and delivery notes.');

INSERT OR IGNORE INTO users (
  id, username, email, password_hash, password_salt, email_verified, role, status
) VALUES (
  'usr-admin',
  'Admin',
  'admin@example.com',
  'fa7d059b628a979ee7cf13d2ba67bf977b47d67a331809dcb9e2d3cdad941046',
  'seed-admin-salt',
  1,
  'super_admin',
  'active'
);

INSERT OR IGNORE INTO user_identities (id, user_id, provider, provider_user_id, provider_email) VALUES
  ('identity-admin-password', 'usr-admin', 'password', NULL, 'admin@example.com');

INSERT OR IGNORE INTO articles (
  id, title, slug, summary, body, status, author_id, category_id, tags_json, view_count, published_at
) VALUES
  (
    'art-cloudflare-stack',
    '用 Cloudflare 构建低运维博客平台',
    'cloudflare-blog-platform',
    'Workers、D1、R2 和 Turnstile 可以组合出一套低运维内容平台。',
    'Cloudflare Workers 负责 API 与静态资源托管，D1 存储文章、评论和用户数据，R2 负责媒体文件。这个 MVP 聚焦文章发布、搜索、评论审核和后台管理。',
    'published',
    'usr-admin',
    'cat-cloudflare',
    '["Cloudflare","Workers","D1"]',
    128,
    '2026-07-03T08:00:00.000Z'
  ),
  (
    'art-prd-to-spec',
    '从 PRD 到 Spec-kit 技术方案',
    'prd-to-spec-kit',
    '把产品需求拆成可验证的规格、计划、数据模型和 API 合同。',
    'Spec-kit 文档帮助团队把 PRD 转换为可执行的工程计划。本文示例包含功能规格、实现计划、数据模型、OpenAPI 合同和验收清单。',
    'published',
    'usr-admin',
    'cat-product',
    '["Spec-kit","PRD"]',
    64,
    '2026-07-03T09:30:00.000Z'
  );

INSERT OR IGNORE INTO comments (id, article_id, author_name, content, status) VALUES
  ('cmt-approved', 'art-cloudflare-stack', 'Reader', '这套 Cloudflare 技术栈很适合早期 MVP。', 'approved'),
  ('cmt-pending', 'art-cloudflare-stack', 'Pending Reader', '这是一条待审核评论。', 'pending');

INSERT OR IGNORE INTO settings (key, value) VALUES
  ('site_name', 'Edge Notes'),
  ('site_description', 'A Cloudflare-powered blog platform MVP.');
