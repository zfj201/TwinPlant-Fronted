import * as THREE from "three";

// 按name获取模型节点，避免代码到处查找，模型挂载就注册上
export class SceneIndex {
  private nodes = new Map<string, THREE.Object3D>();
  private lamps = new Map<string, THREE.Mesh>();

  constructor(root: THREE.Object3D) {
    root.traverse((obj) => {
      if (obj.name) {
        this.nodes.set(obj.name, obj);
      }
      // GLB 中每个 LAMP_* 都带 userData.lampOf，例如 "tank-01"
      if (typeof obj.userData.lampOf === "string" && obj instanceof THREE.Mesh) {
        this.lamps.set(obj.userData.lampOf, obj);
      }
    });
  }

  get(name: string): THREE.Object3D | undefined {
    return this.nodes.get(name);
  }

  /** 必需节点查找：缺失时警告，不抛异常中断整个场景 */
  require(name: string): THREE.Object3D | null {
    const node = this.nodes.get(name);
    if (!node) console.warn(`[SceneIndex] 缺少节点: ${name}`);
    return node ?? null;
  }

  getLamps(): ReadonlyMap<string, THREE.Mesh> {
    return this.lamps;
  }
}