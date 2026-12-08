<template>
  <aside class="packet-detail">
    <div class="head">
      <span class="title">报文详情</span>
    </div>
    <div class="body">
      <a-empty v-if="!row" class="empty" description="点击表格中的一行查看详情" />

      <template v-else>
        <a-divider orientation="left" plain>基本信息</a-divider>
        <dl class="fields">
          <div><dt>时间</dt><dd>{{ formatTime(row.at) }}</dd></div>
          <div><dt>方向</dt><dd>{{ row.dir === 'up' ? '上行' : '下行' }}</dd></div>
          <div><dt>链路段</dt><dd>{{ row.hop }}</dd></div>
          <div><dt>设备</dt><dd>{{ row.deviceId || '—' }}</dd></div>
          <div><dt>类型</dt><dd>{{ row.type || '—' }}</dd></div>
          <div><dt>seq</dt><dd>{{ row.seq ?? '—' }}</dd></div>
          <div>
            <dt>延迟</dt>
            <dd>{{ row.latencyMs === null ? '—' : `${row.latencyMs} ms` }}</dd>
          </div>
          <div v-if="row.code !== null">
            <dt>错误码</dt>
            <dd :class="{ danger: row.code !== 0 }">{{ row.code }} {{ errName(row.code) }}</dd>
          </div>
          <div v-if="row.requestId">
            <dt>requestId</dt>
            <dd class="mono">{{ row.requestId }}</dd>
          </div>
          <div><dt>retain</dt><dd>{{ row.retain ? '是' : '否' }}</dd></div>
          <!-- topic 太长，标签和值分两行 -->
          <div class="block"><dt>topic</dt><dd class="mono">{{ row.topic }}</dd></div>
        </dl>

        <a-divider orientation="left" plain>原始报文</a-divider>
        <pre class="raw">{{ rawText }}</pre>

        <a-divider orientation="left" plain>字段校验</a-divider>
        <a-alert v-if="row.invalidReason" class="reason" type="error" :message="row.invalidReason" show-icon />
        <dl class="fields">
          <div>
            <dt>必填字段</dt>
            <dd>
              <a-tag v-if="required" :color="required.present === required.total ? 'success' : 'error'">
                {{ required.present }} / {{ required.total }}
                {{ required.present === required.total ? '完整' : '缺失' }}
              </a-tag>
              <template v-else>—</template>
            </dd>
          </div>
          <div>
            <dt>seq 连续</dt>
            <dd>
              <template v-if="row.seq === null">—</template>
              <a-tag v-else-if="row.seqGap === 0" color="success">是</a-tag>
              <a-tag v-else color="error">否，丢 {{ row.seqGap }} 条</a-tag>
            </dd>
          </div>
          <!-- 浏览器拿不到 UART 帧，CRC 错误只能从网关的 error 消息得知，先留空 -->
          <div><dt>CRC</dt><dd>—</dd></div>
          <div><dt>协议版本</dt><dd>{{ version }}</dd></div>
        </dl>
      </template>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { errName } from '@/services/mqtt/type'
import { checkRequired, type PacketRow } from '@/services/mqtt/utils/packets'
import { formatTime } from '@/utils/format'

const props = defineProps<{ row: PacketRow | null }>()

// 以下只为选中的这一行计算

// 解析失败的行 raw 是原始文本，直接显示
const rawText = computed(() => {
  const raw = props.row?.raw
  return typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2)
})

const required = computed(() => (props.row ? checkRequired(props.row) : null))

const version = computed(() => {
  const raw = props.row?.raw
  return typeof raw === 'object' && raw !== null && 'ver' in raw ? String(raw.ver) : '—'
})
</script>

<style scoped lang="less">
.packet-detail {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 250px;
  height: 100%;
  overflow: hidden;
  border-left: 1px solid rgba(5, 5, 5, 0.06);

  .head {
    display: flex;
    flex: none;
    align-items: center;
    box-sizing: border-box;
    height: 56px;
    padding: 0 16px;
    border-bottom: 1px solid rgba(5, 5, 5, 0.06);

    .title {
      font-size: 16px;
      font-weight: 600;
    }
  }

  .body {
    flex: 1;
    min-height: 0;
    padding: 0 16px 16px;
    overflow: auto;
  }

  .empty {
    margin-top: 48px;
  }

  .fields {
    margin: 0;

    > div {
      display: flex;
      gap: 8px;
      margin-bottom: 8px;
    }

    > div.block {
      flex-direction: column;
      gap: 2px;
    }

    dt {
      flex: none;
      color: rgba(0, 0, 0, 0.45);
    }

    dd {
      min-width: 0;
      margin: 0;
      word-break: break-all;
    }
  }

  .raw {
    margin: 0;
    padding: 8px;
    font-size: 12px;
    white-space: pre-wrap;
    word-break: break-all;
    background: #fafafa;
    border: 1px solid rgba(5, 5, 5, 0.06);
    border-radius: 4px;
  }

  .reason {
    margin-bottom: 12px;
  }

  .mono,
  .raw {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  .danger {
    color: #ff4d4f;
  }
}
</style>
