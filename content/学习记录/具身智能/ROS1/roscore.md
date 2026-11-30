# roscore（ROS1 的中心守护进程）

> **`roscore`** 是 **ROS1** 的"心脏"：一个必须最先启动的**中心化守护进程**，承担了命名服务（Name Server）、参数服务器（Parameter Server）、全局图信息聚合三大职责。ROS1 中**任何节点、任何 topic、任何参数操作**都依赖它；它挂了，整张 ROS 图就"看不见"彼此。
>
> 它由三个进程组合而成：`rosmaster` + `rosout` + `rosgraph`。

## 启动方式

```bash
# 最常用：一条命令拉起来
roslaunch xxx.xlaunch          # 通过 launch 文件
roscore                        # 直接起
roscore -p 11311               # 改 master 端口
roscore -i 192.168.1.10        # 绑到指定 IP（默认绑 0.0.0.0）
roscore -s                     # 不启动 rosout / rosgraph 子进程（仅 rosmaster）
```

环境变量：

| 变量 | 默认 | 作用 |
|------|------|------|
| `ROS_MASTER_URI` | `http://localhost:11311` | 节点找 master 的地址 |
| `ROS_IP` / `ROS_HOSTNAME` | 自动探测 | 本节点对外的可达地址 |
| `ROS_NAMESPACE` | `/` | 本进程使用的 namespace |

## 它到底由谁组成

```
roscore
 ├─ rosmaster   # 命名服务（Name Server）：注册/查找节点、topic、service
 ├─ rosout      # 全局日志聚合器：每个节点的日志都发到这里
 └─ rosgraph    # 拓扑聚合器：维护完整的"节点-topic-service"关系图
```

| 子进程 | 职责 |
|--------|------|
| **`rosmaster`** | 提供 REST 接口（`/api`），每个节点启动时来"报到"：我叫什么、我发布/订阅哪些 topic、我提供/使用哪些 service。同时维护一棵全局参数树（Parameter Tree）。 |
| **`rosout`** | 收集所有节点发布的 `/rosout` 和 `/rosout_agg` topic，统一打印。 |
| **`rosgraph`** | 把所有节点上报的图信息汇总成一张**全局拓扑图**，供 `rostopic list`、`rosnode list`、`rosgraph` 等命令查询。 |

## 三大核心职责

### 1. 命名服务（Name Server / Master）
- 每个节点启动时通过 `ROS_MASTER_URI` 找 master，**注册自己**：`节点名 → 本机地址`、`topic → 谁发布/谁订阅`、`service → 谁提供`。
- 节点 A 要订阅 `/cmd_vel` 时，**不是直接广播**，而是**问 master**："谁在发布 `/cmd_vel`？"master 返回对端节点地址，A 再和那个节点直接建 TCP/UDP 连接。
- 结果：**所有"我要找谁"都经过 master**（星型拓扑）。

### 2. 参数服务器（Parameter Server）
- ROS1 把**所有节点共享的参数**集中存在 master 里，形成一棵参数树（`/` 根节点 + namespace）。
- 节点通过 `param_server` 的 REST 接口读写；master 会监听参数变化，通过 `/parameter_events` 等机制通知相关节点。
- 跨机器共享参数：所有机器把 `ROS_MASTER_URI` 指向同一台机器上的 `rosmaster`，参数就同步了。

### 3. 全局图信息（Graph）
- master 维护一张"节点 ↔ topic ↔ service"的完整拓扑。
- 调试工具（`rostopic list`、`rosnode info`、`roswtf`、`rosgraph`、`rqt_graph`）几乎全部依赖它。

## 它带来的"代价"

1. **必须先起 `roscore`**：不启动 master，任何节点都起不来（"无法连接到 master"）。
2. **单点故障（SPOF）**：`roscore` 挂了 → 所有节点失联、参数失效、图信息全丢。
3. **网络瓶颈**：所有节点和所有 topic 的注册/查询都走 master，topic 多时 master 压力变大。
4. **跨机器部署复杂**：每台机器都要设 `ROS_MASTER_URI` 指向同一台 master 机器，且要防火墙放行 11311 端口。
5. **扩展性差**：master 本身没有高可用/集群能力（ROS1 没有官方 HA）。

## 典型故障排查

| 现象 | 原因 | 处理 |
|------|------|------|
| `Unable to contact ROS Master` | 没起 `roscore`，或 `ROS_MASTER_URI` 写错 | 起 `roscore`；检查 `echo $ROS_MASTER_URI` |
| 节点注册成功但收不到 topic | 对方节点没起 / 防火墙 / 地址不通 | `rosnode list`、`rostopic info`、检查 `ROS_IP` |
| `roscore` 起来但其他机器找不到 | 跨机器没设 `ROS_MASTER_URI`，或 11311 被防火墙挡 | 显式 `export ROS_MASTER_URI=http://<master_ip>:11311`，放行 11311 |
| 参数改了不生效 | 节点没监听参数变化 | 用 `rosparam get/set` 确认；或节点侧加回调 |

## ROS2 怎么"取代"它

ROS2 用 **DDS 去中心化通信** + **节点本地参数** 把 `roscore` 的三大职责拆解掉了：

| ROS1（`roscore` 负责） | ROS2（替代方案） |
|---|---|
| "谁在发布/订阅 `/cmd_vel`" | **DDS 自动发现**：节点自己广播，对端直接匹配 |
| 全局节点/话题列表 | **每个节点维护邻居表**：DDS 实体间交换元数据 |
| 参数服务器 | **节点本地参数 + 话题同步**：通过 `/parameter_events` 广播变更 |

后果：
- **无中心、去中心化**：没有"必须先启动"的进程，没有 SPOF。
- **跨机器更灵活**：只要 `ROS_DOMAIN_ID` 一致、网络通，节点自动"看见"彼此。
- **实时性更好**：数据点对点直传，不经过中介。
- 代价：调试工具（`ros2 node list`、`ros2 topic list`）是**向所有本地节点轮询**出来的，而不是查一个中心库，因此偶尔会"慢一拍"或漏掉刚死的节点。

## 一句话总结

> `roscore` 是 ROS1 的**中心守护进程**，由 `rosmaster`（命名 + 参数服务）、`rosout`（日志聚合）、`rosgraph`（拓扑聚合）三部分组成；它必须最先启动，所有节点通过它发现彼此、读写参数、查询全局图。代价是 **SPOF + 网络瓶颈 + 跨机器部署复杂**。ROS2 用 DDS 去掉了它，换来去中心化、更健壮、跨机器更灵活的通信拓扑。

## 相关
- [[ROS2/DDS|ROS2 的 DDS 通讯]]
