// 通用的显示格式化函数，和具体业务无关

// 毫秒时间戳转本地时间 HH:mm:ss.SSS
export function formatTime(at: number): string {
  const d = new Date(at)
  const pad = (n: number, len = 2) => String(n).padStart(len, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`
}

// 毫秒时间戳转本地时间 HH:mm:ss（侧边栏与事件时间线用）
export function formatClock(at: number): string {
  const d = new Date(at)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
