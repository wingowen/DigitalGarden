---
title: ROS2 自学路径与资源清单
created: 2026-11-19
tags: [ROS2, 机器人, 学习路线, 具身智能, 索引]
---

# ROS2 自学路径与资源清单

> 本目录原有的 24 章中文教程（zsc/ros2_tutorial）已移除：仓库自带 CLAUDE.md 表明其为 AI 按模板批量生成，22 章中多章未写完（7、18、22 章截断）、代码不锚定任何 ROS 2 发行版、案例性能数字无出处。原文件已移到废纸篓 `~/.Trash/ROS2旧稿-2026-11-19`，需要可随时恢复。
>
> 下面这份替代方案全部按**官方文档 + 可执行项目**组织，链接于 2026-11-19 实测可访问。

---

## 0. 三个前提（先定下来，后面才不返工）

**① 版本锚定 Jazzy（LTS，2024-05 发布，支持到 2029-05）**
所有代码、参数名、API 以 `docs.ros.org/en/jazzy` 为准。网上大量中文教程是 Humble 时代的，节点/launch/ros2_control 的写法有差异，遇到对不上先怀疑版本，不要怀疑自己。

**② 平台：你的 M1 Mac 不是 ROS 2 的一线平台**
REP-2000 里 Linux 是 Tier 1，macOS 只有 Tier 3（社区维护、Gazebo/RViz 支持不全）。两条可行路线：

```bash
# 路线 A：Docker（最快，适合跑通流程、写代码）
docker run -it --rm --platform linux/arm64 \
  -v "$PWD":/ws -w /ws osrf/ros:jazzy-desktop bash
# 若报 "no matching manifest"，去掉 --platform 用 linux/amd64（QEMU 模拟，慢 3–5 倍）
```

```text
路线 B：UTM + Ubuntu 24.04 arm64 虚拟机（最省心）
https://mac.getutm.app/          # 免费，Apple Silicon 原生虚拟化
在 VM 内按官方 apt 流程装 ros-jazzy-desktop，RViz2 与 Gazebo GUI 都能正常开
```

实操取舍：**代码用 Docker 写，可视化交给 Foxglove（网页版，不用折腾 XQuartz）**；需要 Gazebo 图形界面时走路线 B。

**③ 学习方法：每阶段必须有可运行产物**
概念"用完即查"，不背。每周结束能跑起来的东西，才是真的学会了。

---

## 1. 12 周路线（每周 6–8 小时）

### 第一阶段 · 核心（第 1–8 周，必做）

