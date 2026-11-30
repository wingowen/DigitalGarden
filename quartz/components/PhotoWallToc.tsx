import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
// @ts-ignore
import script from "./scripts/photoWallToc.inline"
import style from "./styles/toc.scss"
import { classNames } from "../util/lang"
import { i18n } from "../i18n"
import OverflowListFactory from "./OverflowList"

/**
 * 照片墙专用右侧目录：Quartz 原生 TableOfContents 依赖构建时从 markdown 标题
 * 解析出的 fileData.toc，而照片墙的三级目录是运行时从 photos.json 生成的，
 * 构建阶段不存在，故原生 TOC 在 photos 页为 null。本组件结构与样式完全复用
 * 原生 TOC（.toc / .toc-content / .depth-N / a[data-for]），内容由 inline 脚本
 * 运行时填充，这样原生 toc.inline.ts 的 IntersectionObserver 高亮也能直接生效。
 */
export default (() => {
  const { OverflowList, overflowListAfterDOMLoaded } = OverflowListFactory()

  const PhotoWallToc: QuartzComponent = ({ displayClass, cfg }: QuartzComponentProps) => {
    return (
      <div class={classNames(displayClass, "toc")}>
        <button type="button" class="toc-header" aria-expanded="true">
          <h3>{i18n(cfg.locale).components.tableOfContents.title}</h3>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="fold"
          >
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        </button>
        {/* OverflowListFactory 内部会覆盖 id（生成 list-N），故用自定义 class 定位 */}
        <OverflowList id="photo-wall-toc-content" class="toc-content photo-wall-toc-list">
          {/* 目录项由 photoWallToc.inline.ts 运行时从 photos.json 填充 */}
        </OverflowList>
      </div>
    )
  }

  PhotoWallToc.css = style
  PhotoWallToc.afterDOMLoaded = overflowListAfterDOMLoaded + "\n" + script
  return PhotoWallToc
}) satisfies QuartzComponentConstructor
