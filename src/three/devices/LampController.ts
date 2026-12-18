import * as THREE from "three";
import { LAMP_STATES, type LampState } from "@/domain/rules";
import type { SceneIndex } from "../assets/SceneIndex";

interface LampEntry {
  material: THREE.MeshStandardMaterial;
  state: LampState;
}

export class LampController {
  private entries = new Map<string, LampEntry>();
  private elapsed = 0;

  bind(index: SceneIndex): void {
    this.entries.clear();
    for (const [deviceId, mesh] of index.getLamps()) {
      const mat = mesh.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        this.entries.set(deviceId, { material: mat, state: "OFFLINE" });
      }
    }
  }

  setState(deviceId: string, state: LampState): void {
    const entry = this.entries.get(deviceId);
    if (!entry) return;

    entry.state = state;
    const cfg = LAMP_STATES[state];
    // 设置自发光颜色
    entry.material.emissive.set(cfg.color);
    // 设置自发光强度
    entry.material.emissiveIntensity = cfg.intensity;
  }

  update(dt: number): void {
    this.elapsed += dt;
    for (const entry of this.entries.values()) {
      const cfg = LAMP_STATES[entry.state];
      if (!cfg.blinkHz) continue;

      // 利用正弦函数特性实现2Hz 脉冲闪烁（0.5 秒一个周期，前半亮、后半微暗）
      const wave = Math.sin(this.elapsed * cfg.blinkHz * Math.PI * 2);
      entry.material.emissiveIntensity = wave >= 0 ? cfg.intensity : 0.2;
    }
  }

  dispose(): void {
    for (const entry of this.entries.values()) {
      entry.material.dispose();
    }
    this.entries.clear();
  }
}