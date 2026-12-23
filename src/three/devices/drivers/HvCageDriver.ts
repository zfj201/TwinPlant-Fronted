import * as THREE from "three";
import type { DeviceState } from "@/stores/devices";
import type { SceneIndex } from "../../assets/SceneIndex";
import { damp, wrapAngle } from "../../utils/math";
import type { DeviceDriver } from "../DeviceRegistry";

type HvMode = "idle" | "warn" | "danger";

const COLOR_WARN = new THREE.Color("#FFB020");
const COLOR_DANGER = new THREE.Color("#FF2D2D");

/**
 * 画一张 1D 竖向柔和光带（16 × 128）：
 * 黑底上有一条两头渐隐的白色亮带，贴到 emissiveMap 或 alphaMap 上，
 * 滚动 offset.y 就能做出“自下而上扫光”或“由内向外波纹扩散”。
 */
function createPulseBandTexture(bandRatio = 0.28): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const bandH = canvas.height * bandRatio;
  const startY = canvas.height - bandH;
  const grad = ctx.createLinearGradient(0, startY, 0, canvas.height);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.5, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, startY, canvas.width, bandH);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.flipY = false; // 实测 Bars(底1→顶0) 与 Rings(内0.52→外0) 均是大v→小v，offset.y 递增即向外/向上
  return tex;
}

export class HvCageDriver implements DeviceDriver {
  readonly deviceId = "hv-01" as const;

  private rings: THREE.Object3D | null = null;
  private ringsMat: THREE.MeshStandardMaterial | null = null;
  private ringsTex: THREE.CanvasTexture | null = null;

  private barsMat: THREE.MeshStandardMaterial | null = null;
  private barsTex: THREE.CanvasTexture | null = null;

  private shield: THREE.Object3D | null = null;
  private shieldMat: THREE.MeshStandardMaterial | null = null;
  private shieldBaseOpacity = 0.25;
  private shieldBaseEmissive = 1.5;

  private arc: THREE.Object3D | null = null;
  private arcMat: THREE.MeshStandardMaterial | null = null;
  private arcBaseEmissive = 8;

  // 运行时状态
  private mode: HvMode = "idle";
  private shieldScale = 0;
  private elapsed = 0;
  private arcTimer = 0; // 电弧随机闪烁倒计时
  private bound = false;

  bind(index: SceneIndex): void {
    this.rings = index.require("FX_HV_Rings");
    const bars = index.require("FX_HV_Bars");
    this.shield = index.require("FX_HV_Shield");
    this.arc = index.require("FX_HV_Arc");

    // 1. 地面 3 道警戒环：用 alphaMap 滚动出“内圈 → 中圈 → 外圈”扩散波纹
    if (
      this.rings instanceof THREE.Mesh &&
      this.rings.material instanceof THREE.MeshStandardMaterial
    ) {
      this.ringsMat = this.rings.material;
      this.ringsTex = createPulseBandTexture(0.35);
      this.ringsMat.alphaMap = this.ringsTex;
      this.ringsMat.needsUpdate = true;
      this.rings.visible = false;
    }

    // 2. 笼身 24 根铁栅栏：保持 visible = true，只用 emissiveMap 做向上扫光
    if (
      bars instanceof THREE.Mesh &&
      bars.material instanceof THREE.MeshStandardMaterial
    ) {
      this.barsMat = bars.material;
      this.barsTex = createPulseBandTexture(0.25);
      this.barsMat.emissiveMap = this.barsTex;
      this.barsMat.emissive.copy(COLOR_WARN);
      this.barsMat.emissiveIntensity = 0; // 平时不发光，保留金属本色
      this.barsMat.needsUpdate = true;
    }

    // 3. 能量护盾穹顶：初始缩到 0 隐藏
    if (
      this.shield instanceof THREE.Mesh &&
      this.shield.material instanceof THREE.MeshStandardMaterial
    ) {
      this.shieldMat = this.shield.material;
      this.shieldBaseOpacity = this.shieldMat.opacity;
      this.shieldBaseEmissive = this.shieldMat.emissiveIntensity;
      this.shield.renderOrder = 2;
      this.shield.scale.setScalar(0.001);
      this.shield.visible = false;
    }

    // 4. 高压电弧
    if (
      this.arc instanceof THREE.Mesh &&
      this.arc.material instanceof THREE.MeshStandardMaterial
    ) {
      this.arcMat = this.arc.material;
      this.arcBaseEmissive = this.arcMat.emissiveIntensity;
      this.arc.visible = false;
    }

    this.bound = true;
  }

