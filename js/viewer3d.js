/**
 * Self-contained WebGL 3D Papercraft Viewer
 * - 3D A4 Pattern Sheet on Step 0 (cutout lift-off transition)
 * - Focused pre-dock flat-to-3D Rodrigues hinge folding for every part
 * - Clean neutral studio matte-paper daylight (no blue rim artifacts)
 * - Joyful jumping & spinning completion celebration on Step 9
 */
(function () {
  "use strict";

  function clamp(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function easeOutCubic(t) {
    const u = 1 - clamp(t, 0, 1);
    return 1 - u * u * u;
  }
  function easeInOutCubic(t) {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }
  function hexToRgb(hex) {
    const c = hex.replace("#", "");
    return [
      parseInt(c.slice(0, 2), 16) / 255,
      parseInt(c.slice(2, 4), 16) / 255,
      parseInt(c.slice(4, 6), 16) / 255,
    ];
  }

  function mat4Perspective(fovyRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovyRad / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }
  function mat4LookAt(eye, center, up) {
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
  }

  function rotatePointRodrigues(out, px, py, pz, ox, oy, oz, ax, ay, az, c, s) {
    const rx = px - ox, ry = py - oy, rz = pz - oz;
    const dot = rx * ax + ry * ay + rz * az;
    const cx = ay * rz - az * ry;
    const cy = az * rx - ax * rz;
    const cz = ax * ry - ay * rx;
    const k = dot * (1 - c);
    out[0] = ox + rx * c + cx * s + ax * k;
    out[1] = oy + ry * c + cy * s + ay * k;
    out[2] = oz + rz * c + cz * s + az * k;
  }

  function mat3ToQuat(e1, e2, e3) {
    const m00 = e1[0], m01 = e2[0], m02 = e3[0];
    const m10 = e1[1], m11 = e2[1], m12 = e3[1];
    const m20 = e1[2], m21 = e2[2], m22 = e3[2];
    const tr = m00 + m11 + m22;
    let x, y, z, w;
    if (tr > 0) {
      const s = Math.sqrt(tr + 1.0) * 2;
      w = 0.25 * s;
      x = (m21 - m12) / s;
      y = (m02 - m20) / s;
      z = (m10 - m01) / s;
    } else if (m00 > m11 && m00 > m22) {
      const s = Math.sqrt(1.0 + m00 - m11 - m22) * 2;
      w = (m21 - m12) / s;
      x = 0.25 * s;
      y = (m01 + m10) / s;
      z = (m02 + m20) / s;
    } else if (m11 > m22) {
      const s = Math.sqrt(1.0 + m11 - m00 - m22) * 2;
      w = (m02 - m20) / s;
      x = (m01 + m10) / s;
      y = 0.25 * s;
      z = (m12 + m21) / s;
    } else {
      const s = Math.sqrt(1.0 + m22 - m00 - m11) * 2;
      w = (m10 - m01) / s;
      x = (m02 + m20) / s;
      y = (m12 + m21) / s;
      z = 0.25 * s;
    }
    const len = Math.hypot(x, y, z, w) || 1;
    return [x / len, y / len, z / len, w / len];
  }

  function quatSlerp(a, b, t) {
    let bx = b[0], by = b[1], bz = b[2], bw = b[3];
    let dot = a[0] * bx + a[1] * by + a[2] * bz + a[3] * bw;
    if (dot < 0) {
      dot = -dot;
      bx = -bx; by = -by; bz = -bz; bw = -bw;
    }
    if (dot > 0.9995) {
      const x = a[0] + (bx - a[0]) * t;
      const y = a[1] + (by - a[1]) * t;
      const z = a[2] + (bz - a[2]) * t;
      const w = a[3] + (bw - a[3]) * t;
      const l = Math.hypot(x, y, z, w) || 1;
      return [x / l, y / l, z / l, w / l];
    }
    const theta0 = Math.acos(clamp(dot, -1, 1));
    const theta = theta0 * t;
    const sinTheta = Math.sin(theta);
    const sinTheta0 = Math.sin(theta0);
    const s0 = Math.cos(theta) - (dot * sinTheta) / sinTheta0;
    const s1 = sinTheta / sinTheta0;
    return [
      s0 * a[0] + s1 * bx,
      s0 * a[1] + s1 * by,
      s0 * a[2] + s1 * bz,
      s0 * a[3] + s1 * bw,
    ];
  }

  function quatRotateVec(out, q, vx, vy, vz) {
    const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
    const ix = qw * vx + qy * vz - qz * vy;
    const iy = qw * vy + qz * vx - qx * vz;
    const iz = qw * vz + qx * vy - qy * vx;
    const iw = -qx * vx - qy * vy - qz * vz;
    out[0] = ix * qw + iw * -qx + iy * -qz - iz * -qy;
    out[1] = iy * qw + iw * -qy + iz * -qx - ix * -qz;
    out[2] = iz * qw + iw * -qz + ix * -qy - iy * -qx;
  }

  function buildTriangleFrame(posArr, nT, rootLocal, refNormal) {
    const b = rootLocal * 9;
    const p0x = posArr[b], p0y = posArr[b + 1], p0z = posArr[b + 2];
    const e1x = posArr[b + 3] - p0x, e1y = posArr[b + 4] - p0y, e1z = posArr[b + 5] - p0z;
    const e2rx = posArr[b + 6] - p0x, e2ry = posArr[b + 7] - p0y, e2rz = posArr[b + 8] - p0z;
    const L = Math.hypot(e1x, e1y, e1z) || 1;
    const e1 = [e1x / L, e1y / L, e1z / L];
    let nx = e1y * e2rz - e1z * e2ry;
    let ny = e1z * e2rx - e1x * e2rz;
    let nz = e1x * e2ry - e1y * e2rx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl; ny /= nl; nz /= nl;
    if (refNormal && nx * refNormal[0] + ny * refNormal[1] + nz * refNormal[2] < 0) {
      nx = -nx; ny = -ny; nz = -nz;
    }
    const n = [nx, ny, nz];
    const e2 = [
      ny * e1[2] - nz * e1[1],
      nz * e1[0] - nx * e1[2],
      nx * e1[1] - ny * e1[0],
    ];
    let cx = 0, cy = 0, cz = 0;
    const cnt = nT * 3;
    for (let i = 0; i < cnt; i++) {
      cx += posArr[i * 3];
      cy += posArr[i * 3 + 1];
      cz += posArr[i * 3 + 2];
    }
    return {
      centroid: [cx / cnt, cy / cnt, cz / cnt],
      scale: L,
      e1, e2, n,
      quat: mat3ToQuat(e1, e2, n),
    };
  }

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error("Shader error:", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error("Program link error:", gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  class PapercraftViewer3D {
    constructor(container, data, opts = {}) {
      this.container = container;
      this.data = data;
      this.mode = opts.mode || "assembly"; // "hero" | "assembly"
      this.idleDrift = !!opts.idleDrift;
      this.prefersReduced = !!opts.prefersReduced;
      this.onPhaseChange = opts.onPhaseChange || null;

      this.canvas = document.createElement("canvas");
      this.canvas.setAttribute("role", "img");
      this.canvas.setAttribute(
        "aria-label",
        this.mode === "hero" ? "村瀨紙芸 完成3Dモデル" : "3D組み立てプレビュー"
      );
      this.container.appendChild(this.canvas);

      const gl = this.canvas.getContext("webgl", {
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      if (!gl) {
        const fb = document.createElement("div");
        fb.className = "webgl-fallback";
        fb.textContent = "3D表示（WebGL）を利用できません。各ステップの2D展開図をご確認ください。";
        this.container.appendChild(fb);
        this.ready = false;
        return;
      }
      this.gl = gl;
      this.ready = true;

      const initCam = opts.camera || { az: -18, el: 6, dist: 2.25 };
      this.cam = { ...initCam };
      this.targetCam = { ...initCam };
      this.userOrbiting = false;
      this.userOverride = false;
      this.lastPtr = null;
      this.t0 = performance.now();
      this.lastFrameMs = this.t0;
      this.interactive = opts.interactive !== undefined ? !!opts.interactive : (this.mode !== "hero");

      this.colorMode = "texture";
      this.showFolds = opts.showFolds !== undefined ? !!opts.showFolds : true;
      this.showSeams = opts.showSeams !== undefined ? !!opts.showSeams : true;
      this.stepValue = opts.initialStep !== undefined ? opts.initialStep : 0;
      this.activeStepInt = Math.round(this.stepValue);
      this.lastPhase = "";
      this.replayState = null;
      this.dockedSteps = new Set();
      this.dockFx = null;
      this.sheetCutTex = null;

      this._initShaders();
      this._initGeometry();
      this._initTextures();
      this._bindEvents();
      this._resize();
      this._startLoop();
    }

    _initShaders() {
      const gl = this.gl;

      // Clean neutral matte-paper studio daylight + optional joyful jump/tilt transform
      const meshVS = `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        attribute vec2 aUV;
        uniform mat4 uProj;
        uniform mat4 uView;
        uniform vec3 uOffset;
        uniform float uJumpY;
        uniform float uTiltZ;
        uniform float uSpinY;
        varying vec3 vNorm;
        varying vec2 vUV;
        void main() {
          vec3 p = aPos + uOffset;
          vec3 n = aNorm;
          if (abs(uTiltZ) > 0.0001) {
            float cz = cos(uTiltZ), sz = sin(uTiltZ);
            p = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);
            n = vec3(n.x * cz - n.y * sz, n.x * sz + n.y * cz, n.z);
          }
          if (abs(uSpinY) > 0.0001) {
            float cy = cos(uSpinY), sy = sin(uSpinY);
            p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
            n = vec3(n.x * cy + n.z * sy, n.y, -n.x * sy + n.z * cy);
          }
          p.y += uJumpY;
          vNorm = normalize(n);
          vUV = aUV;
          gl_Position = uProj * uView * vec4(p, 1.0);
        }
      `;
      const meshFS = `
        precision mediump float;
        uniform sampler2D uTex;
        uniform vec3 uPartColor;
        uniform float uUsePartColor;
        uniform float uAlpha;
        uniform float uIsSheet;
        varying vec3 vNorm;
        varying vec2 vUV;
        void main() {
          vec4 texSample = texture2D(uTex, vUV);
          if (uIsSheet > 0.5) {
            if (texSample.a < 0.15) discard;
            vec3 paperBack = vec3(0.95, 0.94, 0.91);
            vec3 sheetCol = gl_FrontFacing ? texSample.rgb : paperBack;
            gl_FragColor = vec4(sheetCol, uAlpha);
            return;
          }
          vec3 texCol = texSample.rgb;
          vec3 N = normalize(vNorm);
          vec3 baseCol = mix(texCol, uPartColor, uUsePartColor);
          vec3 L1 = normalize(vec3(0.38, 0.72, 0.85));
          vec3 L2 = normalize(vec3(-0.55, 0.30, -0.45));
          float d1 = max(dot(N, L1), 0.0);
          float d2 = max(dot(N, L2), 0.0);
          float isFront = gl_FrontFacing ? 1.0 : 0.0;
          float lit = isFront > 0.5 ? (0.84 + 0.14 * d1 + 0.06 * d2) : 0.90;
          vec3 paperBack = vec3(0.93, 0.94, 0.95);
          vec3 col = mix(paperBack, baseCol, isFront) * lit;
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), uAlpha);
        }
      `;
      this.meshProg = createProgram(gl, meshVS, meshFS);
      this.mLoc = {
        aPos: gl.getAttribLocation(this.meshProg, "aPos"),
        aNorm: gl.getAttribLocation(this.meshProg, "aNorm"),
        aUV: gl.getAttribLocation(this.meshProg, "aUV"),
        uProj: gl.getUniformLocation(this.meshProg, "uProj"),
        uView: gl.getUniformLocation(this.meshProg, "uView"),
        uOffset: gl.getUniformLocation(this.meshProg, "uOffset"),
        uJumpY: gl.getUniformLocation(this.meshProg, "uJumpY"),
        uTiltZ: gl.getUniformLocation(this.meshProg, "uTiltZ"),
        uSpinY: gl.getUniformLocation(this.meshProg, "uSpinY"),
        uTex: gl.getUniformLocation(this.meshProg, "uTex"),
        uPartColor: gl.getUniformLocation(this.meshProg, "uPartColor"),
        uUsePartColor: gl.getUniformLocation(this.meshProg, "uUsePartColor"),
        uAlpha: gl.getUniformLocation(this.meshProg, "uAlpha"),
        uIsSheet: gl.getUniformLocation(this.meshProg, "uIsSheet"),
      };

      const lineVS = `
        attribute vec3 aPos;
        uniform mat4 uProj;
        uniform mat4 uView;
        uniform vec3 uOffset;
        uniform float uJumpY;
        uniform float uTiltZ;
        uniform float uSpinY;
        void main() {
          vec3 p = aPos + uOffset;
          if (abs(uTiltZ) > 0.0001) {
            float cz = cos(uTiltZ), sz = sin(uTiltZ);
            p = vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);
          }
          if (abs(uSpinY) > 0.0001) {
            float cy = cos(uSpinY), sy = sin(uSpinY);
            p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
          }
          p.y += uJumpY;
          gl_Position = uProj * uView * vec4(p, 1.0);
        }
      `;
      const lineFS = `
        precision mediump float;
        uniform vec4 uColor;
        void main() {
          gl_FragColor = uColor;
        }
      `;
      this.lineProg = createProgram(gl, lineVS, lineFS);
      this.lLoc = {
        aPos: gl.getAttribLocation(this.lineProg, "aPos"),
        uProj: gl.getUniformLocation(this.lineProg, "uProj"),
        uView: gl.getUniformLocation(this.lineProg, "uView"),
        uOffset: gl.getUniformLocation(this.lineProg, "uOffset"),
        uJumpY: gl.getUniformLocation(this.lineProg, "uJumpY"),
        uTiltZ: gl.getUniformLocation(this.lineProg, "uTiltZ"),
        uSpinY: gl.getUniformLocation(this.lineProg, "uSpinY"),
        uColor: gl.getUniformLocation(this.lineProg, "uColor"),
      };

      const shadowVS = `
        attribute vec3 aPos;
        uniform mat4 uProj;
        uniform mat4 uView;
        uniform float uScale;
        varying vec2 vXY;
        void main() {
          vXY = aPos.xz;
          vec3 p = vec3(aPos.x * uScale, aPos.y, aPos.z * uScale);
          gl_Position = uProj * uView * vec4(p, 1.0);
        }
      `;
      const shadowFS = `
        precision mediump float;
        varying vec2 vXY;
        uniform float uStrength;
        void main() {
          float r = length(vXY / vec2(0.66, 0.42));
          float a = smoothstep(1.0, 0.16, r) * uStrength;
          gl_FragColor = vec4(0.06, 0.09, 0.16, a);
        }
      `;
      this.shadowProg = createProgram(gl, shadowVS, shadowFS);
      this.sLoc = {
        aPos: gl.getAttribLocation(this.shadowProg, "aPos"),
        uProj: gl.getUniformLocation(this.shadowProg, "uProj"),
        uView: gl.getUniformLocation(this.shadowProg, "uView"),
        uScale: gl.getUniformLocation(this.shadowProg, "uScale"),
        uStrength: gl.getUniformLocation(this.shadowProg, "uStrength"),
      };
    }

    _initGeometry() {
      const gl = this.gl;
      const makeDynBuf = (arr) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
        return b;
      };
      const makeStatBuf = (arr) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
        return b;
      };

      this.islandBuffers = this.data.islands.map((isl) => {
        const nT = isl.tris.length;
        const posArr = new Float32Array(nT * 9);
        const normArr = new Float32Array(nT * 9);
        const uvArr = [];
        const wireArr = new Float32Array(nT * 18);
        const basePos = new Float32Array(nT * 9);
        for (let fi = 0; fi < nT; fi++) {
          const t = isl.tris[fi];
          for (let k = 0; k < 3; k++) {
            const idx = fi * 9 + k * 3;
            basePos[idx] = t.p[k][0];
            basePos[idx + 1] = t.p[k][1];
            basePos[idx + 2] = t.p[k][2];
            posArr[idx] = t.p[k][0];
            posArr[idx + 1] = t.p[k][1];
            posArr[idx + 2] = t.p[k][2];
            normArr[idx] = t.n[0];
            normArr[idx + 1] = t.n[1];
            normArr[idx + 2] = t.n[2];
            uvArr.push(t.uv[k][0], t.uv[k][1]);
          }
        }

        const mtnFolds = isl.folds3d.filter((fd) => fd.kind === "mountain");
        const valFolds = isl.folds3d.filter((fd) => fd.kind === "valley");
        const mtnSegsPerFold = 7;
        const valSegsPerFold = 8;
        const mtnArr = new Float32Array(mtnFolds.length * mtnSegsPerFold * 6);
        const valArr = new Float32Array(valFolds.length * valSegsPerFold * 6);

        const b = {
          isl,
          color: hexToRgb(isl.color),
          nT,
          vertCount: nT * 3,
          basePos,
          posArr,
          normArr,
          wireArr,
          posBuf: makeDynBuf(posArr),
          normBuf: makeDynBuf(normArr),
          uvBuf: makeStatBuf(uvArr),
          wireBuf: makeDynBuf(wireArr),
          wireCount: nT * 6,
          mtnFolds,
          valFolds,
          mtnArr,
          valArr,
          mtnBuf: mtnFolds.length ? makeDynBuf(mtnArr) : null,
          mtnCount: mtnFolds.length * mtnSegsPerFold * 2,
          valBuf: valFolds.length ? makeDynBuf(valArr) : null,
          valCount: valFolds.length * valSegsPerFold * 2,
          mtnSegsPerFold,
          valSegsPerFold,
          lastFold: -1,
        };
        this._applyFoldToBuffer(b, 1.0);
        return b;
      });

      this.seamBuffers = new Map();
      for (const ep of this.data.edgePairs3d) {
        const EPS = 0.004;
        const p0 = ep.p0, p1 = ep.p1;
        const mx = 0.5 * (p0[0] + p1[0]), my = 0.5 * (p0[1] + p1[1]), mz = 0.5 * (p0[2] + p1[2]);
        const rl = Math.hypot(mx, my, mz) || 1;
        const ox = (mx / rl) * EPS, oy = (my / rl) * EPS, oz = (mz / rl) * EPS;
        this.seamBuffers.set(ep.num, {
          buf: makeStatBuf([p0[0] + ox, p0[1] + oy, p0[2] + oz, p1[0] + ox, p1[1] + oy, p1[2] + oz]),
        });
      }

      // 3D A4 Pattern Sheet quad (tilted like a craft table printout)
      const sw = 0.44; // half width
      const sh = sw * (297.0 / 210.0); // half height
      const tiltX = (-56 * Math.PI) / 180;
      const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
      const xform = (x, y) => [x, y * cx - 0.06, y * sx];
      const pTL = xform(-sw, sh), pTR = xform(sw, sh), pBR = xform(sw, -sh), pBL = xform(-sw, -sh);
      const nSheet = [0, -sx, cx];
      this.sheetPosBuf = makeStatBuf([...pTL, ...pBL, ...pBR, ...pTL, ...pBR, ...pTR]);
      this.sheetNormBuf = makeStatBuf([...nSheet, ...nSheet, ...nSheet, ...nSheet, ...nSheet, ...nSheet]);
      this.sheetUvBuf = makeStatBuf([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0]);
      // Crisp border around 3D A4 sheet
      this.sheetBorderBuf = makeStatBuf([...pTL, ...pBL, ...pBL, ...pBR, ...pBR, ...pTR, ...pTR, ...pTL]);

      // Subtle highlight outline for Part A on the 3D A4 sheet
      const islA = this.data.islands.find((x) => x.letter === "A");
      if (islA && islA.sheetOutline && islA.sheetOutline.length > 2) {
        const pts = islA.sheetOutline;
        const lines = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          const xa = (a[0] - 0.5) * 2 * sw, ya = (0.5 - a[1]) * 2 * sh;
          const xb = (b[0] - 0.5) * 2 * sw, yb = (0.5 - b[1]) * 2 * sh;
          const pa = xform(xa, ya), pb = xform(xb, yb);
          lines.push(pa[0], pa[1] + 0.008, pa[2] + 0.008, pb[0], pb[1] + 0.008, pb[2] + 0.008);
        }
        this.sheetHighlightBuf = makeStatBuf(lines);
        this.sheetHighlightCount = lines.length / 3;
      }

      // Exact cutout hole & rigid peel-off-sheet animation cache for Part A
      this.sheetHoleBuf = null;
      this.sheetHoleCount = 0;
      const bA = this.islandBuffers.find((b) => b.isl.letter === "A");
      if (bA && bA.isl.sheetTris && bA.isl.sheetTris.length === bA.nT) {
        const sheetArr = new Float32Array(bA.nT * 9);
        const holeArr = new Float32Array(bA.nT * 9);
        for (let fi = 0; fi < bA.nT; fi++) {
          const tri = bA.isl.sheetTris[fi];
          for (let k = 0; k < 3; k++) {
            const idx = fi * 9 + k * 3;
            sheetArr[idx] = tri[k][0];
            sheetArr[idx + 1] = tri[k][1];
            sheetArr[idx + 2] = tri[k][2];
            // Hole sits +0.0020 above sheet (i.e. -0.0020 below sheetTris along nSheet)
            holeArr[idx] = tri[k][0] - nSheet[0] * 0.0020;
            holeArr[idx + 1] = tri[k][1] - nSheet[1] * 0.0020;
            holeArr[idx + 2] = tri[k][2] - nSheet[2] * 0.0020;
          }
        }
        this.sheetHoleBuf = makeStatBuf(holeArr);
        this.sheetHoleNormBuf = makeStatBuf(
          Array.from({ length: bA.nT * 3 }, () => nSheet).flat()
        );
        this.sheetHoleUvBuf = makeStatBuf(new Float32Array(bA.nT * 6));
        this.sheetHoleCount = bA.nT * 3;

        // Compute exact upright flat (fold = 0) positions for Part A
        const flatArr = new Float32Array(bA.basePos);
        const tree = bA.isl.foldTree || [];
        const tmp = [0, 0, 0];
        for (let ei = tree.length - 1; ei >= 0; ei--) {
          const edge = tree[ei];
          const ang = edge.unfoldAngle;
          if (Math.abs(ang) < 1e-5) continue;
          const pBase = edge.pFace * 9;
          const ui = pBase + edge.uLocal * 3;
          const vi = pBase + edge.vLocal * 3;
          const ox = flatArr[ui], oy = flatArr[ui + 1], oz = flatArr[ui + 2];
          let ax = flatArr[vi] - ox, ay = flatArr[vi + 1] - oy, az = flatArr[vi + 2] - oz;
          const al = Math.hypot(ax, ay, az) || 1;
          ax /= al; ay /= al; az /= al;
          const c = Math.cos(ang), s = Math.sin(ang);
          const sub = edge.subtree;
          for (let si = 0; si < sub.length; si++) {
            const fb = sub[si] * 9;
            for (let k = 0; k < 3; k++) {
              const idx = fb + k * 3;
              rotatePointRodrigues(tmp, flatArr[idx], flatArr[idx + 1], flatArr[idx + 2], ox, oy, oz, ax, ay, az, c, s);
              flatArr[idx] = tmp[0];
              flatArr[idx + 1] = tmp[1];
              flatArr[idx + 2] = tmp[2];
            }
          }
        }

        const fS = buildTriangleFrame(sheetArr, bA.nT, bA.isl.rootLocal, nSheet);
        const fF = buildTriangleFrame(flatArr, bA.nT, bA.isl.rootLocal, null);
        // Compute local coords of every vertex inside sheet frame for crisp rigid similarity peel
        const localPos = new Float32Array(bA.nT * 9);
        const localDist = new Float32Array(bA.nT * 3);
        const maxR = 0.25;
        for (let i = 0; i < bA.nT * 3; i++) {
          const dx = sheetArr[i * 3] - fS.centroid[0];
          const dy = sheetArr[i * 3 + 1] - fS.centroid[1];
          const dz = sheetArr[i * 3 + 2] - fS.centroid[2];
          const lx = dx * fS.e1[0] + dy * fS.e1[1] + dz * fS.e1[2];
          const ly = dx * fS.e2[0] + dy * fS.e2[1] + dz * fS.e2[2];
          const lz = dx * fS.n[0] + dy * fS.n[1] + dz * fS.n[2];
          localPos[i * 3] = lx;
          localPos[i * 3 + 1] = ly;
          localPos[i * 3 + 2] = lz;
          localDist[i] = Math.hypot(lx, ly) / maxR;
        }
        // Compute local coords in flat frame too so endpoints match to 1e-6 with zero jump
        const flatLocal = new Float32Array(bA.nT * 9);
        for (let i = 0; i < bA.nT * 3; i++) {
          const dx = flatArr[i * 3] - fF.centroid[0];
          const dy = flatArr[i * 3 + 1] - fF.centroid[1];
          const dz = flatArr[i * 3 + 2] - fF.centroid[2];
          flatLocal[i * 3] = dx * fF.e1[0] + dy * fF.e1[1] + dz * fF.e1[2];
          flatLocal[i * 3 + 1] = dx * fF.e2[0] + dy * fF.e2[1] + dz * fF.e2[2];
          flatLocal[i * 3 + 2] = dx * fF.n[0] + dy * fF.n[1] + dz * fF.n[2];
        }

        // Convert frame orientation to inverse-multiplied relative quaternion via local basis
        const invQ = (q) => [-q[0], -q[1], -q[2], q[3]];
        bA.peelData = {
          sheetArr,
          flatArr,
          fS,
          fF,
          localPos,
          flatLocal,
          localDist,
          qS: fS.quat,
          qF: fF.quat,
          invQS: invQ(fS.quat),
        };
      }

      this.shadowBuf = makeStatBuf([
        -0.70, -0.52, -0.46, 0.70, -0.52, -0.46, 0.70, -0.52, 0.46,
        -0.70, -0.52, -0.46, 0.70, -0.52, 0.46, -0.70, -0.52, 0.46,
      ]);

      // Dynamic buffers for subtle docking sparks & electric current along joined seams
      this.maxSparks = 24;
      this.sparkArr = new Float32Array(this.maxSparks * 6);
      this.sparkBuf = makeDynBuf(this.sparkArr);
      this.maxBolts = 160;
      this.boltArr = new Float32Array(this.maxBolts * 6);
      this.boltBuf = makeDynBuf(this.boltArr);
    }

    _applyFoldToBuffer(b, foldT) {
      const f = clamp(foldT, 0, 1);
      if (Math.abs(f - b.lastFold) < 0.0015) return;
      b.lastFold = f;

      const pos = b.posArr;
      pos.set(b.basePos);
      const tree = b.isl.foldTree || [];
      const tmp = [0, 0, 0];

      if (f < 0.998 && tree.length > 0) {
        const uFactor = 1.0 - f;
        for (let ei = tree.length - 1; ei >= 0; ei--) {
          const edge = tree[ei];
          const ang = uFactor * edge.unfoldAngle;
          if (Math.abs(ang) < 1e-5) continue;
          const pBase = edge.pFace * 9;
          const ui = pBase + edge.uLocal * 3;
          const vi = pBase + edge.vLocal * 3;
          const ox = pos[ui], oy = pos[ui + 1], oz = pos[ui + 2];
          let ax = pos[vi] - ox, ay = pos[vi + 1] - oy, az = pos[vi + 2] - oz;
          const al = Math.hypot(ax, ay, az) || 1;
          ax /= al; ay /= al; az /= al;
          const c = Math.cos(ang), s = Math.sin(ang);

          const sub = edge.subtree;
          for (let si = 0; si < sub.length; si++) {
            const fb = sub[si] * 9;
            for (let k = 0; k < 3; k++) {
              const idx = fb + k * 3;
              rotatePointRodrigues(tmp, pos[idx], pos[idx + 1], pos[idx + 2], ox, oy, oz, ax, ay, az, c, s);
              pos[idx] = tmp[0];
              pos[idx + 1] = tmp[1];
              pos[idx + 2] = tmp[2];
            }
          }
        }
      }

      const norm = b.normArr;
      const wire = b.wireArr;
      for (let fi = 0; fi < b.nT; fi++) {
        const fb = fi * 9;
        const ax = pos[fb + 3] - pos[fb], ay = pos[fb + 4] - pos[fb + 1], az = pos[fb + 5] - pos[fb + 2];
        const bx = pos[fb + 6] - pos[fb], by = pos[fb + 7] - pos[fb + 1], bz = pos[fb + 8] - pos[fb + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        for (let k = 0; k < 3; k++) {
          norm[fb + k * 3] = nx;
          norm[fb + k * 3 + 1] = ny;
          norm[fb + k * 3 + 2] = nz;
        }
        const wb = fi * 18;
        wire[wb] = pos[fb]; wire[wb + 1] = pos[fb + 1]; wire[wb + 2] = pos[fb + 2];
        wire[wb + 3] = pos[fb + 3]; wire[wb + 4] = pos[fb + 4]; wire[wb + 5] = pos[fb + 5];
        wire[wb + 6] = pos[fb + 3]; wire[wb + 7] = pos[fb + 4]; wire[wb + 8] = pos[fb + 5];
        wire[wb + 9] = pos[fb + 6]; wire[wb + 10] = pos[fb + 7]; wire[wb + 11] = pos[fb + 8];
        wire[wb + 12] = pos[fb + 6]; wire[wb + 13] = pos[fb + 7]; wire[wb + 14] = pos[fb + 8];
        wire[wb + 15] = pos[fb]; wire[wb + 16] = pos[fb + 1]; wire[wb + 17] = pos[fb + 2];
      }

      const fillFoldArr = (list, arr, segs, dashFrac) => {
        let ptr = 0;
        for (let i = 0; i < list.length; i++) {
          const fd = list[i];
          const fb = fd.pFace * 9;
          const ui = fb + fd.uLocal * 3;
          const vi = fb + fd.vLocal * 3;
          const eps = 0.0028;
          const ox = norm[fb] * eps, oy = norm[fb + 1] * eps, oz = norm[fb + 2] * eps;
          const x0 = pos[ui] + ox, y0 = pos[ui + 1] + oy, z0 = pos[ui + 2] + oz;
          const dx = pos[vi] - pos[ui], dy = pos[vi + 1] - pos[ui + 1], dz = pos[vi + 2] - pos[ui + 2];
          for (let s = 0; s < segs; s++) {
            const t0 = s / segs;
            const t1 = Math.min(1, t0 + dashFrac / segs);
            arr[ptr++] = x0 + dx * t0; arr[ptr++] = y0 + dy * t0; arr[ptr++] = z0 + dz * t0;
            arr[ptr++] = x0 + dx * t1; arr[ptr++] = y0 + dy * t1; arr[ptr++] = z0 + dz * t1;
          }
        }
      };
      if (b.mtnBuf) fillFoldArr(b.mtnFolds, b.mtnArr, b.mtnSegsPerFold, 0.58);
      if (b.valBuf) fillFoldArr(b.valFolds, b.valArr, b.valSegsPerFold, 0.34);

      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, b.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.normBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, norm);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.wireBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, wire);
      if (b.mtnBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.mtnBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.mtnArr);
      }
      if (b.valBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.valBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.valArr);
      }
    }

    _updateDerivedAndUpload(b) {
      const pos = b.posArr;
      const norm = b.normArr;
      const wire = b.wireArr;
      for (let fi = 0; fi < b.nT; fi++) {
        const fb = fi * 9;
        const ax = pos[fb + 3] - pos[fb], ay = pos[fb + 4] - pos[fb + 1], az = pos[fb + 5] - pos[fb + 2];
        const bx = pos[fb + 6] - pos[fb], by = pos[fb + 7] - pos[fb + 1], bz = pos[fb + 8] - pos[fb + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl; ny /= nl; nz /= nl;
        for (let k = 0; k < 3; k++) {
          norm[fb + k * 3] = nx;
          norm[fb + k * 3 + 1] = ny;
          norm[fb + k * 3 + 2] = nz;
        }
        const wb = fi * 18;
        wire[wb] = pos[fb]; wire[wb + 1] = pos[fb + 1]; wire[wb + 2] = pos[fb + 2];
        wire[wb + 3] = pos[fb + 3]; wire[wb + 4] = pos[fb + 4]; wire[wb + 5] = pos[fb + 5];
        wire[wb + 6] = pos[fb + 3]; wire[wb + 7] = pos[fb + 4]; wire[wb + 8] = pos[fb + 5];
        wire[wb + 9] = pos[fb + 6]; wire[wb + 10] = pos[fb + 7]; wire[wb + 11] = pos[fb + 8];
        wire[wb + 12] = pos[fb + 6]; wire[wb + 13] = pos[fb + 7]; wire[wb + 14] = pos[fb + 8];
        wire[wb + 15] = pos[fb]; wire[wb + 16] = pos[fb + 1]; wire[wb + 17] = pos[fb + 2];
      }

      const fillFoldArr = (list, arr, segs, dashFrac) => {
        let ptr = 0;
        for (let i = 0; i < list.length; i++) {
          const fd = list[i];
          const fb = fd.pFace * 9;
          const ui = fb + fd.uLocal * 3;
          const vi = fb + fd.vLocal * 3;
          const eps = 0.0028;
          const ox = norm[fb] * eps, oy = norm[fb + 1] * eps, oz = norm[fb + 2] * eps;
          const x0 = pos[ui] + ox, y0 = pos[ui + 1] + oy, z0 = pos[ui + 2] + oz;
          const dx = pos[vi] - pos[ui], dy = pos[vi + 1] - pos[ui + 1], dz = pos[vi + 2] - pos[ui + 2];
          for (let s = 0; s < segs; s++) {
            const t0 = s / segs;
            const t1 = Math.min(1, t0 + dashFrac / segs);
            arr[ptr++] = x0 + dx * t0; arr[ptr++] = y0 + dy * t0; arr[ptr++] = z0 + dz * t0;
            arr[ptr++] = x0 + dx * t1; arr[ptr++] = y0 + dy * t1; arr[ptr++] = z0 + dz * t1;
          }
        }
      };
      if (b.mtnBuf) fillFoldArr(b.mtnFolds, b.mtnArr, b.mtnSegsPerFold, 0.58);
      if (b.valBuf) fillFoldArr(b.valFolds, b.valArr, b.valSegsPerFold, 0.34);

      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, b.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.normBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, norm);
      gl.bindBuffer(gl.ARRAY_BUFFER, b.wireBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, wire);
      if (b.mtnBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.mtnBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.mtnArr);
      }
      if (b.valBuf) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.valBuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, b.valArr);
      }
    }

    _applyPeelToBuffer(b, peelT) {
      const pd = b.peelData;
      if (!pd) {
        this._applyFoldToBuffer(b, 0.0);
        return;
      }
      const u = clamp(peelT, 0, 1);
      b.lastFold = -1; // ensure fold mode refreshes cleanly once peel completes

      const q = quatSlerp(pd.qS, pd.qF, u);
      const arc = Math.sin(Math.PI * u);
      const cx = pd.fS.centroid[0] + (pd.fF.centroid[0] - pd.fS.centroid[0]) * u;
      const cy = pd.fS.centroid[1] + (pd.fF.centroid[1] - pd.fS.centroid[1]) * u + 0.13 * arc;
      const cz = pd.fS.centroid[2] + (pd.fF.centroid[2] - pd.fS.centroid[2]) * u + 0.08 * arc;

      const pos = b.posArr;
      const nV = b.nT * 3;
      const out = [0, 0, 0];
      for (let i = 0; i < nV; i++) {
        const idx = i * 3;
        const lx = pd.localPos[idx] + (pd.flatLocal[idx] - pd.localPos[idx]) * u;
        const ly = pd.localPos[idx + 1] + (pd.flatLocal[idx + 1] - pd.localPos[idx + 1]) * u;
        const curl = -0.022 * arc * pd.localDist[i] * pd.localDist[i];
        const lz = pd.localPos[idx + 2] + (pd.flatLocal[idx + 2] - pd.localPos[idx + 2]) * u + curl;
        quatRotateVec(out, q, lx, ly, lz);
        pos[idx] = cx + out[0];
        pos[idx + 1] = cy + out[1];
        pos[idx + 2] = cz + out[2];
      }
      this._updateDerivedAndUpload(b);
    }

    _makeTex(src) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([240, 242, 245, 255]));
      const img = new Image();
      img.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      };
      img.src = src;
      return tex;
    }

    _initTextures() {
      const gl = this.gl;
      this.tex = this._makeTex(this.data.atlasDataUrl);
      if (!this.data.sheetDataUrl) {
        this.sheetTex = null;
        this.sheetCutTex = null;
        return;
      }
      const uploadTex = (tex, source) => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      };
      this.sheetTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.sheetTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([240, 240, 236, 255]));

      const img = new Image();
      img.onload = () => {
        uploadTex(this.sheetTex, img);
        // Punch an exact true two-sided alpha cutout hole for Part A in an offscreen canvas
        const islA = this.data.islands.find((x) => x.letter === "A");
        if (islA && islA.sheetUvTris && islA.sheetUvTris.length > 0) {
          const cv = document.createElement("canvas");
          cv.width = img.naturalWidth || img.width;
          cv.height = img.naturalHeight || img.height;
          const ctx = cv.getContext("2d");
          ctx.drawImage(img, 0, 0, cv.width, cv.height);
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = "#000";
          ctx.strokeStyle = "#000";
          ctx.lineWidth = 1.6;
          ctx.lineJoin = "round";
          for (const tri of islA.sheetUvTris) {
            ctx.beginPath();
            ctx.moveTo(tri[0][0] * cv.width, tri[0][1] * cv.height);
            ctx.lineTo(tri[1][0] * cv.width, tri[1][1] * cv.height);
            ctx.lineTo(tri[2][0] * cv.width, tri[2][1] * cv.height);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          this.sheetCutTex = gl.createTexture();
          uploadTex(this.sheetCutTex, cv);
        }
      };
      img.src = this.data.sheetDataUrl;
    }

    _bindEvents() {
      const c = this.canvas;
      if (this.interactive) {
        c.addEventListener("pointerdown", (e) => {
          this.userOrbiting = true;
          this.userOverride = true;
          this.lastPtr = { x: e.clientX, y: e.clientY };
          c.setPointerCapture(e.pointerId);
        });
        c.addEventListener("pointermove", (e) => {
          if (!this.userOrbiting || !this.lastPtr) return;
          const dx = e.clientX - this.lastPtr.x;
          const dy = e.clientY - this.lastPtr.y;
          this.lastPtr = { x: e.clientX, y: e.clientY };
          this.targetCam.az -= dx * 0.45;
          this.targetCam.el = clamp(this.targetCam.el + dy * 0.35, -80, 82);
        });
        const end = () => {
          this.userOrbiting = false;
          this.lastPtr = null;
        };
        c.addEventListener("pointerup", end);
        c.addEventListener("pointercancel", end);

        if (this.mode === "assembly") {
          c.addEventListener("wheel", (e) => {
            e.preventDefault();
            this.userOverride = true;
            this.targetCam.dist = clamp(this.targetCam.dist + e.deltaY * 0.0018, 1.38, 3.6);
          }, { passive: false });
        }
      }

      window.addEventListener("resize", () => this._resize());
      if (window.ResizeObserver) new ResizeObserver(() => this._resize()).observe(this.container);
    }

    _resize() {
      if (!this.ready) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(100, this.container.clientWidth);
      const h = Math.max(100, this.container.clientHeight);
      if (this.canvas.width !== Math.round(w * dpr) || this.canvas.height !== Math.round(h * dpr)) {
        this.canvas.width = Math.round(w * dpr);
        this.canvas.height = Math.round(h * dpr);
      }
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      this.aspect = w / h;
    }

    setStepProgress(stepVal, activeInt) {
      const clamped = clamp(stepVal, 0, this.data.steps.length - 1);
      const stepChanged = activeInt !== this.activeStepInt;
      this.stepValue = clamped;
      if (this.replayState && Math.abs(clamped - this.replayState.startStepVal) > 0.045) {
        this.replayState = null;
      }
      if (stepChanged) {
        this.activeStepInt = activeInt;
        if (!this.replayState || this.replayState.stepIdx !== activeInt) {
          this.replayState = null;
        }
        if (!this.userOverride) this.resetCameraToStep();
      }
    }

    clearReplay() {
      this.replayState = null;
    }

    playStepAnimation(stepIdx) {
      const st = this.data.steps[stepIdx];
      if (!st) return;
      if (stepIdx === 5 || stepIdx === 9) {
        this.replayState = null;
        return;
      }
      this.activeStepInt = stepIdx;
      this.replayState = {
        stepIdx,
        letters: new Set(st.parts || []),
        startMs: performance.now(),
        durationMs: stepIdx === 0 ? 2800 : 2500,
        startStepVal: this.stepValue,
        completed: false,
        fxFired: false,
      };
    }

    _triggerDockFx(stepIdx, nowMs) {
      if (this.prefersReduced || this.mode !== "assembly") return;
      if (stepIdx <= 0 || stepIdx === 5 || stepIdx === 9) return;
      const stInfo = this.data.steps[stepIdx];
      if (!stInfo || !stInfo.parts || !stInfo.parts.length) return;
      const nums = new Set();
      for (const isl of this.data.islands) {
        if (stInfo.parts.includes(isl.letter)) {
          (isl.attachNums || []).forEach((n) => nums.add(n));
        }
      }
      const seams = (this.data.edgePairs3d || []).filter((ep) => nums.has(ep.num));
      if (!seams.length) return;

      const sparks = [];
      for (let i = 0; i < this.maxSparks; i++) {
        const ep = seams[i % seams.length];
        const t = Math.random();
        const ox = ep.p0[0] + (ep.p1[0] - ep.p0[0]) * t;
        const oy = ep.p0[1] + (ep.p1[1] - ep.p0[1]) * t;
        const oz = ep.p0[2] + (ep.p1[2] - ep.p0[2]) * t;
        const rl = Math.hypot(ox, oy, oz) || 1;
        const speed = 0.36 + Math.random() * 0.44;
        const jx = (Math.random() - 0.5) * 0.85;
        const jy = 0.15 + Math.random() * 0.65;
        const jz = (Math.random() - 0.5) * 0.85;
        let vx = ox / rl + jx, vy = oy / rl + jy, vz = oz / rl + jz;
        const vl = Math.hypot(vx, vy, vz) || 1;
        sparks.push({
          ox, oy, oz,
          vx: (vx / vl) * speed,
          vy: (vy / vl) * speed,
          vz: (vz / vl) * speed,
          life: 0.40 + Math.random() * 0.22,
        });
      }
      this.dockFx = {
        startMs: nowMs,
        durationMs: 650,
        seams: seams.slice(0, 26),
        sparks,
      };
    }

    replayFold() {
      this.playStepAnimation(this.activeStepInt);
    }

    resetCameraToStep() {
      this.userOverride = false;
      const st = this.data.steps[this.activeStepInt] || this.data.steps[0];
      const diff = ((st.camera.az - this.cam.az + 540) % 360) - 180;
      this.targetCam.az = this.cam.az + diff;
      this.targetCam.el = st.camera.el;
      this.targetCam.dist = st.camera.dist;
    }

    setColorMode(mode) { this.colorMode = mode; }
    setShowFolds(v) { this.showFolds = !!v; }
    setShowSeams(v) { this.showSeams = !!v; }

    _emitPhase(label) {
      if (label !== this.lastPhase) {
        this.lastPhase = label;
        if (this.onPhaseChange) this.onPhaseChange(label);
      }
    }

    _islandState(isl, nowMs, effectiveS) {
      if (this.mode === "hero") {
        return { alpha: 1.0, offset: [0, 0, 0], fold: 1.0, peel: -1, active: false };
      }
      const s = effectiveS !== undefined ? effectiveS : this.stepValue;
      const st = isl.step; // 1,2,3,4,6,7,8 (5 is break!)

      // Active tab/card click or replay animation (Step 1..8):
      // Plays from flat -> folded -> docked, and HOLDS finished pose with ZERO dimming!
      if (this.replayState && this.replayState.stepIdx >= 1) {
        const rs = this.replayState;
        const u = clamp((nowMs - rs.startMs) / rs.durationMs, 0, 1);
        if (u >= 0.94 && !rs.fxFired) {
          rs.fxFired = true;
          this._triggerDockFx(rs.stepIdx, nowMs);
        }
        if (u >= 1) rs.completed = true;

        if (rs.letters.has(isl.letter)) {
          if (rs.stepIdx === 1) {
            const ft = rs.completed ? 1.0 : easeInOutCubic(clamp((u - 0.06) / 0.86, 0, 1));
            return { alpha: 1.0, offset: [0, 0, 0], fold: ft, peel: -1, active: true };
          }
          if (rs.completed) {
            return { alpha: 1.0, offset: [0, 0, 0], fold: 1.0, peel: -1, active: true };
          }
          const eo = isl.entryOffset;
          const ft = easeInOutCubic(clamp((u - 0.05) / 0.55, 0, 1));
          const dt = easeInOutCubic(clamp((u - 0.60) / 0.40, 0, 1));
          const fly = (1.0 - dt) * 0.58;
          return {
            alpha: 1.0,
            offset: [eo[0] * fly, eo[1] * fly, eo[2] * fly],
            fold: ft,
            peel: -1,
            active: true,
          };
        }
        // Previously assembled parts stay 100% opaque & solid — zero dimming!
        if (st < rs.stepIdx) {
          return { alpha: 1.0, offset: [0, 0, 0], fold: 1.0, peel: -1, active: false };
        }
        return { alpha: 0.0, offset: [0, 0, 0], fold: 0.0, peel: -1, active: false };
      }

      // Step-owned timeline:
      // Step 0 [0.00, 1.00): cut trace (0.02..0.36) -> physical peel lift (0.36..0.88) -> flat upright rest (0.88..1.00)
      // Step 1 [1.00, 2.00): Part A folds flat -> 3D face (1.04..1.84)
      if (st === 1) {
        if (s < 0.36) return { alpha: 0.0, offset: [0, 0, 0], fold: 0.0, peel: -1, active: false };
        if (s < 0.88) {
          const peelU = easeInOutCubic(clamp((s - 0.36) / 0.52, 0, 1));
          return { alpha: 1.0, offset: [0, 0, 0], fold: 0.0, peel: peelU, active: true };
        }
        if (s < 1.04) {
          return { alpha: 1.0, offset: [0, 0, 0], fold: 0.0, peel: -1, active: this.activeStepInt === 1 };
        }
        const foldA = easeInOutCubic(clamp((s - 1.04) / 0.80, 0, 1));
        return { alpha: 1.0, offset: [0, 0, 0], fold: foldA, peel: -1, active: this.activeStepInt === 1 };
      }

      // Steps 2..4, 6..8: each step owns [st, st + 0.90) — ZERO semi-transparent dimming!
      if (s < st - 0.005) return { alpha: 0.0, offset: isl.entryOffset, fold: 0.0, peel: -1, active: false };

      const isCurrentPart = this.activeStepInt === st;
      if (s >= st + 0.90) {
        return { alpha: 1.0, offset: [0, 0, 0], fold: 1.0, peel: -1, active: isCurrentPart };
      }

      const u = clamp((s - st) / 0.90, 0, 1);
      const fold = easeInOutCubic(clamp((u - 0.04) / 0.54, 0, 1));
      const dock = easeInOutCubic(clamp((u - 0.58) / 0.42, 0, 1));
      const fly = (1.0 - dock) * 0.78;
      const eo = isl.entryOffset;
      return {
        alpha: 1.0,
        offset: [eo[0] * fly, eo[1] * fly, eo[2] * fly],
        fold,
        peel: -1,
        active: isCurrentPart,
      };
    }

    _render() {
      if (!this.ready) return;
      const gl = this.gl;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - this.lastFrameMs) * 0.001, 0.05);
      this.lastFrameMs = nowMs;
      const elapsed = (nowMs - this.t0) * 0.001;

      const isCelebrating = this.mode === "assembly" && this.activeStepInt === 9 && !this.prefersReduced && !this.userOverride;
      let jumpY = 0.0, tiltZ = 0.0, spinY = 0.0;
      let shadowScale = 1.0;

      if (isCelebrating) {
        // Joyful bouncing hop + playful tilt + cheerful spin!
        const hopPhase = elapsed * 4.4;
        const hop = Math.abs(Math.sin(hopPhase));
        jumpY = hop * 0.15;
        tiltZ = Math.sin(hopPhase) * 0.075;
        spinY = (elapsed * 1.15) % (Math.PI * 2);
        shadowScale = 1.0 - hop * 0.34;
      } else if (this.idleDrift && !this.userOverride && (this.mode === "hero" || this.activeStepInt === 5)) {
        const baseAz = this.mode === "hero" ? -18 : (this.data.steps[5]?.camera.az || -24);
        this.targetCam.az = baseAz + Math.sin(elapsed * 0.42) * (this.mode === "hero" ? 14 : 26);
      }

      this.cam.az += (this.targetCam.az - this.cam.az) * 0.10;
      this.cam.el += (this.targetCam.el - this.cam.el) * 0.10;
      this.cam.dist += (this.targetCam.dist - this.cam.dist) * 0.10;

      const az = (this.cam.az * Math.PI) / 180;
      const el = (this.cam.el * Math.PI) / 180;
      const portraitBoost =
        this.mode === "hero" && this.aspect && this.aspect < 0.85
          ? Math.min(1.28, 0.85 / Math.max(0.45, this.aspect))
          : 1.0;
      const d = this.cam.dist * portraitBoost;
      const eye = [
        d * Math.cos(el) * Math.sin(az),
        d * Math.sin(el) + 0.015,
        d * Math.cos(el) * Math.cos(az),
      ];
      const proj = mat4Perspective((36 * Math.PI) / 180, this.aspect || 1, 0.1, 20.0);
      const view = mat4LookAt(eye, [0, 0, 0], [0, 1, 0]);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      // Effective scroll coordinate (replayed cleanly on Step 0 when user clicks Replay)
      let effectiveS = this.stepValue;
      if (this.replayState && this.replayState.stepIdx === 0) {
        const u0 = clamp((nowMs - this.replayState.startMs) / this.replayState.durationMs, 0, 1);
        if (u0 >= 1) this.replayState.completed = true;
        effectiveS = u0 * 0.92;
      }

      // Emit live phase status for HUD
      if (this.mode === "assembly") {
        if (this.activeStepInt === 5) this._emitPhase("休憩");
        else if (this.activeStepInt === 9) this._emitPhase("完成");
        else if (this.replayState && this.replayState.stepIdx >= 1) {
          const rs = this.replayState;
          const u = clamp((nowMs - rs.startMs) / rs.durationMs, 0, 1);
          if (rs.stepIdx === 1) this._emitPhase(u >= 0.92 ? "顔完成" : "折り確認");
          else this._emitPhase(u < 0.60 ? "折り確認" : "接着");
        } else if (effectiveS < 1.0) {
          if (effectiveS < 0.36) this._emitPhase("切り出し");
          else if (effectiveS < 0.88) this._emitPhase("剥がす");
          else this._emitPhase("折り準備");
        } else if (effectiveS < 2.0) {
          this._emitPhase(effectiveS < 1.84 ? "折り確認" : "顔完成");
        } else {
          const local = clamp((effectiveS - this.activeStepInt) / 0.90, 0, 1);
          this._emitPhase(local < 0.58 ? "折り確認" : "接着");
        }
      }

      // Ground contact shadow (shrinks softly as bust jumps!)
      gl.useProgram(this.shadowProg);
      gl.uniformMatrix4fv(this.sLoc.uProj, false, proj);
      gl.uniformMatrix4fv(this.sLoc.uView, false, view);
      gl.uniform1f(this.sLoc.uScale, shadowScale);
      gl.uniform1f(this.sLoc.uStrength, this.mode === "assembly" && this.activeStepInt === 0 ? 0.06 : 0.12);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shadowBuf);
      gl.enableVertexAttribArray(this.sLoc.aPos);
      gl.vertexAttribPointer(this.sLoc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true);

      // 3D A4 Pattern Sheet: progressive cut trace -> reveal cutout hole -> glide downward as Part A peels away
      if (this.mode === "assembly" && this.sheetTex && effectiveS < 0.98) {
        const glideOut = easeOutCubic(clamp((effectiveS - 0.62) / 0.34, 0, 1));
        const sheetAlpha = 1.0 - glideOut;
        const sheetOffY = -0.34 * glideOut;
        if (sheetAlpha > 0.02) {
          gl.useProgram(this.meshProg);
          gl.uniformMatrix4fv(this.mLoc.uProj, false, proj);
          gl.uniformMatrix4fv(this.mLoc.uView, false, view);
          gl.uniform3f(this.mLoc.uOffset, 0, sheetOffY, 0);
          gl.uniform1f(this.mLoc.uJumpY, 0);
          gl.uniform1f(this.mLoc.uTiltZ, 0);
          gl.uniform1f(this.mLoc.uSpinY, 0);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, effectiveS >= 0.36 && this.sheetCutTex ? this.sheetCutTex : this.sheetTex);
          gl.uniform1i(this.mLoc.uTex, 0);
          gl.uniform1f(this.mLoc.uUsePartColor, 0.0);
          gl.uniform1f(this.mLoc.uAlpha, sheetAlpha);
          gl.uniform1f(this.mLoc.uIsSheet, 1.0);

          gl.bindBuffer(gl.ARRAY_BUFFER, this.sheetPosBuf);
          gl.enableVertexAttribArray(this.mLoc.aPos);
          gl.vertexAttribPointer(this.mLoc.aPos, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, this.sheetNormBuf);
          gl.enableVertexAttribArray(this.mLoc.aNorm);
          gl.vertexAttribPointer(this.mLoc.aNorm, 3, gl.FLOAT, false, 0, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, this.sheetUvBuf);
          gl.enableVertexAttribArray(this.mLoc.aUV);
          gl.vertexAttribPointer(this.mLoc.aUV, 2, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.TRIANGLES, 0, 6);

          // Crisp border + progressive Part A cut-trace outline
          gl.useProgram(this.lineProg);
          gl.uniformMatrix4fv(this.lLoc.uProj, false, proj);
          gl.uniformMatrix4fv(this.lLoc.uView, false, view);
          gl.uniform3f(this.lLoc.uOffset, 0, sheetOffY, 0);
          gl.uniform1f(this.lLoc.uJumpY, 0);
          gl.uniform1f(this.lLoc.uTiltZ, 0);
          gl.uniform1f(this.lLoc.uSpinY, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, this.sheetBorderBuf);
          gl.enableVertexAttribArray(this.lLoc.aPos);
          gl.vertexAttribPointer(this.lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
          gl.uniform4f(this.lLoc.uColor, 0.25, 0.28, 0.34, 0.58 * sheetAlpha);
          gl.drawArrays(gl.LINES, 0, 8);

          if (this.sheetHighlightBuf) {
            const totalSegs = Math.floor(this.sheetHighlightCount / 2);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.sheetHighlightBuf);
            gl.vertexAttribPointer(this.lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
            if (effectiveS <= 0.02) {
              const pulse = 0.55 + 0.45 * Math.sin(elapsed * 3.8);
              gl.uniform4f(this.lLoc.uColor, 0.0, 0.44, 0.95, (0.55 + 0.35 * pulse) * sheetAlpha);
              gl.drawArrays(gl.LINES, 0, this.sheetHighlightCount);
            } else if (effectiveS < 0.38) {
              // Base guide + bright cutting trace sweeping around Part A's perimeter
              gl.uniform4f(this.lLoc.uColor, 0.0, 0.44, 0.95, 0.34 * sheetAlpha);
              gl.drawArrays(gl.LINES, 0, this.sheetHighlightCount);
              const cutProg = clamp((effectiveS - 0.02) / 0.34, 0, 1);
              const drawVerts = Math.max(2, Math.floor(totalSegs * cutProg) * 2);
              gl.uniform4f(this.lLoc.uColor, 0.08, 0.12, 0.20, 0.94 * sheetAlpha);
              gl.drawArrays(gl.LINES, 0, Math.min(this.sheetHighlightCount, drawVerts));
            } else {
              const fadeLine = (1.0 - clamp((effectiveS - 0.38) / 0.18, 0, 1)) * sheetAlpha;
              if (fadeLine > 0.02) {
                gl.uniform4f(this.lLoc.uColor, 0.20, 0.24, 0.32, 0.55 * fadeLine);
                gl.drawArrays(gl.LINES, 0, this.sheetHighlightCount);
              }
            }
          }
        }
      }

      const items = this.islandBuffers
        .map((b) => ({ b, st: this._islandState(b.isl, nowMs, effectiveS) }))
        .filter((x) => x.st.alpha > 0.02);

      for (const item of items) {
        if (item.st.peel !== undefined && item.st.peel >= 0) {
          this._applyPeelToBuffer(item.b, item.st.peel);
        } else {
          this._applyFoldToBuffer(item.b, item.st.fold);
        }
      }

      const opaques = items.filter((x) => x.st.alpha >= 0.98);
      const trans = items.filter((x) => x.st.alpha < 0.98);
      const usePart = this.colorMode === "parts" ? 1.0 : 0.0;

      const drawMesh = ({ b, st }) => {
        gl.useProgram(this.meshProg);
        gl.uniformMatrix4fv(this.mLoc.uProj, false, proj);
        gl.uniformMatrix4fv(this.mLoc.uView, false, view);
        gl.uniform3fv(this.mLoc.uOffset, st.offset);
        gl.uniform1f(this.mLoc.uJumpY, jumpY);
        gl.uniform1f(this.mLoc.uTiltZ, tiltZ);
        gl.uniform1f(this.mLoc.uSpinY, spinY);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.tex);
        gl.uniform1i(this.mLoc.uTex, 0);
        gl.uniform3fv(this.mLoc.uPartColor, b.color);
        gl.uniform1f(this.mLoc.uUsePartColor, usePart);
        gl.uniform1f(this.mLoc.uAlpha, st.alpha);
        gl.uniform1f(this.mLoc.uIsSheet, 0.0);

        gl.bindBuffer(gl.ARRAY_BUFFER, b.posBuf);
        gl.enableVertexAttribArray(this.mLoc.aPos);
        gl.vertexAttribPointer(this.mLoc.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.normBuf);
        gl.enableVertexAttribArray(this.mLoc.aNorm);
        gl.vertexAttribPointer(this.mLoc.aNorm, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.uvBuf);
        gl.enableVertexAttribArray(this.mLoc.aUV);
        gl.vertexAttribPointer(this.mLoc.aUV, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, b.vertCount);

        gl.useProgram(this.lineProg);
        gl.uniformMatrix4fv(this.lLoc.uProj, false, proj);
        gl.uniformMatrix4fv(this.lLoc.uView, false, view);
        gl.uniform3fv(this.lLoc.uOffset, st.offset);
        gl.uniform1f(this.lLoc.uJumpY, jumpY);
        gl.uniform1f(this.lLoc.uTiltZ, tiltZ);
        gl.uniform1f(this.lLoc.uSpinY, spinY);
        gl.bindBuffer(gl.ARRAY_BUFFER, b.wireBuf);
        gl.enableVertexAttribArray(this.lLoc.aPos);
        gl.vertexAttribPointer(this.lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.uniform4f(this.lLoc.uColor, 0.10, 0.14, 0.22, (this.mode === "hero" ? 0.08 : (usePart > 0.5 ? 0.34 : 0.09)) * st.alpha);
        gl.drawArrays(gl.LINES, 0, b.wireCount);

        if (this.showFolds && this.mode === "assembly" && st.alpha > 0.35 && this.activeStepInt !== 9) {
          if (b.mtnBuf) {
            gl.bindBuffer(gl.ARRAY_BUFFER, b.mtnBuf);
            gl.vertexAttribPointer(this.lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
            gl.uniform4f(this.lLoc.uColor, 0.05, 0.56, 1.0, (st.active ? 0.98 : 0.62) * st.alpha);
            gl.drawArrays(gl.LINES, 0, b.mtnCount);
          }
          if (b.valBuf) {
            gl.bindBuffer(gl.ARRAY_BUFFER, b.valBuf);
            gl.vertexAttribPointer(this.lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
            gl.uniform4f(this.lLoc.uColor, 1.0, 0.18, 0.42, (st.active ? 0.98 : 0.66) * st.alpha);
            gl.drawArrays(gl.LINES, 0, b.valCount);
          }
        }
      };

      for (const item of opaques) drawMesh(item);
      if (trans.length) {
        gl.depthMask(false);
        for (const item of trans) drawMesh(item);
        gl.depthMask(true);
      }

      if (this.showSeams && this.mode === "assembly" && this.activeStepInt >= 1 && this.activeStepInt <= 8 && this.activeStepInt !== 5) {
        const stInfo = this.data.steps[this.activeStepInt];
        const nums = new Set();
        for (const isl of this.data.islands) {
          if (stInfo.parts.includes(isl.letter)) isl.attachNums.forEach((n) => nums.add(n));
        }
        gl.useProgram(this.lineProg);
        gl.uniformMatrix4fv(this.lLoc.uProj, false, proj);
        gl.uniformMatrix4fv(this.lLoc.uView, false, view);
        gl.uniform3f(this.lLoc.uOffset, 0, 0, 0);
        gl.uniform1f(this.lLoc.uJumpY, 0);
        gl.uniform1f(this.lLoc.uTiltZ, 0);
        gl.uniform1f(this.lLoc.uSpinY, 0);
        gl.uniform4f(this.lLoc.uColor, 1.0, 0.48, 0.05, 0.98);
        gl.disable(gl.DEPTH_TEST);
        gl.enableVertexAttribArray(this.lLoc.aPos);
        for (const n of nums) {
          const sb = this.seamBuffers.get(n);
          if (!sb) continue;
          gl.bindBuffer(gl.ARRAY_BUFFER, sb.buf);
          gl.vertexAttribPointer(this.lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.LINES, 0, 2);
        }
        gl.enable(gl.DEPTH_TEST);
      }

      // Detect scroll-driven docking completions (only for the currently active step)
      if (this.mode === "assembly" && !(this.replayState && this.replayState.stepIdx >= 1)) {
        for (const stNum of [1, 2, 3, 4, 6, 7, 8]) {
          const dockedAt = stNum === 1 ? 1.82 : stNum + 0.87;
          const resetAt = stNum === 1 ? 1.35 : stNum + 0.45;
          if (effectiveS >= dockedAt && !this.dockedSteps.has(stNum)) {
            this.dockedSteps.add(stNum);
            if (this.activeStepInt === stNum) this._triggerDockFx(stNum, nowMs);
          } else if (effectiveS < resetAt && this.dockedSteps.has(stNum)) {
            this.dockedSteps.delete(stNum);
          }
        }
      }

      // Render subtle docking electric current + spark burst
      if (this.dockFx) {
        const fxSec = (nowMs - this.dockFx.startMs) * 0.001;
        if (fxSec > this.dockFx.durationMs * 0.001) {
          this.dockFx = null;
        } else {
          gl.useProgram(this.lineProg);
          gl.uniformMatrix4fv(this.lLoc.uProj, false, proj);
          gl.uniformMatrix4fv(this.lLoc.uView, false, view);
          gl.uniform3f(this.lLoc.uOffset, 0, 0, 0);
          gl.uniform1f(this.lLoc.uJumpY, 0);
          gl.uniform1f(this.lLoc.uTiltZ, 0);
          gl.uniform1f(this.lLoc.uSpinY, 0);
          gl.disable(gl.DEPTH_TEST);
          gl.enableVertexAttribArray(this.lLoc.aPos);

          // Micro electric current racing along the joined seam edges (first 420ms)
          if (fxSec < 0.42) {
            const boltFade = 1.0 - fxSec / 0.42;
            const segsPerEdge = 5;
            const tickSeed = Math.floor(fxSec * 28);
            const pseudo = (k) => {
              const x = Math.sin(k * 127.1 + tickSeed * 311.7) * 43758.5453;
              return (x - Math.floor(x)) * 2.0 - 1.0;
            };
            let bPtr = 0;
            for (let ei = 0; ei < this.dockFx.seams.length && bPtr + segsPerEdge * 6 <= this.boltArr.length; ei++) {
              const ep = this.dockFx.seams[ei];
              let px = ep.p0[0], py = ep.p0[1], pz = ep.p0[2];
              for (let sIdx = 1; sIdx <= segsPerEdge; sIdx++) {
                const u = sIdx / segsPerEdge;
                let nx = ep.p0[0] + (ep.p1[0] - ep.p0[0]) * u;
                let ny = ep.p0[1] + (ep.p1[1] - ep.p0[1]) * u;
                let nz = ep.p0[2] + (ep.p1[2] - ep.p0[2]) * u;
                if (sIdx < segsPerEdge) {
                  const amp = 0.014;
                  nx += pseudo(ei * 31 + sIdx * 3) * amp;
                  ny += pseudo(ei * 31 + sIdx * 3 + 1) * amp;
                  nz += pseudo(ei * 31 + sIdx * 3 + 2) * amp;
                }
                this.boltArr[bPtr++] = px; this.boltArr[bPtr++] = py; this.boltArr[bPtr++] = pz;
                this.boltArr[bPtr++] = nx; this.boltArr[bPtr++] = ny; this.boltArr[bPtr++] = nz;
                px = nx; py = ny; pz = nz;
              }
            }
            if (bPtr > 0) {
              gl.bindBuffer(gl.ARRAY_BUFFER, this.boltBuf);
              gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.boltArr.subarray(0, bPtr));
              gl.vertexAttribPointer(this.lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
              gl.uniform4f(this.lLoc.uColor, 0.58, 0.94, 1.0, boltFade * 0.92);
              gl.drawArrays(gl.LINES, 0, bPtr / 3);
            }
          }

          // Delicate warm-gold welding sparks radiating off seam midpoints
          let sPtr = 0;
          const grav = -1.15;
          for (let i = 0; i < this.dockFx.sparks.length; i++) {
            const sp = this.dockFx.sparks[i];
            if (fxSec > sp.life) continue;
            const t0 = Math.max(0, fxSec - 0.036);
            const t1 = fxSec;
            this.sparkArr[sPtr++] = sp.ox + sp.vx * t0;
            this.sparkArr[sPtr++] = sp.oy + sp.vy * t0 + 0.5 * grav * t0 * t0;
            this.sparkArr[sPtr++] = sp.oz + sp.vz * t0;
            this.sparkArr[sPtr++] = sp.ox + sp.vx * t1;
            this.sparkArr[sPtr++] = sp.oy + sp.vy * t1 + 0.5 * grav * t1 * t1;
            this.sparkArr[sPtr++] = sp.oz + sp.vz * t1;
          }
          if (sPtr > 0) {
            const sparkFade = clamp(1.0 - fxSec / 0.62, 0, 1);
            gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuf);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sparkArr.subarray(0, sPtr));
            gl.vertexAttribPointer(this.lLoc.aPos, 3, gl.FLOAT, false, 0, 0);
            gl.uniform4f(this.lLoc.uColor, 1.0, 0.86, 0.42, sparkFade * 0.96);
            gl.drawArrays(gl.LINES, 0, sPtr / 3);
          }

          gl.enable(gl.DEPTH_TEST);
        }
      }
    }

    _startLoop() {
      const tick = () => {
        this._render();
        this._raf = requestAnimationFrame(tick);
      };
      this._raf = requestAnimationFrame(tick);
    }
  }

  window.PapercraftViewer3D = PapercraftViewer3D;
})();
