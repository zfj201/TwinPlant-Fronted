<template>
  <footer class="gateway-bar">
    <div class="bar-head">
      <span class="title">网关</span>
      <span class="count mono">{{ onlineCount }}/{{ gatewayList.length }}</span>
    </div>

    <div v-if="gatewayList.length === 0" class="empty">等待网关上线…</div>

    <div v-else class="gw-list">
      <a-popover
        v-for="gw in gatewayList"
        :key="gw.id"
        placement="rightBottom"
        trigger="click"
        :overlay-style="{ width: '260px' }"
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
            <dl class="kv">
              <dt>最近心跳</dt>
              <dd class="mono">{{ gw.lastHeartbeat ? formatClock(gw.lastHeartbeat) : '—' }}</dd>
              <dt>最后更新</dt>
              <dd class="mono">{{ lastUpdatedText(gw) }}</dd>
              <dt>运行时长</dt>
              <dd class="mono">{{ gw.heartbeat ? formatUptime(gw.heartbeat.uptimeS) : '—' }}</dd>
              <dt>Wi-Fi RSSI</dt>
              <dd class="mono">{{ gw.heartbeat ? `${gw.heartbeat.rssi} dBm` : '—' }}</dd>
              <dt>剩余内存</dt>
              <dd class="mono">
                {{ gw.heartbeat ? `${(gw.heartbeat.freeHeap / 1024).toFixed(1)} KB` : '—' }}
              </dd>
              <dt>下挂节点</dt>
              <dd class="nodes">
                <template v-if="gw.heartbeat">
                  <a-tag :color="nodeColor(gw.heartbeat.nodes.f407)" :bordered="false">
                    F407 · {{ gw.heartbeat.nodes.f407 }}
                  </a-tag>
                  <a-tag :color="nodeColor(gw.heartbeat.nodes.f103)" :bordered="false">
                    F103 · {{ gw.heartbeat.nodes.f103 }}
                  </a-tag>
                </template>
                <span v-else class="muted">—</span>
              </dd>
            </dl>

            <div class="pop-events">
              <div class="pop-sub-title">最近事件</div>
              <div v-if="recentEvents(gw.id).length === 0" class="muted">暂无记录</div>
              <ul v-else class="event-list">
                <li v-for="ev in recentEvents(gw.id)" :key="ev.id">
                  <a-tag :color="formatEvent(ev).tagColor" :bordered="false">
                    {{ formatEvent(ev).tag }}
                  </a-tag>
                  <span class="ev-detail">{{ formatEvent(ev).detail }}</span>
                  <span class="ev-time mono">{{ formatClock(ev.at) }}</span>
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
import type { NodeState } from '@/services/mqtt/type'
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

function nodeColor(state: NodeState): string {
  if (state === 'online') return 'success'
  if (state === 'mock') return 'blue'
  return 'default'
}

function recentEvents(id: string) {
  return eventsStore.getEventsById(id).slice(0, 5)
}
</script>

<style scoped lang="less">
@border: rgba(5, 5, 5, 0.06);
@text: rgba(0, 0, 0, 0.88);
@muted: rgba(0, 0, 0, 0.45);
@mono: ui-monospace, 'Cascadia Mono', Consolas, SFMono-Regular, Menlo, monospace;

.gateway-bar {
  flex: none;
  padding: 10px 12px;
  background: #fafafa;
  border-top: 1px solid @border;

  .bar-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
    font-size: 12px;
    color: @muted;

    .title {
      font-weight: 600;
    }
  }

  .empty {
    font-size: 12px;
    color: @muted;
  }

  .gw-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 92px;
    overflow: auto;
  }

  .gw-item {
    display: flex;
    gap: 6px;
    align-items: center;
    width: 100%;
    padding: 4px 6px;
    font-size: 12px;
    color: @text;
    text-align: left;
    cursor: pointer;
    background: #fff;
    border: 1px solid @border;
    border-radius: 5px;
    transition: border-color 0.15s;

    &:hover {
      border-color: #91caff;
    }

    &.offline {
      color: @muted;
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
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .gw-meta {
    flex: none;
    margin-left: auto;
    font-size: 11px;
    color: @muted;
  }

  .mono {
    font-family: @mono;
  }
}

.pop-title {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;

  :deep(.ant-tag) {
    margin: 0;
  }
}

.pop-body {
  font-size: 12px;

  .kv {
    display: grid;
    grid-template-columns: 64px minmax(0, 1fr);
    gap: 5px 8px;
    margin: 0;

    dt {
      color: @muted;
    }

    dd {
      margin: 0;
    }
  }

  .nodes {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;

    :deep(.ant-tag) {
      margin: 0;
      font-size: 11px;
    }
  }

  .pop-events {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid @border;
  }

  .pop-sub-title {
    margin-bottom: 6px;
    font-weight: 600;
    color: @muted;
  }

  .event-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      display: flex;
      gap: 6px;
      align-items: center;

      :deep(.ant-tag) {
        flex: none;
        margin: 0;
        font-size: 11px;
        line-height: 18px;
      }
    }

    .ev-detail {
      overflow: hidden;
      color: @text;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .ev-time {
      flex: none;
      margin-left: auto;
      font-size: 11px;
      color: @muted;
    }
  }

  .muted {
    color: @muted;
  }

  .mono {
    font-family: @mono;
  }
}
</style>
