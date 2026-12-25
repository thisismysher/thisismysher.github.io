import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (selector, root = document) => root.querySelector(selector);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ----------------------------------------------------------------
   THREE.JS: общий декоративный фон — парящие стеклянные воксели.
   Реагирует на движение мыши и вертикальную прокрутку.
   ---------------------------------------------------------------- */
const ambientCanvas = $('#ambient-canvas');
const ambientScene = new THREE.Scene();
const ambientCamera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 120);
ambientCamera.position.set(0, 0, 27);
const ambientRenderer = new THREE.WebGLRenderer({ canvas: ambientCanvas, alpha: true, antialias: true });
ambientRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
ambientRenderer.setSize(window.innerWidth, window.innerHeight, false);
ambientRenderer.outputColorSpace = THREE.SRGBColorSpace;
const ambientGroup = new THREE.Group();
ambientScene.add(ambientGroup);
ambientScene.add(new THREE.AmbientLight(0x9deee3, 1.1));
const ambientLight = new THREE.PointLight(0x43e1d1, 18, 50);
ambientLight.position.set(-5, 7, 8);
ambientScene.add(ambientLight);

const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);
const crystalGeometry = new THREE.OctahedronGeometry(0.8, 0);
const ambientObjects = [];
const ambientMaterials = [
  new THREE.MeshPhysicalMaterial({ color: 0x5de9d6, roughness: .12, metalness: .22, transparent: true, opacity: .27, transmission: .42, thickness: .7, side: THREE.DoubleSide }),
  new THREE.MeshPhysicalMaterial({ color: 0x9af5e8, roughness: .2, metalness: .12, transparent: true, opacity: .2, transmission: .58, thickness: .5, side: THREE.DoubleSide }),
  new THREE.MeshStandardMaterial({ color: 0xe7bd70, emissive: 0x6d4818, emissiveIntensity: .7, metalness: .55, roughness: .28, transparent: true, opacity: .55 })
];
for (let i = 0; i < 48; i += 1) {
  const isCrystal = i % 5 === 0;
  const geometry = isCrystal ? crystalGeometry : cubeGeometry;
  const material = ambientMaterials[i % ambientMaterials.length];
  const mesh = new THREE.Mesh(geometry, material);
  const spread = 38;
  mesh.position.set((Math.random() - .5) * spread, (Math.random() - .5) * 25, (Math.random() - .5) * 17 - 4);
  const scale = .25 + Math.random() * 1.35;
  mesh.scale.setScalar(scale);
  mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  mesh.userData = { speed: .0015 + Math.random() * .004, drift: .15 + Math.random() * .45, phase: Math.random() * Math.PI * 2 };
  ambientGroup.add(mesh);
  ambientObjects.push(mesh);
  if (i % 3 === 0) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry), new THREE.LineBasicMaterial({ color: 0x7affeb, transparent: true, opacity: .18 }));
    edges.position.copy(mesh.position);
    edges.rotation.copy(mesh.rotation);
    edges.scale.copy(mesh.scale).multiplyScalar(1.012);
    ambientGroup.add(edges);
    mesh.userData.edge = edges;
  }
}

const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
let scrollProgress = 0;
window.addEventListener('pointermove', (event) => {
  pointer.targetX = (event.clientX / window.innerWidth - .5) * 2;
  pointer.targetY = (event.clientY / window.innerHeight - .5) * 2;
}, { passive: true });
window.addEventListener('scroll', () => {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  scrollProgress = window.scrollY / maxScroll;
}, { passive: true });

/* ----------------------------------------------------------------
   THREE.JS: остров Minecraft — отдельная сцена с OrbitControls.
   Это художественная демонстрационная модель, а не карта игрового мира.
   ---------------------------------------------------------------- */
