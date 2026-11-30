/* 图片墙交互脚本：从 photos.json 读数据，渲染精选图 + 三级目录（国家/省份/地点）
 *
 * 目录层级：国家 → 省份 → 地点，用 h1/h2/h3 的样式区分层级，不显示字面井号；
 * 目录导航由 PhotoWallToc 组件渲染在右侧栏，本脚本渲染完标题后派发
 * photowall:rendered 事件供其绑定滚动高亮。
 * 点击缩略图/精选图在页内弹窗看大图（不跳转新标签），支持左右切换与 Esc 关闭。
 * 生命周期遵循 Quartz SPA 约定：
 * - 监听 "nav" 事件：每次页面导航（含浏览器后退）后重新渲染
 * - 渲染前清空容器：保证幂等，后退时不会叠加出两层网格
 */
interface Photo {
  file: string
  thumb: string
  date: string | null
  country: string  // 国家，如"中国"
  province: string // 省份，如"广东"；无 GPS 时为空
  place: string    // 地点（城市），如"广州"；无 GPS 时为"未知地点"
}

// 无 GPS 照片的省份占位，保证三级结构完整显示
const UNKNOWN_PROVINCE = "未定位"

const MONTH_NAMES: Record<string, string> = {
  "01": "一月", "02": "二月", "03": "三月", "04": "四月",
  "05": "五月", "06": "六月", "07": "七月", "08": "八月",
  "09": "九月", "10": "十月", "11": "十一月", "12": "十二月",
}

function monthLabel(date: string | null): string {
  if (!date) return "未知时间"
  const [year, month] = date.split("-")
  return `${year} 年 ${MONTH_NAMES[month] || month}`
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// 站点设置：来自公开仓库 content/site-settings.json，_` 开头的键是给人看的注释，代码忽略
interface SiteSettings {
  featuredPhotos?: string[]
  featuredRotateDaily?: boolean
}

async function loadSettings(): Promise<SiteSettings> {
  try {
    const res = await fetch("/site-settings.json")
    if (!res.ok) return {}
    return (await res.json()) as SiteSettings
  } catch {
    return {} // 配置缺失时静默回退到随机精选
  }
}

// 按配置挑精选图：名单里的优先；名单为空则回退到已定位城市的随机图
function pickFeatured(photos: Photo[], settings: SiteSettings): Photo {
  const named = (settings.featuredPhotos ?? []).filter(Boolean)
  const byName = named
    .map((name) => photos.find((p) => p.file === name))
    .filter((p): p is Photo => Boolean(p))
  if (byName.length > 0) {
    // 每日固定：按当天日期取模，一天内刷新不变；否则每次随机
    if (settings.featuredRotateDaily) {
      const day = Math.floor(Date.now() / 86400000)
      return byName[day % byName.length]
    }
    return shuffle(byName)[0]
  }
  const located = photos.filter((p) => p.place !== "未知地点")
  return shuffle(located.length ? located : photos)[0]
}

// 缩略图/大图：文件名已在同步脚本里按 Quartz 规则 slugify，这里只做 URL 编码
function thumbUrl(photo: Photo): string {
  return `/photos/thumb/${encodeURIComponent(photo.thumb)}`
}
function largeUrl(photo: Photo): string {
  return `/photos/large/${encodeURIComponent(photo.thumb)}`
}

function placeLabel(photo: Photo): string {
  const parts = [photo.country, photo.province || UNKNOWN_PROVINCE, photo.place].filter(Boolean)
  return parts.join(" · ")
}

// 生成锚点 id：把层级路径拼成稳定字符串（中文合法，空格转连字符）
function anchorId(...parts: string[]): string {
  return parts.join("-").replace(/\s/g, "-")
}

// 写进 HTML 属性前转义，避免文件名/地点里的引号截断属性
function escapeAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/'/g, "&#39;")
}

/* ── 页内弹窗（lightbox）──────────────────────────────────────────
 * 只在首次点击时创建，之后复用同一个 DOM；挂到 body 而非容器内，
 * 这样 Quartz SPA 用 micromorph 替换正文时弹窗不会被连带清掉。
 */
interface LightboxItem {
  src: string
  caption: string
}
let lightboxItems: LightboxItem[] = []
let lightboxIndex = 0
let lightboxEl: HTMLElement | null = null
let savedBodyOverflow = ""
let lightboxKeys: ((e: KeyboardEvent) => void) | null = null

function ensureLightbox(): HTMLElement {
  if (lightboxEl && document.contains(lightboxEl)) return lightboxEl
  const lb = document.createElement("div")
  lb.id = "pw-lightbox"
  lb.className = "pw-lightbox"
  lb.innerHTML = `
    <button type="button" class="pw-lb-close" aria-label="关闭">×</button>
    <button type="button" class="pw-lb-nav pw-lb-prev" aria-label="上一张">‹</button>
    <figure class="pw-lb-figure">
      <img class="pw-lb-img" src="" alt="照片大图" />
      <figcaption class="pw-lb-caption"></figcaption>
    </figure>
    <button type="button" class="pw-lb-nav pw-lb-next" aria-label="下一张">›</button>
  `
  lb.addEventListener("click", (e) => {
    const t = e.target as HTMLElement
    if (t === lb || t.classList.contains("pw-lb-close")) closeLightbox()
    else if (t.closest(".pw-lb-prev")) stepLightbox(-1)
    else if (t.closest(".pw-lb-next")) stepLightbox(1)
  })
  document.body.appendChild(lb)
  lightboxEl = lb
  return lb
}

