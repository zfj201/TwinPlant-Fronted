import * as THREE from "three";
import type { TankValue } from "@/services/mqtt/type";
import type { DeviceState } from "@/stores/devices";
import type { SceneIndex } from "../../assets/SceneIndex";
import { clamp, damp, wrapAngle } from "../../utils/math";
import type { DeviceDriver } from "../DeviceRegistry";

export class TankDriver implements DeviceDriver {
  readonly deviceId = "tank-01" as const;

  private water: THREE.Object3D | null = null;
  private surface: THREE.Object3D | null = null;
  private floatObj: THREE.Object3D | null = null;
  private cursor: THREE.Object3D | null = null;
  private beacon: THREE.Object3D | null = null;

  // 最大最小行程，避免超模
  private travelMin = 0.4;
  private travelMax = 6.0;
  private targetLevel = 45;
  private currentLevel = 45;
  private alarmActive = false;
  private bound = false;

  bind(index: SceneIndex): void {
    this.water = index.require("ANIM_Tank_Water");
    this.surface = index.require("ANIM_Tank_WaterSurface");
    this.floatObj = index.require("ANIM_Tank_Float");
    this.cursor = index.require("ANIM_Tank_Cursor");
    this.beacon = index.require("ANIM_Tank_BeaconSpin");

    // 优先读取模型里自带的契约参数，没有再用默认值
    if (typeof this.surface?.userData.travelMin === "number") {
      this.travelMin = this.surface.userData.travelMin;
    }
    if (typeof this.surface?.userData.travelMax === "number") {
      this.travelMax = this.surface.userData.travelMax;
    }
    if (typeof this.water?.userData.defaultLevel === "number") {
      this.currentLevel = this.water.userData.defaultLevel * 100;
      this.targetLevel = this.currentLevel;
    }

    this.bound = true;
  }

  onState(state: Readonly<DeviceState>): void {
    if (state.value !== null) {
      const { level } = state.value as TankValue;
      this.targetLevel = clamp(level, 0, 100);
    }
    // 只有在线且处于告警级别，才旋转顶部灯塔
    this.alarmActive = state.online && state.level === "alarm";
  }

  update(dt: number): void {
    if (!this.bound) return;

    this.currentLevel = damp(this.currentLevel, this.targetLevel, 5, dt);

    const ratio = this.currentLevel / 100;
    const y = this.travelMin + ratio * (this.travelMax - this.travelMin);

    if (this.water) this.water.scale.y = Math.max(ratio, 0.001);
    if (this.surface) this.surface.position.y = y;
    if (this.floatObj) this.floatObj.position.y = y;
    if (this.cursor) this.cursor.position.y = y;

    if (this.alarmActive && this.beacon) {
      // 60 RPM = 每秒转 1 圈 = 2π rad/s
      this.beacon.rotation.y = wrapAngle(this.beacon.rotation.y + Math.PI * 2 * dt);
    }
  }
}