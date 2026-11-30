
> ROS2 把 **DDS（Data Distribution Service，数据分发服务）** 当作通信骨架：用 Topic + Publisher/Subscriber + QoS 策略，去掉了 ROS1 的中心化 [[具身智能/ROS1/roscore|roscore]]，让节点之间**直接建立点对点连接**。DDS 是 OMG 制定的面向实时数据分发的标准协议，跨语言、跨平台。

## 为什么 ROS2 选 DDS
- **无中心节点**：每个节点直接与其他节点建立数据连接，不再需要 `roscore`。
- **标准化**：OMG 标准，C/C++/Python 等语言统一协议。
- **QoS**：内置服务质量策略（可靠性、历史、拥塞、deadline 等）。
- **实时性**：针对工业/机器人场景优化，低延迟、高可靠。

## 核心概念

| DDS 概念 | ROS2 对应 | 说明 |
|---------|-----------|------|
| **Domain** | 通信域 | domain 内实体互相可见，不同 domain 完全隔离；由 `ROS_DOMAIN_ID` 控制。 |
| **Topic** | 同 ROS1 概念 | 发布/订阅的逻辑分组。 |
| **Publisher / Subscriber** | `create_publisher` / `create_subscription` | 节点通过它们收发数据。 |
| **DataWriter / DataReader** | 节点内部封装 | 发布者/订阅者底层落地形式。 |
| **QoS Policies** | QoS Profile | ROS2 `rclcpp` 层暴露了 DDS 的 QoS 策略。 |

### 工作流程（简化）
1. **发现阶段（Discovery）**：UDP 多播（默认 239.255.0.1:7400 等端口）让同网络节点互相发现；新节点广播"我是谁、我发布/订阅哪些 topic"。
2. **建连阶段（Matching）**：发布者与订阅者匹配后建立点对点数据通道（TCP/UDP）。
3. **数据传输**：数据经 DDS 内部消息流（受 `Sequence`/`History`/`Reliability` 策略控制）送达；ROS2 `rcl` 层负责序列化（默认 CDR 字节序）与类型匹配。

> 多播是 DDS 发现的默认机制；跨网段、虚拟机、跨机器部署时常因防火墙/组播被禁用而"发现不了对端"，需配置 unicast 发现或调整网络。

## QoS 策略（重点）

### Reliability（可靠性）
- `RELIABLE`：确认 + 重传，保证送达（代价：延迟、流量）。
- `BEST_EFFORT`：不重传，尽力而为（代价：可能丢包）。

> 默认订阅端是 `BEST_EFFORT`。规则：**订阅方 reliability 必须 ≤ 发布方**。即 `RELIABLE` 订阅者可以收 `BEST_EFFORT` 发布者，反之不行。
> **常见坑**：`/tf`、`/camera` 等数据话题常为 `BEST_EFFORT`，而调试脚本默认 `RELIABLE` 订阅，会出现"订阅了但收不到数据"的错觉。

### History（历史）
- `KEEP_LAST(n)`：只保留最近 n 条。ROS2 默认 `KEEP_LAST(10)`。
- `KEEP_ALL`：保留全部历史，订阅端上线时补发全部。

### Durability（持久性）
- `VOLATILE`（默认）：只发给"当前在收"的订阅者。
- `TRANSIENT_LOCAL`：保留最后一条，新订阅者上线时立即补发。`/tf`、`/parameter_events`、`/chatter` 等关键话题常用 `TRANSIENT_LOCAL`，保证晚启动节点也能拿到最新值。

### Deadline / Latency / Liveliness
- `deadline`：发布端承诺的最小发布间隔，超时会被标记。
- `latency`：可接受的端到端延迟上限。
- `liveliness`：存活检测，超过 deadline 没数据就标记"不活跃"。

### 资源上限
- `depth`：队列深度（`KEEP_LAST` 时对应 n）。
- 队列溢出策略、拥塞控制策略等。

## 常用 DDS 实现

| 实现 | 厂商 | 特点 |
|------|------|------|
| **Fast DDS** | eProsima | Humble 之前默认，功能全、QoS 灵活。 |
| **Cyclone DDS** | eProsima | 轻量、低内存、适合嵌入式。Humble 及以后默认。 |

切换示例：
```bash
export RMW_IMPLEMENTATION=rmw_cyclonedds_cpp
# 或
export RMW_IMPLEMENTATION=rmw_fastrtps_cpp
```

## 跨机器 / 跨域部署
- **同一 `ROS_DOMAIN_ID`、同一子网**：DDS 多播默认自动发现，无需配置。
- **跨网段、虚拟机、防火墙**：
  - 设置 `ROS_DOMAIN_ID` 一致；
  - 配置 DDS 的 **unicast 发现**（禁用或补充多播）；
  - 防火墙放行相关 UDP/TCP 端口（DDS 默认 7400~7443 区段，视实现而定）。
- **不同 `ROS_DOMAIN_ID`**：完全隔离。需跨域通信时可借助 `ros2-bridge`、`zenoh` 等桥接工具。

## 调试手段
- `ros2 topic info -v <topic>`：查看发布者/订阅者的 QoS 配置（reliability、history、durability 等）。
- `ros2 node info /<node>`：列出节点及其 topic。
- 查看 DDS 实现日志：`CYCLONEDDS_URI` / `FASTRTPS_*` 环境变量。
- `ros2 topic list`、`ros2 node list`：基础连通性检查。
- 抓包：`tcpdump` 抓 7400 端口的 UDP，看 DDS 的发现包。

## 一句话总结
> ROS2 把 DDS 当作"通信骨架"：用 DDS 的 Topic + Publisher/Subscriber + QoS 策略，去掉了 ROS1 的中心化 [[具身智能/ROS1/roscore|roscore]]，让节点之间**直接建立点对点连接**；QoS 让你能像配置网络协议一样精细控制"可靠性、延迟、历史、存活"；多播/单播发现 + 端口管理，决定了 ROS2 网络能否跨机器、跨域"看见"彼此。

## 延伸阅读
- [[具身智能/ROS1/roscore|roscore]] —— ROS1 的中心守护进程：它做了什么、为什么 ROS2 要"去掉"它。