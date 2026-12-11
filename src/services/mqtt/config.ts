export const MQTT_CONFIG = {
  // 自建 Mosquitto Broker（可通过 .env.local 中的 VITE_MQTT_* 覆盖）
  host: (import.meta.env.VITE_MQTT_HOST as string | undefined) || "82.157.194.233",

  // MQTT TCP 端口 1883 不能直接给浏览器使用
  // 这里使用 WebSocket 监听端口
  port: Number(import.meta.env.VITE_MQTT_PORT || 8083),
  path: (import.meta.env.VITE_MQTT_PATH as string | undefined) || "/mqtt",

  // 账号密码放在 git 忽略的 .env.local 中，避免明文提交到仓库
  username: (import.meta.env.VITE_MQTT_USERNAME as string | undefined) ?? "",
  password: (import.meta.env.VITE_MQTT_PASSWORD as string | undefined) ?? "",

  protocol: ((import.meta.env.VITE_MQTT_PROTOCOL as string | undefined) || "ws") as "ws" | "wss",

  // MQTT Keep Alive
  keepalive: 5,

  // 前端重连间隔
  reconnectPeriod: 3000,

  // 连接超时时间
  connectTimeout: 10000,

  // 每个浏览器客户端使用独立 ID
  clientId: `web_${Math.random().toString(16).slice(2, 10)}`,
};

const TOPIC_PREFIX = "twin-plant-zfj";

// 网关状态
export const topicGwStatus = (gatewayId: string) =>
  `${TOPIC_PREFIX}/gw/${gatewayId}/status`;

// 网关心跳
export const topicGwHeartbeat = (gatewayId: string) =>
  `${TOPIC_PREFIX}/gw/${gatewayId}/heartbeat`;

// 错误信息
export const topicGwError = (gatewayId: string) =>
  `${TOPIC_PREFIX}/gw/${gatewayId}/error`;

// 设备数据
export const topicDevData = (deviceId: string) =>
  `${TOPIC_PREFIX}/dev/${deviceId}/data`;

// 控制请求（下行）
export const topicDevCtrlReq = (deviceId: string) =>
  `${TOPIC_PREFIX}/dev/${deviceId}/ctrl/req`;

// 设备应答
export const topicDevCtrlAck = (deviceId: string) =>
  `${TOPIC_PREFIX}/dev/${deviceId}/ctrl/ack`;

// 订阅合集
export const MQTT_SUBSCRIPTIONS = [
  topicGwStatus("+"),
  topicGwHeartbeat("+"),
  topicGwError("+"),
  topicDevData("+"),
  topicDevCtrlAck("+"),
];