function showLightbox(index: number): void {
  if (lightboxItems.length === 0) return
  lightboxIndex = (index + lightboxItems.length) % lightboxItems.length
  const lb = ensureLightbox()
  const item = lightboxItems[lightboxIndex]
  const img = lb.querySelector<HTMLImageElement>(".pw-lb-img")!
  const caption = lb.querySelector<HTMLElement>(".pw-lb-caption")!
  img.src = item.src
  img.alt = item.caption
  caption.textContent = `${item.caption} · ${lightboxIndex + 1} / ${lightboxItems.length}`
  lb.classList.add("is-open")
  savedBodyOverflow = document.body.style.overflow
  document.body.style.overflow = "hidden"
  // 键盘只在弹窗打开期间监听，避免 SPA 后退后残留
  if (lightboxKeys) document.removeEventListener("keydown", lightboxKeys)
  lightboxKeys = (e: KeyboardEvent) => {
    if (e.key === "Escape") closeLightbox()
    else if (e.key === "ArrowLeft") stepLightbox(-1)
    else if (e.key === "ArrowRight") stepLightbox(1)
  }
  document.addEventListener("keydown", lightboxKeys)
  lb.querySelector<HTMLButtonElement>(".pw-lb-close")!.focus()
}

function closeLightbox(): void {
  if (!lightboxEl || !lightboxEl.classList.contains("is-open")) return
  lightboxEl.classList.remove("is-open")
  document.body.style.overflow = savedBodyOverflow
  if (lightboxKeys) {
    document.removeEventListener("keydown", lightboxKeys)
    lightboxKeys = null
  }
}

function stepLightbox(delta: number): void {
  showLightbox(lightboxIndex + delta)
}

function renderFeature(photo: Photo): string {
  const src = escapeAttr(largeUrl(photo))
  const caption = escapeAttr(`精选 · ${placeLabel(photo)} · ${monthLabel(photo.date)}`)
  // 精选图铺满内容列（桌面约 750 CSS px，2x 屏需 1500px），
  // 只用 400px 缩略图会被放大 1.9 倍显得糊，所以桌面走 large（1600px），
  // 窄屏仍用 thumb，靠 srcset 让浏览器自己挑。
  return `
    <div class="pw-feature" role="button" tabindex="0" data-lb-src="${src}" data-lb-caption="${caption}" title="点击查看大图">
      <img src="${src}" srcset="${thumbUrl(photo)} 400w, ${src} 1600w"
           sizes="(max-width: 820px) 100vw, 760px"
           alt="精选照片" loading="eager" decoding="async" />
      <div class="pw-feature-overlay">
        <span class="pw-feature-badge">精选</span>
        <span class="pw-feature-meta">${placeLabel(photo)} · ${monthLabel(photo.date)}</span>
      </div>
    </div>
  `
}

// 三级树：国家 -> 省份 -> 地点 -> 月份 -> 照片
type MonthBucket = Map<string, Photo[]>
type PlaceMap = Map<string, MonthBucket>
type ProvinceMap = Map<string, PlaceMap>
type CountryMap = Map<string, ProvinceMap>

function buildTree(photos: Photo[]): CountryMap {
  const tree: CountryMap = new Map()
  for (const p of photos) {
    const country = p.country || "中国"
    const province = p.province || UNKNOWN_PROVINCE
    const place = p.place || "未知地点"
    const month = p.date ? p.date.slice(0, 7) : "unknown"
    if (!tree.has(country)) tree.set(country, new Map())
    const provinces = tree.get(country)!
    if (!provinces.has(province)) provinces.set(province, new Map())
    const places = provinces.get(province)!
    if (!places.has(place)) places.set(place, new Map())
    const months = places.get(place)!
    if (!months.has(month)) months.set(month, [])
    months.get(month)!.push(p)
  }
  return tree
}

function countPhotos(tree: CountryMap): number {
  let n = 0
  for (const provinces of tree.values())
    for (const places of provinces.values())
      for (const months of places.values())
        for (const items of months.values()) n += items.length
  return n
}

function renderMonthGroup(month: string, photos: Photo[]): string {
  const label = monthLabel(month === "unknown" ? null : `${month}-01`)
  const items = photos
    .map((p) => {
      const src = escapeAttr(largeUrl(p))
      const caption = escapeAttr(`${placeLabel(p)} · ${p.date || "未知日期"}`)
      return `
        <button type="button" class="pw-item" data-lb-src="${src}" data-lb-caption="${caption}" title="${caption}（点击查看大图）">
          <img src="${thumbUrl(p)}" alt="${escapeAttr(p.file)}" loading="lazy" />
        </button>`
    })
    .join("")
  return `
    <div class="pw-month">
      <div class="pw-month-label">${label} · ${photos.length} 张</div>
      <div class="pw-grid">${items}</div>
    </div>
  `
}

