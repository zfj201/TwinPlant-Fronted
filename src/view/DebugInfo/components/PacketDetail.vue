<template>
  <aside class="packet-detail">
    <div class="head">
      <span class="title">报文详情</span>
    </div>

    <div class="body">
      <a-empty v-if="!row" class="empty" description="点击表格中的一行查看详情" />

      <template v-else>
        <!-- 概要：一眼看出是谁、什么消息、是否正常 -->
        <section class="summary">
          <div class="summary-top">
            <span class="device">{{ row.deviceId || '—' }}</span>
            <a-tag class="type-tag" :bordered="false">{{ row.type || 'unknown' }}</a-tag>
            <span class="status" :class="row.isError ? 'bad' : 'good'">
              {{ row.isError ? '异常' : '正常' }}
            </span>
          </div>
          <div class="summary-meta">
            <a-tag v-if="row.dir === 'up'" color="blue" :bordered="false">↑ 上行</a-tag>
            <a-tag v-else color="purple" :bordered="false">↓ 下行</a-tag>
            <span class="time">{{ formatTime(row.at) }}</span>
            <span class="latency" :class="latencyLevel">{{ latencyText }}</span>
          </div>
          <div class="hop">
            <template v-for="(node, i) in hopNodes" :key="i">
              <span v-if="i" class="arrow">→</span>
              <span class="node">{{ node }}</span>
            </template>
          </div>
        </section>

        <section class="section">
          <div class="section-title">基本信息</div>
          <dl class="kv">
            <dt>接收时间</dt>
            <dd class="mono">{{ formatTime(row.at) }}</dd>
            <template v-if="deviceTime !== null">
              <dt>设备时间</dt>
              <dd class="mono" :class="{ muted: deviceTime === '未对时' }">{{ deviceTime }}</dd>
            </template>
            <dt>seq</dt>
            <dd class="mono">
              {{ row.seq ?? '—' }}
              <span v-if="row.seqGap > 0" class="danger">（丢 {{ row.seqGap }} 条）</span>
            </dd>
            <template v-if="row.code !== null">
              <dt>错误码</dt>
              <dd :class="{ danger: row.code !== 0 }">
                <span class="mono">{{ row.code }}</span> {{ errName(row.code) }}
              </dd>
            </template>
            <template v-if="row.requestId">
              <dt>requestId</dt>
              <dd class="mono">{{ row.requestId }}</dd>
            </template>
            <dt>retain</dt>
            <dd>
              <a-tag v-if="row.retain" color="orange" :bordered="false">retain</a-tag>
              <span v-else class="muted">否</span>
            </dd>
            <dt>协议版本</dt>
            <dd class="mono">{{ version }}</dd>
          </dl>

          <div class="topic">
            <div class="topic-head">
              <span class="label">topic</span>
              <a-tooltip :title="copied === 'topic' ? '已复制' : '复制 topic'">
                <span
                  class="copy-icon"
                  :class="{ done: copied === 'topic' }"
                  role="button"
                  tabindex="0"
                  aria-label="复制 topic"
                  @click="copy(row.topic, 'topic')"
                  @keydown.enter.prevent="copy(row.topic, 'topic')"
                >
                  <CheckOutlined v-if="copied === 'topic'" />
                  <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="9" y="9" width="11" height="11" rx="2" />
                    <path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
                  </svg>
                </span>
              </a-tooltip>
            </div>
            <!-- 只在 / 后面允许换行，不把 id 从中间拆开 -->
            <div class="topic-value mono">
              <template v-for="(seg, i) in topicParts" :key="i"><template v-if="i">/<wbr /></template>{{ seg }}</template>
            </div>
          </div>
        </section>

        <section v-if="valueRows.length > 0" class="section">
          <div class="section-title">数据 value</div>
          <dl class="kv value-kv">
            <template v-for="item in valueRows" :key="item.k">
              <dt class="mono">{{ item.k }}</dt>
              <dd class="mono">{{ item.v }}</dd>
            </template>
          </dl>
        </section>

        <section class="section">
          <div class="section-title">
            <span>原始报文</span>
            <a-tooltip :title="copied === 'raw' ? '已复制' : '复制报文'">
              <span
                class="copy-icon"
                :class="{ done: copied === 'raw' }"
                role="button"
                tabindex="0"
                aria-label="复制报文"
                @click="copy(rawText, 'raw')"
                @keydown.enter.prevent="copy(rawText, 'raw')"
              >
                <CheckOutlined v-if="copied === 'raw'" />
                <svg v-else viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path d="M15 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
                </svg>
              </span>
            </a-tooltip>
          </div>
          <!-- highlight() 先转义再加 span，内容来自网络也不会注入 HTML -->
          <pre class="raw mono" v-html="rawHtml" />
        </section>

        <section class="section">
          <div class="section-title">校验</div>
          <a-alert
            v-if="row.invalidReason"
            class="reason"
            type="error"
            :message="row.invalidReason"
            show-icon
          />
          <ul class="checks">
            <li v-for="c in checks" :key="c.label">
              <CheckCircleFilled v-if="c.state === 'ok'" class="icon ok" />
              <CloseCircleFilled v-else-if="c.state === 'fail'" class="icon fail" />
              <MinusCircleFilled v-else class="icon na" />
              <span class="check-label">{{ c.label }}</span>
              <span class="check-text" :class="c.state">{{ c.text }}</span>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { CheckCircleFilled, CheckOutlined, CloseCircleFilled, MinusCircleFilled } from '@ant-design/icons-vue'
