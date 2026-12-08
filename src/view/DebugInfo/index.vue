<template>
  <div class="debug-info">
    <div class="main">
      <PacketToolbar
        v-model:keyword="keyword"
        v-model:dir="dir"
        v-model:only-error="onlyError"
        v-model:paused="paused"
        @export="exportJson"
      />
      <PacketTable
        v-model:selected="selected"
        v-model:current="current"
        v-model:page-size="pageSize"
        :rows="filtered"
      />
    </div>
    <PacketDetail :row="selected" />
  </div>
</template>

<script setup lang="ts">
import PacketToolbar from './components/PacketToolbar.vue'
import PacketTable from './components/PacketTable.vue'
import PacketDetail from './components/PacketDetail.vue'
import { usePacketsStore } from '@/stores/packets'
import type { PacketRow } from '@/services/mqtt/utils/packets'
import type { DirFilter } from './types'

const packets = usePacketsStore()

// ==================== 页面状态 ====================

const keyword = ref('')
const dir = ref<DirFilter>('all')
const onlyError = ref(false)
const paused = ref(false)
const current = ref(1)
const pageSize = ref(20)

// Table 写入、Detail 读取。存行对象本身：每秒刷新后仍是同一条报文，
// 行被挤出缓冲区后详情也还能看
const selected = shallowRef<PacketRow | null>(null)

// ==================== 冻结 ====================

// 没暂停且在第 1 页时跟随实时数据。暂停或翻到后面的页时冻结当时的列表，
// 否则每秒插入的新行会把当前页的内容挤走
const live = computed(() => !paused.value && current.value === 1)
const frozen = shallowRef<readonly PacketRow[]>([])
watch(live, (isLive) => {
  if (!isLive) frozen.value = packets.rows
})
const source = computed(() => (live.value ? packets.rows : frozen.value))

// ==================== 筛选 ====================

// 先冻结再筛选：暂停期间改筛选条件也能生效
const filtered = computed(() => {
  // 条件在循环外读一次，不用每行都经过一次响应式读取
  const d = dir.value
  const err = onlyError.value
  const kw = keyword.value.trim().toLowerCase()

  return source.value.filter((r) => {
    if (d !== 'all' && r.dir !== d) return false
    if (err && !r.isError) return false
    if (!kw) return true
    return [r.deviceId, r.type, r.hop, r.payload].some((s) => s.toLowerCase().includes(kw))
  })
})

// 改了筛选条件就回到第 1 页，避免停在不存在的页码上
watch([keyword, dir, onlyError], () => {
  current.value = 1
})

// ==================== 导出 ====================

// 导出当前筛选结果（暂停或翻页时就是冻结的那份）
function exportJson() {
  const blob = new Blob([JSON.stringify(filtered.value, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `packets-${fileStamp(new Date())}.json`
  a.click()
  URL.revokeObjectURL(url)
}

// 本地时间 yyyyMMdd-HHmmss，用在文件名里
function fileStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
</script>

<style scoped lang="less">
.debug-info {
  display: flex;
  height: 100%;
  overflow: hidden;

  .main {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
}
</style>
