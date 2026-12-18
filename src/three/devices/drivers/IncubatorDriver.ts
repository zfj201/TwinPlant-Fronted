import * as THREE from "three";
import type { IncubatorValue } from "@/services/mqtt/type";
import type { DeviceState } from "@/stores/devices";
import type { SceneIndex } from "../../assets/SceneIndex";
import { damp, wrapAngle } from "../../utils/math";
import type { DeviceDriver } from "../DeviceRegistry";


export class IncubatorDriver implements DeviceDriver {
  readonly deviceId = "incubator-01" as const;

  private gyro: THREE.Object3D | null = null; //内层陀螺仪环
  private gyroRing: THREE.Object3D | null = null; //外层陀螺仪环
  private handprint: THREE.Object3D | null = null; //手掌印
  private handprintMat: THREE.MeshStandardMaterial | null = null; //手掌印材质

  // 从模型 userData 读取的默认参数
  private gyroRpmNormal = 20; // 内层陀螺仪环正常转速（正数 = 顺时针）
  private ringRpmNormal = -12;  // 外层陀螺仪环正常转速（负数 = 逆时针）
  private fadeSec = 3; // 淡出时间（秒）
  private baseOpacity = 0.8; // 基础不透明度
  private baseEmissive = 3; // 基础自发光

  // 运行时状态（Target vs Current）
  private targetGyroRpm = 0;
  private currentGyroRpm = 0;
  private targetRingRpm = 0;
  private currentRingRpm = 0;

  private touching = false;
  private handprintProgress = 0; // 1 = 刚出现最亮，0 = 完全淡出隐藏
  private bound = false;

  bind(index: SceneIndex): void {
    this.gyro = index.require("ANIM_Incubator_Gyro");
    this.gyroRing = index.require("ANIM_Incubator_GyroRing");
    this.handprint = index.require("FX_Incubator_Handprint");

    if (typeof this.gyro?.userData.rpmNormal === "number") {
      this.gyroRpmNormal = this.gyro.userData.rpmNormal;
    }
    if (typeof this.gyroRing?.userData.rpmNormal === "number") {
      this.ringRpmNormal = this.gyroRing.userData.rpmNormal;
    }
    if (typeof this.handprint?.userData.fadeSec === "number" && this.handprint.userData.fadeSec > 0) {
      this.fadeSec = this.handprint.userData.fadeSec;
    }

    if (
      this.handprint instanceof THREE.Mesh &&
      this.handprint.material instanceof THREE.MeshStandardMaterial
    ) {
      this.handprintMat = this.handprint.material;
      this.baseOpacity = this.handprintMat.opacity;
      this.baseEmissive = this.handprintMat.emissiveIntensity;
      // 手印和玻璃罩紧贴，设置绘制顺序避免 Z Fighting
      this.handprint.renderOrder = 2;
    }

    this.bound = true;
  }

  onState(state: Readonly<DeviceState>): void {
    const touched = state.value !== null ? (state.value as IncubatorValue).touched : false;

    // 1. 只有在线且未被触摸时，陀螺才按正常转速运行；触摸或离线 → 目标转速归 0（惯性刹停）
    const running = state.online && !touched;
    this.targetGyroRpm = running ? this.gyroRpmNormal : 0;
    this.targetRingRpm = running ? this.ringRpmNormal : 0;

    // 在线且触摸中 → 持续显示；取消触摸或离线 → 开始 3 秒淡出
    this.touching = state.online && touched;
  }

  update(dt: number): void {
    if (!this.bound) return;

    // 1. 陀螺转速平滑，从20RPM / -12RPM 降到 0RPM
    this.currentGyroRpm = damp(this.currentGyroRpm, this.targetGyroRpm, 2.5, dt);
    this.currentRingRpm = damp(this.currentRingRpm, this.targetRingRpm, 2.5, dt);

    if (this.gyro && Math.abs(this.currentGyroRpm) > 0.01) {
      // 算出每秒要转的角度增量（rad/s），再乘 dt（s）得到本帧要转的角度
      const omega = (this.currentGyroRpm / 60) * Math.PI * 2;
      this.gyro.rotation.y = wrapAngle(this.gyro.rotation.y + omega * dt);
    }

    if (this.gyroRing && Math.abs(this.currentRingRpm) > 0.01) {
      const omega = (this.currentRingRpm / 60) * Math.PI * 2;
      this.gyroRing.rotation.y = wrapAngle(this.gyroRing.rotation.y + omega * dt);
    }

    // 2. 手印：触摸中常亮，取消触摸后 3 秒平滑淡出
    if (this.touching) {
      this.handprintProgress = 1;
      if (this.handprint) this.handprint.visible = true;
      if (this.handprintMat) {
        this.handprintMat.opacity = this.baseOpacity;
        this.handprintMat.emissiveIntensity = this.baseEmissive;
      }
    } else if (this.handprintProgress > 0) {
      this.handprintProgress = Math.max(0, this.handprintProgress - dt / this.fadeSec);

      if (this.handprintMat) {
        this.handprintMat.opacity = this.baseOpacity * this.handprintProgress;
        this.handprintMat.emissiveIntensity = this.baseEmissive * this.handprintProgress;
      }

      if (this.handprintProgress === 0 && this.handprint) {
        this.handprint.visible = false;
      }
    }
  }
}