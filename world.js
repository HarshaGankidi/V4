// ============================================================
// VOLERY — v4 world
// A dark surface viewed across at a low angle. Subtle currents
// underneath cause near-imperceptible ripples. A single distant
// light catches the surface at grazing angles in warm paper and
// muted gold. Camera glides forward on scroll. Cursor projects
// onto the surface as a gentle ripple.
// ============================================================
import React, { useRef, useMemo, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import htm from 'https://esm.sh/htm@3.1.1';

const html = htm.bind(React.createElement);

// ----------------------------------------------------------------
// Simplex 3D noise — Ashima Arts (public domain)
// ----------------------------------------------------------------
const SIMPLEX_GLSL = `
vec4 _permute(vec4 x){return mod(((x*34.0)+1.0)*x,289.0);}
vec4 _taylorInvSqrt(vec4 r){return 1.79284291400159 - 0.85373472095314 * r;}
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min( g.xyz, l.zxy );
  vec3 i2 = max( g.xyz, l.zxy );
  vec3 x1 = x0 - i1 + 1.0 * C.xxx;
  vec3 x2 = x0 - i2 + 2.0 * C.xxx;
  vec3 x3 = x0 - 1. + 3.0 * C.xxx;
  i = mod(i, 289.0);
  vec4 p = _permute( _permute( _permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0 ))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));
  float n_ = 1.0/7.0;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z *ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ *ns.x + ns.yyyy;
  vec4 y = y_ *ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4( x.xy, y.xy );
  vec4 b1 = vec4( x.zw, y.zw );
  vec4 s0 = floor(b0)*2.0 + 1.0;
  vec4 s1 = floor(b1)*2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
  vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;
  vec3 p0 = vec3(a0.xy,h.x);
  vec3 p1 = vec3(a0.zw,h.y);
  vec3 p2 = vec3(a1.xy,h.z);
  vec3 p3 = vec3(a1.zw,h.w);
  vec4 norm = _taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`;

// ----------------------------------------------------------------
// SURFACE — the still dark surface itself
// ----------------------------------------------------------------
const SURFACE_VERT = `
precision highp float;

uniform float uTime;
uniform vec3  uMouse;
uniform float uMouseStrength;
uniform float uProgress;

varying vec3 vWorldPos;
varying float vHeight;
varying vec3 vNormalW;
varying vec3 vViewDir;
varying float vMouseRipple;

${SIMPLEX_GLSL}

// surface height in WORLD XZ plane
float surfaceHeight(vec2 p, float t) {
  float h = 0.0;
  // very slow large swells
  h += snoise(vec3(p * 0.030, t * 0.040)) * 0.55;
  // mid waves
  h += snoise(vec3(p * 0.090, t * 0.075)) * 0.22;
  // fine detail
  h += snoise(vec3(p * 0.260, t * 0.130)) * 0.07;
  return h;
}

void main() {
  // PlaneGeometry sits in local XY (z=0). Mesh is rotated -PI/2 around X
  // so local +Z becomes world +Y. World XZ correspond to local (x, -y).
  vec3 pos = position;

  // world-space surface coord
  vec4 worldPre = modelMatrix * vec4(pos.xy, 0.0, 1.0);
  vec2 wp = worldPre.xz;

  float h = surfaceHeight(wp, uTime);

  // cursor ripple — gentle, like a fingertip on still water
  vec2 mp = uMouse.xz;
  float md = length(wp - mp);
  float wave = exp(-md * 0.55) * sin(md * 3.5 - uTime * 2.6);
  float ripple = wave * 0.35 * uMouseStrength;
  h += ripple;
  vMouseRipple = exp(-md * 0.55);

  // displace along local +Z (becomes world +Y)
  pos.z = h;

  // approximate normal via tangents using neighbour samples in world XZ
  float e = 0.6;
  float hxp = surfaceHeight(wp + vec2(e, 0.0), uTime);
  float hzp = surfaceHeight(wp + vec2(0.0, e), uTime);
  vec3 tx = vec3(e, 0.0, hxp - h);     // along world X
  vec3 tz = vec3(0.0, e, hzp - h);     // along world Z (which in local is -y)
  // we computed in local-style — for world normal, use the world-space gradient:
  // dh/dx and dh/dz where world X = local X, world Z = -local Y
  vec3 nWorld = normalize(vec3(-(hxp - h), e, -(hzp - h)));

  vec4 wp4 = modelMatrix * vec4(pos, 1.0);
  vWorldPos = wp4.xyz;
  vNormalW = nWorld;
  vViewDir = normalize(cameraPosition - vWorldPos);
  vHeight = h;

  gl_Position = projectionMatrix * viewMatrix * wp4;
}
`;

const SURFACE_FRAG = `
precision highp float;

uniform vec3 uDeepColor;
uniform vec3 uPaperColor;
uniform vec3 uGoldColor;
uniform vec3 uLightDir;       // direction TO the light
uniform vec3 uCameraPos;
uniform float uTime;

varying vec3 vWorldPos;
varying float vHeight;
varying vec3 vNormalW;
varying vec3 vViewDir;
varying float vMouseRipple;

void main() {
  vec3 N = normalize(vNormalW);
  vec3 V = normalize(vViewDir);
  vec3 L = normalize(uLightDir);

  // fresnel — grazing angles get more reflectance
  float fres = pow(1.0 - max(dot(N, V), 0.0), 4.5);

  // halfway specular — the warm paper highlight
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 64.0);

  // broader sheen — softer reflectance
  float sheen = pow(max(dot(N, H), 0.0), 14.0);

  // distance from camera (XZ plane)
  float dist = length(vWorldPos.xz - uCameraPos.xz);

  // base deep ink colour
  vec3 col = uDeepColor;

  // the bright catch — warm paper, tight specular
  col += uPaperColor * spec * 0.95;
  // the broader sheen — softer
  col += uPaperColor * sheen * 0.18;
  // gold rim where surface curves away from view
  col += uGoldColor * fres * 0.18;

  // horizon fade — soft falloff into pure black
  float horizonFade = smoothstep(55.0, 14.0, dist);
  col *= horizonFade;

  // subtle gradient by surface height — peaks slightly brighter
  col *= 0.95 + smoothstep(-0.4, 0.6, vHeight) * 0.08;

  // a delicate gold accent at the cursor's ripple peak — like
  // a single point of conviction forming on the surface
  col += uGoldColor * vMouseRipple * 0.07;

  gl_FragColor = vec4(col, 1.0);
}
`;

function Surface({ progressRef, mouseTargetRef }) {
  const matRef = useRef();
  const meshRef = useRef();
  const { camera } = useThree();

  const geo = useMemo(() => new THREE.PlaneGeometry(140, 140, 320, 320), []);

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector3(0, 0, 0) },
    uMouseStrength: { value: 1.0 },
    uProgress: { value: 0 },
    uDeepColor: { value: new THREE.Color('#0a0a0d') },
    uPaperColor: { value: new THREE.Color('#e6e1d2') },
    uGoldColor: { value: new THREE.Color('#b8985f') },
    uLightDir: { value: new THREE.Vector3(0.3, 0.55, -0.85).normalize() },
    uCameraPos: { value: new THREE.Vector3() },
  }), []);

  const raycaster = useRef(new THREE.Raycaster());
  const tmpMouseV2 = useRef(new THREE.Vector2());
  const tmpMouseTarget = useRef(new THREE.Vector3());
  const mouseLerp = useRef(new THREE.Vector3(1e5, 0, 1e5));

  useFrame((state, dt) => {
    if (!matRef.current || !meshRef.current) return;
    const u = matRef.current.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uProgress.value = progressRef.current;
    u.uCameraPos.value.copy(camera.position);

    // project cursor onto the plane via raycast
    const m = mouseTargetRef.current;
    tmpMouseV2.current.set(m.x, m.y);
    raycaster.current.setFromCamera(tmpMouseV2.current, camera);
    const hits = raycaster.current.intersectObject(meshRef.current, false);
    if (hits.length > 0) {
      tmpMouseTarget.current.copy(hits[0].point);
    }
    // ease toward target
    mouseLerp.current.lerp(tmpMouseTarget.current, Math.min(1, dt * 5));
    u.uMouse.value.copy(mouseLerp.current);
  });

  return html`
    <mesh
      ref=${meshRef}
      geometry=${geo}
      rotation=${[-Math.PI / 2, 0, 0]}
      position=${[0, -0.4, 0]}
    >
      <shaderMaterial
        ref=${matRef}
        uniforms=${uniforms}
        vertexShader=${SURFACE_VERT}
        fragmentShader=${SURFACE_FRAG}
      />
    </mesh>
  `;
}

