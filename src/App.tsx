import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  GitBranch,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Newspaper,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sun,
} from 'lucide-react'

type ThemeMode = 'light' | 'dark'

type Category = {
  id: string
  name: string
  slug: string
  description: string
}

type Article = {
  id: string
  title: string
  slug: string
  summary: string
  body: string
  status: 'draft' | 'published' | 'archived'
  author: { id: string; name: string }
  category: { id: string; name: string; slug: string }
  tags: string[]
  viewCount: number
  publishedAt: string | null
  createdAt?: string
  updatedAt?: string
}

type Comment = {
  id: string
  articleId: string
  articleTitle?: string
  authorName: string
  content: string
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
}

type User = {
  id: string
  username: string
  email: string
  role: string
}

type Dashboard = {
  user: User
  counts: {
    articles: number
    pendingComments: number
    users: number
  }
}

type ApiResponse<T> = {
  data: T
  error: { code: string; message: string } | null
}

type ArticleForm = {
  title: string
  slug: string
  summary: string
  body: string
  categoryId: string
  status: 'draft' | 'published' | 'archived'
  tags: string
}

async function api<T>(path: string, init?: RequestInit) {
  const response = await fetch(path, {
    credentials: 'include',
    ...init,
    headers: {
      'content-type': 'application/json',
      ...init?.headers,
    },
  })

  if (response.status === 204) {
    return null as T
  }

  const body = (await response.json()) as ApiResponse<T>
  if (!response.ok || body.error) {
    throw new Error(body.error?.message ?? 'Request failed')
  }

  return body.data
}

