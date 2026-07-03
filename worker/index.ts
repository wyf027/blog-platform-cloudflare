/// <reference types="@cloudflare/workers-types" />

import { Hono } from 'hono'
import type { Context, Next } from 'hono'
import { getCookie } from 'hono/cookie'

type Env = {
  DB: D1Database
  GITHUB_CLIENT_ID?: string
  GITHUB_CLIENT_SECRET?: string
}

type AppEnv = {
  Bindings: Env
  Variables: {
    user: UserRow
  }
}

type UserRow = {
  id: string
  username: string
  email: string
  password_hash: string | null
  password_salt: string | null
  email_verified: 0 | 1
  avatar_url: string | null
  bio: string
  role: 'reader' | 'author' | 'editor' | 'super_admin'
  status: 'active' | 'disabled'
}

type ArticleRow = {
  id: string
  title: string
  slug: string
  summary: string
  body: string
  status: 'draft' | 'published' | 'archived'
  author_id: string
  category_id: string
  category_name: string
  category_slug: string
  author_name: string
  tags_json: string
  view_count: number
  published_at: string | null
  created_at: string
  updated_at: string
}

type CategoryRow = {
  id: string
  name: string
  slug: string
  description: string
}

type CommentRow = {
  id: string
  article_id: string
  article_title?: string
  author_name: string
  content: string
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
}

const SESSION_COOKIE = 'blog_session'
const PUBLIC_ARTICLE_SELECT = `
  SELECT
    articles.*,
    categories.name AS category_name,
    categories.slug AS category_slug,
    users.username AS author_name
  FROM articles
  JOIN categories ON categories.id = articles.category_id
  JOIN users ON users.id = articles.author_id
`

function ok(data: unknown, status = 200) {
  return Response.json({ data, error: null, requestId: crypto.randomUUID() }, { status })
}

function fail(code: string, message: string, status = 400) {
  return Response.json(
    { data: null, error: { code, message }, requestId: crypto.randomUUID() },
    { status },
  )
}

async function readJson(request: Request) {
  try {
    return (await request.json()) as Record<string, unknown>
  } catch {
    return null
  }
}

function cleanText(value: unknown, max = 200) {
  if (typeof value !== 'string') {
    return null
  }

  const cleaned = value.trim().replace(/\s+/g, ' ')
  return cleaned.length > 0 && cleaned.length <= max ? cleaned : null
}

function cleanLongText(value: unknown, max = 20000) {
  if (typeof value !== 'string') {
    return null
  }

  const cleaned = value.trim()
  return cleaned.length > 0 && cleaned.length <= max ? cleaned : null
}

function parseTags(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 8)
}

function toArticle(row: ArticleRow) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    summary: row.summary,
    body: row.body,
    status: row.status,
    author: { id: row.author_id, name: row.author_name },
    category: { id: row.category_id, name: row.category_name, slug: row.category_slug },
    tags: JSON.parse(row.tags_json) as string[],
    viewCount: row.view_count,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toComment(row: CommentRow) {
  return {
    id: row.id,
    articleId: row.article_id,
    articleTitle: row.article_title,
    authorName: row.author_name,
    content: row.content,
    status: row.status,
    createdAt: row.created_at,
  }
}

function toUser(row: UserRow) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    avatarUrl: row.avatar_url,
  }
}

