import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
// @ts-ignore
import script from "./scripts/photoWall.inline"
import style from "./styles/photoWall.scss"
import { classNames } from "../util/lang"

/**
 * 图片墙组件：iPhone 照片聚合风格
 * - 顶部一张随机精选图（每次刷新随机）
 * - 按 地点 + 月份 分组
 * - 每组一个缩略图网格
 * 数据来自 content/photos.json，由 extract_photo_meta.py 生成
 */
const PhotoWall: QuartzComponent = ({ displayClass }: QuartzComponentProps) => {
  return (
    <div class={classNames(displayClass, "photo-wall")}>
      <div id="photo-wall-root">
        <div class="photo-wall-loading">正在加载照片…</div>
      </div>
    </div>
  )
}

PhotoWall.css = style
PhotoWall.afterDOMLoaded = script

export default (() => PhotoWall) satisfies QuartzComponentConstructor
