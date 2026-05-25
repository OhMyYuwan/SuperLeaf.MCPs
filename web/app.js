const repoUrl = document.body.dataset.repoUrl || 'https://github.com/OhMyYuwan/SuperLeaf.MCPs'
const contentBase = location.pathname.includes('/web/') ? '../' : './'

const docs = [
  { title: 'Catalog README', path: './README.md' },
  { title: '维护入口', path: './docs/README.md' },
  { title: '新增 MCP preset', path: './docs/adding-mcp.md' },
  { title: '验证与 golden test', path: './docs/verification.md' },
]

let presets = []
let activeCategory = 'all'
let query = ''

function $(selector) {
  return document.querySelector(selector)
}

function contentPath(path) {
  return `${contentBase}${String(path).replace(/^\.\//, '')}`
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function slug(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

async function fetchJson(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`Failed to load ${path}`)
  return response.json()
}

async function fetchText(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`Failed to load ${path}`)
  return response.text()
}

function setupRepoLinks() {
  document.querySelectorAll('[data-repo-link]').forEach((node) => {
    const suffix = node.dataset.repoLink
    node.href = suffix ? `${repoUrl}/${suffix}` : repoUrl
  })
  document.querySelectorAll('[data-content-link]').forEach((node) => {
    node.href = contentPath(node.dataset.contentLink || '')
  })
}

async function loadGithubStats() {
  const match = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/)
  if (!match) return
  const [, owner, repo] = match
  try {
    const [repoPayload, contributors] = await Promise.all([
      fetchJson(`https://api.github.com/repos/${owner}/${repo}`),
      fetchJson(`https://api.github.com/repos/${owner}/${repo}/contributors?per_page=1`),
    ])
    setText('[data-github-stat="stars"]', formatNumber(repoPayload.stargazers_count))
    setText('[data-github-stat="forks"]', formatNumber(repoPayload.forks_count))
    setText('[data-github-stat="contributors"]', Array.isArray(contributors) ? '1+' : '--')
  } catch {
    setText('[data-github-stat="stars"]', '--')
    setText('[data-github-stat="forks"]', '--')
    setText('[data-github-stat="contributors"]', '--')
  }
}

function setText(selector, value) {
  const node = $(selector)
  if (node) node.textContent = value
}

function formatNumber(value) {
  if (typeof value !== 'number') return '--'
  return new Intl.NumberFormat('en', { notation: value > 999 ? 'compact' : 'standard' }).format(value)
}

async function loadCatalog() {
  const catalog = await fetchJson(contentPath('catalog.json'))
  const loadedPresets = await Promise.all(
    (catalog.presets || []).map(async (path) => {
      const preset = await fetchJson(contentPath(path))
      return { ...preset, _path: path }
    }),
  )
  presets = loadedPresets
  renderStats(catalog, loadedPresets)
  renderCategoryFilters(loadedPresets)
  renderCatalog()
}

function renderStats(catalog, loadedPresets) {
  const categories = new Set(loadedPresets.map((preset) => preset.category))
  setText('[data-stat="presets"]', loadedPresets.length)
  setText('[data-stat="verified"]', loadedPresets.filter((preset) => preset.verification?.status === 'verified').length)
  setText('[data-stat="recommended"]', loadedPresets.filter((preset) => preset.official_recommended).length)
  setText('[data-stat="categories"]', categories.size)
  document.title = `${catalog.name || 'SuperLeaf MCPs'} · ${catalog.version || 'catalog'}`
}

function renderCategoryFilters(loadedPresets) {
  const container = $('#category-filters')
  if (!container) return
  const categories = ['all', ...Array.from(new Set(loadedPresets.map((preset) => preset.category))).sort()]
  container.innerHTML = categories
    .map((category) => `<button type="button" class="${category === activeCategory ? 'active' : ''}" data-category="${escapeHtml(category)}">${category === 'all' ? '全部' : escapeHtml(category)}</button>`)
    .join('')
  container.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => {
      activeCategory = button.dataset.category || 'all'
      renderCategoryFilters(presets)
      renderCatalog()
    })
  })
}

