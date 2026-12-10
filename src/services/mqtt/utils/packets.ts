import { PROTOCOL_VERSION, isDeviceId, type Quality, type Src } from '../type'
import {
  topicGwStatus,
  topicGwHeartbeat,
  topicGwError,
  topicDevData,
  topicDevCtrlAck,
  topicDevCtrlReq,
} from '../config'
import { isDeviceValue } from '@/domain/rules'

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

// 每种 type 的必填字段
export const REQUIRED_FIELDS: Readonly<Record<string, readonly string[]>> = {
  status: ['ver', 'type', 'gatewayId', 'value'],
  heartbeat: ['ver', 'type', 'gatewayId', 'timestamp', 'sequence', 'value'],
  error: ['ver', 'type', 'gatewayId', 'timestamp', 'sequence', 'code', 'msg'],
  data: ['ver', 'type', 'gatewayId', 'timestamp', 'sequence', 'deviceId', 'quality', 'src', 'value'],
  ctrl_ack: ['ver', 'type', 'gatewayId', 'timestamp', 'sequence', 'deviceId', 'requestId', 'key', 'value', 'code', 'msg'],
}

type Json = Record<string, unknown>

// 每类 topic 期望的 type，以及 topic 里的 id 要和 payload 的哪个字段比较
const TOPIC_RULES = [
  { build: topicGwStatus, type: 'status', idField: 'gatewayId' },
  { build: topicGwHeartbeat, type: 'heartbeat', idField: 'gatewayId' },
  { build: topicGwError, type: 'error', idField: 'gatewayId' },
  { build: topicDevData, type: 'data', idField: 'deviceId' },
  { build: topicDevCtrlAck, type: 'ctrl_ack', idField: 'deviceId' },
] as const

type TopicRule = (typeof TOPIC_RULES)[number]

const QUALITIES: readonly Quality[] = ['good', 'uncertain', 'bad']
const SRCS: readonly Src[] = ['mock', 'sensor']
// 只决定前端显示的 payload 长度，EMQX 里仍然是完整的 JSON
const PAYLOAD_MAX = 200
// ESP32 的 PubSubClient 缓冲只有 512 字节，超过这个量级的消息不可能是网关发的
const MAX_BYTES = 4096
const decoder = new TextDecoder()

// 每个计数来源上一次的 sequence。key 是 `${gatewayId}/gw` 或 `${gatewayId}/${deviceId}`：
// ESP32 上 heartbeat、error 共用网关的计数，data、ctrl_ack 共用这台设备的计数
const lastSeq = new Map<string, number>()

// 浏览器重连后调用：断线期间 seq 照样在涨，不清空会被全部算成丢包
// 详情面板的“必填字段 N / M”，和建行校验用同一张表。
// type 未知或 raw 不是对象（解析失败的行）时返回 null
export function checkRequired(row: PacketRow): { present: number; total: number } | null {
  const fields = REQUIRED_FIELDS[row.type]
  const raw = row.raw
  if (!fields || !isJson(raw)) return null
  return { present: fields.filter((f) => f in raw).length, total: fields.length }
}

export function resetSeq(): void {
  lastSeq.clear()
}

// 上行消息转成调试表的一行。任何输入都不抛异常，有问题的消息记在 invalidReason
// bytes 直接传 mqtt.js 给的 payload（Buffer 是 Uint8Array 的子类）
export function buildRow(topic: string, bytes: Uint8Array, retain: boolean): PacketRow {
  // 1. 取 at，从 topic 里取出 id（网关 topic 是 gatewayId，设备 topic 是 deviceId）
  const at = Date.now()
  const topicId = topic.split('/')[2] || ''

  // 大小检查：过大的消息只解码前一段，不把整条转成字符串
  if (bytes.length > MAX_BYTES) {
    const head = decoder.decode(bytes.subarray(0, PAYLOAD_MAX))
    return textRow(at, topic, topicId, head, retain, `消息过大：${bytes.length} 字节`)
  }
  const text = decoder.decode(bytes)

  // 2. 解析 JSON：失败或者不是对象时，提前返回一行文本行
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return textRow(at, topic, topicId, text, retain, 'JSON 解析失败')
  }
  if (!isJson(parsed)) {
    return textRow(at, topic, topicId, text, retain, 'payload 不是 JSON 对象')
  }
  const msg = parsed

  // 3. 识别 topic：用 topic 自己的 id 拼回去比较，payload 里的 id 写错也能认出 topic
  const rule = TOPIC_RULES.find((r) => r.build(topicId) === topic) ?? null

  // 4. 校验
  const invalidReason = validate(msg, rule, topicId)

  // 5. 推导各字段
  const type = str(msg.type)
  const seq = typeof msg.sequence === 'number' ? msg.sequence : null
  const isGwMsg = rule ? rule.idField === 'gatewayId' : !('deviceId' in msg)
  // id 不一致时显示 payload 里的值，能直接看到错在哪
  const deviceId = str(msg[isGwMsg ? 'gatewayId' : 'deviceId']) || topicId

  // 校验没通过的消息，seq 不可信，不读也不写计数
  let seqGap = 0
  if (invalidReason === null && seq !== null) {
    seqGap = seqGapOf(`${str(msg.gatewayId)}/${isGwMsg ? 'gw' : deviceId}`, seq)
  }

  // timestamp 为 0 表示设备未对时。两端时钟有偏差，可能出现负数，原样保留
  // TODO M4：ctrl_ack 改成与对应请求的往返时间
  const ts = typeof msg.timestamp === 'number' ? msg.timestamp : 0
  const latencyMs = ts > 0 ? at - ts : null

  // 6. 最后计算 isError
  return withError({
    at,
    dir: 'up',
    hop: hopOf(type, msg.src),
    topic,
    deviceId,
    type,
    seq,
    seqGap,
    latencyMs,
    quality: type === 'data' ? pick(msg.quality, QUALITIES) : null,
    src: type === 'data' ? pick(msg.src, SRCS) : null,
    code: typeof msg.code === 'number' ? msg.code : null,
    requestId: str(msg.requestId) || null,
    payload: payloadOf(msg),
    invalidReason,
    retain,
    raw: msg,
  })
}

