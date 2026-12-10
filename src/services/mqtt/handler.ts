import { getMqttClient } from "./connection";
import { buildRow } from "./utils/packets";
import type { DeviceDataMsg } from "./type";
import { usePacketsStore } from "@/stores/packets";
import { useDevicesStore } from "@/stores/devices";

export function registerMqttHandlers() {
  const client = getMqttClient();

  if (!client) return;
  const packetStore = usePacketsStore();
  const deviceStore = useDevicesStore();

  // 每秒约 36 条，这里不打日志，报文到调试页看
  client.on("message", (topic, payload, packet) => {
    try {
      const row = buildRow(topic, payload, packet.retain);
      packetStore.addRow(row);

      // 校验没通过的只进调试表，不进状态
      if (row.invalidReason !== null) return;

      switch (row.type) {
        case "data":
          // 时间用浏览器收到的 row.at
          deviceStore.applyData(row.raw as DeviceDataMsg, row.at);
          break;
        // TODO：status / heartbeat 交给 gateways store
      }
    } catch (error) {
      // buildRow 本身不抛异常。这里兜的是 store 和以后分发代码的异常，不让它传进 mqtt.js 内部
      console.error("[MQTT] handle message failed:", topic, error);
    }
  });
}
