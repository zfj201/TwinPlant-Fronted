<template>
  <footer class="gateway-bar">
    <div class="bar-head">网关 · {{ onlineCount }}/{{ gatewayList.length }}</div>

    <div v-if="gatewayList.length === 0" class="empty">等待网关上线…</div>

    <div v-else class="gw-list">
      <a-popover
        v-for="gw in gatewayList"
        :key="gw.id"
        placement="rightBottom"
        trigger="click"
        :overlay-style="{ width: '272px' }"
      >
        <template #title>
          <div class="pop-title">
            <span class="mono">{{ gw.id }}</span>
            <a-tag :color="gw.online ? 'success' : 'default'" :bordered="false">
              {{ gw.online ? '在线' : '离线' }}
            </a-tag>
          </div>
        </template>

        <template #content>
          <div class="pop-body">
            <div class="meta-lines">
              <div><span class="label">最近心跳：</span><span class="mono">{{ gw.lastHeartbeat ? formatClock(gw.lastHeartbeat) : '—' }}</span></div>
              <div><span class="label">最后更新：</span><span class="mono">{{ lastUpdatedText(gw) }}</span></div>
              <div><span class="label">运行时长：</span><span class="mono">{{ gw.heartbeat ? formatUptime(gw.heartbeat.uptimeS) : '—' }}</span></div>
              <div><span class="label">Wi-Fi RSSI：</span><span class="mono">{{ gw.heartbeat ? `${gw.heartbeat.rssi} dBm` : '—' }}</span></div>
              <div><span class="label">剩余内存：</span><span class="mono">{{ gw.heartbeat ? `${(gw.heartbeat.freeHeap / 1024).toFixed(1)} KB` : '—' }}</span></div>
              <div>
                <span class="label">下挂节点：</span>
                <span v-if="gw.heartbeat" class="mono">
                  F407 {{ gw.heartbeat.nodes.f407 }} · F103 {{ gw.heartbeat.nodes.f103 }}
                </span>
                <span v-else class="muted">—</span>
              </div>
            </div>

            <div class="pop-events">
              <div class="pop-sub-title">最近事件</div>
              <div v-if="recentEvents(gw.id).length === 0" class="muted">暂无记录</div>
              <ul v-else class="event-list">
                <li v-for="ev in recentEvents(gw.id)" :key="ev.id">
                  <span class="ev-ring" :class="formatEvent(ev).tagColor" />
                  <span class="ev-time mono">{{ formatClock(ev.at) }}</span>
                  <span class="ev-detail">{{ formatEvent(ev).detail }}</span>
                </li>
              </ul>
            </div>
          </div>
        </template>

        <button type="button" class="gw-item" :class="{ offline: !gw.online }">
          <span class="dot" :class="gw.online ? 'online' : 'offline'" />
          <span class="gw-id mono">{{ gw.id }}</span>
          <span class="gw-meta mono">
            {{ gw.online && gw.heartbeat ? `${gw.heartbeat.rssi} dBm` : gw.online ? '在线' : '离线' }}
          </span>
        </button>
      </a-popover>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { useEventsStore } from '@/stores/events'
import { useGatewaysStore, type GatewayState } from '@/stores/gateways'
import { formatClock } from '@/utils/format'
import { formatEvent, formatUptime } from '../deviceView'

const gatewaysStore = useGatewaysStore()
const eventsStore = useEventsStore()

const gatewayList = computed(() => Object.values(gatewaysStore.gateways))
const onlineCount = computed(() => gatewayList.value.filter((g) => g.online).length)

function lastUpdatedText(gw: Readonly<GatewayState>): string {
  const ts = Math.max(gw.lastSeen ?? 0, gw.lastHeartbeat ?? 0, gw.statusAt ?? 0)
  return ts > 0 ? formatClock(ts) : '—'
}

function recentEvents(id: string) {
  return eventsStore.getEventsById(id).slice(0, 5)
}
</script>

<style scoped lang="less">
.gateway-bar {
  flex: none;
  padding: 10px 8px 12px;
  background: #fff;
  border-top: 1px solid var(--tp-border);

  .bar-head {
    padding: 0 10px 6px;
    font-size: 12px;
    color: var(--tp-muted);
  }

  .empty {
    padding: 0 10px;
    font-size: 12px;
    color: var(--tp-muted);
  }

  .gw-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 84px;
    overflow: auto;
  }

  .gw-item {
    display: flex;
    gap: 8px;
    align-items: center;
    width: 100%;
    height: 32px;
    padding: 0 10px;
    font-size: 12px;
    color: var(--tp-text);
    text-align: left;
    cursor: pointer;
    background: transparent;
    border: none;
    border-radius: 6px;
    transition: background 0.15s ease;

    &:hover {
      background: #f5f5f5;
    }

    &.offline {
      color: var(--tp-muted);
    }
  }

  .dot {
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: 50%;

    &.online {
      background: #52c41a;
    }

    &.offline {
      background: #bfbfbf;
    }
  }

  .gw-id {
    overflow: hidden;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .gw-meta {
    flex: none;
    margin-left: auto;
    font-size: 11.5px;
    color: var(--tp-muted);
  }

  .mono {
    font-family: var(--tp-mono);
  }
}

.pop-title {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;

  :deep(.ant-tag) {
    margin: 0;
  }
}

.pop-body {
  font-size: 12px;
  color: #262626;

  .meta-lines {
    display: flex;
    flex-direction: column;
    gap: 5px;
    line-height: 1.6;

    .label {
      color: #8c8c8c;
    }
  }

  .pop-events {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid #f0f0f0;
  }

  .pop-sub-title {
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 500;
    color: #595959;
  }

  .event-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      gap: 7px;
      align-items: center;
    }

    .ev-ring {
      flex: none;
      width: 7px;
      height: 7px;
      background: #fff;
      border: 2px solid #bfbfbf;
      border-radius: 50%;

      &.success {
        border-color: #52c41a;
      }

      &.warning {
        border-color: #faad14;
      }

      &.error {
        border-color: #ff4d4f;
      }
    }

    .ev-time {
      flex: none;
      color: #8c8c8c;
    }

    .ev-detail {
      overflow: hidden;
      color: #262626;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .muted {
    color: #8c8c8c;
  }

  .mono {
    font-family: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;
  }
}
</style>
