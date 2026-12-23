import * as THREE from "three";
import type { TiltValue } from "@/services/mqtt/type";
import type { DeviceState } from "@/stores/devices";
import type { SceneIndex } from "../../assets/SceneIndex";
import { clamp } from "../../utils/math";
import type { DeviceDriver } from "../DeviceRegistry";

const COLOR_NORMAL = new THREE.Color("#22D36B");
const COLOR_WARN = new THREE.Color("#FFB020");
const COLOR_ALARM = new THREE.Color("#FF2D2D");
const COLOR_OFFLINE = new THREE.Color("#5A616B");

/**
 * 画一张横向弧形 alphaMap（128 × 8）：
 * 在 u = 0（即画布最左和最右边缘拼接处）画一段约 70° 宽的柔和亮弧，其余全黑。
 * 贴到 FX_Tilt_Arc 后，亮弧中心刚好指着圆环的局部 +X 方向，改 rotation.y 就能指向任意方位！
 */
function createArcTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 8;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 左右各画一半（各占 10% 宽度，拼起来约 72° 弧长），中间最亮、边缘渐隐
  const halfW = canvas.width * 0.1;
  const gLeft = ctx.createLinearGradient(0, 0, halfW, 0);
  gLeft.addColorStop(0, "rgba(255,255,255,1)");
  gLeft.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gLeft;
  ctx.fillRect(0, 0, halfW, canvas.height);

  const gRight = ctx.createLinearGradient(canvas.width - halfW, 0, canvas.width, 0);
  gRight.addColorStop(0, "rgba(255,255,255,0)");
  gRight.addColorStop(1, "rgba(255,255,255,1)");
  ctx.fillStyle = gRight;
  ctx.fillRect(canvas.width - halfW, 0, halfW, canvas.height);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.flipY = false;
  return tex;
}

export class TiltDriver implements DeviceDriver {
  readonly deviceId = "tilt-01" as const;

  // 场景节点
  private gimbalOuter: THREE.Object3D | null = null;
  private gimbalInner: THREE.Object3D | null = null;
  private ball: THREE.Object3D | null = null;
  private bubble: THREE.Object3D | null = null;
  private postStripsMat: THREE.MeshStandardMaterial | null = null;
  private arc: THREE.Object3D | null = null;
  private arcMat: THREE.MeshStandardMaterial | null = null;
  private arcTex: THREE.CanvasTexture | null = null;

  // 契约参数
  private limitRad = THREE.MathUtils.degToRad(30);
  private ballTravelRadius = 1.07;
  private bubbleTravelRadius = 0.08;
  private ballY = 0.26;
  private bubbleBaseX = -0.8;
  private bubbleBaseZ = 0.8;

  // 姿态与物理状态
  private qTarget = new THREE.Quaternion();
  private qCurrent = new THREE.Quaternion();
  private ballX = 0;
  private ballZ = 0;
  private ballVx = 0;
  private ballVz = 0;

  // 复用临时数学对象，避免在 update(dt) 里反复 new 触发 GC
  private tmpEuler = new THREE.Euler(0, 0, 0, "XZY");
  private tmpDeckQuat = new THREE.Quaternion();
  private tmpDeckInv = new THREE.Quaternion();
  private tmpGravityLocal = new THREE.Vector3();
  private tmpDeckUp = new THREE.Vector3();

  // 状态机字段
  private online = false;
  private level: DeviceState["level"] = "normal";
  private elapsed = 0;
  private bound = false;

  bind(index: SceneIndex): void {
    this.gimbalOuter = index.require("ANIM_Tilt_GimbalOuter");
    this.gimbalInner = index.require("ANIM_Tilt_GimbalInner");
    this.ball = index.require("ANIM_Tilt_Ball");
    this.bubble = index.require("ANIM_Tilt_Bubble");
    const strips = index.require("FX_Tilt_PostStrips");
    this.arc = index.require("FX_Tilt_Arc");

    if (typeof this.gimbalOuter?.userData.limitDegMax === "number") {
      this.limitRad = THREE.MathUtils.degToRad(this.gimbalOuter.userData.limitDegMax);
    }

    // 记录滚球初始坐标与可滚动半径
    if (this.ball) {
      this.ballX = this.ball.position.x;
      this.ballY = this.ball.position.y;
      this.ballZ = this.ball.position.z;
      if (typeof this.ball.userData.travelRadius === "number") {
        this.ballTravelRadius = this.ball.userData.travelRadius;
      }
    }

    // 记录水准泡在台面角落的初始中心坐标！
    if (this.bubble) {
      this.bubbleBaseX = this.bubble.position.x;
      this.bubbleBaseZ = this.bubble.position.z;
      if (typeof this.bubble.userData.travelRadius === "number") {
        this.bubbleTravelRadius = this.bubble.userData.travelRadius;
      }
    }

    // 四角立柱灯条材质
    if (
      strips instanceof THREE.Mesh &&
      strips.material instanceof THREE.MeshStandardMaterial
    ) {
      this.postStripsMat = strips.material;
    }

    // 地面方向指示弧
    if (
      this.arc instanceof THREE.Mesh &&
      this.arc.material instanceof THREE.MeshStandardMaterial
    ) {
      this.arcMat = this.arc.material;
      this.arcTex = createArcTexture();
      this.arcMat.alphaMap = this.arcTex;
      this.arcMat.needsUpdate = true;
      this.arc.visible = false;
    }

    this.bound = true;
  }

