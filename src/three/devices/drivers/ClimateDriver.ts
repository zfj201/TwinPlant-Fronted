import * as THREE from "three";
import type { ClimateValue } from "@/services/mqtt/type";
import type { DeviceState } from "@/stores/devices";
import type { SceneIndex } from "../../assets/SceneIndex";
import type { DeviceDriver } from "../DeviceRegistry";

export class ClimateDriver implements DeviceDriver {
  readonly deviceId = "climate-01" as const;

  private canvas = document.createElement("canvas");
  private ctx = this.canvas.getContext("2d")!;
  private texture: THREE.CanvasTexture | null = null;

  bind(index: SceneIndex): void {
    const screen = index.require("SCR_Control_1");
    if (!(screen instanceof THREE.Mesh)) return;

    // 按模型自带的宽高比（1.636）设定画布分辨率
    const aspect = typeof screen.userData.aspect === "number" ? screen.userData.aspect : 1.636;
    this.canvas.width = 512;
    this.canvas.height = Math.round(512 / aspect);

    const tex = new THREE.CanvasTexture(this.canvas);
    tex.flipY = false;                        // ① 防文字上下颠倒（GLB 实测必设）
    tex.colorSpace = THREE.SRGBColorSpace;    // ② 保证色彩准确
    this.texture = tex;

    const mat = screen.material;
    if (mat instanceof THREE.MeshStandardMaterial) {
      mat.color.set("#000000");
      mat.emissive.set("#ffffff");            // ③ 白色底乘贴图 = 原色自发光
      mat.emissiveMap = tex;
      mat.emissiveIntensity = 1.2;
      mat.needsUpdate = true;
    }

    this.draw(null, false); // 先画一张初始离线画面
  }

  // 只在数据变动或离线上线时重画，不放进 update(dt)
  onState(state: Readonly<DeviceState>): void {
    this.draw(state.value as ClimateValue | null, state.online);
  }

  update(_dt: number): void {
    // 静态数字屏不需要每帧动画，留空即可
  }

  private draw(value: ClimateValue | null, online: boolean): void {
    const { width: w, height: h } = this.canvas;
    const ctx = this.ctx;

    // 1. 深色屏幕底
    ctx.fillStyle = "#0b1524";
    ctx.fillRect(0, 0, w, h);

    // 2. 顶部标题与在线状态
    ctx.fillStyle = "#8ba3c7";
    ctx.font = "bold 24px monospace";
    ctx.fillText("环境监测", 28, 46);

    ctx.fillStyle = online ? "#22d36b" : "#7c8594";
    ctx.fillText(online ? "● ONLINE" : "● OFFLINE", w - 155, 46);

    // 3. 大字温湿度读数
    ctx.fillStyle = online ? "#ffffff" : "#8a94a6";
    ctx.font = "bold 64px monospace";
    const tempText = value ? `${value.temperature.toFixed(1)} ℃` : "--.- ℃";
    const humiText = value ? `${value.humidity.toFixed(0)} %RH` : "-- %RH";

    ctx.fillText(tempText, 36, 155);
    ctx.fillStyle = online ? "#38bdf8" : "#8a94a6";
    ctx.fillText(humiText, 36, 250);

    // 4. 通知 Three.js 把新画布上传到 GPU
    if (this.texture) this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture?.dispose();
    this.texture = null;
  }
}