<template>
  <aside class="device-list">
    <div class="head">
      <span class="title">设备列表</span>
      <div class="head-stats">
        <span v-if="alarmCount > 0" class="alarm-pill mono">{{ alarmCount }} 告警</span>
        <span class="online-count mono">{{ onlineCount }}/{{ totalCount }}</span>
      </div>
    </div>

    <div v-if="linkInterrupted" class="link-warn">通讯中断，数据暂未更新</div>

    <div class="body">
      <section v-for="section in sections" :key="section.key" class="group">
        <div class="group-title" :class="section.key">
          <span>{{ section.label }}</span>
          <span class="group-count mono">{{ section.items.length }}</span>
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
const alarmCount = computed(() => devicesStore.groups.alarm.length)
const onlineCount = computed(
  () => devicesStore.groups.alarm.length + devicesStore.groups.online.length,
)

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
  selectStore.setSelectedID(selectStore.selectedID === id ? null : id)
}
</script>

<style scoped lang="less">
@border: rgba(5, 5, 5, 0.06);
@text: rgba(0, 0, 0, 0.88);
@muted: rgba(0, 0, 0, 0.45);
@mono: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;

.device-list {
  display: flex;
  flex: none;
  flex-direction: column;
  width: 232px;
  height: 100%;
  overflow: hidden;
  font-size: 13px;
  color: @text;
  background: #fff;
  border-right: 1px solid @border;

  .head {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    box-sizing: border-box;
    height: 48px;
    padding: 0 14px;
    border-bottom: 1px solid @border;

    .title {
      font-size: 15px;
      font-weight: 600;
    }

    .head-stats {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    .alarm-pill {
      padding: 0 6px;
      font-size: 11px;
      font-weight: 600;
      line-height: 18px;
      color: #cf1322;
      background: #fff1f0;
      border: 1px solid #ffa39e;
      border-radius: 10px;
    }

    .online-count {
      font-size: 12px;
      color: @muted;
    }
  }

  .link-warn {
    flex: none;
    padding: 6px 14px;
    font-size: 12px;
    color: #ad6800;
    background: #fffbe6;
    border-bottom: 1px solid #ffe58f;
  }

  .body {
    flex: 1;
    min-height: 0;
    padding: 10px 8px;
    overflow: auto;
  }

  .group + .group {
    margin-top: 12px;
  }

  .group-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 6px 4px;
    font-size: 11px;
    font-weight: 600;
    color: @muted;

    &.alarm {
      color: #cf1322;
    }

    &.online {
      color: #389e0d;
    }
  }

  .group-items {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .mono {
    font-family: @mono;
  }
}
</style>