// ----------------------------------------------------------------
// HORIZON — a single faint warm glow far away at the horizon line.
// Sprite billboard, very low intensity, gives a sense of distance.
// ----------------------------------------------------------------
function Horizon() {
  const matRef = useRef();
  const geo = useMemo(() => new THREE.PlaneGeometry(80, 6, 1, 1), []);

  useFrame((state) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = state.clock.elapsedTime;
  });

  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uColor: { value: new THREE.Color('#3a3225') },
  }), []);

  return html`
    <mesh geometry=${geo} position=${[0, 1.4, -50]}>
      <shaderMaterial
        ref=${matRef}
        uniforms=${uniforms}
        transparent
        depthWrite=${false}
        blending=${THREE.AdditiveBlending}
        vertexShader=${`
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `}
        fragmentShader=${`
          uniform vec3 uColor;
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            // very soft vertical fade, with very slow breathing
            float vertical = pow(1.0 - abs(vUv.y - 0.5) * 2.0, 2.5);
            float horizontal = pow(1.0 - abs(vUv.x - 0.5) * 2.0, 1.5);
            float breathe = 0.85 + sin(uTime * 0.18) * 0.15;
            float a = vertical * horizontal * breathe * 0.35;
            gl_FragColor = vec4(uColor * a, a);
          }
        `}
      />
    </mesh>
  `;
}

