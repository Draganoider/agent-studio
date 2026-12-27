/**
 * Lamp light without lamps. Real point lights cost time for every pixel on the screen, so all lamps
 * are drawn as soft spots into one small top-down picture of the hall, which the materials read.
 */
import * as THREE from 'three';
import { shared } from './materials.ts';

export interface Lamp {
  x: number;
  z: number;
  radius: number;
  color: THREE.Color;
  /** Brightness, may change at any time; call touch() afterwards. */
  power: number;
}

export class LightField {
  readonly lamps = new Set<Lamp>();
  private target: THREE.WebGLRenderTarget;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mesh!: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private material: THREE.ShaderMaterial;
  /** How many lamps the mesh can hold. It grows with the hall. */
  private space = 0;
  private half = 50;
  private dirty = true;

  constructor(size = 512) {
    this.target = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, depthBuffer: false });
    this.target.texture.minFilter = this.target.texture.magFilter = THREE.LinearFilter;
    shared.uField.value = this.target.texture;
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthTest: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vC;
        void main() { vUv = position.xy * 2.0; vC = instanceColor; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vC;
        void main() { float d = length(vUv); float a = max(0.0, 1.0 - d); a = a * a * (1.0 + 1.6 * a); gl_FragColor = vec4(vC * a, 1.0); }`,
    });
    this.grow(512);
  }

  private grow(space: number) {
    if (this.space) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.dispose();
    }
    this.space = space;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.material, space);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(space * 3), 3);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  /** The area the light map covers: a square around the middle of the hall. */
  setArea(half: number) {
    this.half = half;
    shared.uFieldArea.value.set(-half, -half, 1 / (2 * half), 1 / (2 * half));
    this.dirty = true;
  }

  add(lamp: Lamp): Lamp {
    this.lamps.add(lamp);
    this.dirty = true;
    return lamp;
  }

  remove(lamp: Lamp) {
    this.lamps.delete(lamp);
    this.dirty = true;
  }

  touch() {
    this.dirty = true;
  }

  render(renderer: THREE.WebGLRenderer) {
    if (!this.dirty) return;
    this.dirty = false;
    if (this.lamps.size > this.space) this.grow(Math.ceil(this.lamps.size * 1.5));
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    let i = 0;
    for (const l of this.lamps) {
      if (l.power <= 0.001) continue;
      m.makeScale(l.radius * 2, l.radius * 2, 1).setPosition(l.x, l.z, 0);
      this.mesh.setMatrixAt(i, m);
      this.mesh.setColorAt(i, c.copy(l.color).multiplyScalar(l.power));
      i++;
    }
    this.mesh.count = i;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
    this.camera.left = -this.half;
    this.camera.right = this.half;
    this.camera.bottom = -this.half;
    this.camera.top = this.half;
    this.camera.near = -1;
    this.camera.updateProjectionMatrix();
    const old = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(old);
    renderer.setClearAlpha(alpha);
  }
}