async function sha256Hex(input: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input))
  return [...new Uint8Array(hash)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

async function hashPassword(password: string, salt: string) {
  return sha256Hex(`${salt}:${password}`)
}

async function getUserBySession(db: D1Database, token: string | undefined) {
  if (!token) {
    return null
  }

  const tokenHash = await sha256Hex(token)
  return db
    .prepare(
      `SELECT users.*
       FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ?1
         AND sessions.expires_at > ?2
         AND users.status = 'active'`,
    )
    .bind(tokenHash, new Date().toISOString())
    .first<UserRow>()
}

async function createSession(db: D1Database, userId: string) {
  const token = crypto.randomUUID()
  const tokenHash = await sha256Hex(token)
  const sessionId = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  await db
    .prepare(
      `INSERT INTO sessions (id, user_id, token_hash, expires_at)
       VALUES (?1, ?2, ?3, ?4)`,
    )
    .bind(sessionId, userId, tokenHash, expiresAt)
    .run()

  return { token, expiresAt }
}

function sessionCookie(c: Context<AppEnv>, token: string) {
  const secure = new URL(c.req.url).protocol === 'https:' ? '; Secure' : ''
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${
    7 * 24 * 60 * 60
  }${secure}`
}

function clearSessionCookie() {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
}

function okWithCookie(c: Context<AppEnv>, data: unknown, token: string, status = 200) {
  return Response.json(
    { data, error: null, requestId: crypto.randomUUID() },
    { status, headers: { 'set-cookie': sessionCookie(c, token) } },
  )
}

function redirectWithCookie(c: Context<AppEnv>, location: string, token: string) {
  return new Response(null, {
    status: 302,
    headers: {
      location,
      'set-cookie': sessionCookie(c, token),
    },
  })
}

function sanitizeRedirect(value: string | null) {
  return value && value.startsWith('/') && !value.startsWith('//') ? value : '/admin'
}

async function requireUser(c: Context<AppEnv>, next: Next) {
  const user = await getUserBySession(c.env.DB, getCookie(c, SESSION_COOKIE))
  if (!user) {
    return c.json(
      { data: null, error: { code: 'UNAUTHORIZED', message: 'Please sign in.' } },
      401,
    )
  }

  c.set('user', user)
  await next()
}

function canManageContent(user: UserRow) {
  return user.role === 'super_admin' || user.role === 'editor' || user.role === 'author'
}

function readArticlePayload(body: Record<string, unknown> | null, allowArchived = false) {
  const title = cleanText(body?.title, 160)
  const slug = cleanText(body?.slug, 120)?.toLowerCase()
  const summary = cleanText(body?.summary, 300)
  const articleBody = cleanLongText(body?.body)
  const categoryId = cleanText(body?.categoryId, 80)
  const status =
    body?.status === 'published' || (allowArchived && body?.status === 'archived')
      ? body.status
      : 'draft'
  const tags = parseTags(body?.tags)

  if (!title || !slug || !summary || !articleBody || !categoryId) {
    return null
  }

  return { title, slug, summary, articleBody, categoryId, status, tags }
}

const app = new Hono<AppEnv>()

app.get('/api/health', (c) => c.json({ ok: true, storage: 'cloudflare-d1' }))

app.get('/api/public/categories', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, name, slug, description FROM categories ORDER BY name ASC',
  ).all<CategoryRow>()
  return ok({ categories: results })
})

app.get('/api/public/articles', async (c) => {
  const category = c.req.query('category')
  const q = c.req.query('q')?.trim()
  const where = ["articles.status = 'published'"]
  const binds: string[] = []

  if (category) {
    binds.push(category)
    where.push(`categories.slug = ?${binds.length}`)
  }

  if (q) {
    binds.push(`%${q.toLowerCase()}%`)
    const param = `?${binds.length}`
    where.push(
      `(lower(articles.title) LIKE ${param}
        OR lower(articles.summary) LIKE ${param}
        OR lower(articles.body) LIKE ${param})`,
    )
  }

  const { results } = await c.env.DB.prepare(
    `${PUBLIC_ARTICLE_SELECT}
     WHERE ${where.join(' AND ')}
     ORDER BY articles.published_at DESC`,
  )
    .bind(...binds)
    .all<ArticleRow>()

  return ok({ articles: results.map(toArticle) })
})

app.get('/api/public/articles/:slug', async (c) => {
  const slug = c.req.param('slug')
  const article = await c.env.DB.prepare(
    `${PUBLIC_ARTICLE_SELECT}
     WHERE articles.slug = ?1 AND articles.status = 'published'`,
  )
    .bind(slug)
    .first<ArticleRow>()

  if (!article) {
    return fail('NOT_FOUND', 'Article not found.', 404)
  }

  await c.env.DB.prepare('UPDATE articles SET view_count = view_count + 1 WHERE id = ?1')
    .bind(article.id)
    .run()

  const { results: comments } = await c.env.DB.prepare(
    `SELECT id, article_id, author_name, content, status, created_at
     FROM comments
     WHERE article_id = ?1 AND status = 'approved'
     ORDER BY created_at ASC`,
  )
    .bind(article.id)
    .all<CommentRow>()

  return ok({ article: toArticle(article), comments: comments.map(toComment) })
})

app.post('/api/public/articles/:id/comments', async (c) => {
  const body = await readJson(c.req.raw)
  const authorName = cleanText(body?.authorName, 80)
  const content = cleanLongText(body?.content, 1000)

  if (!authorName || !content) {
    return fail('VALIDATION_ERROR', 'Author name and content are required.')
  }

  const article = await c.env.DB.prepare(
    "SELECT id FROM articles WHERE id = ?1 AND status = 'published'",
  )
    .bind(c.req.param('id'))
    .first<{ id: string }>()

  if (!article) {
    return fail('NOT_FOUND', 'Article not found.', 404)
  }

  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    `INSERT INTO comments (id, article_id, author_name, content, status)
     VALUES (?1, ?2, ?3, ?4, 'pending')`,
  )
    .bind(id, article.id, authorName, content)
    .run()

  return ok({ comment: { id, status: 'pending' } }, 201)
})

app.post('/api/auth/register', async (c) => {
  const body = await readJson(c.req.raw)
  const email = cleanText(body?.email, 160)?.toLowerCase()
  const username = cleanText(body?.username, 80)
  const password = cleanText(body?.password, 120)

  if (!email || !username || !password || password.length < 8) {
    return fail('VALIDATION_ERROR', 'Valid email, username and 8+ char password are required.')
  }

  const existing = await c.env.DB.prepare('SELECT id FROM users WHERE email = ?1')
    .bind(email)
    .first<{ id: string }>()
  if (existing) {
    return fail('EMAIL_EXISTS', 'Email is already registered.', 409)
  }

  const userId = crypto.randomUUID()
  const salt = crypto.randomUUID()
  const passwordHash = await hashPassword(password, salt)

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO users (
        id, username, email, password_hash, password_salt, email_verified, role, status
      ) VALUES (?1, ?2, ?3, ?4, ?5, 0, 'reader', 'active')`,
    ).bind(userId, username, email, passwordHash, salt),
    c.env.DB.prepare(
      `INSERT INTO user_identities (id, user_id, provider, provider_user_id, provider_email)
       VALUES (?1, ?2, 'password', NULL, ?3)`,
    ).bind(crypto.randomUUID(), userId, email),
  ])

  const session = await createSession(c.env.DB, userId)
  return okWithCookie(c, { user: { id: userId, username, email, role: 'reader' } }, session.token, 201)
})

