import * as THREE from "three";
import type { FanValue } from "@/services/mqtt/type";
import type { DeviceState } from "@/stores/devices";
import type { SceneIndex } from "../../assets/SceneIndex";
import { clamp, damp, wrapAngle } from "../../utils/math";
import type { DeviceDriver } from "../DeviceRegistry";

interface MorphBinding {
  influences: number[];
  index: number;
}

/** 收集节点（含多材质 Group 子 Mesh）里所有同名形态键，避免漏掉风袋的第二个材质 */
function collectMorphs(root: THREE.Object3D | null, targetName: string): MorphBinding[] {
  const list: MorphBinding[] = [];
  if (!root) return list;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const idx = obj.morphTargetDictionary?.[targetName];
    if (idx !== undefined && obj.morphTargetInfluences) {
      list.push({ influences: obj.morphTargetInfluences, index: idx });
    }
  });
  return list;
}

/** 程序化生成一张黑白气流条纹图，作为 alphaMap（白色可见、黑色透明） */
function createAirflowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 画几条纵向渐变风纹（头尾柔化，平铺滚动时无硬接缝）
  const streaks = [
    { x: 10, y: 20, w: 4, h: 90 },
    { x: 26, y: 120, w: 5, h: 110 },
    { x: 42, y: 50, w: 4, h: 100 },
    { x: 56, y: 150, w: 3, h: 80 },
  ];
  for (const s of streaks) {
    const grad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
    grad.addColorStop(0, "rgba(255,255,255,0)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.95)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(s.x, s.y, s.w, s.h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2); // 圆周重复 3 圈、沿风道重复 2 段
  tex.flipY = false;    // 配合 GLB 实测 UV，让 offset.y 递增时风朝室内 (+Z) 吹
  return tex;
}
export class FanDriver implements DeviceDriver {
  readonly deviceId = "fan-01" as const;

  private rotor: THREE.Object3D | null = null;
  private blurDisc: THREE.Object3D | null = null;
  private blurMat: THREE.MeshStandardMaterial | null = null;
  private airflow: THREE.Object3D | null = null;
  private airflowMat: THREE.MeshStandardMaterial | null = null;
  private airflowTex: THREE.CanvasTexture | null = null;

  private ribbonMorphs: MorphBinding[] = [];
  private windsockMorphs: MorphBinding[] = [];

  private rpmMax = 1800;
  private blurBaseOpacity = 0.5;
  private targetRpm = 0;
  private currentRpm = 0;
  private elapsed = 0;
  private bound = false;

  bind(index: SceneIndex): void {
    this.rotor = index.require("ANIM_Fan_Rotor");
    this.blurDisc = index.require("FX_Fan_BlurDisc");
    this.airflow = index.require("FX_Fan_Airflow");

    if (typeof this.rotor?.userData.rpmMax === "number" && this.rotor.userData.rpmMax > 0) {
      this.rpmMax = this.rotor.userData.rpmMax;
    }

    // 1. 收集丝带和风袋的形态键（风袋是双材质 Group，用 helper 一次收齐）
    this.ribbonMorphs = collectMorphs(index.require("ANIM_Fan_Ribbons"), "Flutter");
    this.windsockMorphs = collectMorphs(index.require("ANIM_Fan_Windsock"), "Full");

    // 2. 绑定高速模糊盘材质
    if (
      this.blurDisc instanceof THREE.Mesh &&
      this.blurDisc.material instanceof THREE.MeshStandardMaterial
    ) {
      this.blurMat = this.blurDisc.material;
      this.blurBaseOpacity = this.blurMat.opacity;
    }

    // 3. 给气流筒装上程序化流线 alphaMap，默认停风先隐藏
    if (
      this.airflow instanceof THREE.Mesh &&
      this.airflow.material instanceof THREE.MeshStandardMaterial
    ) {
      this.airflowMat = this.airflow.material;
      this.airflowTex = createAirflowTexture();
      this.airflowMat.alphaMap = this.airflowTex;
      this.airflowMat.emissive.copy(this.airflowMat.color);
      this.airflowMat.emissiveIntensity = 0.5;
      this.airflowMat.needsUpdate = true;
      this.airflow.visible = false;
    }

    this.bound = true;
    
  }

  onState(state: Readonly<DeviceState>): void {
    if(!state.online || state.value === null) {
      this.targetRpm = 0;
      return;
    }
    const { rpm, stalled } = state.value as FanValue;
    this.targetRpm = stalled ? 0 : clamp(rpm, 0, this.rpmMax);
  }

  update(dt: number): void {
    if (!this.bound) return;

    // 1. 风扇转速平滑
    this.currentRpm = damp(this.currentRpm, this.targetRpm, 5, dt);

    // 2. 转子旋转
    if (this.rotor) {
      const visualRpm = 220 * (1 - Math.exp(-this.currentRpm / 350));
      const angle = (visualRpm / 60) * Math.PI * 2 * dt;
      this.rotor.rotation.y = wrapAngle(this.rotor.rotation.y + angle);
    }

    this.elapsed += dt;
    const ratio = clamp(this.currentRpm / this.rpmMax, 0, 1);

    // 2. 高速模糊盘：> 900 RPM 显示，并在 900~1800 之间平滑淡入
    if (this.blurDisc) {
      const showBlur = this.currentRpm > 900;
      this.blurDisc.visible = showBlur;
      if (showBlur && this.blurMat) {
        const blurFactor = clamp((this.currentRpm - 900) / (this.rpmMax - 900), 0, 1);
        this.blurMat.opacity = this.blurBaseOpacity * blurFactor;
      }
    }

    // 3. 丝带 & 风袋形态键（叠加微幅正弦波，模拟风中飘动感）
    const ribbonFlutter = Math.sin(this.elapsed * (5 + ratio * 12)) * 0.08 * ratio;
    const ribbonWeight = clamp(ratio + ribbonFlutter, 0, 1);
    for (const m of this.ribbonMorphs) {
      m.influences[m.index] = ribbonWeight;
    }

    const sockFlutter = Math.sin(this.elapsed * (3 + ratio * 7) + 1.2) * 0.06 * ratio;
    const sockWeight = clamp(ratio + sockFlutter, 0, 1);
    for (const m of this.windsockMorphs) {
      m.influences[m.index] = sockWeight;
    }

    // 4. 室内气流流线滚动
    if (this.airflow && this.airflowTex && this.airflowMat) {
      const hasFlow = this.currentRpm > 30;
      this.airflow.visible = hasFlow;
      if (hasFlow) {
        const speed = this.currentRpm / 600;
        this.airflowTex.offset.y = (this.airflowTex.offset.y + speed * dt) % 1;
        this.airflowTex.offset.x = (this.airflowTex.offset.x + 0.3 * dt) % 1
        this.airflowMat.opacity = 0.45 * ratio;
      }
    }
  }

  dispose(): void {
    this.airflowTex?.dispose();
    this.airflowTex = null;
  }
}