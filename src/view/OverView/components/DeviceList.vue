<template>
  <aside class="device-list">
    <div class="head">
      <span class="title">设备</span>
      <span class="count-box mono">{{ totalCount }}</span>
    </div>

    <div v-if="linkInterrupted" class="link-warn">通讯中断，数据暂未更新</div>

    <div class="body">
      <section v-for="section in sections" :key="section.key" class="group">
        <div class="group-title">
          {{ section.label }} · {{ section.items.length }}
        </div>
        <div class="group-items">
          <DeviceListItem
            v-for="item in section.items"
            :key="item.id"
            :state="item"
            :selected="selectStore.selectedID === item.id"
            @select="onSelect"
          />
        </div>
      </section>
    </div>

    <GatewayStatusBar />
  </aside>
</template>

<script setup lang="ts">
import { DEVICE_LIST } from '@/domain/rules'
import type { DeviceId } from '@/services/mqtt/type'
import { useConnectionStore } from '@/stores/connection'
import { useDevicesStore, type DeviceState } from '@/stores/devices'
import { useSelectIDStore } from '@/stores/selectID'
import DeviceListItem from './DeviceListItem.vue'
import GatewayStatusBar from './GatewayStatusBar.vue'

interface GroupSection {
  key: 'alarm' | 'online' | 'offline'
  label: string
  items: readonly Readonly<DeviceState>[]
}

const devicesStore = useDevicesStore()
const selectStore = useSelectIDStore()
const connectionStore = useConnectionStore()

const totalCount = DEVICE_LIST.length

const linkInterrupted = computed(
  () => connectionStore.status === 'reconnecting' || connectionStore.status === 'disconnected',
)

const sections = computed<GroupSection[]>(() => {
  const { alarm, online, offline } = devicesStore.groups
  const all: GroupSection[] = [
    { key: 'alarm', label: '告警', items: alarm },
    { key: 'online', label: '在线', items: online },
    { key: 'offline', label: '离线', items: offline },
  ]
  return all.filter((s) => s.items.length > 0)
})

function onSelect(id: DeviceId) {
  if (selectStore.selectedID === id) return
  selectStore.setSelectedID(id)
}
</script>

<style scoped lang="less">
.device-list {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 236px;
  height: 100%;
  overflow: hidden;
  font-size: 13px;
  color: var(--tp-text);
  background: #fff;
  border-right: 1px solid var(--tp-border);

  .head {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
    height: 48px;
    padding: 0 16px;
    border-bottom: 1px solid var(--tp-border);

    .title {
      font-size: 14px;
      font-weight: 600;
      color: #111827;
    }

    .count-box {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 22px;
      height: 22px;
      padding: 0 6px;
      font-size: 12px;
      color: #595959;
      background: #fff;
      border: 1px solid #e5e7eb;
      border-radius: 5px;
    }
  }

  .link-warn {
    flex: none;
    padding: 6px 16px;
    font-size: 12px;
    color: #d48806;
    background: #fffbe6;
    border-bottom: 1px solid #ffe58f;
  }

  .body {
    flex: 1;
    min-height: 0;
    padding: 4px 8px 12px;
    overflow-y: auto;
  }

  .group + .group {
    margin-top: 8px;
  }

  .group-title {
    padding: 10px 10px 6px;
    font-size: 12px;
    color: var(--tp-muted);
  }

  .group-items {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .mono {
    font-family: var(--tp-mono);
  }
}
</style>
