import { getMqttClient } from "./connection";
import { buildRow } from "./utils/packets";
import { usePacketsStore } from "@/stores/packets";

export function registerMqttHandlers() {
  const client = getMqttClient();

  if (!client) return;
  const packetStore = usePacketsStore();

  // 每秒约 36 条，这里不打日志，报文到调试页看
  client.on("message", (topic, payload, packet) => {
    try {
      const row = buildRow(topic, payload, packet.retain);
      packetStore.addRow(row);
      // TODO M2：row.invalidReason === null 时，按 row.type 把 row.raw 分发给 devices / gateways store
    } catch (error) {
      // buildRow 本身不抛异常。这里兜的是 store 和以后分发代码的异常，不让它传进 mqtt.js 内部
      console.error("[MQTT] handle message failed:", topic, error);
    }
  });
}