// ----------------------------------------------------------------
// CAMERA RIG
// ----------------------------------------------------------------
function CameraRig({ progressRef, mouseTargetRef }) {
  const { camera } = useThree();
  const lerp = useRef({ x: 0, y: 0.85, z: 6, lookY: 0.05, lookZ: -8 });

  useFrame((state, dt) => {
    const p = progressRef.current;
    const m = mouseTargetRef.current;

    // very slow forward glide as you scroll
    const targetZ = 6 - p * 8;
    const targetY = 0.85 + Math.sin(state.clock.elapsedTime * 0.13) * 0.06;
    const targetX = m.x * 0.45 + Math.sin(state.clock.elapsedTime * 0.18) * 0.05;
    const lookY = 0.05 + m.y * 0.05;
    const lookZ = targetZ - 8;

    const k = Math.min(1, dt * 1.8);
    lerp.current.x += (targetX - lerp.current.x) * k;
    lerp.current.y += (targetY - lerp.current.y) * k;
    lerp.current.z += (targetZ - lerp.current.z) * k;
    lerp.current.lookY += (lookY - lerp.current.lookY) * k;
    lerp.current.lookZ += (lookZ - lerp.current.lookZ) * k;

    camera.position.set(lerp.current.x, lerp.current.y, lerp.current.z);
    camera.lookAt(lerp.current.x * 0.4, lerp.current.lookY, lerp.current.lookZ);

    // very subtle fov breathe
    camera.fov = 38 + Math.sin(state.clock.elapsedTime * 0.11) * 0.6;
    camera.updateProjectionMatrix();
  });

  return null;
}

// ----------------------------------------------------------------
// ROOT
// ----------------------------------------------------------------
function World() {
  const progressRef = useRef(0);
  const mouseTargetRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    window.world = {
      setProgress(p) { progressRef.current = Math.max(0, Math.min(1, p)); },
      getProgress() { return progressRef.current; },
    };
    const onMove = (e) => {
      mouseTargetRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouseTargetRef.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    const onLeave = () => {
      mouseTargetRef.current.x = 0;
      mouseTargetRef.current.y = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    // force initial resize — R3F sometimes misses the first paint
    const t1 = setTimeout(() => window.dispatchEvent(new Event('resize')), 0);
    const t2 = setTimeout(() => window.dispatchEvent(new Event('resize')), 200);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      clearTimeout(t1); clearTimeout(t2);
    };
  }, []);

  return html`
    <${Canvas}
      style=${{ position: 'fixed', inset: 0, zIndex: 0, background: '#0a0a0d' }}
      camera=${{ position: [0, 0.85, 6], fov: 38, near: 0.05, far: 200 }}
      gl=${{ antialias: true, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: true }}
      dpr=${[1, 2]}
      onCreated=${({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.0;
      }}
    >
      <color attach="background" args=${['#0a0a0d']} />
      <fog attach="fog" args=${['#0a0a0d', 8, 55]} />
      <${Surface} progressRef=${progressRef} mouseTargetRef=${mouseTargetRef} />
      <${Horizon} />
      <${CameraRig} progressRef=${progressRef} mouseTargetRef=${mouseTargetRef} />
    <//>
  `;
}

const rootEl = document.getElementById('world-root');
createRoot(rootEl).render(html`<${World} />`);
window.dispatchEvent(new Event('world:ready'));
