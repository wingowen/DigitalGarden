/**
 * Decap CMS 自定义 widget：照片勾选器
 *
 * 从站点的 /photos.json 读取照片清单，渲染成缩略图网格。
 * 点击卡片切换选中状态，写回 featuredPhotos 文件名数组。
 *
 * 依赖 Decap CMS 通过全局注入的两个构造：
 *   createClass — React.createClass 风格的组件构造器（自动绑定 this）
 *   h           — React.createElement 的别名
 * 这两个全局由 decap-cms.js 提供，所以本文件必须在它之后加载。
 */
(function () {
  "use strict";

  // 缩略图 URL，与照片墙 photoWall.inline.ts 的 thumbUrl 保持一致
  function thumbUrl(photo) {
    return "/photos/thumb/" + encodeURIComponent(photo.thumb);
  }

  // 2025-02-09 → 2025.02.09，避免界面上出现一长串横线
  function shortDate(date) {
    if (!date) return "";
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    return m ? m[1] + "." + m[2] + "." + m[3] : date;
  }

  var PhotoPickerControl = createClass({
    getInitialState: function () {
      return {
        photos: [],
        loading: true,
        error: "",
        keyword: "",
      };
    },

    componentDidMount: function () {
      var self = this;
      fetch("/photos.json", { cache: "no-store" })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          return res.json();
        })
        .then(function (photos) {
          if (!Array.isArray(photos)) throw new Error("照片清单格式不正确");
          self.setState({ photos: photos, loading: false });
        })
        .catch(function (err) {
          self.setState({
            error: "照片清单加载失败：" + err.message,
            loading: false,
          });
        });
    },

    currentValue: function () {
      // 首次打开时 value 可能是 undefined，统一当成空数组
      return Array.isArray(this.props.value) ? this.props.value : [];
    },

    toggle: function (file) {
      var value = this.currentValue();
      var next;
      if (value.indexOf(file) >= 0) {
        next = value.filter(function (f) { return f !== file; });
      } else {
        // 点击顺序 = 精选顺序（featuredRotateDaily 开启时按此顺序取模）
        next = value.concat([file]);
      }
      this.props.onChange(next);
    },

    addFiltered: function (filtered) {
      var value = this.currentValue().slice();
      filtered.forEach(function (p) {
        if (value.indexOf(p.file) < 0) value.push(p.file);
      });
      this.props.onChange(value);
    },

    clearAll: function () {
      this.props.onChange([]);
    },

    onKeyword: function (e) {
      this.setState({ keyword: e.target.value });
    },

    render: function () {
      var self = this;
      var value = this.currentValue();
      var keyword = self.state.keyword.trim().toLowerCase();

      var filtered = self.state.photos.filter(function (p) {
        if (!keyword) return true;
        var haystack = [p.file, p.country, p.province, p.place, p.date]
          .join(" ")
          .toLowerCase();
        return haystack.indexOf(keyword) >= 0;
      });

      var cards = filtered.map(function (p) {
        var order = value.indexOf(p.file);
        var selected = order >= 0;
        return h(
          "button",
          {
            type: "button",
            key: p.file,
            className: "pp-card" + (selected ? " pp-selected" : ""),
            title: p.file,
            onClick: function () { self.toggle(p.file); },
          },
          h("img", {
            src: thumbUrl(p),
            alt: p.place || p.file,
            loading: "lazy",
          }),
          h("span", { className: "pp-place" }, p.province + " · " + p.place),
          h("span", { className: "pp-date" }, shortDate(p.date)),
          selected ? h("span", { className: "pp-order" }, String(order + 1)) : null
        );
      });

      return h(
        "div",
        { className: "pp-root " + (self.props.classNameWrapper || "") },
        h(
          "div",
          { className: "pp-toolbar" },
          h("span", { className: "pp-count" }, "已选 " + value.length + " 张"),
          h("input", {
            type: "search",
            className: "pp-search",
            placeholder: "搜索地点 / 日期 / 文件名",
            value: self.state.keyword,
            onChange: self.onKeyword,
          }),
          h(
            "button",
            { type: "button", className: "pp-btn", onClick: function () { self.addFiltered(filtered); } },
            "加入筛选结果"
          ),
          h(
            "button",
            { type: "button", className: "pp-btn", onClick: function () { self.clearAll(); } },
            "清空"
          )
        ),
        self.state.loading ? h("div", { className: "pp-hint" }, "正在加载照片清单…") : null,
        self.state.error ? h("div", { className: "pp-error" }, self.state.error) : null,
        !self.state.loading && !self.state.error && filtered.length === 0
          ? h("div", { className: "pp-hint" }, "没有匹配的照片")
          : null,
        h("div", { className: "pp-grid" }, cards)
      );
    },
  });

  var PhotoPickerPreview = createClass({
    render: function () {
      var value = Array.isArray(this.props.value) ? this.props.value : [];
      return h(
        "div",
        { className: "pp-preview" },
        value.length === 0
          ? "未选择精选照片（每次刷新随机展示一张）"
          : "已选 " + value.length + " 张精选：" + value.join("、")
      );
    },
  });

  CMS.registerWidget("photo-picker", PhotoPickerControl, PhotoPickerPreview);
})();
