---
title: ROS 2 Jazzy 在 Ubuntu 上安装（deb 包）
created: 2026-11-24
updated: 2026-11-24
tags: [ROS2, Jazzy, Ubuntu, 安装, 参考, 手册]
source: https://docs.ros.org/en/jazzy/Installation/Ubuntu-Install-Debs.html
---

# Ubuntu (deb packages) — ROS 2 Jazzy 安装整理

> 来源：官方文档 [docs.ros.org/en/jazzy](https://docs.ros.org/en/jazzy/Installation/Ubuntu-Install-Debs.html)
> 目标平台：**Ubuntu Noble (24.04)**，amd64 / arm64（REP 2000）。
> 整理日期：2026-11-24。命令照官方文档抄录，按"能照跑"的顺序整理。


现在官方推荐：

```bash
sudo apt update && sudo apt install curl -y
# 取最新版号
export ROS_APT_SOURCE_VERSION=$(curl -fsSL -o /dev/null -w '%{url_effective}' \
  https://github.com/ros-infrastructure/ros-apt-source/releases/latest | awk -F/ '{print $NF}')
# 下载并安装对应发行版（noble）的 .deb
curl -L -o /tmp/ros2-apt-source.deb \
  "https://github.com/ros-infrastructure/ros-apt-source/releases/download/${ROS_APT_SOURCE_VERSION}/ros2-apt-source_${ROS_APT_SOURCE_VERSION}.$(. /etc/os-release && echo ${UBUNTU_CODENAME:-${VERSION_CODENAME}})_all.deb"
sudo dpkg -i /tmp/ros2-apt-source.deb
```

（这步在正文 §1.2「启用所需仓库」里也有，下面只讲为什么换。）

**为什么有差异**：老流程里 `ros.key` 会过期（你踩过 `EXPKEYSIG` 的坑，§4 第 3 条）。`ros2-apt-source` 把密钥放进包、随版本自动更新，就绕开了"密钥过期要重新换"的麻烦。**原生 Ubuntu（有官方源、网络正常）直接用新流程即可。**

⚠️ **但要注意：你本机（WSL2 + 国内网络 + 阿里云镜像）的实战路径仍然是"换镜像 + 手动密钥"那一套**（见 `[[环境-ROS2 Jazzy WSL]]` §8）。因为 `ros2-apt-source` 下载的是 `packages.ros.org` 官方源，国内延迟 8s+、还卡 IPv6，照样翻车。两套流程按需选：

| 场景 | 用哪套 |
|---|---|
| 原生 Ubuntu、网络正常 | 官方 `ros2-apt-source` 新流程（本页 §1） |
| WSL2 / 国内 / 阿里云镜像 | 你档案里的手动镜像 + 新密钥流程（`[[环境-ROS2 Jazzy WSL]]` §8） |

## 1. 系统配置（System setup）

### 1.1 设置 locale（UTF-8）

最小化环境（如 docker）locale 可能只是 POSIX，需确认支持 UTF-8：

```bash
locale # 先检查是否已是 UTF-8
sudo apt update && sudo apt install locales
sudo locale-gen en_US en_US.UTF-8
sudo update-locale LC_ALL=en_US.UTF-8 LANG=en_US.UTF-8
export LANG=en_US.UTF-8
locale # 复查
```

### 1.2 启用所需仓库

先启用 Ubuntu Universe 仓库：

```bash
sudo apt install software-properties-common
sudo add-apt-repository universe
```

再装 `ros2-apt-source` 包，它负责 ROS 2 仓库的密钥与 apt 源配置，**新版发布时会自动更新，无需再手动维护 `ros.key`**：

```bash
sudo apt update && sudo apt install curl -y
# 取最新版号
export ROS_APT_SOURCE_VERSION=$(curl -fsSL -o /dev/null -w '%{url_effective}' \
  https://github.com/ros-infrastructure/ros-apt-source/releases/latest | awk -F/ '{print $NF}')
# 下载并安装对应发行版（noble）的 .deb
curl -L -o /tmp/ros2-apt-source.deb \
"https://github.com/ros-infrastructure/ros-apt-source/releases/download/${ROS_APT_SOURCE_VERSION}/ros2-apt-source_${ROS_APT_SOURCE_VERSION}.$(. /etc/os-release && echo ${UBUNTU_CODENAME:-${VERSION_CODENAME}})_all.deb"
sudo dpkg -i /tmp/ros2-apt-source.deb
```

装完，ROS 2 的 apt 源就配好了，§2 里的 `sudo apt update && sudo apt install ros-jazzy-desktop` 才能找到包。

### 1.3 开发工具（可选）

要编译 ROS 包才需要：

```bash
sudo apt update && sudo apt install ros-dev-tools
```

⚠️ **Ubuntu 24.04 特有坑**：`/etc/apt/sources.list.d/ubuntu.sources` 里 `Suites:` 行若只有 `noble`，装 `ros-dev-tools` 会依赖冲突。确认包含：

```
Suites: noble noble-updates noble-backports
```

缺了就改这行，然后 `sudo apt clean && sudo apt update && sudo apt full-upgrade -y` 再装。

## 2. 安装 ROS 2

```bash
sudo apt update        # 配好源后先刷新缓存（源在 §1.2 装 ros2-apt-source 时已配好）
sudo apt upgrade       # ROS 2 包基于常更新的系统构建，装新包前先升级系统
```

两种安装体量，按需选：

| 安装      | 命令                                    | 内容                                   |
| ------- | ------------------------------------- | ------------------------------------ |
| 桌面版（推荐） | `sudo apt install ros-jazzy-desktop`  | ROS + RViz + demos + tutorials，含 GUI |
| 基础版（精简） | `sudo apt install ros-jazzy-ros-base` | 通信库、消息包、命令行工具，无 GUI                  |

**可选——装额外 RMW 实现**：默认中间件是 **Fast DDS**，但运行时可换（`RMW_IMPLEMENTATION`）。
> 你的 WSL 环境已实测：**mirrored 模式下 FastDDS 跨进程发现不可用，固定 CycloneDDS**（见档案 §4 第 5 条 / §8.2 阶段 5）。原生机器可保持默认。

## 3. 配置环境

```bash
source /opt/ros/jazzy/setup.bash
```

- 非 bash 就把 `.bash` 换成对应 shell：`setup.sh`（sh）/ `setup.zsh`（zsh）。
- 要每个终端自动生效，追加到 `~/.bashrc`（你本机还加了两行 `RMW_IMPLEMENTATION` / `ROS_DOMAIN_ID`）。

## 4. 跑示例验证（Talker / Listener）

装了 `ros-jazzy-desktop` 才能跑。两个终端：

```bash
# 终端 A：C++ talker
source /opt/ros/jazzy/setup.bash
ros2 run demo_nodes_cpp talker

# 终端 B：Python listener
source /opt/ros/jazzy/setup.bash
ros2 run demo_nodes_py listener
```

看到 talker 输出 `Publishing messages`、listener 输出 `I heard ...`，说明 C++ 和 Python 两个 API 都正常。
> 你本机已验收通过：8 条 `I heard`（档案 §5）。

## 5. 下一步

继续 tutorials / demos：配环境、建自己的 workspace 和包、学 ROS 2 核心概念。

## 6. 排障

官方 troubleshooting 链接（文档"Troubleshoot"节）：见 [Troubleshoot](https://docs.ros.org/en/jazzy/Installation/Troubleshooting.html)。
> 你的 WSL 排障决策树更细，直接查 `[[环境-ROS2 Jazzy WSL]]` §8.3。

## 7. 卸载

```bash
# 卸 ROS 2 包
sudo apt remove '~nros-jazzy-*' && sudo apt autoremove

# 顺带移除源
sudo apt remove ros2-apt-source
sudo apt update
sudo apt autoremove
sudo apt upgrade    # 升级之前被遮蔽的包
```

> 想装旧版本发行版 → 走 snapshot repository。

## 链接

- 环境档案（WSL 实战版）：`[[环境-ROS2 Jazzy WSL]]`
- Jazzy 总览：`[[00-DocJazzy]]`
- 自学路径：`[[ROS2 自学路径与资源清单]]`