| 周 | 主题 | 主资源 | 本周产出（验收标准） |
|---|---|---|---|
| 1 | 环境 + CLI 工具 | [Beginner: CLI Tools](https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/) | 能在容器里 `ros2 run demo_nodes_cpp talker`，并用 `ros2 node/topic/service/param` 查清它在干什么 |
| 2 | 节点、话题、服务 + 建包 | [Writing a simple C++ pub/sub](https://docs.ros.org/en/jazzy/Tutorials/Beginner-Client-Libraries/Writing-A-Simple-Cpp-Publisher-And-Subscriber.html) · [Colcon 教程](https://docs.ros.org/en/jazzy/Tutorials/Beginner-Client-Libraries/Colcon-Tutorial.html) | 自己建 `my_first_pkg`，C++ 与 Python 各写一对 pub/sub，`colcon build` 通过 |
| 3 | 接口（msg/srv/action）+ Launch | [Launch 主线](https://docs.ros.org/en/jazzy/Tutorials/Intermediate/Launch/Launch-Main.html) | 自定义一个 `.msg` 与一个 `.action`；写 launch 文件同时起 3 个节点、传参数、设命名空间 |
| 4 | TF2 + URDF + RViz | [TF2 主线](https://docs.ros.org/en/jazzy/Tutorials/Intermediate/Tf2/Tf2-Main.html) · [URDF 主线](https://docs.ros.org/en/jazzy/Tutorials/Intermediate/URDF/URDF-Main.html) | 用 URDF 描述一个两轮小车，`robot_state_publisher` + RViz 里 TF 树正确、能显示模型 |
| 5 | 仿真 + 差速驱动 | [Gazebo Getting Started](https://gazebosim.org/docs/latest/getstarted/) · [ros2_control 文档](https://control.ros.org/jazzy/) · [官方示例](https://github.com/ros-controls/ros2_control_demos) | Gazebo 里小车订阅 `/cmd_vel` 会动，发布 `/odom` 与 `/scan`，TF 自洽 |
| 6 | 建图与数据回放 | [slam_toolbox](https://github.com/SteveMacenski/slam_toolbox) · [rosbag2 教程](https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/Recording-And-Playing-Back-Data/Recording-And-Playing-Back-Data.html) | 遥控小车建出地图并存档；`ros2 bag record/play` 回放一次并在 Foxglove 复现 |
| 7 | 导航栈 Nav2 | [Nav2 Getting Started](https://docs.nav2.org/jazzy/getting_started/index.html) · [Nav2 教程](https://docs.nav2.org/jazzy/tutorials/) | 加载第 6 周地图，发 NavigateToPose 目标，能绕障到达并触发一次恢复行为 |
| 8 | 串起来 + 排障 | [QoS 概念](https://docs.ros.org/en/jazzy/Concepts/Intermediate/About-Quality-of-Service-Settings.html) · [How-to Guides](https://docs.ros.org/en/jazzy/How-To-Guides.html) | 一个 launch 一键起"仿真+建图/定位+导航"；写一页排障笔记（见第 4 节） |

### 第二阶段 · 选一条 Track（第 9–12 周）

**Track A · 移动机器人 / 导航（想做出"会自己跑的车"）**

| 周 | 做什么 | 资源 |
|---|---|---|
| 9 | 代价地图、行为树、控制器插件调参 | [Nav2 配置指南](https://docs.nav2.org/jazzy/configuration_and_development/configuration_guide/) |
| 10 | 行为树自定义（改默认 BT 加一个节点） | [BehaviorTree.CPP](https://www.behaviortree.dev/) · [仓库](https://github.com/BehaviorTree/BehaviorTree.CPP) |
| 11 | 定位精度/恢复策略/多目标巡航 | Nav2 tutorials 里的 mapping & localization、commander API |
| 12 | 成果：一个小场景的完整自主导航 demo + README | — |

**Track B · 机械臂 / 操作（想做出"会抓东西的臂"）**

| 周 | 做什么 | 资源 |
|---|---|---|
| 9 | MoveIt2 环境、规划组、RViz 交互规划 | [MoveIt2 教程](https://moveit.picknik.ai/main/doc/tutorials/tutorials.html) · [仓库](https://github.com/moveit/moveit2) |
| 10 | 夹爪 + 抓取姿态生成 + 碰撞场景 | MoveIt2 教程的 Planning Scene / Grasp |
| 11 | ros2_control 硬件接口 + 轨迹执行 | [ros2_control_demos](https://github.com/ros-controls/ros2_control_demos) |
| 12 | 成果：仿真里"抓取—移动—放置"闭环 + 录一段视频 | — |

**Track C · 具身智能 / VLA（想把大模型接到机器人上）**

| 周 | 做什么 | 资源 |
|---|---|---|
| 9 | 策略学习基础：Diffusion Policy 跑通仿真 | [diffusion_policy](https://github.com/real-stanford/diffusion_policy) |
| 10 | 真机/仿真数据采集与训练流程 | [LeRobot](https://github.com/huggingface/lerobot)（HF 生态，含数据集与训练脚本） |
| 11 | VLA 模型推理接 ROS2 节点 | [OpenVLA](https://openvla.github.io/) · [openpi (π0)](https://github.com/Physical-Intelligence/openpi) · [Isaac-GR00T](https://github.com/NVIDIA/Isaac-GR00T) |
| 12 | 成果：一个"语言指令 → 动作序列"的最小 demo（可仿真） | 也可用 [Isaac Lab](https://isaac-sim.github.io/IsaacLab/) / [Isaac Sim 文档](https://docs.isaacsim.omniverse.nvidia.com/latest/index.html) |

> 时间紧的话：**只做第一阶段 8 周**就已经具备"能读懂 ROS2 项目、能自己搭一个会动的仿真机器人"的水平，这一步对绝大多数人是性价比最高的部分。

---

## 2. 资源总表（按用途查）

### 2.1 官方文档（权威、必须以此为准）

| 资源 | 链接 | 是什么 / 何时用 | 语言 |
|---|---|---|---|
| ROS 2 Jazzy 文档首页 | <https://docs.ros.org/en/jazzy/> | 所有东西的总入口；装环境、查 API | 英 |
| Tutorials 总目录 | <https://docs.ros.org/en/jazzy/Tutorials.html> | 从 Beginner 到 Advanced 的完整教程树，按顺序刷 | 英 |
| Concepts 概念页 | <https://docs.ros.org/en/jazzy/Concepts.html> | 解释 DDS、executor、QoS、生命周期这些"为什么"，比教程更系统 | 英 |
| How-to Guides | <https://docs.ros.org/en/jazzy/How-To-Guides.html> | 有问题导向的专题（DDS 调优、多机、安全等） | 英 |
| Beginner: CLI Tools | <https://docs.ros.org/en/jazzy/Tutorials/Beginner-CLI-Tools/> | 第 1 周主教材：node/topic/service/param/action/bag 的命令行 | 英 |
| Beginner: Client Libraries | <https://docs.ros.org/en/jazzy/Tutorials/Beginner-Client-Libraries.html> | 第 2 周主教材：写包、写 pub/sub、写 service | 英 |
| 组件化 Composition | <https://docs.ros.org/en/jazzy/Tutorials/Intermediate/Composition.html> | 单进程多节点（省内存、降延迟），进阶必读 | 英 |
| QoS 设置 | <https://docs.ros.org/en/jazzy/Concepts/Intermediate/About-Quality-of-Service-Settings.html> | "为什么订阅不到消息"的第一号答案 | 英 |
| DDS 调优 | <https://docs.ros.org/en/jazzy/How-To-Guides/DDS-tuning.html> | 大数据量/丢包/延迟问题的调参依据 | 英 |
| Release 与 EOL 表 | <https://docs.ros.org/en/jazzy/Releases.html> | 选版本、看支持周期 | 英 |
| 包索引 | <https://index.ros.org/> | 查任何包：版本、维护者、源码地址 | 英 |
| 官方示例代码 | <https://github.com/ros2/examples> | 比教程更接近真实工程写法，抄结构 | 英 |

### 2.2 核心组件文档（第 5–9 周用）

| 资源 | 链接 | 是什么 / 何时用 | 语言 |
|---|---|---|---|
| ros2_control | <https://control.ros.org/jazzy/> | 硬件接口、控制器链、"控制器怎么管" | 英 |
| ros2_control 示例 | <https://github.com/ros-controls/ros2_control_demos> | 差速车/机械臂的可跑 demo，改它最快 | 英 |
| Nav2 文档（Jazzy） | <https://docs.nav2.org/jazzy/> | 导航栈总入口 | 英 |
| Nav2 上手 | <https://docs.nav2.org/jazzy/getting_started/index.html> | 第 7 周：装、跑、发目标 | 英 |
| Nav2 教程集 | <https://docs.nav2.org/jazzy/tutorials/> | 建图、定位、行为树、插件 | 英 |
| Nav2 配置指南 | <https://docs.nav2.org/jazzy/configuration_and_development/configuration_guide/> | 代价地图/控制器/规划器参数逐个解释 | 英 |
| slam_toolbox | <https://github.com/SteveMacenski/slam_toolbox> | 2D 建图与定位的实际实现（含参数说明） | 英 |
| MoveIt2 文档 | <https://moveit.picknik.ai/main/index.html> | 运动规划总入口 | 英 |
| MoveIt2 教程 | <https://moveit.picknik.ai/main/doc/tutorials/tutorials.html> | 第 9–10 周主教材 | 英 |
| Gazebo（gz-sim） | <https://gazebosim.org/docs/latest/> · [上手](https://gazebosim.org/docs/latest/getstarted/) | 第 5 周：世界文件、插件、传感器 | 英 |
| BehaviorTree.CPP | <https://www.behaviortree.dev/> | Nav2 的行为树就是它；想改导航策略必读 | 英 |
| Foxglove | <https://foxglove.dev/> | 网页版可视化，替代 RViz（Mac 上尤其省事） | 英 |
| micro-ROS | <https://micro.ros.org/> | 单片机/嵌入式接 ROS2 时再来看 | 英 |

### 2.3 上手型教程（比官方文档更像"跟着做"）

| 资源 | 链接 | 是什么 / 何时用 | 语言 |
|---|---|---|---|
| 动手学 ROS2（鱼香ROS） | <https://fishros.com/d2lros2/> | **最好的中文入门**：环境、节点、launch、导航一条线，配套小鱼一键安装 | 中 |
| 鱼香ROS 社区 | <https://fishros.org.cn/> | 中文问答、工具下载 | 中 |
| 古月居 | <https://www.guyuehome.com/> | 中文博客/课程，ROS2 系列文章偏工程实践 | 中 |
| Articulated Robotics | <https://articulatedrobotics.xyz/> | 英文，从零做一台差速小车（URDF→Gazebo→Nav2），视频+文字，节奏舒服 | 英 |
| Robotics Back-End | <https://roboticsbackend.com/> | 英文，单点技巧型文章（"如何写 action server""如何调 QoS"），当手册查 | 英 |
| The Construct | <https://www.theconstructsim.com/> | 提供在线 ROS2 环境（rosject），不想装环境时可直接练 | 英 |
| 《A Concise Introduction to Robot Programming with ROS 2》配套代码 | <https://github.com/fmrico/book_ros2> | 书（Francisco Martín Rico）的例程仓库；想系统读一本就用它配官方文档 | 英 |

### 2.4 前沿 / 具身智能（第 9–12 周 Track C）

| 资源 | 链接 | 是什么 / 何时用 | 语言 |
|---|---|---|---|
| LeRobot | <https://github.com/huggingface/lerobot> | HF 的机器人学习全家桶：数据集格式、训练、ACT/Diffusion 策略 | 英 |
| Diffusion Policy | <https://github.com/real-stanford/diffusion_policy> | 扩散策略原始实现，跑仿真基线 | 英 |
| OpenVLA | <https://openvla.github.io/> | 开源视觉-语言-动作模型，含微调与推理 | 英 |
| openpi（π0 系列） | <https://github.com/Physical-Intelligence/openpi> | Physical Intelligence 的 VLA 代码与权重 | 英 |
| Isaac-GR00T | <https://github.com/NVIDIA/Isaac-GR00T> | NVIDIA 人形机器人基础模型 | 英 |
| Isaac Lab | <https://isaac-sim.github.io/IsaacLab/> | GPU 并行机器人训练框架（Isaac Gym 的正式继任者） | 英 |
| Isaac Sim 文档 | <https://docs.isaacsim.omniverse.nvidia.com/latest/index.html> | 高保真仿真，需 NVIDIA GPU（本机 Mac 只能跑云端/远程） | 英 |
| MuJoCo | <https://mujoco.readthedocs.io/en/stable/> | 轻量物理仿真，做控制/RL 实验最省事（Mac 原生可跑） | 英 |

---

## 3. 常见坑（都会真实撞上，先记住处理顺序）

1. **收不到消息**：先 `ros2 topic info -v <topic>` 看两边 QoS 的 reliability/durability 是否一致，再看 `ros2 node info` 的命名空间，最后才怀疑 DDS。
2. **TF 报 extrapolation / 没有 frame**：静态变换用 `static_transform_publisher`（不带时间戳），动态必须带时间戳且时钟源统一；`ros2 run tf2_tools view_frames` 生成 PDF 看树。
3. **colcon build 找不到包**：没 `source /opt/ros/jazzy/setup.bash`；或用了 `sudo` 建包（权限污染）；或 `install/` 与 `build/` 来自不同发行版，删掉重来。
4. **Humble 教程照抄报错**：参数名、`ros2 control` 子命令、LifecycleNode 头文件在 Jazzy 有变；以 `docs.ros.org/en/jazzy` 为准。
5. **Apple Silicon 上 Gazebo/RViz 起不来**：不要在 macOS 直接装 ROS2（Tier 3，依赖常缺），走 Docker 或 UTM Ubuntu；可视化用 Foxglove。
6. **仿真时间与真实时间混淆**：Gazebo 里 `use_sim_time: true` 必须设，否则 TF 与传感器时间轴错位。
7. **多机通信失败**：`ROS_DOMAIN_ID` 一致、同一网段、组播没被防火墙拦；跨网段需要 DDS discovery server。

---

## 4. 验收清单（做完打勾，这就是你的"结业证"）

- [ ] 自建包，C++ 与 Python 各实现一对 pub/sub，`colcon build` 通过
- [ ] 自定义 `.msg` + `.srv` + `.action` 并在节点里跑通
- [ ] 一个 launch 文件：三个节点 + 参数 + 命名空间 + 条件启动
- [ ] URDF 描述的小车在 RViz 中 TF 树正确
- [ ] Gazebo 中 `/cmd_vel` 驱动小车，`/odom`、`/scan`、TF 自洽
- [ ] slam_toolbox 建图存档，rosbag2 录放复现
- [ ] Nav2 发目标点导航成功，并人为触发一次恢复行为
- [ ] 用 `ros2 topic info -v` / `ros2 doctor` 独立定位一次"收不到消息"并写下排查过程
- [ ] （Track 选做）Nav2 自定义行为树 / MoveIt2 抓取闭环 / VLA 最小 demo 任选其一

---

## 5. 一句话选书策略

- **想最快看到东西动**：Articulated Robotics（英，视频）或 动手学ROS2（中，图文）。
- **想系统、可查、不出错**：官方 Jazzy 文档（Tutorials 顺序刷 + Concepts 补原理）。
- **想读一本书**：fmrico 那本《A Concise Introduction to Robot Programming with ROS 2》，配它的 `book_ros2` 仓库。
- **别做的事**：别拿"某一份大而全的中文教程"当唯一来源——包括刚删掉的那份；ROS 2 生态变化快，唯一可靠的是官方文档 + 能跑起来的代码。
