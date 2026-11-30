/* 照片墙右侧目录：运行时从 photos.json 读取国家/省份/地点，填充到右侧栏。
 *
 * 为什么不用原生 TableOfContents：原生依赖构建时从 markdown 解析出的
 * fileData.toc，照片墙标题是 JS 动态生成的，构建阶段不存在，故 photos 页
 * 原生 TOC 为 null。本脚本生成的 a[data-for] 与 photoWall.inline.ts 的标题 id
 * 一致，因此原生 toc.inline.ts 的折叠/高亮机制可直接复用。
 *
 * 生命周期：监听 nav（SPA 导航含后退）→ 去重容器 → 清空 → fetch → contains 检查。
 * 注意：Quartz 把所有组件 inline 脚本拼进同一个作用域，故本文件所有顶层符号
 * 必须加 Toc 前缀，避免与 photoWall.inline.ts 冲突；也不要用 IIFE 包裹——
 * esbuild 压缩后前导分号会丢失，IIFE 会与前一个脚本的 `})` 粘连被当成参数调用。
 */
interface PhotoTocItem {
  country: string
  province: string
  place: string
}

// 与 photoWall.inline.ts 保持一致：无省份照片归入"未定位"
const TOC_UNKNOWN_PROVINCE = "未定位"

// 与 photoWall.inline.ts 的 anchorId 完全一致，否则 data-for 匹配不上标题
function tocAnchorId(...parts: string[]): string {
  return parts.join("-").replace(/\s/g, "-")
}

function buildTocItems(items: PhotoTocItem[]): string {
  const tree = new Map<string, Map<string, Set<string>>>()
  for (const p of items) {
    const country = p.country || "中国"
    const province = p.province || TOC_UNKNOWN_PROVINCE
    const place = p.place || "未知地点"
    if (!tree.has(country)) tree.set(country, new Map())
    const provinces = tree.get(country)!
    if (!provinces.has(province)) provinces.set(province, new Set())
    provinces.get(province)!.add(place)
  }

  const out: string[] = []
  for (const [country, provinces] of [...tree.entries()].sort()) {
    const cid = tocAnchorId("country", country)
    out.push(`<li class="depth-0"><a href="#${cid}" data-for="${cid}">${country}</a></li>`)
    for (const [province, places] of [...provinces.entries()].sort()) {
      const pid = tocAnchorId("province", country, province)
      out.push(`<li class="depth-1"><a href="#${pid}" data-for="${pid}">${province}</a></li>`)
      for (const place of [...places].sort()) {
        const id = tocAnchorId("place", country, province, place)
        out.push(`<li class="depth-2"><a href="#${id}" data-for="${id}">${place}</a></li>`)
      }
    }
  }
  return out.join("")
}

// 动态标题由 photoWall.inline.ts 异步插入，原生 toc 的 observer 在 nav 时
// 可能早于标题生成，这里在标题渲染完成后自建 observer 保证滚动高亮生效。
let tocObserver: IntersectionObserver | null = null
let tocHighlightRegistered = false

function registerTocHighlight() {
  if (tocHighlightRegistered) return
  tocHighlightRegistered = true
  document.addEventListener("photowall:rendered", () => {
    if (tocObserver) tocObserver.disconnect()
    tocObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const slug = entry.target.id
        const links = document.querySelectorAll(`a[data-for="${slug}"]`)
        const windowHeight = entry.rootBounds?.height
        if (windowHeight && links.length > 0) {
          if (entry.boundingClientRect.y < windowHeight) {
            links.forEach((el) => el.classList.add("in-view"))
          } else {
            links.forEach((el) => el.classList.remove("in-view"))
          }
        }
      }
    })
    document
      .querySelectorAll("#photo-wall-root h1[id], #photo-wall-root h2[id], #photo-wall-root h3[id]")
      .forEach((h) => tocObserver!.observe(h))
  })
}
registerTocHighlight()

async function setupPhotoWallToc() {
  // OverflowListFactory 会覆盖 id，用 class 定位
  const uls = document.querySelectorAll("ul.photo-wall-toc-list")
  if (uls.length === 0) {
    // 已离开照片页，释放 observer
    if (tocObserver) {
      tocObserver.disconnect()
      tocObserver = null
    }
    return
  }
  // 防御 micromorph 复制同 id 节点
  uls.forEach((el, i) => {
    if (i > 0) el.remove()
  })
  const ul = uls[0] as HTMLElement

  // 幂等：每次导航前清空，避免后退叠加
  ul.innerHTML = '<li class="overflow-end"></li>'

  try {
    const res = await fetch("/photos.json")
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const items: PhotoTocItem[] = await res.json()
    if (!document.contains(ul)) return
    ul.innerHTML = buildTocItems(items) + '<li class="overflow-end"></li>'
  } catch (err) {
    if (!document.contains(ul)) return
    // 目录为空即可，不影响正文照片墙
  }
}

document.addEventListener("nav", () => {
  setupPhotoWallToc()
})
