<template>
  <div class="debug-info">
    <div class="main">
      <PacketToolbar />
      <PacketTable v-model:selected="selected" :rows="packets.rows" />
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

const packets = usePacketsStore()

// Table 写入、Detail 读取。存行对象本身：每秒刷新后仍是同一条报文，
// 行被挤出缓冲区后详情也还能看
const selected = shallowRef<PacketRow | null>(null)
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