// 拿不到对象时的行：payload 和 raw 都存原始文本
function textRow(
  at: number,
  topic: string,
  topicId: string,
  text: string,
  retain: boolean,
  invalidReason: string,
): PacketRow {
  return withError({
    at,
    dir: 'up',
    hop: 'ESP32→EMQX',
    topic,
    deviceId: topicId,
    type: '',
    seq: null,
    seqGap: 0,
    latencyMs: null,
    quality: null,
    src: null,
    code: null,
    requestId: null,
    payload: truncate(text),
    invalidReason,
    retain,
    raw: text,
  })
}

function withError(row: Omit<PacketRow, 'isError'>): PacketRow {
  const isError =
    row.type === 'error' ||
    row.invalidReason !== null ||
    (row.code !== null && row.code !== 0) ||
    row.seqGap > 0 ||
    row.quality === 'bad'
  return { ...row, isError }
}

// ==================== 校验 ====================

// 返回第一个发现的问题，全部通过返回 null
function validate(msg: Json, rule: TopicRule | null, topicId: string): string | null {
  if (!rule) return '未知 topic'
  if (msg.ver !== PROTOCOL_VERSION) return `ver 不支持：${String(msg.ver)}`
  if (msg.type !== rule.type) return `type 与 topic 不一致：${String(msg.type)}`
  if (msg[rule.idField] !== topicId) return `${rule.idField} 与 topic 不一致`
  if (rule.idField === 'deviceId' && !isDeviceId(topicId)) return `未知设备：${topicId}`

  const missing = REQUIRED_FIELDS[rule.type].filter((f) => !(f in msg))
  if (missing.length > 0) return `缺少字段：${missing.join(', ')}`

  if (rule.type === 'data') {
    if (!pick(msg.quality, QUALITIES)) return `quality 取值无效：${String(msg.quality)}`
    if (!pick(msg.src, SRCS)) return `src 取值无效：${String(msg.src)}`
    // 前面已确认 topicId 是已知设备，这里再判一次是为了收窄类型
    if (isDeviceId(topicId) && !isDeviceValue(topicId, msg.value)) return 'value 格式不对'
  }
  return null
}

// ==================== 字段推导 ====================

// 第一次出现、seq 回退（网关重启后从 1 开始）或者重复时，都不算丢包
function seqGapOf(key: string, seq: number): number {
  const last = lastSeq.get(key)
  lastSeq.set(key, seq)
  if (last === undefined || seq <= last) return 0
  return seq - last - 1
}

// 浏览器只看得到到 EMQX 为止的链路。mock 数据由 ESP32 生成；接入 UART 后，sensor 数据由 F407 经 ESP32 转发
function hopOf(type: string, src: unknown): string {
  if (type === 'data' && src === 'mock') return 'ESP32(mock)→EMQX'
  if (type === 'data' && src === 'sensor') return 'F407→ESP32→EMQX'
  return 'ESP32→EMQX'
}

function payloadOf(msg: Json): string {
  switch (msg.type) {
    case 'data':
    case 'heartbeat':
    case 'status':
      // value 不存在时 stringify 返回 undefined
      return truncate(JSON.stringify(msg.value) ?? '')
    case 'ctrl_ack':
      return truncate(JSON.stringify({ key: msg.key, value: msg.value }))
    case 'error':
      return truncate(JSON.stringify({ code: msg.code, msg: msg.msg }))
    default:
      return truncate(JSON.stringify(msg))
  }
}

// ==================== 小工具 ====================

function isJson(v: unknown): v is Json {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : ''
}

function pick<T extends string>(v: unknown, allowed: readonly T[]): T | null {
  return allowed.includes(v as T) ? (v as T) : null
}

function truncate(s: string): string {
  return s.length > PAYLOAD_MAX ? `${s.slice(0, PAYLOAD_MAX)}…` : s
}