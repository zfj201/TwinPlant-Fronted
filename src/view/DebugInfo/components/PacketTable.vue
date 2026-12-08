<template>
  <div class="packet-table">
    <div class="table-area">
      <a-table
        :columns="columns"
        :data-source="pageRows"
        size="small"
        :row-key="rowKey"
        :row-class-name="rowClass"
        :custom-row="customRow"
        :pagination="false"
        :scroll="{ x: 880, y: 1 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'at'">{{ formatTime(record.at) }}</template>

          <template v-else-if="column.key === 'dir'">
            <a-tag v-if="record.dir === 'up'" color="blue">↑ 上行</a-tag>
            <a-tag v-else color="purple">↓ 下行</a-tag>
          </template>

          <template v-else-if="column.key === 'type'">{{ record.type || '—' }}</template>

          <template v-else-if="column.key === 'seq'">
            <a-tooltip v-if="record.seqGap > 0" :title="`跳号，丢 ${record.seqGap} 条`">
              <span class="danger">{{ record.seq }}</span>
            </a-tooltip>
            <template v-else>{{ record.seq ?? '—' }}</template>
          </template>

          <template v-else-if="column.key === 'latencyMs'">
            {{ record.latencyMs === null ? '—' : `${record.latencyMs} ms` }}
          </template>

          <template v-else-if="column.key === 'quality'">
            <a-tag v-if="qualityTag(record)" :color="qualityTag(record)!.color">
              {{ qualityTag(record)!.text }}
            </a-tag>
            <template v-else>—</template>
          </template>

          <template v-else-if="column.key === 'payload'">
            <span class="mono">{{ record.payload }}</span>
          </template>
        </template>
      </a-table>
    </div>
    <div class="pager">
      <a-pagination
        v-model:current="current"
        v-model:page-size="pageSize"
        :total="rows.length"
        size="small"
        show-size-changer
        :show-total="(count: number) => `共 ${count} 条`"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { TableColumnsType } from 'ant-design-vue'
import { errName } from '@/services/mqtt/type'
import type { PacketRow } from '@/services/mqtt/utils/packets'
import { formatTime } from '@/utils/format'

const props = defineProps<{ rows: readonly PacketRow[] }>()
const selected = defineModel<PacketRow | null>('selected', { required: true })

// 需要自己渲染的列用 key，在 bodyCell 里按 key 分支；原样显示的列用 dataIndex
const columns: TableColumnsType = [
  { title: '时间', key: 'at', width: '12%', ellipsis: true },
  { title: '方向', key: 'dir', width: '8%' },
  { title: '链路段', key: 'hop', dataIndex: 'hop', width: '12%', ellipsis: true },
  { title: '设备', key: 'deviceId', dataIndex: 'deviceId', width: '11%', ellipsis: true },
  { title: '类型', key: 'type', width: '11%', ellipsis: true },
  { title: 'seq', key: 'seq', width: '8%', ellipsis: true },
  { title: '延迟', key: 'latencyMs', width: '8%', ellipsis: true },
  { title: '质量', key: 'quality', width: '8%', ellipsis: true },
  { title: 'payload', key: 'payload', width: '22%', ellipsis: true },
]

// 页码由调试页持有：要用它判断是否冻结，改筛选条件时要回到第 1 页
const current = defineModel<number>('current', { required: true })
const pageSize = defineModel<number>('pageSize', { required: true })

// 只把当前页交给 a-table，每次只渲染 pageSize 行
const pageRows = computed(() => {
  const start = (current.value - 1) * pageSize.value
  return props.rows.slice(start, start + pageSize.value)
})

// 行对象冻结后不会变，用对象本身换一个固定的 key，a-table 刷新时能复用 DOM。
// 行被挤出缓冲区后，WeakMap 里的记录随之回收
const keys = new WeakMap<PacketRow, number>()
let nextKey = 0
function rowKey(row: PacketRow): number {
  let key = keys.get(row)
  if (key === undefined) {
    key = nextKey++
    keys.set(row, key)
  }
  return key
}

// 行是冻结对象，不会被包成 Proxy，直接比较引用
function rowClass(row: PacketRow): string {
  return row === selected.value ? 'selected' : ''
}

// 再点一次已选中的行取消选中
function customRow(row: PacketRow) {
  return {
    onClick: () => {
      selected.value = row === selected.value ? null : row
    },
  }
}

const QUALITY_COLOR = { good: 'success', uncertain: 'warning', bad: 'error' } as const

// 质量列显示优先级：invalid > 错误码 > quality。
// bodyCell 给的 record 类型是 Record<string, any>，这里转回 PacketRow
function qualityTag(record: Record<string, any>): { text: string; color: string } | null {
  const row = record as PacketRow
  if (row.invalidReason !== null) return { text: 'invalid', color: 'error' }
  if (row.code !== null && row.code !== 0) return { text: errName(row.code), color: 'error' }
  if (row.quality !== null) return { text: row.quality, color: QUALITY_COLOR[row.quality] }
  return null
}
</script>

<style scoped lang="less">
.packet-table {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 0 16px;
  overflow: hidden;

  // 表格区域占满分页以外的剩余高度。scroll.y 只用来触发固定表头，
  // 其写在行内的 max-height 在这里被覆盖，高度完全由 flex 决定。
  .table-area {
    flex: 1;
    min-height: 0;

    :deep(.ant-table-wrapper),
    :deep(.ant-spin-nested-loading),
    :deep(.ant-spin-container),
    :deep(.ant-table),
    :deep(.ant-table-container) {
      height: 100%;
    }

    :deep(.ant-spin-container),
    :deep(.ant-table-container) {
      display: flex;
      flex-direction: column;
    }

    :deep(.ant-table-header) {
      flex: none;
    }

    :deep(.ant-table-body) {
      flex: 1;
      min-height: 0;
      max-height: none !important;

      // 只在空状态时拉满，让占位内容居中。有数据时不拉，
      // 否则筛选后只剩几行时，每行会被撑得很高
      table:has(.ant-table-placeholder) {
        height: 100%;
      }
    }

    // 空状态：占位行拉满表体，内容居中
    :deep(.ant-table-placeholder) {
      height: 100%;

      > td {
        vertical-align: middle;
      }
    }

    :deep(.ant-table-row) {
      cursor: pointer;
    }

    // 选中行的底色，悬停时也保持
    :deep(.ant-table-row.selected > td),
    :deep(.ant-table-row.selected:hover > td) {
      background: #e6f4ff;
    }
  }

  .pager {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: flex-end;
    height: 56px;
  }

  .danger {
    color: #ff4d4f;
  }

  .mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }
}
</style>
