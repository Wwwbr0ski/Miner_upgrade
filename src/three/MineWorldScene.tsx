import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LAYER_MAP, ORE_MAP, PET_MAP } from '../game/mineData';
import {
  ActiveBoss,
  BackpackId,
  GraphicsQuality,
  LayerId,
  MineBlock,
  OwnedPet,
  PickaxeId,
  StandType,
} from '../game/types';
import { GRID_SIZE } from '../game/useMineState';
import {
  buildBackpackMesh,
  buildBossModel,
  buildLayerEnvironment,
  buildMineBlockModel,
  buildMinerModel,
  buildMinePetModel,
  buildPickaxeMesh,
  createSkyTexture,
  createWorldVisualCache,
  STAND_LOCATIONS,
  WorldVisualCache,
} from './mineModels';

interface MineWorldSceneProps {
  layerId: LayerId;
  pickaxeId: PickaxeId;
  backpackId: BackpackId;
  blocks: MineBlock[];
  activeBoss: ActiveBoss | null;
  equippedPets: OwnedPet[];
  swingTrigger: number;
  hitBlockUid: string | null;
  meteorActive: boolean;
  graphicsQuality: GraphicsQuality;
  sprintActive: boolean;
  jumpTrigger: number;
  selectedBlockUid: string | null;
  resetCameraTrigger: number;
  onBlockInteract: (blockUid: string, clientX: number, clientY: number) => void;
  onBossInteract: (clientX: number, clientY: number) => void;
  onStandInteract: (stand: StandType) => void;
  onSelectTargetBlock: (blockUid: string | null) => void;
  moveVectorRef: React.MutableRefObject<{ x: number; z: number }>;
}

const _vec3 = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _prevMinerPos = new THREE.Vector3();
const _camDelta = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _mouse = new THREE.Vector2();

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function disposeObj(obj: THREE.Object3D) {
  if (obj.userData.usesSharedCache) {
    return;
  }
  obj.traverse((c) => {
    if (c.userData.usesSharedCache) return;
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (m.material) {
      if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
      else m.material.dispose();
    }
  });
}

export function getBlockWorldPos(row: number, col: number): [number, number] {
  const spacing = 1.75;
  const center = (GRID_SIZE - 1) / 2;
  const x = (col - center) * spacing;
  const z = (row - center) * spacing;
  return [x, z];
}