const islandCanvas = $('#island-canvas');
const islandFrame = $('#islandFrame');
const islandScene = new THREE.Scene();
islandScene.background = null;
islandScene.fog = new THREE.Fog(0x0b2023, 12, 27);
const islandCamera = new THREE.PerspectiveCamera(37, 1, .1, 100);
islandCamera.position.set(9.2, 7.3, 10.4);
const islandRenderer = new THREE.WebGLRenderer({ canvas: islandCanvas, alpha: true, antialias: true });
islandRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
islandRenderer.outputColorSpace = THREE.SRGBColorSpace;
islandRenderer.toneMapping = THREE.ACESFilmicToneMapping;
islandRenderer.toneMappingExposure = 1.15;
islandRenderer.shadowMap.enabled = true;
islandRenderer.shadowMap.type = THREE.PCFSoftShadowMap;

const orbit = new OrbitControls(islandCamera, islandCanvas);
orbit.enableDamping = true;
orbit.dampingFactor = .055;
orbit.enablePan = false;
orbit.minDistance = 6.5;
orbit.maxDistance = 18;
orbit.minPolarAngle = .35;
orbit.maxPolarAngle = Math.PI * .48;
orbit.target.set(0, .25, 0);
orbit.autoRotate = !reducedMotion;
orbit.autoRotateSpeed = .55;

islandScene.add(new THREE.HemisphereLight(0xb9fff0, 0x332c22, 2.05));
const keyLight = new THREE.DirectionalLight(0xffedc9, 3.1);
keyLight.position.set(-7, 12, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -10;
keyLight.shadow.camera.right = 10;
keyLight.shadow.camera.top = 10;
keyLight.shadow.camera.bottom = -10;
keyLight.shadow.bias = -.00025;
islandScene.add(keyLight);
const cyanLight = new THREE.PointLight(0x45e8d2, 42, 18, 2);
cyanLight.position.set(4, 4, -3);
islandScene.add(cyanLight);

const islandGroup = new THREE.Group();
islandScene.add(islandGroup);
const mat = (color, roughness = .86, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const grassMat = mat(0x5eaa53);
const grassSideMat = mat(0x477f42);
const dirtMat = mat(0x805536);
const dirtDarkMat = mat(0x63402d);
const stoneMat = mat(0x697b7b);
const stoneDarkMat = mat(0x46585a);
const sandMat = mat(0xcbb77e);
const woodMat = mat(0x80542f);
const leafMat = mat(0x347b49, .95);
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x9bf9f0, roughness: .08, metalness: .05, transparent: true, opacity: .22, transmission: .68, thickness: .8, side: THREE.DoubleSide });
const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x1aaeb3, roughness: .12, metalness: .18, transparent: true, opacity: .83, transmission: .12, clearcoat: 1, clearcoatRoughness: .08 });
const goldMat = new THREE.MeshStandardMaterial({ color: 0xf6c66e, emissive: 0xf39b32, emissiveIntensity: 1.2, metalness: .35, roughness: .22 });
const crystalMat = new THREE.MeshPhysicalMaterial({ color: 0x72fff0, emissive: 0x0b9c9b, emissiveIntensity: .72, metalness: .25, roughness: .12, transparent: true, opacity: .88, transmission: .25 });

function addBlock(x, y, z, material, sx = 1, sy = 1, sz = 1, castShadow = true) {
  const block = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  block.position.set(x, y, z);
  block.castShadow = castShadow;
  block.receiveShadow = true;
  islandGroup.add(block);
  return block;
}