  onState(state: Readonly<DeviceState>): void {
    // 离线或安全距离 → 全部收起熄灭（离线由灯变灰表达）
    if (!state.online || state.level === "normal") {
      this.mode = "idle";
    } else if (state.level === "warn") {
      this.mode = "warn";
    } else {
      this.mode = "danger";
    }
  }

  update(dt: number): void {
    if (!this.bound) return;

    this.elapsed += dt;
    const isActive = this.mode !== "idle";
    const isDanger = this.mode === "danger";
    const targetColor = isDanger ? COLOR_DANGER : COLOR_WARN;

    // 1. 地面警戒环：warn 慢速黄波，danger 快速红波
    if (this.rings && this.ringsMat && this.ringsTex) {
      this.rings.visible = isActive;
      if (isActive) {
        this.ringsMat.color.lerp(targetColor, 1 - Math.exp(-8 * dt));
        this.ringsMat.emissive.copy(this.ringsMat.color);
        this.ringsMat.emissiveIntensity = isDanger ? 3.5 : 2.0;

        const speed = isDanger ? 1.6 : 0.8;
        this.ringsTex.offset.y = (this.ringsTex.offset.y + speed * dt) % 1;
      }
    }

    // 2. 笼身 24 根铁栅栏向上扫光（永远不改 visible，只调发光强度）
    if (this.barsMat && this.barsTex) {
      const targetIntensity = isDanger ? 3.5 : isActive ? 1.8 : 0;
      this.barsMat.emissiveIntensity = damp(
        this.barsMat.emissiveIntensity,
        targetIntensity,
        6,
        dt,
      );
      if (this.barsMat.emissiveIntensity > 0.02) {
        this.barsMat.emissive.lerp(targetColor, 1 - Math.exp(-8 * dt));
        const speed = isDanger ? 1.8 : 0.9;
        this.barsTex.offset.y = (this.barsTex.offset.y + speed * dt) % 1;
      }
    }

    // 3. 能量护盾穹顶：danger 时从地面平滑弹开到 1 并缓慢自转，否则缩回 0
    const targetShield = isDanger ? 1 : 0;
    this.shieldScale = damp(this.shieldScale, targetShield, 8, dt);

    if (this.shield && this.shieldMat) {
      const showShield = this.shieldScale > 0.01;
      this.shield.visible = showShield;
      if (showShield) {
        this.shield.scale.setScalar(this.shieldScale);
        this.shield.rotation.y = wrapAngle(this.shield.rotation.y + 0.25 * dt);

        // 呼吸微光 + 收起时同步变淡消失
        const pulse = 0.85 + 0.25 * Math.sin(this.elapsed * 6);
        this.shieldMat.opacity = this.shieldBaseOpacity * this.shieldScale;
        this.shieldMat.emissiveIntensity = this.shieldBaseEmissive * pulse;
      }
    }

    // 4. 高压电弧：danger 时不规则高频跳闪（滋滋放电感）
    if (this.arc && this.arcMat) {
      if (!isDanger) {
        this.arc.visible = false;
        this.arcTimer = 0;
      } else {
        this.arcTimer -= dt;
        if (this.arcTimer <= 0) {
          // 每 0.04 ~ 0.12 秒随机切换一次亮灭和强度
          this.arcTimer = 0.04 + Math.random() * 0.08;
          const flashOn = Math.random() > 0.28;
          this.arc.visible = flashOn;
          if (flashOn) {
            this.arcMat.emissiveIntensity = this.arcBaseEmissive * (0.6 + Math.random() * 0.8);
          }
        }
      }
    }
  }

  dispose(): void {
    this.ringsTex?.dispose();
    this.barsTex?.dispose();
    this.ringsTex = null;
    this.barsTex = null;
  }
}