export function MineWorldScene({
  layerId,
  pickaxeId,
  backpackId,
  blocks,
  activeBoss,
  equippedPets,
  swingTrigger,
  hitBlockUid,
  meteorActive,
  graphicsQuality,
  sprintActive,
  jumpTrigger,
  selectedBlockUid,
  resetCameraTrigger,
  onBlockInteract,
  onBossInteract,
  onStandInteract,
  onSelectTargetBlock,
  moveVectorRef,
}: MineWorldSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const cbRef = useRef({
    onBlockInteract,
    onBossInteract,
    onStandInteract,
    onSelectTargetBlock,
  });
  cbRef.current = {
    onBlockInteract,
    onBossInteract,
    onStandInteract,
    onSelectTargetBlock,
  };

  const stateRef = useRef({
    layerId,
    pickaxeId,
    backpackId,
    blocks,
    activeBoss,
    selectedBlockUid,
    meteorActive,
    graphicsQuality,
    sprintActive,
    swingAnim: 0,
    bossHitAnim: 0,
    minerVelY: 0,
    minerGrounded: true,
    walkDestination: null as THREE.Vector3 | null,
    pendingAction: null as
      | { type: 'block'; uid: string; x: number; y: number }
      | { type: 'boss'; x: number; y: number }
      | { type: 'stand'; standType: StandType }
      | null,
    sellCooldown: 0,
    activeStandPad: null as StandType | null,
  });
  stateRef.current.layerId = layerId;
  stateRef.current.blocks = blocks;
  stateRef.current.activeBoss = activeBoss;
  stateRef.current.selectedBlockUid = selectedBlockUid;
  stateRef.current.meteorActive = meteorActive;
  stateRef.current.graphicsQuality = graphicsQuality;
  stateRef.current.sprintActive = sprintActive;

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer;
    isSoftwareGl: boolean;
    scene: THREE.Scene;
    envRoot: THREE.Group;
    blocksRoot: THREE.Group;
    bossRoot: THREE.Group;
    petsRoot: THREE.Group;
    pickaxeHolder: THREE.Group;
    backpackHolder: THREE.Group;
    keyLight: THREE.DirectionalLight;
    worldCache: WorldVisualCache | null;
    spawnBreakBurst: (x: number, y: number, z: number, colorHex: string) => void;
    pulseBlock: (uid: string) => void;
    triggerJump: () => void;
    resetCamera: () => void;
  } | null>(null);

  // Trigger pickaxe swing animation
  useEffect(() => {
    if (swingTrigger > 0) {
      stateRef.current.swingAnim = 1.0;
      if (hitBlockUid) {
        sceneRefs.current?.pulseBlock(hitBlockUid);
      } else if (stateRef.current.activeBoss) {
        stateRef.current.bossHitAnim = 1.0;
      }
    }
  }, [swingTrigger, hitBlockUid]);

  // Trigger Jump from UI button
  useEffect(() => {
    if (jumpTrigger > 0) {
      sceneRefs.current?.triggerJump();
    }
  }, [jumpTrigger]);

  // Trigger Camera Reset from UI button
  useEffect(() => {
    if (resetCameraTrigger > 0) {
      sceneRefs.current?.resetCamera();
    }
  }, [resetCameraTrigger]);

  // Initialize Three.js WebGL once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      220,
    );
    camera.position.set(0, 10.5, 16.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.rotateSpeed = 0.78;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_ROTATE,
    };
    controls.minDistance = 7;
    controls.maxDistance = 28;
    controls.minPolarAngle = 0.32;
    controls.maxPolarAngle = Math.PI / 2 - 0.1;
    controls.target.set(0, 0.9, 6.4);
    controls.update();

    // Lighting
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85);
    keyLight.position.set(11, 18, 12);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    const d = 16;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rim = new THREE.DirectionalLight(0x38bdf8, 0.72);
    rim.position.set(-12, 9, -12);
    scene.add(rim);

    const envRoot = new THREE.Group();
    const blocksRoot = new THREE.Group();
    const bossRoot = new THREE.Group();
    const petsRoot = new THREE.Group();
    scene.add(envRoot, blocksRoot, bossRoot, petsRoot);

    // Miner Character & Ground Shadow
    const miner = buildMinerModel(stateRef.current.pickaxeId, stateRef.current.backpackId);
    miner.group.position.set(0, 0, 6.8);
    miner.group.rotation.y = Math.PI;
    scene.add(miner.group);

    const shadowGeo = new THREE.CircleGeometry(0.48, 16);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const minerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    minerShadow.rotation.x = -Math.PI / 2;
    minerShadow.position.set(0, 0.03, 6.8);
    scene.add(minerShadow);

    // 3D Target Highlight Ring under targeted block
    const targetRingGeo = new THREE.RingGeometry(0.78, 0.98, 24);
    const targetRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const targetRing = new THREE.Mesh(targetRingGeo, targetRingMat);
    targetRing.rotation.x = -Math.PI / 2;
    targetRing.visible = false;
    scene.add(targetRing);

    // Debris / Gem Burst Particle Pool
    const poolCount = 48;
    const shardGeo = new THREE.OctahedronGeometry(0.16, 0);
    const shards: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];
    for (let i = 0; i < poolCount; i++) {
      const m = new THREE.Mesh(
        shardGeo,
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xfacc15,
          emissiveIntensity: 0.55,
          roughness: 0.25,
        }),
      );
      m.visible = false;
      scene.add(m);
      shards.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }
    let shardCursor = 0;

    function spawnBreakBurst(x: number, y: number, z: number, colorHex: string) {
      const count =
        stateRef.current.graphicsQuality === 'low'
          ? 2
          : stateRef.current.graphicsQuality === 'medium'
            ? 5
            : 8;
      for (let i = 0; i < count; i++) {
        const p = shards[shardCursor];
        shardCursor = (shardCursor + 1) % poolCount;
        (p.mesh.material as THREE.MeshStandardMaterial).color.set(colorHex);
        (p.mesh.material as THREE.MeshStandardMaterial).emissive.set(colorHex);
        p.mesh.position.set(x, y + 0.5, z);
        const a = Math.random() * Math.PI * 2;
        const spd = 2.2 + Math.random() * 2.8;
        p.vel.set(Math.cos(a) * spd, 4.0 + Math.random() * 2.8, Math.sin(a) * spd);
        p.life = 1.0;
        p.mesh.visible = true;
        p.mesh.scale.setScalar(1);
      }
    }

    // Meteor Shower Pool
    const meteorGroup = new THREE.Group();
    scene.add(meteorGroup);
    const meteors: { mesh: THREE.Mesh; speed: number }[] = [];
    const mGeo = new THREE.OctahedronGeometry(0.35, 0);
    const mMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xef4444,
      emissiveIntensity: 1.5,
    });
    for (let i = 0; i < 7; i++) {
      const m = new THREE.Mesh(mGeo, mMat);
      m.position.set((i - 3) * 2.4, 11 + i * 2.5, (i % 3 - 1) * 2.4);
      m.visible = false;
      meteorGroup.add(m);
      meteors.push({ mesh: m, speed: 7.5 + (i % 3) * 2.5 });
    }

    const blockHitScales = new Map<string, number>();
    function pulseBlock(uid: string) {
      blockHitScales.set(uid, 1.0);
    }

    function triggerJump() {
      if (stateRef.current.minerGrounded) {
        stateRef.current.minerVelY = 10.8;
        stateRef.current.minerGrounded = false;
      }
    }

    function resetCamera() {
      camera.position.set(
        miner.group.position.x,
        10.5,
        miner.group.position.z + 10.2,
      );
      controls.target.set(miner.group.position.x, 0.9, miner.group.position.z);
      controls.update();
    }

    sceneRefs.current = {
      renderer,
      isSoftwareGl,
      scene,
      envRoot,
      blocksRoot,
      bossRoot,
      petsRoot,
      pickaxeHolder: miner.pickaxeHolder,
      backpackHolder: miner.backpackHolder,
      keyLight,
      worldCache: null,
      spawnBreakBurst,
      pulseBlock,
      triggerJump,
      resetCamera,
    };

    // Raycast click to mine or walk
    const raycaster = new THREE.Raycaster();
    let downPos = { x: 0, y: 0 };
    const onDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 9) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(_mouse, camera);

      const hits = raycaster.intersectObjects([blocksRoot, bossRoot, envRoot], true);
      if (hits.length === 0) return;

      let obj: THREE.Object3D | null = hits[0].object;
      while (obj) {
        if (obj.userData.interactType === 'block') {
          const uid = obj.userData.blockUid as string;
          const pos = obj.position;
          const dist = Math.hypot(
            miner.group.position.x - pos.x,
            miner.group.position.z - pos.z,
          );
          cbRef.current.onSelectTargetBlock(uid);
          if (dist <= 3.9) {
            miner.group.rotation.y = Math.atan2(
              pos.x - miner.group.position.x,
              pos.z - miner.group.position.z,
            );
            cbRef.current.onBlockInteract(uid, e.clientX, e.clientY);
          } else {
            stateRef.current.walkDestination = pos.clone();
            stateRef.current.pendingAction = {
              type: 'block',
              uid,
              x: e.clientX,
              y: e.clientY,
            };
          }
          return;
        }
        if (obj.userData.interactType === 'boss') {
          const bossPos = new THREE.Vector3(0, 0, -6.8);
          if (miner.group.position.distanceTo(bossPos) <= 5.0) {
            miner.group.rotation.y = Math.atan2(
              bossPos.x - miner.group.position.x,
              bossPos.z - miner.group.position.z,
            );
            cbRef.current.onBossInteract(e.clientX, e.clientY);
          } else {
            stateRef.current.walkDestination = bossPos;
            stateRef.current.pendingAction = {
              type: 'boss',
              x: e.clientX,
              y: e.clientY,
            };
          }
          return;
        }
        const iType = obj.userData.interactType as string | undefined;
        if (
          iType === 'sell_pad' ||
          iType === 'pickaxe_stand' ||
          iType === 'backpack_stand' ||
          iType === 'upgrade_stand' ||
          iType === 'world_portal'
        ) {
          const standLoc = STAND_LOCATIONS.find((s) => s.type === iType);
          if (standLoc) {
            const dist = Math.hypot(
              miner.group.position.x - standLoc.x,
              miner.group.position.z - standLoc.z,
            );
            if (dist <= 3.8) {
              miner.group.rotation.y = Math.atan2(
                standLoc.x - miner.group.position.x,
                standLoc.z - miner.group.position.z,
              );
              cbRef.current.onStandInteract(standLoc.type);
            } else {
              stateRef.current.walkDestination = new THREE.Vector3(standLoc.x, 0, standLoc.z);
              stateRef.current.pendingAction = { type: 'stand', standType: standLoc.type };
            }
          }
          return;
        }
        if (obj.userData.isWalkableFloor) {
          const pt = hits[0].point;
          const clampedX = THREE.MathUtils.clamp(pt.x, -13.2, 13.2);
          const clampedZ = THREE.MathUtils.clamp(pt.z, -11.2, 13.2);
          stateRef.current.walkDestination = new THREE.Vector3(clampedX, 0, clampedZ);
          stateRef.current.pendingAction = null;
          return;
        }
        obj = obj.parent;
      }
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Keyboard WASD + Shift Sprint + Space Jump
    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.code] = true;
      const activeTag = document.activeElement?.tagName;
      if (e.code === 'Space' && activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
        e.preventDefault();
        triggerJump();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      _prevMinerPos.copy(miner.group.position);

      // Camera-Relative Miner Movement (WASD + Virtual Analog Joystick + Tap-to-walk)
      const joyX = moveVectorRef.current.x;
      const joyZ = moveVectorRef.current.z;
      let inputRight = joyX;
      let inputForward = -joyZ;
      if (keys['KeyW'] || keys['ArrowUp']) inputForward += 1;
      if (keys['KeyS'] || keys['ArrowDown']) inputForward -= 1;
      if (keys['KeyA'] || keys['ArrowLeft']) inputRight -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) inputRight += 1;

      const joyMag = Math.hypot(joyX, joyZ);
      const isSprinting =
        stateRef.current.sprintActive ||
        keys['ShiftLeft'] ||
        keys['ShiftRight'] ||
        joyMag > 0.88;

      const isManualMove = Math.abs(inputRight) > 0.05 || Math.abs(inputForward) > 0.05;
      if (isManualMove) {
        stateRef.current.walkDestination = null;
        stateRef.current.pendingAction = null;
        camera.getWorldDirection(_camForward);
        _camForward.y = 0;
        if (_camForward.lengthSq() < 0.0001) _camForward.set(0, 0, -1);
        _camForward.normalize();
        _camRight.crossVectors(_camForward, _up).normalize();

        _vec3
          .set(0, 0, 0)
          .addScaledVector(_camForward, inputForward)
          .addScaledVector(_camRight, inputRight);
        const mag = Math.min(1, Math.hypot(inputRight, inputForward));
        if (_vec3.lengthSq() > 0.0001) {
          _vec3.normalize().multiplyScalar(mag);
        }
      } else if (stateRef.current.walkDestination) {
        _vec3.copy(stateRef.current.walkDestination).sub(miner.group.position);
        _vec3.y = 0;
        const dist = _vec3.length();
        const stopDist =
          stateRef.current.pendingAction?.type === 'boss'
            ? 4.0
            : stateRef.current.pendingAction?.type === 'stand'
              ? 1.5
              : stateRef.current.pendingAction?.type === 'block'
                ? 2.3
                : 0.35;
        if (dist <= stopDist) {
          const act = stateRef.current.pendingAction;
          stateRef.current.walkDestination = null;
          stateRef.current.pendingAction = null;
          _vec3.set(0, 0, 0);
          if (act?.type === 'block') {
            cbRef.current.onBlockInteract(act.uid, act.x, act.y);
          } else if (act?.type === 'boss') {
            cbRef.current.onBossInteract(act.x, act.y);
          } else if (act?.type === 'stand') {
            cbRef.current.onStandInteract(act.standType);
          }
        } else {
          _vec3.normalize();
        }
      } else {
        _vec3.set(0, 0, 0);
      }

      const moving = _vec3.lengthSq() > 0.005;
      if (moving) {
        const moveSpeed = isSprinting ? 10.8 : 6.6;
        miner.group.position.addScaledVector(_vec3, moveSpeed * dt);
        miner.group.position.x = THREE.MathUtils.clamp(miner.group.position.x, -13.5, 13.5);
        miner.group.position.z = THREE.MathUtils.clamp(miner.group.position.z, -11.5, 13.5);
        const desiredYaw = Math.atan2(_vec3.x, _vec3.z);
        miner.group.rotation.y = dampAngle(miner.group.rotation.y, desiredYaw, 14, dt);
        const legFreq = isSprinting ? 18 : 12;
        const swingAmp = isSprinting ? 0.78 : 0.56;
        const stride = Math.sin(elapsed * legFreq) * swingAmp;
        miner.leftLeg.rotation.x = stride;
        miner.rightLeg.rotation.x = -stride;
        miner.leftArm.rotation.x = -stride * 0.75;
        if (stateRef.current.swingAnim <= 0) {
          miner.rightArm.rotation.x = THREE.MathUtils.damp(miner.rightArm.rotation.x, stride * 0.55, 12, dt);
        }
        miner.torsoGroup.position.y = 0.62 + Math.abs(Math.sin(elapsed * legFreq)) * 0.04;
        miner.torsoGroup.rotation.x = THREE.MathUtils.damp(
          miner.torsoGroup.rotation.x,
          isSprinting ? -0.18 : -0.07,
          10,
          dt,
        );
      } else {
        miner.leftLeg.rotation.x = THREE.MathUtils.damp(miner.leftLeg.rotation.x, 0, 12, dt);
        miner.rightLeg.rotation.x = THREE.MathUtils.damp(miner.rightLeg.rotation.x, 0, 12, dt);
        miner.leftArm.rotation.x = THREE.MathUtils.damp(miner.leftArm.rotation.x, 0, 10, dt);
        // Subtle idle breathing
        miner.torsoGroup.position.y = 0.62 + Math.sin(elapsed * 2.4) * 0.015;
        miner.headGroup.rotation.y = Math.sin(elapsed * 0.9) * 0.08;
      }

      // Vertical Jump & Gravity Physics
      const groundY = 0;
      if (!stateRef.current.minerGrounded || miner.group.position.y > groundY) {
        stateRef.current.minerVelY -= 24 * dt;
        miner.group.position.y += stateRef.current.minerVelY * dt;
        if (miner.group.position.y <= groundY) {
          miner.group.position.y = groundY;
          stateRef.current.minerVelY = 0;
          stateRef.current.minerGrounded = true;
        } else {
          miner.leftLeg.rotation.x = 0.42;
          miner.rightLeg.rotation.x = -0.32;
          miner.leftArm.rotation.x = 0.55;
        }
      }

      // Ground shadow tracks X/Z and shrinks softly while jumping
      minerShadow.position.set(miner.group.position.x, 0.03, miner.group.position.z);
      const shadowScale = Math.max(0.45, 1 - miner.group.position.y * 0.16);
      minerShadow.scale.setScalar(shadowScale);

      // Smooth Camera Follow tracking miner horizontally (preserves visible jump height!)
      _camDelta.copy(miner.group.position).sub(_prevMinerPos);
      _camDelta.y = 0;
      camera.position.add(_camDelta);
      _targetPos.set(
        miner.group.position.x,
        0.9 + miner.group.position.y * 0.25,
        miner.group.position.z,
      );
      controls.target.lerp(_targetPos, Math.min(1, dt * 8));
      controls.update();

      // Check 4 Interactive Stand Pads (Sell Ores, Pickaxes, Backpacks, Upgrades)
      stateRef.current.sellCooldown = Math.max(0, stateRef.current.sellCooldown - dt);
      for (const stand of STAND_LOCATIONS) {
        const dStand = Math.hypot(
          miner.group.position.x - stand.x,
          miner.group.position.z - stand.z,
        );
        if (stand.type === 'sell_pad') {
          if (dStand < 1.75 && stateRef.current.sellCooldown <= 0) {
            stateRef.current.sellCooldown = 1.5;
            cbRef.current.onStandInteract('sell_pad');
          }
        } else {
          if (dStand < 1.75 && stateRef.current.activeStandPad !== stand.type) {
            stateRef.current.activeStandPad = stand.type;
            cbRef.current.onStandInteract(stand.type);
          } else if (stateRef.current.activeStandPad === stand.type && dStand > 2.35) {
            stateRef.current.activeStandPad = null;
          }
        }
      }

      // Auto-select nearest block when walking OR if current target no longer exists
      let closestUid: string | null = null;
      let minDist = 4.5;
      let targetObj: THREE.Object3D | null = null;
      for (const child of blocksRoot.children) {
        if (child.userData.blockUid === stateRef.current.selectedBlockUid) {
          targetObj = child;
        }
        const dBlock = Math.hypot(
          miner.group.position.x - child.position.x,
          miner.group.position.z - child.position.z,
        );
        if (dBlock < minDist) {
          minDist = dBlock;
          closestUid = child.userData.blockUid as string;
        }
      }
      if (closestUid && (isManualMove || !targetObj)) {
        cbRef.current.onSelectTargetBlock(closestUid);
      }

      if (targetObj && !stateRef.current.activeBoss) {
        targetRing.visible = true;
        targetRing.position.set(
          targetObj.position.x,
          targetObj.position.y + 0.06,
          targetObj.position.z,
        );
        targetRing.scale.setScalar(1 + Math.sin(elapsed * 5.2) * 0.06);
      } else {
        targetRing.visible = false;
      }

      // Pickaxe swing animation with torso twist & follow-through
      if (stateRef.current.swingAnim > 0) {
        stateRef.current.swingAnim = Math.max(0, stateRef.current.swingAnim - dt * 5.6);
        const s = Math.sin(stateRef.current.swingAnim * Math.PI);
        miner.rightArm.rotation.x = -s * 1.65;
        miner.torsoGroup.rotation.y = s * 0.22;
        miner.torsoGroup.rotation.x = -s * 0.22;
      } else {
        if (!moving) {
          miner.rightArm.rotation.x = THREE.MathUtils.damp(miner.rightArm.rotation.x, 0, 14, dt);
          miner.torsoGroup.rotation.x = THREE.MathUtils.damp(miner.torsoGroup.rotation.x, 0, 12, dt);
        }
        miner.torsoGroup.rotation.y = THREE.MathUtils.damp(miner.torsoGroup.rotation.y, 0, 12, dt);
      }

      // Block hit wobble
      for (const child of blocksRoot.children) {
        const uid = child.userData.blockUid as string;
        const pulse = blockHitScales.get(uid) || 0;
        if (pulse > 0) {
          const next = Math.max(0, pulse - dt * 6);
          blockHitScales.set(uid, next);
          const sc = 1 - Math.sin(next * Math.PI) * 0.14;
          child.scale.set(sc, 1 / sc, sc);
        }
      }

      // Animate cavern water/lava pools, stand showcase props & World Portal vortex
      for (const envChild of envRoot.children) {
        const pools = envChild.userData.animatedPools as THREE.Mesh[] | undefined;
        if (pools) {
          for (let i = 0; i < pools.length; i++) {
            pools[i].position.y = 0.03 + Math.sin(elapsed * 2.2 + i) * 0.025;
          }
        }
        const spinners = envChild.userData.standSpinners as THREE.Group[] | undefined;
        if (spinners) {
          for (let i = 0; i < spinners.length; i++) {
            spinners[i].rotation.y = elapsed * 1.1 + i * 0.8;
          }
        }
        const portalSpinners = envChild.userData.portalSpinners as THREE.Object3D[] | undefined;
        if (portalSpinners && portalSpinners.length >= 3) {
          portalSpinners[0].rotation.z = elapsed * 1.25;
          portalSpinners[1].rotation.z = -elapsed * 1.9;
          portalSpinners[2].rotation.y = elapsed * 1.6;
        }
      }

      // Boss animation & hit flash
      if (bossRoot.children.length > 0) {
        const boss = bossRoot.children[0];
        stateRef.current.bossHitAnim = Math.max(0, stateRef.current.bossHitAnim - dt * 5);
        const wobble = Math.sin(stateRef.current.bossHitAnim * Math.PI) * 0.12;
        boss.position.y = Math.sin(elapsed * 2.5) * 0.12;
        boss.scale.setScalar(1 - wobble);
      }

      // Orbiting 3D Pets around the Miner
      const petCount = petsRoot.children.length;
      for (let i = 0; i < petCount; i++) {
        const pet = petsRoot.children[i];
        const angle = elapsed * 1.45 + (i * Math.PI * 2) / Math.max(1, petCount);
        const px = miner.group.position.x + Math.cos(angle) * 1.75;
        const pz = miner.group.position.z + Math.sin(angle) * 1.75;
        pet.position.x = THREE.MathUtils.damp(pet.position.x, px, 7, dt);
        pet.position.z = THREE.MathUtils.damp(pet.position.z, pz, 7, dt);
        pet.position.y =
          miner.group.position.y + 0.25 + Math.abs(Math.sin(elapsed * 4 + i)) * 0.35;
        pet.lookAt(miner.group.position.x, pet.position.y, miner.group.position.z);
      }

      // Meteor shower animation
      for (let i = 0; i < meteors.length; i++) {
        const m = meteors[i];
        if (stateRef.current.meteorActive) {
          m.mesh.visible = true;
          m.mesh.position.y -= m.speed * dt;
          m.mesh.rotation.x += dt * 4;
          m.mesh.rotation.y += dt * 5;
          if (m.mesh.position.y < 0.2) {
            spawnBreakBurst(m.mesh.position.x, 0.2, m.mesh.position.z, '#f97316');
            m.mesh.position.y = 12 + Math.random() * 5;
            m.mesh.position.x = (Math.random() - 0.5) * 10;
            m.mesh.position.z = (Math.random() - 0.5) * 10;
          }
        } else {
          m.mesh.visible = false;
        }
      }

      // Debris particles
      for (let i = 0; i < shards.length; i++) {
        const p = shards[i];
        if (p.life > 0) {
          p.life -= dt * 1.65;
          p.vel.y -= dt * 12;
          p.mesh.position.addScaledVector(p.vel, dt);
          p.mesh.rotation.y += dt * 7;
          if (p.life <= 0) p.mesh.visible = false;
          else p.mesh.scale.setScalar(Math.max(0.05, p.life));
        }
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      disposeObj(envRoot);
      disposeObj(bossRoot);
      disposeObj(petsRoot);
      disposeObj(miner.group);
      sceneRefs.current?.worldCache?.dispose();
      shardGeo.dispose();
      shadowGeo.dispose();
      shadowMat.dispose();
      targetRingGeo.dispose();
      targetRingMat.dispose();
      mGeo.dispose();
      mMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [moveVectorRef]);

  // Apply Graphics Quality setting dynamically
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    if (refs.isSoftwareGl) {
      refs.renderer.setPixelRatio(1);
      refs.renderer.shadowMap.enabled = false;
      refs.keyLight.castShadow = false;
      return;
    }
    const dpr =
      graphicsQuality === 'low'
        ? 1
        : graphicsQuality === 'medium'
          ? Math.min(window.devicePixelRatio, 1.4)
          : Math.min(window.devicePixelRatio, 2);
    refs.renderer.setPixelRatio(dpr);
    const shadowsOn = graphicsQuality !== 'low';
    refs.renderer.shadowMap.enabled = shadowsOn;
    refs.keyLight.castShadow = shadowsOn;
  }, [graphicsQuality]);

  // Update 3D Pickaxe when equippedPickaxe changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    while (refs.pickaxeHolder.children.length > 0) {
      const c = refs.pickaxeHolder.children[0];
      refs.pickaxeHolder.remove(c);
      disposeObj(c);
    }
    refs.pickaxeHolder.add(buildPickaxeMesh(pickaxeId));
  }, [pickaxeId]);

  // Update 3D Backpack when equippedBackpack changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    while (refs.backpackHolder.children.length > 0) {
      const c = refs.backpackHolder.children[0];
      refs.backpackHolder.remove(c);
      disposeObj(c);
    }
    refs.backpackHolder.add(buildBackpackMesh(backpackId));
  }, [backpackId]);

  // Rebuild World Environment & Visual Cache when layerId or graphicsQuality changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const layer = LAYER_MAP[layerId] || Object.values(LAYER_MAP)[0];

    while (refs.envRoot.children.length > 0) {
      const c = refs.envRoot.children[0];
      refs.envRoot.remove(c);
      disposeObj(c);
    }
    while (refs.blocksRoot.children.length > 0) {
      refs.blocksRoot.remove(refs.blocksRoot.children[0]);
    }
    if (refs.scene.background instanceof THREE.Texture) {
      refs.scene.background.dispose();
    }
    refs.worldCache?.dispose();

    const cache = createWorldVisualCache(layer);
    refs.worldCache = cache;
    refs.scene.background = createSkyTexture(layer.skyTop, layer.skyBottom);
    refs.scene.fog = new THREE.FogExp2(layer.fogColor, 0.013);
    refs.envRoot.add(buildLayerEnvironment(layer, cache.stoneTex, graphicsQuality));

    // Re-populate blocks immediately with the new world's cached materials
    for (const blk of stateRef.current.blocks) {
      const model = buildMineBlockModel(blk, cache);
      const [bx, bz] = getBlockWorldPos(blk.row, blk.col);
      model.position.set(bx, -blk.depthStep * 0.55, bz);
      model.userData.interactType = 'block';
      model.userData.blockUid = blk.uid;
      model.userData.oreColor = blk.isChest
        ? '#facc15'
        : ORE_MAP[blk.oreId]?.color || '#cbd5e1';
      refs.blocksRoot.add(model);
    }
  }, [layerId, graphicsQuality]);

  // Sync Mine Blocks in the 3D Pit
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !refs.worldCache) return;

    const existingMap = new Map<string, THREE.Object3D>();
    for (const child of refs.blocksRoot.children) {
      existingMap.set(child.userData.blockUid as string, child);
    }

    const activeUids = new Set(blocks.map((b) => b.uid));

    // Remove broken blocks with shatter burst!
    existingMap.forEach((obj, uid) => {
      if (!activeUids.has(uid)) {
        const col = (obj.userData.oreColor as string) || '#facc15';
        refs.spawnBreakBurst(obj.position.x, obj.position.y, obj.position.z, col);
        refs.blocksRoot.remove(obj);
      }
    });

    // Add newly spawned blocks (positioned at their excavated depthStep!)
    for (const blk of blocks) {
      if (!existingMap.has(blk.uid)) {
        const model = buildMineBlockModel(blk, refs.worldCache);
        const [bx, bz] = getBlockWorldPos(blk.row, blk.col);
        model.position.set(bx, -blk.depthStep * 0.55, bz);
        model.userData.interactType = 'block';
        model.userData.blockUid = blk.uid;
        model.userData.oreColor = blk.isChest
          ? '#facc15'
          : ORE_MAP[blk.oreId]?.color || '#cbd5e1';
        refs.blocksRoot.add(model);
      }
    }
  }, [blocks]);

  // Sync Active Boss 3D Model
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    while (refs.bossRoot.children.length > 0) {
      const c = refs.bossRoot.children[0];
      refs.bossRoot.remove(c);
      disposeObj(c);
    }
    if (activeBoss) {
      const boss = buildBossModel(LAYER_MAP[activeBoss.layerId]);
      boss.position.set(0, 0, -6.8);
      boss.userData.interactType = 'boss';
      refs.bossRoot.add(boss);
    }
  }, [activeBoss?.name, activeBoss?.layerId]);

  // Sync Orbiting 3D Pets
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    while (refs.petsRoot.children.length > 0) {
      const c = refs.petsRoot.children[0];
      refs.petsRoot.remove(c);
      disposeObj(c);
    }
    equippedPets.slice(0, 3).forEach((p) => {
      const tpl = PET_MAP[p.templateId];
      if (!tpl) return;
      const model = buildMinePetModel(tpl, p.tier);
      refs.petsRoot.add(model);
    });
  }, [equippedPets]);

  return <div ref={containerRef} className="w-full h-full relative cursor-crosshair" />;
}
