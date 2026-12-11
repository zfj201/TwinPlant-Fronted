import { getMqttClient } from "./connection";
import { buildRow } from "./utils/packets";
import type { DeviceDataMsg, GwHeartbeatMsg, GwStatusMsg } from "./type";
import { offlineDevicesOfGateways } from "@/services/presence";
import { usePacketsStore } from "@/stores/packets";
import { useDevicesStore } from "@/stores/devices";
import { useGatewaysStore } from "@/stores/gateways";

export function registerMqttHandlers() {
  const client = getMqttClient();

  if (!client) return;
  const packetStore = usePacketsStore();
  const deviceStore = useDevicesStore();
  const gatewayStore = useGatewaysStore();

  // 每秒约 36 条，这里不打日志，报文到调试页看
  client.on("message", (topic, payload, packet) => {
    try {
      const row = buildRow(topic, payload, packet.retain);
      packetStore.addRow(row);

      // 校验没通过的只进调试表，不进状态
      if (row.invalidReason !== null) return;

      switch (row.type) {
        case "data": {
          const msg = row.raw as DeviceDataMsg;
          // 时间用浏览器收到的 row.at
          deviceStore.applyData(msg, row.at);
          if (!row.retain) gatewayStore.markGatewayActive(msg.gatewayId, row.at);
          break;
        }
        case "status": {
          const msg = row.raw as GwStatusMsg;
          gatewayStore.applyStatus(msg, row.at);
          if (msg.value === "offline") {
            offlineDevicesOfGateways([msg.gatewayId], row.at);
          }
          break;
        }
        case "heartbeat":
          gatewayStore.applyHeartbeat(row.raw as GwHeartbeatMsg, row.at);
          break;
      }
    } catch (error) {
      // buildRow 本身不抛异常。这里兜的是 store 和以后分发代码的异常，不让它传进 mqtt.js 内部
      console.error("[MQTT] handle message failed:", topic, error);
    }
  });
}
