import type { Quality, Src } from '../type'

export interface PacketRow {
  at: number                    // 浏览器收到或发出的时间，ms。渲染时再格式化
  dir: 'up' | 'down'            // 上行：设备 → Web；下行：Web → 设备（ctrl_req）
  hop: string                   // 'ESP32(mock)→EMQX' 等，由 topic 和 src 推出
  topic: string
  deviceId: string              // 网关消息填 gatewayId；JSON 解析失败时从 topic 里取
  type: string                  // 原样保存消息里的 type；JSON 解析失败或缺少 type 时为 ''
  seq: number | null
  seqGap: number                // 和这台设备上一条相比跳了几条，0 表示连续
  latencyMs: number | null      // 上行：at − timestamp；ctrl_ack：与请求的往返时间；未对时为 null
  quality: Quality | null       // 只有 data 消息才有
  src: Src | null               // 只有 data 消息才有
  code: number | null           // ctrl_ack、error 才有
  requestId: string | null      // ctrl_req、ctrl_ack 才有
  payload: string               // 表格和关键字搜索用的紧凑 JSON，规则见下表
  invalidReason: string | null  // 前端校验发现的问题，null 表示通过
  retain: boolean               // 来自 mqtt.js 回调的 packet.retain
  raw: unknown                  // 解析后的原始对象；JSON 解析失败时存原始文本
  isError: boolean              // 规则见下文
}