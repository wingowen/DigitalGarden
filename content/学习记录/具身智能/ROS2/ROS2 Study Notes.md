> Base on 《ROS2 机器人开发：从入门到实践》
# Basic

ROS2 Architecture Overview

```
APP > User Code (Node)
---
ROS2 Client > rclcpp, rclpy .... base on ROS2 Client Package build on C
---
DDS Interface > ROS Middleware RMW
---
DDS Implementation > eProsima: FastDDS, Eclipse: Cyclone DDS, RTI Connext DDS
---
OS > Linux, Windows, MacOS
```