import { message } from 'ant-design-vue'
import { errName } from '@/services/mqtt/type'
import { checkRequired, type PacketRow } from '@/services/mqtt/utils/packets'
import { formatTime } from '@/utils/format'

const props = defineProps<{ row: PacketRow | null }>()

type Json = Record<string, unknown>
type CheckState = 'ok' | 'fail' | 'na'

// 复制成功后图标变成对勾 1.5 秒，不弹全局提示
type CopyTarget = 'topic' | 'raw'
const copied = ref<CopyTarget | null>(null)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(copiedTimer))

// 以下只为选中的这一行计算

// 解析失败的行 raw 是原始文本
const raw = computed<Json | null>(() => {
  const r = props.row?.raw
  return typeof r === 'object' && r !== null && !Array.isArray(r) ? (r as Json) : null
})

const hopNodes = computed(() => props.row?.hop.split('→') ?? [])
const topicParts = computed(() => props.row?.topic.split('/') ?? [])

const latencyText = computed(() => {
  const ms = props.row?.latencyMs
  return ms === null || ms === undefined ? '延迟 —' : `${ms} ms`
})

// 负数说明两端时钟有偏差，不按快慢上色
const latencyLevel = computed(() => {
  const ms = props.row?.latencyMs
  if (ms === null || ms === undefined || ms < 0) return 'na'
  if (ms < 200) return 'fast'
  if (ms < 1000) return 'slow'
  return 'late'
})

// status 消息没有 timestamp，不显示这一行；0 表示设备还没对时
const deviceTime = computed(() => {
  const ts = raw.value?.timestamp
  if (typeof ts !== 'number') return null
  return ts > 0 ? formatTime(ts) : '未对时'
})

const version = computed(() => (raw.value && 'ver' in raw.value ? String(raw.value.ver) : '—'))

// value 拍平成一层，嵌套对象用点号连接（heartbeat 的 nodes.f407 等）
const valueRows = computed(() => {
  const r = raw.value
  if (!r || !('value' in r)) return []
  const out: { k: string; v: string }[] = []
  flatten(r.value, '', out)
  return out
})

function flatten(v: unknown, prefix: string, out: { k: string; v: string }[]): void {
  if (typeof v === 'object' && v !== null && !Array.isArray(v)) {
    for (const [k, x] of Object.entries(v)) flatten(x, prefix ? `${prefix}.${k}` : k, out)
    return
  }
  const text = Array.isArray(v) ? `[${v.map(scalar).join(', ')}]` : scalar(v)
  out.push({ k: prefix || 'value', v: text })
}