function getInitialTheme(): ThemeMode {
  const storedTheme = window.localStorage.getItem('edge-notes-theme')
  if (storedTheme === 'light' || storedTheme === 'dark') {
    return storedTheme
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function formatDate(value: string | null) {
  if (!value) {
    return 'Draft'
  }

  return new Intl.DateTimeFormat('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

function createDefaultArticleForm(): ArticleForm {
  return {
    title: 'New Cloudflare article',
    slug: `new-cloudflare-article-${Date.now()}`,
    summary: 'A short summary for the new article.',
    body: 'This article was created from the admin console and stored in Cloudflare D1.',
    categoryId: '',
    status: 'published',
    tags: 'Cloudflare,MVP',
  }
}

function articleToForm(article: Article): ArticleForm {
  return {
    title: article.title,
    slug: article.slug,
    summary: article.summary,
    body: article.body,
    categoryId: article.category.id,
    status: article.status,
    tags: article.tags.join(','),
  }
}

function formToPayload(form: ArticleForm) {
  return {
    title: form.title,
    slug: form.slug,
    summary: form.summary,
    body: form.body,
    categoryId: form.categoryId,
    status: form.status,
    tags: form.tags
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean),
  }
}

function useRoute() {
  const [path, setPath] = useState(window.location.pathname)

  useEffect(() => {
    const onPopState = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function navigate(nextPath: string) {
    window.history.pushState(null, '', nextPath)
    setPath(nextPath)
  }

  return { path, navigate }
}

function Shell({
  children,
  navigate,
  theme,
  onToggleTheme,
}: {
  children: React.ReactNode
  navigate: (path: string) => void
  theme: ThemeMode
  onToggleTheme: () => void
}) {
  const currentDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date())

  return (
    <main className="paper-shell min-h-screen text-[var(--ink)]">
      <header className="border-b-2 border-[var(--rule)] bg-[var(--paper-soft)]">
        <div className="mx-auto max-w-7xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hairline)] py-2 text-xs text-[var(--muted)]">
            <span>Cloudflare Edition</span>
            <span>{currentDate}</span>
            <span>Workers / D1 / R2</span>
          </div>

          <div className="flex flex-col gap-4 py-5 lg:flex-row lg:items-end lg:justify-between">
            <button type="button" onClick={() => navigate('/blog')} className="group text-left">
              <span className="flex items-center gap-3 text-[var(--accent)]">
                <Newspaper className="h-7 w-7" aria-hidden="true" />
                <span className="eyebrow">Independent edge publishing</span>
              </span>
              <span className="font-news mt-1 block text-5xl font-bold leading-none sm:text-7xl">
                Edge Notes
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <nav className="flex items-center gap-2" aria-label="Primary navigation">
                <button
                  type="button"
                  onClick={() => navigate('/blog')}
                  className="press-button h-11 px-4 text-sm font-semibold"
                >
                  Front Page
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/admin')}
                  className="press-button h-11 px-4 text-sm font-semibold"
                >
                  Newsroom
                </button>
              </nav>
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                aria-pressed={theme === 'dark'}
                className="theme-toggle"
              >
                {theme === 'dark' ? (
                  <Sun className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Moon className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </header>
      {children}
    </main>
  )
}

function Home({ navigate }: { navigate: (path: string) => void }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [articles, setArticles] = useState<Article[]>([])
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')

  async function loadArticles(nextCategory = category, nextQuery = query) {
    setError('')
    setIsLoading(true)
    try {
      const params = new URLSearchParams()
      if (nextCategory) params.set('category', nextCategory)
      if (nextQuery.trim()) params.set('q', nextQuery.trim())
      const [categoryData, articleData] = await Promise.all([
        api<{ categories: Category[] }>('/api/public/categories'),
        api<{ articles: Article[] }>(`/api/public/articles?${params.toString()}`),
      ])
      setCategories(categoryData.categories)
      setArticles(articleData.articles)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load articles')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadArticles('', '')
  }, [])

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void loadArticles(category, query)
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-7 grid gap-5 border-y-2 border-[var(--rule)] py-5 lg:grid-cols-[1fr_380px] lg:items-end">
        <div>
          <p className="eyebrow text-[var(--accent)]">Front page</p>
          <h1 className="font-news mt-2 max-w-4xl text-4xl font-bold leading-tight sm:text-6xl">
            Cloudflare-powered stories, filed from the edge.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--muted)]">
            A compact publishing desk for articles, comments, authors, and the admin workflow.
          </p>
        </div>

        <form onSubmit={submitSearch} className="grid gap-3">
          <label className="eyebrow text-[var(--muted)]" htmlFor="archive-search">
            Search the archive
          </label>
          <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--muted)]"
                aria-hidden="true"
              />
              <input
                id="archive-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Keyword, title, summary"
                className="field h-11 w-full pl-10 pr-3"
              />
            </div>
            <button type="submit" className="press-button press-button-primary h-11 px-5 text-sm font-semibold">
              Search
            </button>
          </div>
        </form>
      </div>

      {error ? <div className="mb-5 press-alert press-alert-danger">{error}</div> : null}

      <div className="grid gap-7 lg:grid-cols-[240px_1fr]">
        <aside className="h-fit border-y border-[var(--rule)] py-4 lg:border-y-0 lg:border-r lg:pr-5">
          <h2 className="eyebrow text-[var(--muted)]">Departments</h2>
          <div className="mt-4 grid gap-2">
            <button
              type="button"
              onClick={() => {
                setCategory('')
                void loadArticles('', query)
              }}
              className={`category-button ${category === '' ? 'is-active' : ''}`}
            >
              All articles
            </button>
            {categories.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCategory(item.slug)
                  void loadArticles(item.slug, query)
                }}
                className={`category-button ${category === item.slug ? 'is-active' : ''}`}
              >
                {item.name}
              </button>
            ))}
          </div>
        </aside>

        {isLoading ? (
          <div className="border-y border-[var(--rule)] py-12 text-center text-[var(--muted)]">
            Loading articles
          </div>
        ) : articles.length === 0 ? (
          <div className="border-y border-[var(--rule)] py-12 text-center text-[var(--muted)]">
            No articles found.
          </div>
        ) : (
          <div className="grid gap-x-7 gap-y-6 lg:grid-cols-12">
            {articles.map((article, index) => (
              <ArticleCard key={article.id} article={article} isLead={index === 0} navigate={navigate} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

function ArticleCard({
  article,
  isLead,
  navigate,
}: {
  article: Article
  isLead: boolean
  navigate: (path: string) => void
}) {
  return (
    <article
      className={`story-card ${
        isLead ? 'lg:col-span-7 lg:row-span-2' : 'lg:col-span-5'
      }`}
    >
      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
        <span className="press-kicker">{article.category.name}</span>
        <span>{formatDate(article.publishedAt)}</span>
        <span>{article.viewCount} views</span>
      </div>
      <button
        type="button"
        onClick={() => navigate(`/blog/articles/${article.slug}`)}
        className={`font-news mt-3 block text-left font-bold leading-tight transition-colors hover:text-[var(--accent)] ${
          isLead ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'
        }`}
      >
        {article.title}
      </button>
      <p className={`mt-3 leading-7 text-[var(--muted)] ${isLead ? 'text-lg' : 'text-base'}`}>
        {article.summary}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {article.tags.map((tag) => (
          <span key={tag} className="tag-chip">
            {tag}
          </span>
        ))}
      </div>
    </article>
  )
}

function ArticleDetail({ slug, navigate }: { slug: string; navigate: (path: string) => void }) {
  const [article, setArticle] = useState<Article | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [authorName, setAuthorName] = useState('Reader')
  const [content, setContent] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const loadArticle = useCallback(async () => {
    setError('')
    try {
      const data = await api<{ article: Article; comments: Comment[] }>(`/api/public/articles/${slug}`)
      setArticle(data.article)
      setComments(data.comments)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load article')
    }
  }, [slug])

  useEffect(() => {
    void loadArticle()
  }, [loadArticle])

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!article) return
    setNotice('')
    setError('')
    try {
      await api(`/api/public/articles/${article.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ authorName, content }),
      })
      setContent('')
      setNotice('Comment submitted. It will appear after approval.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to submit comment')
    }
  }

  if (error) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-8">
        <div className="press-alert press-alert-danger">{error}</div>
      </section>
    )
  }

  if (!article) {
    return <section className="mx-auto max-w-4xl px-4 py-8 text-[var(--muted)]">Loading article</section>
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <button
        type="button"
        onClick={() => navigate('/blog')}
        className="press-button mb-6 h-10 gap-2 px-3 text-sm font-semibold"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Front page
      </button>

      <article>
        <header className="border-y-2 border-[var(--rule)] py-6">
          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]">
            <span className="press-kicker">{article.category.name}</span>
            <span>{formatDate(article.publishedAt)}</span>
            <span>By {article.author.name}</span>
          </div>
          <h1 className="font-news mt-4 max-w-5xl text-5xl font-bold leading-none sm:text-7xl">
            {article.title}
          </h1>
          <p className="mt-4 max-w-3xl text-xl leading-8 text-[var(--muted)]">{article.summary}</p>
        </header>

        <div className="article-copy mt-7 whitespace-pre-wrap border-b border-[var(--rule)] pb-8">
          {article.body}
        </div>
      </article>

      <section className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="press-panel p-5">
          <h2 className="font-news flex items-center gap-2 text-2xl font-bold">
            <MessageSquare className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            Comments
          </h2>
          <div className="mt-4 grid gap-3">
            {comments.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No approved comments yet.</p>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className="border-t border-[var(--hairline)] pt-3">
                  <p className="font-semibold">{comment.authorName}</p>
                  <p className="mt-1 leading-6 text-[var(--muted)]">{comment.content}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <form onSubmit={submitComment} className="press-panel grid gap-3 p-5">
          <h3 className="font-news text-2xl font-bold">Letter to the editor</h3>
          <label className="grid gap-1 text-sm font-semibold">
            Name
            <input
              value={authorName}
              onChange={(event) => setAuthorName(event.target.value)}
              className="field h-10 px-3"
              placeholder="Your name"
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Comment
            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              className="field min-h-28 p-3"
              placeholder="Write a comment for moderation"
            />
          </label>
          <button
            type="submit"
            className="press-button press-button-primary h-10 w-fit px-4 text-sm font-semibold"
          >
            Submit comment
          </button>
          {notice ? <p className="text-sm text-[var(--success)]">{notice}</p> : null}
          {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        </form>
      </section>
    </section>
  )
}

function Admin({ navigate }: { navigate: (path: string) => void }) {
  const [user, setUser] = useState<User | null>(null)
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [articles, setArticles] = useState<Article[]>([])
  const [comments, setComments] = useState<Comment[]>([])
  const [email, setEmail] = useState('admin@example.com')
  const [password, setPassword] = useState('admin123')
  const [error, setError] = useState('')

  const pendingComments = useMemo(
    () => comments.filter((comment) => comment.status === 'pending'),
    [comments],
  )

  async function loadAdmin() {
    setError('')
    try {
      const profileData = await api<{ user: User | null }>('/api/me/profile')
      setUser(profileData.user)

      if (profileData.user) {
        const [dashboardData, articleData, commentData] = await Promise.all([
          api<Dashboard>('/api/admin/dashboard'),
          api<{ articles: Article[] }>('/api/admin/articles'),
          api<{ comments: Comment[] }>('/api/admin/comments'),
        ])
        setDashboard(dashboardData)
        setArticles(articleData.articles)
        setComments(commentData.comments)
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load admin')
    }
  }

  useEffect(() => {
    void loadAdmin()
  }, [])

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      await loadAdmin()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to login')
    }
  }

  async function logout() {
    await api<null>('/api/auth/logout', { method: 'POST' })
    setUser(null)
    setDashboard(null)
    setArticles([])
    setComments([])
  }

  async function approveComment(id: string) {
    setError('')
    try {
      await api(`/api/admin/comments/${id}/approve`, { method: 'POST' })
      await loadAdmin()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to approve comment')
    }
  }

  if (!user) {
    return (
      <section className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[1fr_390px]">
        <div className="press-panel p-6">
          <div className="inline-flex items-center gap-2 text-[var(--accent)]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            <span className="eyebrow">Newsroom access</span>
          </div>
          <h1 className="font-news mt-4 max-w-3xl text-5xl font-bold leading-tight sm:text-6xl">
            Sign in to manage the next issue.
          </h1>
          <p className="mt-3 max-w-2xl leading-7 text-[var(--muted)]">
            Manage articles, review reader letters, and publish updates from the editorial desk.
          </p>
          <a
            href="/api/auth/github/start?redirectTo=/admin"
            className="press-button mt-6 inline-flex h-11 items-center justify-center gap-2 px-4 text-sm font-semibold"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            Continue with GitHub
          </a>
        </div>

        <form onSubmit={login} className="press-panel p-5">
          <h2 className="font-news flex items-center gap-2 text-2xl font-bold">
            <LogIn className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            Email login
          </h2>
          <label className="mt-4 grid gap-1 text-sm font-semibold">
            Email
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field h-10 px-3"
            />
          </label>
          <label className="mt-3 grid gap-1 text-sm font-semibold">
            Password
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              className="field h-10 px-3"
            />
          </label>
          <button
            type="submit"
            className="press-button press-button-primary mt-4 h-10 w-full px-4 text-sm font-semibold"
          >
            Sign in
          </button>
          <p className="mt-3 text-xs text-[var(--muted)]">Demo: admin@example.com / admin123</p>
          {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
        </form>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-3 border-y-2 border-[var(--rule)] py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow text-[var(--accent)]">Signed in as {user.username}</p>
          <h1 className="font-news text-5xl font-bold leading-none">Newsroom dashboard</h1>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="press-button h-10 gap-2 px-3 text-sm font-semibold"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </button>
      </div>

      {dashboard ? (
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <Metric label="Articles" value={dashboard.counts.articles} />
          <Metric label="Pending comments" value={dashboard.counts.pendingComments} />
          <Metric label="Users" value={dashboard.counts.users} />
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_390px]">
        <section className="press-panel p-5">
          <h2 className="font-news flex items-center gap-2 text-2xl font-bold">
            <Plus className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            Editorial actions
          </h2>
          <p className="mt-3 max-w-xl leading-7 text-[var(--muted)]">
            Management stays on this dashboard. Creating and editing articles now opens a dedicated
            editor path so the blog front page stays separate from authoring work.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/admin/articles/new')}
              className="press-button press-button-primary h-11 gap-2 px-4 text-sm font-semibold"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              New article
            </button>
            <button
              type="button"
              onClick={() => navigate('/blog')}
              className="press-button h-11 px-4 text-sm font-semibold"
            >
              View blog
            </button>
          </div>
          {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
        </section>

        <section className="press-panel p-5">
          <h2 className="font-news flex items-center gap-2 text-2xl font-bold">
            <CheckCircle2 className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
            Pending comments
          </h2>
          <div className="mt-4 grid gap-4">
            {pendingComments.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No pending comments.</p>
            ) : (
              pendingComments.map((comment) => (
                <div key={comment.id} className="border-t border-[var(--hairline)] pt-3">
                  <p className="text-xs text-[var(--muted)]">{comment.articleTitle}</p>
                  <p className="font-semibold">{comment.authorName}</p>
                  <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{comment.content}</p>
                  <button
                    type="button"
                    onClick={() => void approveComment(comment.id)}
                    className="press-button mt-3 h-9 px-3 text-sm font-semibold"
                  >
                    Approve
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="mt-6 border-y-2 border-[var(--rule)] py-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-news text-3xl font-bold">Articles</h2>
          <button
            type="button"
            onClick={() => navigate('/admin/articles/new')}
            className="press-button h-10 gap-2 px-3 text-sm font-semibold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New article
          </button>
        </div>
        <div className="mt-4 grid gap-2">
          {articles.map((article) => (
            <div
              key={article.id}
              className="grid gap-3 border-t border-[var(--hairline)] py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center"
            >
              <span className="min-w-0">
                <span className="block font-semibold">{article.title}</span>
                <span className="block text-sm text-[var(--muted)]">/{article.slug}</span>
              </span>
              <span className="text-sm text-[var(--muted)]">{article.status}</span>
              <button
                type="button"
                onClick={() => navigate(`/admin/articles/${article.id}/edit`)}
                className="press-button h-9 gap-2 px-3 text-sm font-semibold"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit
              </button>
            </div>
          ))}
        </div>
      </section>
    </section>
  )
}

function ArticleEditor({
  articleId,
  navigate,
}: {
  articleId?: string
  navigate: (path: string) => void
}) {
  const isEditing = Boolean(articleId)
  const [user, setUser] = useState<User | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [form, setForm] = useState<ArticleForm>(() => createDefaultArticleForm())
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadEditor = useCallback(async () => {
    setError('')
    setIsLoading(true)
    try {
      const [profileData, categoryData] = await Promise.all([
        api<{ user: User | null }>('/api/me/profile'),
        api<{ categories: Category[] }>('/api/public/categories'),
      ])
      setUser(profileData.user)
      setCategories(categoryData.categories)

      if (!profileData.user) {
        return
      }

      if (articleId) {
        const articleData = await api<{ article: Article }>(`/api/admin/articles/${articleId}`)
        setForm(articleToForm(articleData.article))
      } else {
        setForm((current) => ({
          ...current,
          categoryId: current.categoryId || categoryData.categories[0]?.id || '',
        }))
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load editor')
    } finally {
      setIsLoading(false)
    }
  }, [articleId])

  useEffect(() => {
    void loadEditor()
  }, [loadEditor])

  async function saveArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setIsSaving(true)
    try {
      const data = await api<{ article: Article | { id: string; slug: string; status: string } }>(
        articleId ? `/api/admin/articles/${articleId}` : '/api/admin/articles',
        {
          method: articleId ? 'PUT' : 'POST',
          body: JSON.stringify(formToPayload(form)),
        },
      )
      setNotice(isEditing ? 'Article updated.' : 'Article created.')
      if (!articleId && data.article.id) {
        navigate(`/admin/articles/${data.article.id}/edit`)
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to save article')
    } finally {
      setIsSaving(false)
    }
  }

  function updateForm(next: Partial<ArticleForm>) {
    setForm((current) => ({ ...current, ...next }))
  }

  if (isLoading) {
    return (
      <section className="mx-auto max-w-5xl px-4 py-8 text-[var(--muted)]">
        Loading editor
      </section>
    )
  }

  if (!user) {
    return (
      <section className="mx-auto max-w-5xl px-4 py-8">
        <div className="press-panel p-6">
          <p className="eyebrow text-[var(--accent)]">Authentication required</p>
          <h1 className="font-news mt-3 text-5xl font-bold leading-none">Sign in before editing.</h1>
          <p className="mt-3 max-w-2xl leading-7 text-[var(--muted)]">
            Article creation and editing are management paths. Please sign in from the newsroom first.
          </p>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="press-button press-button-primary mt-5 h-11 px-4 text-sm font-semibold"
          >
            Go to newsroom
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-col gap-3 border-y-2 border-[var(--rule)] py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow text-[var(--accent)]">
            {isEditing ? 'Edit article' : 'Create article'}
          </p>
          <h1 className="font-news text-5xl font-bold leading-none">
            {isEditing ? 'Revise the story.' : 'File a new story.'}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/admin')}
          className="press-button h-10 gap-2 px-3 text-sm font-semibold"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Dashboard
        </button>
      </div>

      <form onSubmit={saveArticle} className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="press-panel grid gap-4 p-5">
          <label className="grid gap-1 text-sm font-semibold">
            Title
            <input
              value={form.title}
              onChange={(event) => updateForm({ title: event.target.value })}
              className="field h-11 px-3"
              placeholder="Article title"
              required
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Slug
            <input
              value={form.slug}
              onChange={(event) => updateForm({ slug: event.target.value })}
              className="field h-11 px-3"
              placeholder="article-slug"
              required
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Summary
            <input
              value={form.summary}
              onChange={(event) => updateForm({ summary: event.target.value })}
              className="field h-11 px-3"
              placeholder="Short article summary"
              required
            />
          </label>
          <label className="grid gap-1 text-sm font-semibold">
            Body
            <textarea
              value={form.body}
              onChange={(event) => updateForm({ body: event.target.value })}
              className="field min-h-80 p-3"
              placeholder="Write article body"
              required
            />
          </label>
        </section>

        <aside className="press-panel h-fit p-5">
          <h2 className="font-news text-2xl font-bold">Publishing</h2>
          <label className="mt-4 grid gap-1 text-sm font-semibold">
            Category
            <select
              value={form.categoryId}
              onChange={(event) => updateForm({ categoryId: event.target.value })}
              className="field h-11 px-3"
              required
            >
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-4 grid gap-1 text-sm font-semibold">
            Status
            <select
              value={form.status}
              onChange={(event) => updateForm({ status: event.target.value as ArticleForm['status'] })}
              className="field h-11 px-3"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
              {isEditing ? <option value="archived">Archived</option> : null}
            </select>
          </label>
          <label className="mt-4 grid gap-1 text-sm font-semibold">
            Tags
            <input
              value={form.tags}
              onChange={(event) => updateForm({ tags: event.target.value })}
              className="field h-11 px-3"
              placeholder="Cloudflare,MVP"
            />
          </label>
          <button
            type="submit"
            disabled={isSaving}
            className="press-button press-button-primary mt-5 h-11 w-full px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSaving ? 'Saving' : isEditing ? 'Save changes' : 'Create article'}
          </button>
          {notice ? <p className="mt-3 text-sm text-[var(--success)]">{notice}</p> : null}
          {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
        </aside>
      </form>
    </section>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="press-panel p-4">
      <p className="eyebrow text-[var(--muted)]">{label}</p>
      <p className="font-news mt-1 text-5xl font-bold leading-none">{value}</p>
    </div>
  )
}

function App() {
  const { path, navigate } = useRoute()
  const articleSlug =
    path.match(/^\/blog\/articles\/([^/]+)$/)?.[1] ?? path.match(/^\/articles\/([^/]+)$/)?.[1]
  const editArticleId = path.match(/^\/admin\/articles\/([^/]+)\/edit$/)?.[1]
  const isCreateArticle = path === '/admin/articles/new'
  const isBlogHome = path === '/' || path === '/blog'
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme())

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    window.localStorage.setItem('edge-notes-theme', theme)
  }, [theme])

  useEffect(() => {
    if (path === '/') {
      navigate('/blog')
    }
  }, [path, navigate])

  function toggleTheme() {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'))
  }

  return (
    <Shell navigate={navigate} theme={theme} onToggleTheme={toggleTheme}>
      {isCreateArticle ? (
        <ArticleEditor navigate={navigate} />
      ) : editArticleId ? (
        <ArticleEditor articleId={editArticleId} navigate={navigate} />
      ) : path === '/admin' ? (
        <Admin navigate={navigate} />
      ) : articleSlug ? (
        <ArticleDetail slug={articleSlug} navigate={navigate} />
      ) : isBlogHome ? (
        <Home navigate={navigate} />
      ) : (
        <Home navigate={navigate} />
      )}
    </Shell>
  )
}

export default App