// Остров с уступами: форма собрана из кубических блоков.
const topTiles = [
  [-3,-2],[-2,-2],[-1,-2],[0,-2],[1,-2],[2,-2],
  [-3,-1],[-2,-1],[-1,-1],[0,-1],[1,-1],[2,-1],[3,-1],
  [-3,0],[-2,0],[-1,0],[0,0],[1,0],[2,0],[3,0],
  [-3,1],[-2,1],[-1,1],[0,1],[1,1],[2,1],[3,1],
  [-2,2],[-1,2],[0,2],[1,2],[2,2]
];
const hasTile = new Set(topTiles.map(([x,z]) => `${x},${z}`));
topTiles.forEach(([x,z]) => {
  addBlock(x, -.12, z, [grassSideMat, grassSideMat, grassMat, grassSideMat, grassSideMat, grassSideMat], 1, .24, 1);
  addBlock(x, -.68, z, dirtMat, 1, .88, 1);
  if ((x + z) % 4 === 0) addBlock(x, -1.2, z, stoneMat, 1, .18, 1);
});
// Нижние каменные выступы формируют плавающий остров.
const underside = [[-2,-2],[-1,-2],[0,-2],[1,-2],[-2,-1],[-1,-1],[0,-1],[1,-1],[2,-1],[-2,0],[-1,0],[0,0],[1,0],[2,0],[-1,1],[0,1],[1,1],[0,2]];
underside.forEach(([x,z], index) => {
  addBlock(x * .92, -1.35 - (index % 3) * .28, z * .92, index % 2 ? stoneMat : stoneDarkMat, .92, .48, .92);
});
// Маленький водоём на переднем правом краю.
addBlock(1.95, .015, 1.55, sandMat, 1.45, .05, 1.25, false);
const water = new THREE.Mesh(new THREE.BoxGeometry(1.26, .12, 1.05), waterMat);
water.position.set(1.95, .1, 1.55);
water.receiveShadow = true;
islandGroup.add(water);
// Кромка стеклянного павильона.
[[-1.75,.65,-1.25, .12,1.3,.12],[-.35,.65,-1.25,.12,1.3,.12],[-1.75,.65,.15,.12,1.3,.12],[-.35,.65,.15,.12,1.3,.12],[-1.05,1.31,-.55,1.5,.1,1.5]].forEach(args => addBlock(args[0],args[1],args[2],glassMat,args[3],args[4],args[5],false));
// Тонкие металлические стойки для ощущения стеклянной конструкции.
const frameMat = new THREE.MeshStandardMaterial({ color: 0x9beee4, metalness: .75, roughness: .25 });
[[-1.75,.65,-1.25],[-.35,.65,-1.25],[-1.75,.65,.15],[-.35,.65,.15]].forEach(([x,y,z]) => addBlock(x,y,z,frameMat,.055,1.34,.055));
// Дерево и небольшой сад.
addBlock(-2.2,.55,.75,woodMat,.28,1.35,.28);
[[-2.2,1.35,.75],[-2.65,1.18,.75],[-1.8,1.18,.75],[-2.2,1.18,.3],[-2.2,1.18,1.2],[-2.2,1.75,.75]].forEach(([x,y,z]) => addBlock(x,y,z,leafMat,.78,.72,.78));
addBlock(-2.9,.05,-1.65,leafMat,.35,.28,.35);
addBlock(-2.5,.05,-1.75,leafMat,.25,.2,.25);
// Фонарь на столбе с тёплым источником света.
addBlock(1.3,.45,-1.6,woodMat,.16,.9,.16);
addBlock(1.3,.98,-1.6,goldMat,.45,.34,.45);
const lanternLight = new THREE.PointLight(0xffbd62, 8, 5, 2);
lanternLight.position.set(1.3, 1.3, -1.6);
islandGroup.add(lanternLight);
// Светящийся кристалл из нескольких гранёных частей.
const crystalGroup = new THREE.Group();
const crystalGeo = new THREE.OctahedronGeometry(.55, 0);
const crystalMain = new THREE.Mesh(crystalGeo, crystalMat);
crystalMain.scale.set(.72, 1.45, .72);
crystalMain.position.y = .8;
crystalMain.castShadow = true;
crystalGroup.add(crystalMain);
const crystalSmall = new THREE.Mesh(new THREE.OctahedronGeometry(.27, 0), crystalMat);
crystalSmall.position.set(.38, .48, .05);
crystalSmall.rotation.z = .35;
crystalGroup.add(crystalSmall);
crystalGroup.position.set(.6, .05, -.15);
islandGroup.add(crystalGroup);
const crystalGlow = new THREE.PointLight(0x4effe6, 7, 4, 2);
crystalGlow.position.set(.6, 1.15, -.15);
islandGroup.add(crystalGlow);