function scalar(v: unknown): string {
  return typeof v === 'string' ? v : JSON.stringify(v) ?? String(v)
}

// 解析失败的行 raw 是原始文本，原样显示；其余一律格式化
const rawText = computed(() => {
  const r = props.row?.raw
  return typeof r === 'string' ? r : JSON.stringify(r, null, 2)
})

const rawHtml = computed(() => {
  const text = escapeHtml(rawText.value)
  return typeof props.row?.raw === 'string' ? text : highlight(text)
})

const checks = computed<{ label: string; state: CheckState; text: string }[]>(() => {
  const r = props.row
  if (!r) return []
  const req = checkRequired(r)
  return [
    {
      label: '必填字段',
      state: req ? (req.present === req.total ? 'ok' : 'fail') : 'na',
      text: req ? `${req.present} / ${req.total}` : '—',
    },
    {
      label: 'seq 连续',
      state: r.seq === null ? 'na' : r.seqGap === 0 ? 'ok' : 'fail',
      text: r.seq === null ? '—' : r.seqGap === 0 ? '连续' : `丢 ${r.seqGap} 条`,
    },
    // 浏览器拿不到 UART 帧，CRC 错误只能从网关的 error 消息得知
    { label: 'CRC', state: 'na', text: '浏览器侧不可见' },
  ]
})

async function copy(text: string, target: CopyTarget): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    // 非 https 或浏览器拒绝授权时会失败
    message.error('复制失败')
    return
  }
  copied.value = target
  clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => (copied.value = null), 1500)
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// 输入是已转义的 JSON 文本。字符串里不含裸的 < >，加 span 不会改变内容
const TOKEN = /"(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g

function highlight(json: string): string {
  return json.replace(TOKEN, (m) => {
    let cls = 'num'
    if (m.startsWith('"')) cls = m.endsWith(':') ? 'key' : 'str'
    else if (m === 'true' || m === 'false') cls = 'bool'
    else if (m === 'null') cls = 'null'
    return `<span class="${cls}">${m}</span>`
  })
}
</script>

<style scoped lang="less">
@border: rgba(5, 5, 5, 0.06);
@text: rgba(0, 0, 0, 0.88);
@muted: rgba(0, 0, 0, 0.45);
@mono: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;