app.post('/api/auth/login', async (c) => {
  const body = await readJson(c.req.raw)
  const email = cleanText(body?.email, 160)?.toLowerCase()
  const password = cleanText(body?.password, 120)

  if (!email || !password) {
    return fail('VALIDATION_ERROR', 'Email and password are required.')
  }

  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?1')
    .bind(email)
    .first<UserRow>()

  if (!user || !user.password_hash || !user.password_salt || user.status !== 'active') {
    return fail('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
  }

  const passwordHash = await hashPassword(password, user.password_salt)
  if (passwordHash !== user.password_hash) {
    return fail('INVALID_CREDENTIALS', 'Invalid email or password.', 401)
  }

  const session = await createSession(c.env.DB, user.id)
  return okWithCookie(c, { user: toUser(user) }, session.token)
})

app.get('/api/auth/github/start', async (c) => {
  const clientId = c.env.GITHUB_CLIENT_ID
  if (!clientId) {
    return fail('GITHUB_NOT_CONFIGURED', 'GitHub client id is not configured.', 501)
  }

  const state = crypto.randomUUID()
  const redirectTo = sanitizeRedirect(c.req.query('redirectTo') ?? null)
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()
  await c.env.DB.prepare(
    `INSERT INTO oauth_states (state, provider, redirect_to, expires_at)
     VALUES (?1, 'github', ?2, ?3)`,
  )
    .bind(state, redirectTo, expiresAt)
    .run()

  const origin = new URL(c.req.url).origin
  const authorize = new URL('https://github.com/login/oauth/authorize')
  authorize.searchParams.set('client_id', clientId)
  authorize.searchParams.set('redirect_uri', `${origin}/api/auth/github/callback`)
  authorize.searchParams.set('scope', 'read:user user:email')
  authorize.searchParams.set('state', state)

  return c.redirect(authorize.toString(), 302)
})

app.get('/api/auth/github/callback', async (c) => {
  const code = c.req.query('code')
  const state = c.req.query('state')

  if (!code || !state) {
    return fail('INVALID_OAUTH_CALLBACK', 'Missing OAuth code or state.')
  }

  const savedState = await c.env.DB.prepare(
    `SELECT state, redirect_to, expires_at
     FROM oauth_states
     WHERE state = ?1 AND provider = 'github'`,
  )
    .bind(state)
    .first<{ state: string; redirect_to: string; expires_at: string }>()

  await c.env.DB.prepare('DELETE FROM oauth_states WHERE state = ?1').bind(state).run()

  if (!savedState || savedState.expires_at <= new Date().toISOString()) {
    return fail('INVALID_OAUTH_STATE', 'OAuth state is invalid or expired.')
  }

  if (!c.env.GITHUB_CLIENT_ID || !c.env.GITHUB_CLIENT_SECRET) {
    return c.redirect(`${savedState.redirect_to}?oauth=github-secret-required`, 302)
  }

  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'user-agent': 'blog-platform-cloudflare',
    },
    body: JSON.stringify({
      client_id: c.env.GITHUB_CLIENT_ID,
      client_secret: c.env.GITHUB_CLIENT_SECRET,
      code,
    }),
  })
  const tokenBody = (await tokenResponse.json()) as { access_token?: string }
  if (!tokenBody.access_token) {
    return fail('GITHUB_TOKEN_FAILED', 'Failed to exchange GitHub token.', 401)
  }

  const githubHeaders = {
    accept: 'application/vnd.github+json',
    authorization: `Bearer ${tokenBody.access_token}`,
    'user-agent': 'blog-platform-cloudflare',
  }
  const githubUser = (await (
    await fetch('https://api.github.com/user', { headers: githubHeaders })
  ).json()) as { id: number; login: string; avatar_url?: string }
  const emails = (await (
    await fetch('https://api.github.com/user/emails', { headers: githubHeaders })
  ).json()) as Array<{ email: string; primary: boolean; verified: boolean }>

  const email = emails.find((item) => item.primary && item.verified)?.email
  if (!email) {
    return c.redirect(`${savedState.redirect_to}?oauth=github-email-required`, 302)
  }

  let user = await c.env.DB.prepare(
    `SELECT users.*
     FROM user_identities
     JOIN users ON users.id = user_identities.user_id
     WHERE user_identities.provider = 'github'
       AND user_identities.provider_user_id = ?1`,
  )
    .bind(String(githubUser.id))
    .first<UserRow>()

  if (!user) {
    user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?1')
      .bind(email.toLowerCase())
      .first<UserRow>()
  }

  if (!user) {
    const userId = crypto.randomUUID()
    await c.env.DB.prepare(
      `INSERT INTO users (
        id, username, email, email_verified, avatar_url, role, status
      ) VALUES (?1, ?2, ?3, 1, ?4, 'reader', 'active')`,
    )
      .bind(userId, githubUser.login, email.toLowerCase(), githubUser.avatar_url ?? null)
      .run()
    user = (await c.env.DB.prepare('SELECT * FROM users WHERE id = ?1')
      .bind(userId)
      .first<UserRow>())!
  }

  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO user_identities (
      id, user_id, provider, provider_user_id, provider_email
    ) VALUES (?1, ?2, 'github', ?3, ?4)`,
  )
    .bind(crypto.randomUUID(), user.id, String(githubUser.id), email.toLowerCase())
    .run()

  const session = await createSession(c.env.DB, user.id)
  return redirectWithCookie(c, savedState.redirect_to, session.token)
})

app.get('/api/me/profile', async (c) => {
  const user = await getUserBySession(c.env.DB, getCookie(c, SESSION_COOKIE))
  return ok({ user: user ? toUser(user) : null })
})

app.post('/api/auth/logout', async (c) => {
  const token = getCookie(c, SESSION_COOKIE)
  if (token) {
    await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1')
      .bind(await sha256Hex(token))
      .run()
  }
  return new Response(null, { status: 204, headers: { 'set-cookie': clearSessionCookie() } })
})

app.use('/api/admin/*', requireUser)

app.get('/api/admin/dashboard', async (c) => {
  const [articleCount, pendingComments, userCount] = await Promise.all([
    c.env.DB.prepare('SELECT COUNT(*) AS count FROM articles').first<{ count: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) AS count FROM comments WHERE status = 'pending'").first<{
      count: number
    }>(),
    c.env.DB.prepare('SELECT COUNT(*) AS count FROM users').first<{ count: number }>(),
  ])

  return ok({
    user: toUser(c.get('user')),
    counts: {
      articles: articleCount?.count ?? 0,
      pendingComments: pendingComments?.count ?? 0,
      users: userCount?.count ?? 0,
    },
  })
})

app.get('/api/admin/articles', async (c) => {
  const { results } = await c.env.DB.prepare(
    `${PUBLIC_ARTICLE_SELECT}
     ORDER BY articles.updated_at DESC`,
  ).all<ArticleRow>()
  return ok({ articles: results.map(toArticle) })
})

app.get('/api/admin/articles/:id', async (c) => {
  const article = await c.env.DB.prepare(
    `${PUBLIC_ARTICLE_SELECT}
     WHERE articles.id = ?1`,
  )
    .bind(c.req.param('id'))
    .first<ArticleRow>()

  if (!article) {
    return fail('NOT_FOUND', 'Article not found.', 404)
  }

  return ok({ article: toArticle(article) })
})

app.post('/api/admin/articles', async (c) => {
  const user = c.get('user')
  if (!canManageContent(user)) {
    return fail('FORBIDDEN', 'You do not have permission to manage articles.', 403)
  }

  const body = await readJson(c.req.raw)
  const payload = readArticlePayload(body)
  if (!payload) {
    return fail('VALIDATION_ERROR', 'Title, slug, summary, body and category are required.')
  }

  const duplicate = await c.env.DB.prepare('SELECT id FROM articles WHERE slug = ?1')
    .bind(payload.slug)
    .first<{ id: string }>()
  if (duplicate) {
    return fail('SLUG_EXISTS', 'Article slug already exists.', 409)
  }

  const id = crypto.randomUUID()
  const now = new Date().toISOString()
  await c.env.DB.prepare(
    `INSERT INTO articles (
      id, title, slug, summary, body, status, author_id, category_id,
      tags_json, published_at, created_at, updated_at
    ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`,
  )
    .bind(
      id,
      payload.title,
      payload.slug,
      payload.summary,
      payload.articleBody,
      payload.status,
      user.id,
      payload.categoryId,
      JSON.stringify(payload.tags),
      payload.status === 'published' ? now : null,
      now,
      now,
    )
    .run()

  return ok(
    { article: { id, title: payload.title, slug: payload.slug, status: payload.status } },
    201,
  )
})

app.put('/api/admin/articles/:id', async (c) => {
  const user = c.get('user')
  if (!canManageContent(user)) {
    return fail('FORBIDDEN', 'You do not have permission to manage articles.', 403)
  }

  const id = c.req.param('id')
  const existing = await c.env.DB.prepare('SELECT id, published_at FROM articles WHERE id = ?1')
    .bind(id)
    .first<{ id: string; published_at: string | null }>()
  if (!existing) {
    return fail('NOT_FOUND', 'Article not found.', 404)
  }

  const body = await readJson(c.req.raw)
  const payload = readArticlePayload(body, true)
  if (!payload) {
    return fail('VALIDATION_ERROR', 'Title, slug, summary, body and category are required.')
  }

  const duplicate = await c.env.DB.prepare(
    'SELECT id FROM articles WHERE slug = ?1 AND id <> ?2',
  )
    .bind(payload.slug, id)
    .first<{ id: string }>()
  if (duplicate) {
    return fail('SLUG_EXISTS', 'Article slug already exists.', 409)
  }

  const now = new Date().toISOString()
  const publishedAt =
    payload.status === 'published' ? existing.published_at ?? now : null

  await c.env.DB.prepare(
    `UPDATE articles
     SET title = ?1,
         slug = ?2,
         summary = ?3,
         body = ?4,
         status = ?5,
         category_id = ?6,
         tags_json = ?7,
         published_at = ?8,
         updated_at = ?9
     WHERE id = ?10`,
  )
    .bind(
      payload.title,
      payload.slug,
      payload.summary,
      payload.articleBody,
      payload.status,
      payload.categoryId,
      JSON.stringify(payload.tags),
      publishedAt,
      now,
      id,
    )
    .run()

  const article = await c.env.DB.prepare(
    `${PUBLIC_ARTICLE_SELECT}
     WHERE articles.id = ?1`,
  )
    .bind(id)
    .first<ArticleRow>()

  return ok({ article: article ? toArticle(article) : null })
})

app.get('/api/admin/comments', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT comments.*, articles.title AS article_title
     FROM comments
     JOIN articles ON articles.id = comments.article_id
     ORDER BY comments.created_at DESC`,
  ).all<CommentRow>()

  return ok({ comments: results.map(toComment) })
})

app.post('/api/admin/comments/:id/approve', async (c) => {
  await c.env.DB.prepare("UPDATE comments SET status = 'approved' WHERE id = ?1")
    .bind(c.req.param('id'))
    .run()
  return ok({ id: c.req.param('id'), status: 'approved' })
})

app.notFound(() => fail('NOT_FOUND', 'Not found.', 404))

export default app
