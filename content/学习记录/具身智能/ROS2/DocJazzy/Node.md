---
source: https://docs.ros.org/en/jazzy/Concepts/Basic/About-Nodes.html
---
A node is a participant in the ROS 2 graph. It uses a [client library](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Client-Libraries.html) to communicate with other nodes, which may live in the same process, a different process, or on a different machine.

Key points:

- Nodes are typically the **unit of computation** in a ROS graph; each node should do one logical thing.
- Nodes can:
  - [Publish](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Topics.html) to named topics to deliver data to other nodes, or
  - [Subscribe](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Topics.html) to named topics to get data from other nodes.
  - Act as a [service client](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Services.html) to have another node perform a computation on their behalf, or as a [service server](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Services.html) to provide functionality to other nodes.
  - For long-running computations, act as an [action client](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Actions.html) to delegate to another node, or as an [action server](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Actions.html) to provide the computation.
- Nodes can expose configurable [parameters](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Parameters.html) to change behavior during run-time.

Nodes are often a complex combination of publishers, subscribers, service servers, service clients, action servers, and action clients, all at the same time.

Connections between nodes are established through a distributed [discovery](https://docs.ros.org/en/jazzy/Concepts/Basic/About-Discovery.html) process.

## Subordinate nodes (sub-nodes)

In C++ (`rclcpp`), a node can create secondary instances known as **subordinate nodes** (or **sub-nodes**) using `rclcpp::Node::create_sub_node()`. A subordinate node shares the parent node's context, node interfaces (including logging, parameters, timers, and clock), and ROS graph identity, while specifying an additional relative _sub-namespace_.

Subordinate nodes are useful for modular C++ software architecture. Internal subsystems or helper libraries running inside the same node process can use a subordinate node to publish or subscribe under scoped topic and service names without creating separate nodes, avoiding additional middleware discovery overhead and multi-node execution management.

For a practical guide, see the [Using subordinate nodes tutorial](https://docs.ros.org/en/jazzy/Tutorials/Intermediate/Using-Sub-Nodes.html).
