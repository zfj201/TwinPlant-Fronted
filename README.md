# TwinPlant-Fronted

TwinPlant 智能设备数字孪生平台的 Web 前端，技术栈为 Vue 3、TypeScript、Ant Design Vue、Vue Router、Pinia、MQTT.js 和 Three.js。

配套的嵌入式仓库：[TwinPlant-Embedded](https://github.com/zfj201/TwinPlant-Embedded)（固件、协议文档、系统架构）。

## 项目要做什么

TwinPlant 是一个"嵌入式实时控制 + 3D 数字孪生"平台，面向学习、展示和小型场景落地。一期以智能温室实验舱为场景：传感器数据经 STM32F103、STM32F407、ESP32-S3 汇聚到 EMQX，浏览器通过 MQTT over WebSocket 直接连接 EMQX，实时展示 3D 场景和设备状态，并能远程控制执行器、看到真实反馈。

前端负责：

- 在 3D 场景里展示设备和实时状态，离线设备保留最后一次数据。
- 展示设备列表、设备详情，并下发控制请求。
- 提供链路调试面板：原始消息、收发方向、序列号、延迟和错误码。
- 二期起增加历史趋势、告警、规则配置和设备运维。

一期不开发业务后端，也不引入数据库。

## 相关仓库

| 仓库 | 内容 | 地址 |
| --- | --- | --- |
| TwinPlant-Fronted（本仓库） | Web 前端 | https://github.com/zfj201/TwinPlant-Fronted |
| TwinPlant-Embedded | 三套固件、协议文档、系统架构 | https://github.com/zfj201/TwinPlant-Embedded |

系统架构、硬件选型和 MQTT 协议见嵌入式仓库。MQTT topic 或 payload 有变化时，前端需要同步修改。

## 分期规划

分期目标与嵌入式仓库保持一致，下面只列出前端的部分。

### 一期：真实硬件闭环 MVP

打通"采集、通信、展示、控制、反馈"闭环，在真实硬件上连续运行。

- 3D 总览页：舱体和设备的实时状态。
- 设备列表和设备详情。
- 远程控制：下发继电器等指令，1 秒内看到真实执行器的反馈。
- 链路调试页：原始消息、收发方向、seq、延迟、错误码。
- 顶部连接状态：EMQX 连接状态和延迟。

验收标准：

1. 连续运行 24 小时，传感器每 2 秒上报一次，页面没有明显的内存增长。
2. Wi-Fi 断开再恢复后，30 秒内自动重连并继续上报。
3. 页面下发继电器指令后，1 秒内看到真实执行器的反馈。
4. 任一节点断开后，一个心跳周期内 3D 场景显示离线，并保留最后一次数据。

### 二期：设备监控与规则

把一期的演示系统升级为可管理、可追溯、可自动运行的单项目平台。

- 历史趋势：查看设备的历史数据。
- 告警中心：告警列表和处理状态。
- 规则配置：阈值规则的持续时间、动作、恢复条件和手动控制优先级。
- 设备运维：设备状态、固件版本和 OTA。
- 区分实时数据和断线补传数据。
- 引入业务后端、时序数据和报警表，协议升级到 V2。

### 三期：可配置、可交付的平台

3D 场景配置器、设备与协议模板、多项目与权限、仿真模式、批量 OTA、Docker Compose 部署。

## 当前进度

- [x] 项目骨架：Vite、Vue 3、TypeScript、Ant Design Vue、Vue Router（hash 模式）、Pinia、Three.js
- [x] 主布局与导航：顶部 Header（已接入 EMQX 连接状态与 RTT 延迟）+ 6 个一级路由页面
- [x] MQTT 通信与协议 V1 校验：完成连接、自动重连、订阅、上行报文解析、必填字段与设备 `value` 格式校验
- [x] 状态管理（`stores/`）：完成 `connection`、`packets`、`devices`（250 ms 节流与告警/在线/离线分组）、`gateways`、`events`（每目标最近 100 条状态变更）、`selectID`
- [x] 设备规则与在线检测：`domain/rules/` 完成 6 台设备的告警/滞回/摘要与灯态规则；`presence.ts` 完成网关与设备超时判定、网关离线联动设备下线、设备数据同步网关活跃态
- [x] 链路调试页（`/debug`）：报文表格（分页、筛选、暂停冻结、JSON 导出）与右侧报文详情（概要、链路段、展开 `value`、JSON 高亮、校验清单）
- [x] 实时孪生页（`/overview`）基础展示：Three.js 场景模型加载、左侧设备分组列表与底部网关状态弹窗、右侧设备详情（实时值、阈值规则、数据源、状态事件时间线）
- [x] 历史趋势、告警中心、规则配置、设备运维：页面占位已建（二期功能）
- [ ] 3D 设备驱动与交互联动：`LampController`、`DeviceRegistry`、各设备驱动（水位、风扇、高压笼、培养舱、倾角平台）及 3D 点击选中联动
- [ ] 倾角平台 300 ms 告警去抖
- [ ] 远程控制闭环：`ctrl_req` 下发、`requestId` pending 匹配与超时处理、`ctrl_ack` 往返延迟、设备详情控制操作（风扇调速等）
- [ ] 实时孪生页底部链路脉搏（`LinkPulse`）接入
- [ ] 稳定性验证（连续运行 24 小时内存监测与 Wi-Fi 断线重连验收）

## 页面与路由

路由使用 hash 模式，路径和标题在 `src/router/index.ts` 里统一维护，Header 菜单由路由表生成。

| 路径 | 页面 | 目录 |
| --- | --- | --- |
| `/overview` | 实时孪生 | `src/view/OverView/` |
| `/debug` | 链路调试 | `src/view/DebugInfo/` |
| `/history` | 历史趋势 | `src/view/HistoryTrend/` |
| `/alerts` | 告警中心 | `src/view/AlertCenter/` |
| `/rules` | 规则配置 | `src/view/RuleConfig/` |
| `/devices` | 设备运维 | `src/view/DeviceOps/` |

## 目录结构

```
src/
├── assets/        静态资源（3D 模型 twinplant_factory.glb、场景契约 scene-contract.json）
├── domain/        设备静态信息、告警/滞回规则与值校验（domain/rules/）
├── layouts/       主布局（index.vue）和 Header（components/MainHeader.vue）
├── router/        路由表
├── services/      MQTT 客户端与报文分发（mqtt/）、在线超时检测（presence.ts）
├── stores/        Pinia 状态（connection、devices、gateways、events、packets、selectID）
├── styles/        全局样式
├── three/         Three.js 渲染引擎、相机、环境灯光、场景加载与设备驱动（驱动待接入）
├── utils/         通用工具函数（时间格式化等）
└── view/          一级页面，每个页面是 index.vue 加 components/
```

## 开发

```sh
npm install
```

```sh
npm run dev
```

```sh
npm run type-check
```

```sh
npm run build
```

`npm run build` 会先做类型检查，再生成生产包。

