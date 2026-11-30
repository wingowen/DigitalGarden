/* 图片墙交互脚本：从 photos.json 读数据，渲染精选图 + 三级目录（国家/省份/地点）
 *
 * 目录层级：国家 → 省份 → 地点，用 h1/h2/h3 的样式区分层级，不显示字面井号；
 * 目录导航由 PhotoWallToc 组件渲染在右侧栏，本脚本渲染完标题后派发
 * photowall:rendered 事件供其绑定滚动高亮。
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

function renderFeature(photo: Photo): string {
  return `
    <div class="pw-feature">
      <img src="${thumbUrl(photo)}" alt="精选照片" loading="eager" />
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
    .map(
      (p) => `
        <a class="pw-item" href="${largeUrl(p)}" target="_blank" title="${placeLabel(p)} · ${p.date || "未知日期"}（点击看大图）">
          <img src="${thumbUrl(p)}" alt="${p.file}" loading="lazy" />
        </a>`,
    )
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
  setupPhotoWall()
})