function renderTree(tree: CountryMap): string {
  const out: string[] = []
  for (const [country, provinces] of [...tree.entries()].sort()) {
    const countryCount = [...provinces.values()].reduce(
      (n, places) => n + [...places.values()].reduce((m, months) => m + [...months.values()].reduce((k, items) => k + items.length, 0), 0),
      0,
    )
    out.push(`<h1 class="pw-country" id="${anchorId("country", country)}">${country} <span class="pw-count">${countryCount}</span></h1>`)

    for (const [province, places] of [...provinces.entries()].sort()) {
      const provinceCount = [...places.values()].reduce(
        (n, months) => n + [...months.values()].reduce((m, items) => m + items.length, 0),
        0,
      )
      out.push(`<h2 class="pw-province" id="${anchorId("province", country, province)}">${province} <span class="pw-count">${provinceCount}</span></h2>`)

      for (const [place, months] of [...places.entries()].sort()) {
        const placeCount = [...months.values()].reduce((n, items) => n + items.length, 0)
        out.push(`<h3 class="pw-place" id="${anchorId("place", country, province, place)}">${place} <span class="pw-count">${placeCount}</span></h3>`)
        for (const [month, photos] of [...months.entries()].sort()) {
          out.push(renderMonthGroup(month, photos))
        }
      }
    }
  }
  return out.join("")
}

async function setupPhotoWall() {
  // 防御：micromorph 在 SPA 导航中偶尔会复制同 id 节点，只保留第一个容器
  const roots = document.querySelectorAll("#photo-wall-root")
  if (roots.length === 0) return
  roots.forEach((el, i) => {
    if (i > 0) el.remove()
  })
  const root = roots[0] as HTMLElement

  // 幂等：每次渲染前清空，避免 SPA 后退时叠加出两层
  root.innerHTML = '<div class="photo-wall-loading">正在加载照片…</div>'

  try {
    // 配置与照片数据并行加载；配置缺失/失败不影响照片墙主体
    const [photosRes, settings] = await Promise.all([
      fetch("/photos.json"),
      loadSettings(),
    ])
    if (!photosRes.ok) throw new Error(`HTTP ${photosRes.status}`)
    const photos: Photo[] = await photosRes.json()

    // fetch 是异步的：若导航已离开，放弃写入
    if (!document.contains(root)) return

    if (photos.length === 0) {
      root.innerHTML = '<div class="pw-empty">暂无照片</div>'
      return
    }

    // 精选图：按配置名单挑，留空则回退到随机
    const featured = pickFeatured(photos, settings)

    const tree = buildTree(photos)
    const html = renderFeature(featured) + renderTree(tree)

    // 再次确认容器仍在页面中（防止竞态）
    if (!document.contains(root)) return
    root.innerHTML = html

    // 按 DOM 顺序收集弹窗数据：精选图在前，后面是网格里的每张照片
    const clickable = [...root.querySelectorAll<HTMLElement>("[data-lb-src]")]
    lightboxItems = clickable.map((el) => ({
      src: el.dataset.lbSrc ?? "",
      caption: el.dataset.lbCaption ?? "",
    }))
    clickable.forEach((el, i) => {
      el.dataset.lbIndex = String(i)
    })

    // 事件委托绑在容器上：重渲染后不用逐张重新绑定
    if (!root.dataset.lbBound) {
      root.dataset.lbBound = "1"
      const onActivate = (e: Event) => {
        const target = (e.target as HTMLElement).closest<HTMLElement>("[data-lb-index]")
        if (!target || !root.contains(target)) return
        if (e.type === "keydown" && e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " ") return
        e.preventDefault()
        showLightbox(Number(target.dataset.lbIndex))
      }
      root.addEventListener("click", onActivate)
      root.addEventListener("keydown", onActivate)
      window.addCleanup(() => {
        root.removeEventListener("click", onActivate)
        root.removeEventListener("keydown", onActivate)
      })
    }

    // 标题已就位，通知右侧 TOC 绑定滚动高亮 observer
    // Quartz 把 document.dispatchEvent 的类型收窄到内置事件，这里放行自定义事件名
    ;(document as unknown as EventTarget).dispatchEvent(new Event("photowall:rendered"))
  } catch (err) {
    if (!document.contains(root)) return
    root.innerHTML = `<div class="pw-empty">照片加载失败: ${err}</div>`
  }
}

// Quartz SPA 约定：spa.inline.ts 初始化末尾会主动发一次 nav，无需额外裸调用
document.addEventListener("nav", () => {
  closeLightbox() // SPA 导航时先关弹窗，避免遮罩残留
  setupPhotoWall()
})