function renderCatalog() {
  const grid = $('#catalog-grid')
  if (!grid) return
  const normalized = query.trim().toLowerCase()
  const filtered = presets.filter((preset) => {
    if (activeCategory !== 'all' && preset.category !== activeCategory) return false
    if (!normalized) return true
    const haystack = [
      preset.id,
      preset.name,
      preset.owner,
      preset.qualified_name,
      preset.registry,
      preset.category,
      preset.description,
      preset.verification?.status,
      preset.verification?.grade,
      preset.risk?.level,
      preset.source?.repo,
      preset.source?.url,
      ...(preset.capabilities || []),
      ...(preset.risk?.flags || []),
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(normalized)
  })
  if (filtered.length === 0) {
    grid.innerHTML = `<div class="loading-card">没有匹配的 MCP。</div>`
    return
  }
  grid.innerHTML = filtered.map(renderPresetCard).join('')
}

function renderPresetCard(preset) {
  const title = preset.qualified_name || preset.name || preset.id
  const status = preset.verification?.status || 'unknown'
  const sourceUrl = preset.source?.url || (preset.source?.repo ? `https://github.com/${preset.source.repo}` : '')
  const command = [preset.transport?.command, ...(preset.transport?.args || [])].filter(Boolean).join(' ')
  const envNames = (preset.env_schema || []).map((item) => item.name).filter(Boolean)
  const official = preset.official_recommended || preset.registry === 'official'
  return `
    <article class="catalog-card">
      <div class="card-head">
        <div class="card-title">
          <h3 title="${escapeHtml(title)}">${escapeHtml(title)}</h3>
          <small>${escapeHtml(preset.category)} · ${escapeHtml(preset.registry || 'external')}</small>
        </div>
        <div class="badge-row">
          ${official ? '<span class="badge official">官方推荐</span>' : ''}
          <span class="badge ${escapeHtml(status)}">${escapeHtml(status)}</span>
        </div>
      </div>
      <p>${escapeHtml(preset.description)}</p>
      <div class="chip-row">
        ${(preset.capabilities || []).slice(0, 6).map((capability) => `<span class="chip">${escapeHtml(capability)}</span>`).join('')}
      </div>
      <div class="meta-table">
        <div><span>Risk</span><code>${escapeHtml(preset.risk?.level || 'unknown')} · ${escapeHtml((preset.risk?.flags || []).join(', ') || 'none')}</code></div>
        <div><span>Tools</span><code>${escapeHtml((preset.tool_policy?.default_allowed_tools || []).join(', ') || 'none')}</code></div>
        <div><span>Env</span><code>${escapeHtml(envNames.join(', ') || 'none')}</code></div>
        <div><span>Command</span><code title="${escapeHtml(command)}">${escapeHtml(command)}</code></div>
      </div>
      <div class="card-links">
        ${sourceUrl ? `<a href="${escapeHtml(sourceUrl)}" target="_blank" rel="noreferrer">Source</a>` : ''}
        <a href="${escapeHtml(contentPath(preset._path))}">Preset JSON</a>
        ${(preset.verification?.golden_tests || []).map((path) => `<a href="${escapeHtml(contentPath(path))}">Golden test</a>`).join('')}
      </div>
    </article>
  `
}

function setupSearch() {
  const input = $('#catalog-search')
  if (!input) return
  input.addEventListener('input', () => {
    query = input.value
    renderCatalog()
  })
}

function setupDocs() {
  const list = $('#doc-list')
  if (!list) return
  list.innerHTML = docs
    .map((doc, index) => `<button type="button" class="${index === 0 ? 'active' : ''}" data-doc="${escapeHtml(doc.path)}">${escapeHtml(doc.title)}</button>`)
    .join('')
  list.querySelectorAll('button').forEach((button) => {
    button.addEventListener('click', () => {
      list.querySelectorAll('button').forEach((item) => item.classList.remove('active'))
      button.classList.add('active')
      loadDoc(button.dataset.doc || docs[0].path)
    })
  })
  loadDoc(docs[0].path)
}

async function loadDoc(path) {
  const reader = $('#doc-reader')
  if (!reader) return
  reader.innerHTML = '<h2>正在加载文档...</h2>'
  try {
    const markdown = await fetchText(contentPath(path))
    reader.innerHTML = markdownToHtml(markdown)
  } catch (error) {
    reader.innerHTML = `<h2>文档加载失败</h2><p>${escapeHtml(error.message)}</p>`
  }
}

function markdownToHtml(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let html = ''
  let listOpen = false
  let codeOpen = false
  let codeBuffer = []
  const flushList = () => {
    if (listOpen) {
      html += '</ul>'
      listOpen = false
    }
  }
  const flushCode = () => {
    if (codeOpen) {
      html += `<pre><code>${escapeHtml(codeBuffer.join('\n'))}</code></pre>`
      codeBuffer = []
      codeOpen = false
    }
  }
  for (const line of lines) {
    if (line.startsWith('```')) {
      if (codeOpen) flushCode()
      else {
        flushList()
        codeOpen = true
        codeBuffer = []
      }
      continue
    }
    if (codeOpen) {
      codeBuffer.push(line)
      continue
    }
    if (!line.trim()) {
      flushList()
      continue
    }
    const heading = line.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      flushList()
      const level = heading[1].length
      const text = heading[2].trim()
      const id = slug(text)
      html += `<h${level} id="${id}">${inlineMarkdown(text)}</h${level}>`
      continue
    }
    const bullet = line.match(/^\s*-\s+(.+)$/)
    if (bullet) {
      if (!listOpen) {
        html += '<ul>'
        listOpen = true
      }
      html += `<li>${inlineMarkdown(bullet[1])}</li>`
      continue
    }
    flushList()
    html += `<p>${inlineMarkdown(line)}</p>`
  }
  flushList()
  flushCode()
  return html
}

function inlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
}

function setupProgress() {
  const progress = $('#reading-progress')
  if (!progress) return
  window.addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - window.innerHeight
    const ratio = max > 0 ? window.scrollY / max : 0
    progress.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`
  }, { passive: true })
}

async function init() {
  setupRepoLinks()
  setupSearch()
  setupDocs()
  setupProgress()
  loadGithubStats()
  try {
    await loadCatalog()
  } catch (error) {
    const grid = $('#catalog-grid')
    if (grid) grid.innerHTML = `<div class="loading-card">Catalog 加载失败：${escapeHtml(error.message)}</div>`
  }
}

init()