  onState(state: Readonly<DeviceState>): void {
    this.online = state.online;
    this.level = state.level;

    if (state.value !== null) {
      const { q } = state.value as TiltValue;
      // 芯片 [w, x, y, z] → Three.js Quaternion(x, y, z, w) 且坐标映射 (x, z, -y)
      const [w, qx, qy, qz] = q;
      const lenSq = w * w + qx * qx + qy * qy + qz * qz;
      if (lenSq > 1e-6) {
        this.qTarget.set(qx, qz, -qy, w).normalize();
      }
    }
  }

  update(dt: number): void {
    if (!this.bound) return;

    this.elapsed += dt;

    // 1. 四元数球面平滑 + XZY 欧拉拆解给外框(X)和内框(Z)
    this.qCurrent.slerp(this.qTarget, 1 - Math.exp(-12 * dt));
    this.tmpEuler.setFromQuaternion(this.qCurrent, "XZY");

    const rx = clamp(this.tmpEuler.x, -this.limitRad, this.limitRad);
    const rz = clamp(this.tmpEuler.z, -this.limitRad, this.limitRad);

    if (this.gimbalOuter) this.gimbalOuter.rotation.x = rx;
    if (this.gimbalInner) this.gimbalInner.rotation.z = rz;

    // 2. 用限位后的真实台面姿态，算出「重力在台面局部坐标的分量」和「台面法线」
    this.tmpEuler.set(rx, 0, rz, "XZY");
    this.tmpDeckQuat.setFromEuler(this.tmpEuler);
    this.tmpDeckInv.copy(this.tmpDeckQuat).invert();
    this.tmpGravityLocal.set(0, -1, 0).applyQuaternion(this.tmpDeckInv);
    this.tmpDeckUp.set(0, 1, 0).applyQuaternion(this.tmpDeckQuat);

    // 3. 钢球 2D 重力滚动物理 + 圆形护栏反弹
    if (this.ball) {
      // 实心球滚动有效加速度约为 5/7 * g ≈ 7.0 m/s²
      this.ballVx += this.tmpGravityLocal.x * 7.0 * dt;
      this.ballVz += this.tmpGravityLocal.z * 7.0 * dt;

      // 滚动阻尼摩擦
      const drag = Math.exp(-1.8 * dt);
      this.ballVx *= drag;
      this.ballVz *= drag;

      this.ballX += this.ballVx * dt;
      this.ballZ += this.ballVz * dt;

      const dist = Math.hypot(this.ballX, this.ballZ);
      if (dist > this.ballTravelRadius) {
        const nx = this.ballX / dist;
        const nz = this.ballZ / dist;
        this.ballX = nx * this.ballTravelRadius;
        this.ballZ = nz * this.ballTravelRadius;

        // 撞壁反弹（保留 35% 速度弹回）
        const vn = this.ballVx * nx + this.ballVz * nz;
        if (vn > 0) {
          this.ballVx -= 1.35 * vn * nx;
          this.ballVz -= 1.35 * vn * nz;
        }
      }
      this.ball.position.set(this.ballX, this.ballY, this.ballZ);
    }

    // 4. 角落水准泡：向翘起的高处（-gLocal 方向）偏移
    if (this.bubble) {
      let bx = -this.tmpGravityLocal.x * 2 * this.bubbleTravelRadius;
      let bz = -this.tmpGravityLocal.z * 2 * this.bubbleTravelRadius;
      const bDist = Math.hypot(bx, bz);
      if (bDist > this.bubbleTravelRadius) {
        bx = (bx / bDist) * this.bubbleTravelRadius;
        bz = (bz / bDist) * this.bubbleTravelRadius;
      }
      this.bubble.position.x = this.bubbleBaseX + bx;
      this.bubble.position.z = this.bubbleBaseZ + bz;
    }

    // 5. 四角立柱 LED 灯条变色
    if (this.postStripsMat) {
      const targetColor = !this.online
        ? COLOR_OFFLINE
        : this.level === "alarm"
          ? COLOR_ALARM
          : this.level === "warn"
            ? COLOR_WARN
            : COLOR_NORMAL;

      this.postStripsMat.color.lerp(targetColor, 1 - Math.exp(-10 * dt));
      this.postStripsMat.emissive.copy(this.postStripsMat.color);

      if (!this.online) {
        this.postStripsMat.emissiveIntensity = 0.3;
      } else if (this.level === "alarm") {
        // 告警时 2Hz 脉冲闪烁
        const wave = Math.sin(this.elapsed * 2 * Math.PI * 2);
        this.postStripsMat.emissiveIntensity = wave >= 0 ? 3.5 : 0.6;
      } else {
        this.postStripsMat.emissiveIntensity = this.level === "warn" ? 2.2 : 1.3;
      }
    }

    // 6. 地面倾角方向指示弧：warn / alarm 时亮起，指向台面歪下去的低边
    if (this.arc && this.arcMat) {
      const horizLen = Math.hypot(this.tmpDeckUp.x, this.tmpDeckUp.z);
      const showArc = this.online && this.level !== "normal" && horizLen > 0.02;
      this.arc.visible = showArc;

      if (showArc) {
        this.arc.rotation.y = Math.atan2(-this.tmpDeckUp.z, this.tmpDeckUp.x);
        const arcColor = this.level === "alarm" ? COLOR_ALARM : COLOR_WARN;
        this.arcMat.color.lerp(arcColor, 1 - Math.exp(-10 * dt));
        this.arcMat.emissive.copy(this.arcMat.color);
        this.arcMat.emissiveIntensity = this.level === "alarm" ? 3.5 : 2.0;
      }
    }
  }

  dispose(): void {
    this.arcTex?.dispose();
    this.arcTex = null;
  }
}