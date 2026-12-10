export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

// MQTT 连接状态。只由 services/mqtt 写入，组件只读。
export const useConnectionStore = defineStore("connection", () => {
  const status = ref<ConnectionStatus>("idle");
  // 最近一次错误，连上后清空
  const lastError = ref("");
  // 到 broker 的往返时间，ms。还没测量或未连接时为 null
  const rttMs = ref<number | null>(null);
  // 最近一次连上 broker 的时间，ms。这之前浏览器收不到消息，离线超时最早从这里开始算。
  // 断开时不清空：未连接时离线检查直接跳过，读不到它
  const connectedAt = ref<number | null>(null);

  function setStatus(next: ConnectionStatus) {
    status.value = next;
    if (next === "connected") {
      lastError.value = "";
      connectedAt.value = Date.now();
    } else {
      rttMs.value = null;
    }
  }

  function setError(message: string) {
    lastError.value = message;
  }

  function setRtt(ms: number) {
    rttMs.value = ms;
  }

  return { status, lastError, rttMs, connectedAt, setStatus, setError, setRtt };
});