// Камешки, травинки и декоративные блоки по краям.
const pebbleMat = mat(0x718782, .94);
[[2.55,.14,-.85,.25,.22,.25],[2.65,.14,-.5,.18,.16,.18],[-.1,.14,2.25,.22,.18,.22],[-1.5,.14,2.35,.32,.2,.25]].forEach(args => addBlock(args[0],args[1],args[2],pebbleMat,args[3],args[4],args[5]));
// Подложка-ореол под островом.
const halo = new THREE.Mesh(new THREE.CircleGeometry(5.2, 64), new THREE.MeshBasicMaterial({ color: 0x31cbbb, transparent: true, opacity: .055, side: THREE.DoubleSide }));
halo.rotation.x = -Math.PI / 2;
halo.position.y = -2.35;
islandGroup.add(halo);

// Слабый вращающийся контур вокруг острова.
const ring = new THREE.Mesh(new THREE.TorusGeometry(4.55, .012, 8, 120), new THREE.MeshBasicMaterial({ color: 0x64e9d8, transparent: true, opacity: .22 }));
ring.rotation.x = Math.PI / 2.25;
ring.position.y = -1.6;
islandGroup.add(ring);

function resizeIsland() {
  const width = Math.max(1, islandFrame.clientWidth);
  const height = Math.max(1, islandFrame.clientHeight);
  islandCamera.aspect = width / height;
  islandCamera.updateProjectionMatrix();
  islandRenderer.setSize(width, height, false);
}
const islandResizeObserver = new ResizeObserver(resizeIsland);
islandResizeObserver.observe(islandFrame);
resizeIsland();

function resizeAmbient() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  ambientCamera.aspect = width / height;
  ambientCamera.updateProjectionMatrix();
  ambientRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
  ambientRenderer.setSize(width, height, false);
}
window.addEventListener('resize', resizeAmbient, { passive: true });

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();
  pointer.x += (pointer.targetX - pointer.x) * .035;
  pointer.y += (pointer.targetY - pointer.y) * .035;

  if (!reducedMotion) {
    ambientGroup.rotation.y = pointer.x * .085 + scrollProgress * .3;
    ambientGroup.rotation.x = -pointer.y * .04 + scrollProgress * .08;
    ambientGroup.position.y = -scrollProgress * 2.7;
    ambientObjects.forEach((mesh) => {
      mesh.rotation.x += mesh.userData.speed;
      mesh.rotation.y += mesh.userData.speed * .72;
      mesh.position.y += Math.sin(elapsed * .34 + mesh.userData.phase) * .0009 * mesh.userData.drift;
      if (mesh.userData.edge) {
        mesh.userData.edge.rotation.copy(mesh.rotation);
        mesh.userData.edge.position.copy(mesh.position);
      }
    });
  }
  ambientRenderer.render(ambientScene, ambientCamera);

  if (!reducedMotion) {
    crystalGroup.rotation.y = Math.sin(elapsed * .5) * .22;
    crystalMain.rotation.y += .004;
    water.position.y = .1 + Math.sin(elapsed * 1.5) * .018;
    ring.rotation.z += .0009;
    lanternLight.intensity = 7.3 + Math.sin(elapsed * 2.2) * .55;
  }
  orbit.update();
  islandRenderer.render(islandScene, islandCamera);
}
animate();

// Отключаем дорогостоящую анимацию, когда вкладка не видна.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    orbit.autoRotate = false;
  } else {
    orbit.autoRotate = !reducedMotion;
  }
});
