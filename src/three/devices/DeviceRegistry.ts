import { lampOf } from "@/domain/rules";
import type { DeviceId } from "@/services/mqtt/type";
import type { DeviceState } from "@/stores/devices";
import type { SceneIndex } from "../assets/SceneIndex";
import type { TwinModule } from "../core/types";
import { LampController } from "./LampController";
import { TankDriver } from "./drivers/TankDriver";
import { ClimateDriver } from "./drivers/ClimateDriver";
import { IncubatorDriver } from "./drivers/IncubatorDriver";
import { FanDriver } from "./drivers/FanDriver";
import { HvCageDriver } from "./drivers/HvCageDriver";
import { TiltDriver } from "./drivers/TiltDriver";

export interface DeviceDriver {
  readonly deviceId: DeviceId;
  bind(index: SceneIndex): void;
  onState(state: Readonly<DeviceState>): void;
  update(dt: number): void;
  dispose?(): void;
}

export class DeviceRegistry implements TwinModule {
  private drivers = new Map<DeviceId, DeviceDriver>();
  private lamps = new LampController();
  private latestStates = new Map<DeviceId, Readonly<DeviceState>>();
  private bound = false;

  constructor() {
    // 以后每写完一个新 Driver，只需要在这里 register 一行
    this.register(new TankDriver());
    this.register(new ClimateDriver());
    this.register(new IncubatorDriver());
    this.register(new FanDriver())
    this.register(new HvCageDriver())
    this.register(new TiltDriver())
  }

  private register(driver: DeviceDriver): void {
    this.drivers.set(driver.deviceId, driver);
  }

  /** 模型加载完由 Engine 调用 */
  bind(index: SceneIndex): void {
    this.lamps.bind(index);
    for (const driver of this.drivers.values()) {
      driver.bind(index);
    }
    this.bound = true;

    // 关键：把模型加载期间缓存的最新状态立刻补发给所有灯和 Driver
    for (const state of this.latestStates.values()) {
      this.dispatch(state);
    }
  }

  /** 外部（Engine）推送设备实时状态的唯一入口 */
  applyState(state: Readonly<DeviceState>): void {
    this.latestStates.set(state.id, state);
    if (this.bound) {
      this.dispatch(state);
    }
  }

  private dispatch(state: Readonly<DeviceState>): void {
    // 1. 全厂 6 盏灯统一走 rules 的 lampOf，一阶段写完后面全白嫖
    const lampState = lampOf(state.id, state.level, state.online);
    this.lamps.setState(state.id, lampState);

    // 2. 分发给对应的设备 Driver（没写 Driver 的设备自动跳过）
    this.drivers.get(state.id)?.onState(state);
  }

  update(dt: number): void {
    if (!this.bound) return;
    this.lamps.update(dt);
    for (const driver of this.drivers.values()) {
      driver.update(dt);
    }
  }

  dispose(): void {
    for (const driver of this.drivers.values()) {
      driver.dispose?.();
    }
    this.latestStates.clear();
    this.bound = false;
    this.lamps.dispose();
  }
}