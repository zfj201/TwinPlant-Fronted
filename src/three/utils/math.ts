// 夹子，把value限制在[min, max]之间
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * 阻尼平滑
 * 帧率无关的指数平滑：lambda 越大追得越快（水位建议 4~6）
 */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/** 把角度限制在 [0, 2π)，防止灯塔/风扇长久旋转后浮点溢出 */
export function wrapAngle(rad: number): number {
  const tau = Math.PI * 2;
  return ((rad % tau) + tau) % tau;
}