.packet-detail {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 320px;
  height: 100%;
  overflow: hidden;
  font-size: 13px;
  color: @text;
  border-left: 1px solid @border;

  .head {
    display: flex;
    flex: none;
    align-items: center;
    box-sizing: border-box;
    height: 56px;
    padding: 0 16px;
    border-bottom: 1px solid @border;

    .title {
      font-size: 16px;
      font-weight: 600;
    }
  }

  .body {
    flex: 1;
    min-height: 0;
    overflow: auto;
  }

  .empty {
    margin-top: 48px;
  }

  // ---------- 概要 ----------
  .summary {
    padding: 14px 16px 12px;
    background: #fafafa;
    border-bottom: 1px solid @border;

    .summary-top {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .device {
      overflow: hidden;
      font-size: 15px;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .type-tag {
      margin: 0;
      font-family: @mono;
    }

    .status {
      flex: none;
      margin-left: auto;
      font-size: 12px;

      &::before {
        display: inline-block;
        width: 6px;
        height: 6px;
        margin-right: 6px;
        vertical-align: middle;
        content: '';
        border-radius: 50%;
      }

      &.good {
        color: #389e0d;

        &::before {
          background: #52c41a;
        }
      }

      &.bad {
        color: #cf1322;

        &::before {
          background: #ff4d4f;
        }
      }
    }

    .summary-meta {
      display: flex;
      gap: 8px;
      align-items: center;
      margin-top: 8px;

      :deep(.ant-tag) {
        margin: 0;
      }
    }

    .time {
      font-family: @mono;
      font-size: 12px;
      color: @muted;
    }

    .latency {
      margin-left: auto;
      font-family: @mono;
      font-size: 13px;
      font-weight: 600;

      &.fast {
        color: #389e0d;
      }

      &.slow {
        color: #d48806;
      }

      &.late {
        color: #cf1322;
      }

      &.na {
        font-weight: 400;
        color: @muted;
      }
    }

    .hop {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      align-items: center;
      margin-top: 10px;

      .node {
        padding: 1px 8px;
        font-size: 12px;
        white-space: nowrap;
        background: #fff;
        border: 1px solid #d9d9d9;
        border-radius: 10px;
      }

      .arrow {
        font-size: 12px;
        color: @muted;
      }
    }
  }

  // ---------- 分节 ----------
  .section {
    padding: 12px 16px;
    border-bottom: 1px solid @border;

    &:last-child {
      border-bottom: none;
    }
  }

  .section-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 24px;
    margin-bottom: 8px;
    font-size: 12px;
    font-weight: 600;
    color: @muted;

  }

  // 复制图标：细线描边，和标题文字同色，悬停变蓝
  .copy-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    font-size: 13px;
    color: @muted;
    cursor: pointer;
    border-radius: 4px;
    transition: color 0.2s, background 0.2s;

    svg {
      width: 14px;
      height: 14px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.8;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    &:hover {
      color: #1677ff;
      background: rgba(0, 0, 0, 0.04);
    }

    &:focus-visible {
      outline: 2px solid #91caff;
      outline-offset: 1px;
    }

    &.done,
    &.done:hover {
      color: #52c41a;
      background: transparent;
    }
  }

  .kv {
    display: grid;
    grid-template-columns: 72px minmax(0, 1fr);
    gap: 6px 12px;
    margin: 0;

    dt {
      color: @muted;
    }

    dd {
      margin: 0;
      overflow-wrap: anywhere;

      :deep(.ant-tag) {
        margin: 0;
      }
    }
  }

  .value-kv {
    grid-template-columns: minmax(72px, auto) minmax(0, 1fr);
    padding: 8px 10px;
    font-size: 12px;
    background: #fafafa;
    border-radius: 6px;

    dt {
      color: #0958d9;
    }
  }

  .topic {
    margin-top: 10px;

    .topic-head {
      display: flex;
      align-items: center;
      justify-content: space-between;

      .label {
        color: @muted;
      }
    }

    .topic-value {
      padding: 6px 8px;
      font-size: 12px;
      line-height: 1.6;
      background: #fafafa;
      border-radius: 6px;
    }
  }

  // ---------- 原始报文 ----------
  .raw {
    max-height: 320px;
    margin: 0;
    padding: 10px 12px;
    overflow: auto;
    font-size: 12px;
    line-height: 1.6;
    white-space: pre;
    background: #fafafa;
    border: 1px solid @border;
    border-radius: 6px;

    :deep(.key) {
      color: #0958d9;
    }

    :deep(.str) {
      color: #389e0d;
    }

    :deep(.num) {
      color: #c41d7f;
    }

    :deep(.bool),
    :deep(.null) {
      color: #d46b08;
    }
  }

  // ---------- 校验 ----------
  .reason {
    margin-bottom: 8px;
  }

  .checks {
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      gap: 8px;
      align-items: center;
      padding: 4px 0;
    }

    .icon {
      font-size: 14px;

      &.ok {
        color: #52c41a;
      }

      &.fail {
        color: #ff4d4f;
      }

      &.na {
        color: #d9d9d9;
      }
    }

    .check-text {
      margin-left: auto;
      font-size: 12px;

      &.fail {
        color: #cf1322;
      }

      &.na {
        color: @muted;
      }
    }
  }

  .mono {
    font-family: @mono;
  }

  .muted {
    color: @muted;
  }

  .danger {
    color: #ff4d4f;
  }
}
</style>
