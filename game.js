'use strict';


    try {
      // =========================================================================
      // 1. RENDERER, SCENE & DEMONOLOGY LIGHTING ATMOSPHERE
      // =========================================================================
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x060a14);
      scene.fog = new THREE.FogExp2(0x060a14, 0.022);

      const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.08, 250);
      camera.rotation.order = 'YXZ';
      camera.position.set(-1.3, 1.65, 11.4);

      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1)); // [L] lowers it further
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      document.body.appendChild(renderer.domElement);

      // =========================================================================
      // 2. ULTRA-HD PROCEDURAL PBR TEXTURE ENGINE (1024px ALBEDO + NORMAL + ROUGHNESS)
      // =========================================================================
      function heightToNormalCanvas(heightCanvas, strength = 2.6) {
        const w = heightCanvas.width, h = heightCanvas.height;
        const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
        const outCanvas = document.createElement('canvas');
        outCanvas.width = w; outCanvas.height = h;
        const outCtx = outCanvas.getContext('2d');
        const outImg = outCtx.createImageData(w, h);
        const dst = outImg.data;

        const lum = (x, y) => {
          const xi = (x + w) % w, yi = (y + h) % h;
          return src[(yi * w + xi) * 4] / 255;
        };

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const dX = (lum(x + 1, y) - lum(x - 1, y)) * strength;
            const dY = (lum(x, y + 1) - lum(x, y - 1)) * strength;
            const invLen = 1 / Math.sqrt(dX * dX + dY * dY + 1);
            const idx = (y * w + x) * 4;
            dst[idx]     = ((-dX * invLen) * 0.5 + 0.5) * 255;
            dst[idx + 1] = ((-dY * invLen) * 0.5 + 0.5) * 255;
            dst[idx + 2] = (invLen * 0.5 + 0.5) * 255;
            dst[idx + 3] = 255;
          }
        }
        outCtx.putImageData(outImg, 0, 0);
        return outCanvas;
      }

      function createHardwoodSet() {
        const size = 1024;
        const colC = document.createElement('canvas'); colC.width = colC.height = size;
        const hgtC = document.createElement('canvas'); hgtC.width = hgtC.height = size;
        const rghC = document.createElement('canvas'); rghC.width = rghC.height = size;
        const cCtx = colC.getContext('2d'), hCtx = hgtC.getContext('2d'), rCtx = rghC.getContext('2d');

        const rows = 12, plankH = size / rows;
        const tones = ['#3d2718', '#332013', '#462e1d', '#2d1c10', '#40291a'];

        for (let r = 0; r < rows; r++) {
          const y = r * plankH;
          const joints = [0, ((r * 313) % 450) + 180, size];
          for (let j = 0; j < joints.length - 1; j++) {
            const x0 = joints[j], pw = joints[j + 1] - x0;
            cCtx.fillStyle = tones[(r + j) % tones.length];
            cCtx.fillRect(x0, y, pw, plankH);

            const baseH = 145 + ((r * 23 + j * 41) % 35);
            hCtx.fillStyle = `rgb(${baseH},${baseH},${baseH})`;
            hCtx.fillRect(x0, y, pw, plankH);

            const baseR = 95 + ((r * 19 + j * 29) % 35);
            rCtx.fillStyle = `rgb(${baseR},${baseR},${baseR})`;
            rCtx.fillRect(x0, y, pw, plankH);

            for (let g = 0; g < 65; g++) {
              const gy = y + Math.random() * plankH;
              const dark = Math.random() > 0.35;
              cCtx.strokeStyle = dark ? 'rgba(14,8,4,0.28)' : 'rgba(110,75,45,0.14)';
              cCtx.lineWidth = 0.8 + Math.random() * 1.5;
              cCtx.beginPath(); cCtx.moveTo(x0, gy);
              cCtx.bezierCurveTo(x0 + pw * 0.33, gy + (Math.random() - 0.5) * 6, x0 + pw * 0.66, gy + (Math.random() - 0.5) * 6, x0 + pw, gy);
              cCtx.stroke();

              hCtx.strokeStyle = dark ? 'rgba(85,85,85,0.35)' : 'rgba(205,205,205,0.2)';
              hCtx.beginPath(); hCtx.moveTo(x0, gy); hCtx.lineTo(x0 + pw, gy); hCtx.stroke();
            }

            cCtx.strokeStyle = '#110a05'; cCtx.lineWidth = 2.5;
            cCtx.strokeRect(x0 + 1, y + 1, pw - 2, plankH - 2);
            hCtx.strokeStyle = 'rgb(20,20,20)'; hCtx.lineWidth = 3;
            hCtx.strokeRect(x0 + 1, y + 1, pw - 2, plankH - 2);
            rCtx.strokeStyle = 'rgb(235,235,235)'; rCtx.lineWidth = 3;
            rCtx.strokeRect(x0 + 1, y + 1, pw - 2, plankH - 2);
          }
        }

        const map = new THREE.CanvasTexture(colC);
        const normalMap = new THREE.CanvasTexture(heightToNormalCanvas(hgtC, 2.8));
        const roughnessMap = new THREE.CanvasTexture(rghC);
        [map, normalMap, roughnessMap].forEach(t => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(7, 7);
          t.anisotropy = 8;
        });
        return new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.85, 0.85), roughnessMap, roughness: 0.44, metalness: 0.04 });
      }

      function createWallpaperMaterial(bgHex, patternHex, accentHex, style = 'damask', repeatX = 6, repeatY = 2) {
        const size = 512;
        const colC = document.createElement('canvas'); colC.width = colC.height = size;
        const hgtC = document.createElement('canvas'); hgtC.width = hgtC.height = size;
        const cCtx = colC.getContext('2d'), hCtx = hgtC.getContext('2d');

        cCtx.fillStyle = bgHex; cCtx.fillRect(0, 0, size, size);
        hCtx.fillStyle = 'rgb(120,120,120)'; hCtx.fillRect(0, 0, size, size);

        for (let i = 0; i < 16000; i++) {
          const x = Math.random() * size, y = Math.random() * size;
          cCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
          cCtx.fillRect(x, y, 2, 1);
          hCtx.fillStyle = Math.random() > 0.5 ? 'rgb(142,142,142)' : 'rgb(102,102,102)';
          hCtx.fillRect(x, y, 2, 1);
        }

        if (style === 'damask') {
          cCtx.strokeStyle = patternHex; cCtx.fillStyle = accentHex;
          hCtx.strokeStyle = 'rgb(215,215,215)'; hCtx.fillStyle = 'rgb(195,195,195)';
          for (let gx = 0; gx < 4; gx++) {
            for (let gy = 0; gy < 4; gy++) {
              const cx = gx * 128 + 64 + (gy % 2) * 32;
              const cy = gy * 128 + 64;
              cCtx.lineWidth = 2.2; hCtx.lineWidth = 2.8;
              [cCtx, hCtx].forEach(ctx => {
                ctx.beginPath();
                ctx.moveTo(cx, cy - 34);
                ctx.quadraticCurveTo(cx + 26, cy, cx, cy + 34);
                ctx.quadraticCurveTo(cx - 26, cy, cx, cy - 34);
                ctx.stroke();
                ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
              });
            }
          }
        } else if (style === 'stripe') {
          for (let x = 0; x < size; x += 32) {
            cCtx.fillStyle = patternHex; cCtx.fillRect(x, 0, 10, size);
            cCtx.fillStyle = accentHex; cCtx.fillRect(x + 12, 0, 2, size);
            hCtx.fillStyle = 'rgb(175,175,175)'; hCtx.fillRect(x, 0, 10, size);
          }
        } else if (style === 'plaster') {
          for (let i = 0; i < 450; i++) {
            const x = Math.random() * size, y = Math.random() * size, r = 6 + Math.random() * 18;
            cCtx.fillStyle = patternHex;
            cCtx.beginPath(); cCtx.arc(x, y, r, 0, Math.PI * 2); cCtx.fill();
            hCtx.fillStyle = 'rgb(155,155,155)';
            hCtx.beginPath(); hCtx.arc(x, y, r, 0, Math.PI * 2); hCtx.fill();
          }
        }

        const map = new THREE.CanvasTexture(colC);
        const normalMap = new THREE.CanvasTexture(heightToNormalCanvas(hgtC, 2.2));
        [map, normalMap].forEach(t => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.repeat.set(repeatX, repeatY);
          t.anisotropy = 8;
        });
        return new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.78, metalness: 0.04 });
      }

      function createSixPanelDoorMaterial(woodBase = '#543520', woodDark = '#2b190d', woodLight = '#734b2f') {
        const w = 512, h = 1024;
        const colC = document.createElement('canvas'); colC.width = w; colC.height = h;
        const hgtC = document.createElement('canvas'); hgtC.width = w; hgtC.height = h;
        const cCtx = colC.getContext('2d'), hCtx = hgtC.getContext('2d');

        cCtx.fillStyle = woodBase; cCtx.fillRect(0, 0, w, h);
        hCtx.fillStyle = 'rgb(165,165,165)'; hCtx.fillRect(0, 0, w, h);

        for (let i = 0; i < 420; i++) {
          const x = Math.random() * w;
          cCtx.strokeStyle = Math.random() > 0.4 ? woodDark : woodLight;
          cCtx.globalAlpha = 0.24;
          cCtx.lineWidth = 1 + Math.random() * 2.2;
          cCtx.beginPath(); cCtx.moveTo(x, 0);
          cCtx.bezierCurveTo(x + (Math.random() - 0.5) * 14, h * 0.33, x + (Math.random() - 0.5) * 14, h * 0.66, x, h);
          cCtx.stroke();

          hCtx.strokeStyle = Math.random() > 0.5 ? 'rgb(140,140,140)' : 'rgb(190,190,190)';
          hCtx.globalAlpha = 0.3;
          hCtx.beginPath(); hCtx.moveTo(x, 0); hCtx.lineTo(x, h); hCtx.stroke();
        }
        cCtx.globalAlpha = 1; hCtx.globalAlpha = 1;

        const cols = [62, 276], pw = 174;
        const rows = [
          { y: 68,  ph: 210 },
          { y: 325, ph: 320 },
          { y: 695, ph: 245 }
        ];

        cols.forEach(px => {
          rows.forEach(({ y: py, ph }) => {
            cCtx.fillStyle = woodDark;
            cCtx.fillRect(px - 8, py - 8, pw + 16, ph + 16);
            hCtx.fillStyle = 'rgb(65,65,65)';
            hCtx.fillRect(px - 8, py - 8, pw + 16, ph + 16);

            cCtx.fillStyle = woodLight;
            cCtx.fillRect(px, py, pw, ph);
            hCtx.fillStyle = 'rgb(215,215,215)';
            hCtx.fillRect(px, py, pw, ph);

            cCtx.strokeStyle = woodDark; cCtx.lineWidth = 3;
            cCtx.strokeRect(px + 10, py + 10, pw - 20, ph - 20);
            hCtx.strokeStyle = 'rgb(110,110,110)'; hCtx.lineWidth = 3;
            hCtx.strokeRect(px + 10, py + 10, pw - 20, ph - 20);
          });
        });

        const map = new THREE.CanvasTexture(colC);
        const normalMap = new THREE.CanvasTexture(heightToNormalCanvas(hgtC, 3.2));
        map.anisotropy = 8; normalMap.anisotropy = 8;
        return new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.42, metalness: 0.06 });
      }

      function createFabricMaterial(baseHex, weaveHex, repeat = 6) {
        const size = 256;
        const colC = document.createElement('canvas'); colC.width = colC.height = size;
        const hgtC = document.createElement('canvas'); hgtC.width = hgtC.height = size;
        const cCtx = colC.getContext('2d'), hCtx = hgtC.getContext('2d');
        cCtx.fillStyle = baseHex; cCtx.fillRect(0, 0, size, size);
        hCtx.fillStyle = 'rgb(128,128,128)'; hCtx.fillRect(0, 0, size, size);

        for (let y = 0; y < size; y += 4) {
          for (let x = 0; x < size; x += 4) {
            const alt = ((x + y) / 4) % 2 === 0;
            cCtx.fillStyle = alt ? weaveHex : 'rgba(255,255,255,0.06)';
            cCtx.fillRect(x, y, 3, 3);
            hCtx.fillStyle = alt ? 'rgb(185,185,185)' : 'rgb(80,80,80)';
            hCtx.fillRect(x, y, 3, 3);
          }
        }
        const map = new THREE.CanvasTexture(colC);
        const normalMap = new THREE.CanvasTexture(heightToNormalCanvas(hgtC, 1.6));
        [map, normalMap].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); });
        return new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.92, metalness: 0.02 });
      }

      function createTileMaterial(mode = 'octagon', repeat = 6) {
        const size = 512;
        const colC = document.createElement('canvas'); colC.width = colC.height = size;
        const hgtC = document.createElement('canvas'); hgtC.width = hgtC.height = size;
        const cCtx = colC.getContext('2d'), hCtx = hgtC.getContext('2d');

        if (mode === 'octagon') {
          cCtx.fillStyle = '#d4d8de'; cCtx.fillRect(0, 0, size, size);
          hCtx.fillStyle = 'rgb(205,205,205)'; hCtx.fillRect(0, 0, size, size);
          const step = 128;
          cCtx.strokeStyle = '#64748b'; cCtx.lineWidth = 4;
          hCtx.strokeStyle = 'rgb(45,45,45)'; hCtx.lineWidth = 5;
          for (let y = 0; y <= size; y += step) {
            for (let x = 0; x <= size; x += step) {
              cCtx.strokeRect(x, y, step, step);
              hCtx.strokeRect(x, y, step, step);
              cCtx.fillStyle = '#1e242b';
              cCtx.beginPath();
              cCtx.moveTo(x, y - 22); cCtx.lineTo(x + 22, y); cCtx.lineTo(x, y + 22); cCtx.lineTo(x - 22, y);
              cCtx.closePath(); cCtx.fill();
            }
          }
        } else {
          cCtx.fillStyle = '#cbd5e1'; cCtx.fillRect(0, 0, size, size);
          hCtx.fillStyle = 'rgb(40,40,40)'; hCtx.fillRect(0, 0, size, size);
          const rows = 8, cols = 4, bh = size / rows, bw = size / cols;
          for (let r = 0; r < rows; r++) {
            const off = (r % 2) * (bw * 0.5);
            for (let c = -1; c <= cols; c++) {
              cCtx.fillStyle = (r + c) % 3 === 0 ? '#e2e8f0' : '#f1f5f9';
              cCtx.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
              hCtx.fillStyle = 'rgb(215,215,215)';
              hCtx.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
            }
          }
        }
        const map = new THREE.CanvasTexture(colC);
        const normalMap = new THREE.CanvasTexture(heightToNormalCanvas(hgtC, 2.4));
        [map, normalMap].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); });
        return new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.22, metalness: 0.08 });
      }

      function createStainlessSteelMaterial() {
        const size = 512;
        const colC = document.createElement('canvas'); colC.width = colC.height = size;
        const hgtC = document.createElement('canvas'); hgtC.width = hgtC.height = size;
        const cCtx = colC.getContext('2d'), hCtx = hgtC.getContext('2d');
        cCtx.fillStyle = '#aeb6bf'; cCtx.fillRect(0, 0, size, size);
        hCtx.fillStyle = 'rgb(128,128,128)'; hCtx.fillRect(0, 0, size, size);
        for (let y = 0; y < size; y++) {
          const v = 165 + Math.floor((Math.random() - 0.5) * 24);
          cCtx.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
          cCtx.fillRect(0, y, size, 1);
          const hv = 115 + Math.floor(Math.random() * 26);
          hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
          hCtx.fillRect(0, y, size, 1);
        }
        const map = new THREE.CanvasTexture(colC);
        const normalMap = new THREE.CanvasTexture(heightToNormalCanvas(hgtC, 1.2));
        return new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.28, metalness: 0.85 });
      }

      // =========================================================================
      // 3. MATERIAL PALETTE
      // =========================================================================
      const MAT = {
        floorWood: createHardwoodSet(),
        wallBedroomWP: createWallpaperMaterial('#dcd5c3', 'rgba(165,152,126,0.35)', 'rgba(130,115,90,0.28)', 'damask', 5, 2),
        wallLivingDarkWP: createWallpaperMaterial('#eef1f5', 'rgba(195,203,214,0.45)', 'rgba(255,255,255,0.6)', 'stripe', 8, 2),
        wallLivingCreamWP: createWallpaperMaterial('#dad6cc', 'rgba(180,175,165,0.35)', 'rgba(150,145,135,0.25)', 'plaster', 5, 2),
        wallLaundryYellowWP: createWallpaperMaterial('#c2a944', 'rgba(148,124,34,0.45)', 'rgba(235,214,120,0.28)', 'damask', 4, 2),
        wallOfficeWP: createWallpaperMaterial('#4b5866', 'rgba(60,72,84,0.5)', 'rgba(110,126,142,0.28)', 'stripe', 6, 2),
        wallFoyerWP: createWallpaperMaterial('#cfc9bc', 'rgba(175,168,154,0.35)', 'rgba(145,138,125,0.25)', 'damask', 6, 2),
        wallPantryWP: createWallpaperMaterial('#c4c9cf', 'rgba(155,162,170,0.35)', 'rgba(130,138,146,0.25)', 'plaster', 4, 2),
        tileOctagon: createTileMaterial('octagon', 4),
        tileSubway: createTileMaterial('subway', 5),
        doorSixPanel: createSixPanelDoorMaterial('#593822', '#26150a', '#7a5033'),
        doorGreenFront: createSixPanelDoorMaterial('#1f5e3b', '#0d2e1c', '#2e7d50'),
        oakFurniture: createSixPanelDoorMaterial('#785133', '#452c19', '#946744'),
        cabinetWood: createSixPanelDoorMaterial('#8c5e3c', '#52341e', '#a8744d'),
        trimWhite: new THREE.MeshStandardMaterial({ color: 0xe6e8ec, roughness: 0.42 }),
        ceilingPopcorn: createWallpaperMaterial('#c8ccd1', 'rgba(165,170,176,0.4)', 'rgba(220,224,230,0.3)', 'plaster', 10, 10),
        sofaGrey: createFabricMaterial('#b8bcc4', 'rgba(90,95,105,0.28)', 8),
        rugCream: createFabricMaterial('#cfc7b8', 'rgba(135,126,110,0.35)', 10),
        rugMauve: createFabricMaterial('#543844', 'rgba(35,20,27,0.42)', 10),
        curtainBlack: createFabricMaterial('#0d0f12', 'rgba(35,38,44,0.45)', 6),
        graniteCounter: createWallpaperMaterial('#d8dde3', 'rgba(140,148,158,0.45)', 'rgba(70,76,84,0.35)', 'plaster', 4, 2),
        marbleCabinet: createWallpaperMaterial('#eef2f6', 'rgba(100,116,139,0.48)', 'rgba(51,65,85,0.35)', 'plaster', 3, 2),
        stainlessSteel: createStainlessSteelMaterial(),
        metalBrushed: new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.32, metalness: 0.82 }),
        applianceWhite: new THREE.MeshStandardMaterial({ color: 0xe2e6ec, roughness: 0.28, metalness: 0.12 }),
        glassDark: new THREE.MeshStandardMaterial({ color: 0x080a0d, roughness: 0.12, metalness: 0.78 }),
        gold: new THREE.MeshStandardMaterial({ color: 0xd9b338, roughness: 0.22, metalness: 0.88 })
      };

      // =========================================================================
      // 4. COLLISION, WALL, DOOR & SWITCH ARCHITECTURE
      // =========================================================================
      const colliders = [];
      const interactiveObjects = [];
      const doors = [];
      const roomLights = {};

      function addCollider(minX, maxX, minZ, maxZ) {
        const col = { minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ), active: true };
        colliders.push(col);
        return col;
      }

      function addSolidBox(w, h, d, mat, x, y, z, solid = true, castShadow = true) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = castShadow;
        mesh.receiveShadow = true;
        scene.add(mesh);
        if (solid) addCollider(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
        return mesh;
      }

      function addWall(x1, z1, x2, z2, mat, height = 3.2, thick = 0.22) {
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
        const angle = Math.atan2(dx, dz);

        const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(thick, height, len + thick * 0.4), mat);
        wallMesh.position.set(cx, height / 2, cz);
        wallMesh.rotation.y = angle;
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        scene.add(wallMesh);

        const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(thick + 0.025, 0.14, len + thick * 0.45), MAT.trimWhite);
        baseMesh.position.set(cx, 0.07, cz);
        baseMesh.rotation.y = angle;
        scene.add(baseMesh);

        if (Math.abs(dx) < 0.05 || Math.abs(dz) < 0.05) {
          addCollider(cx - (Math.abs(dx) > 0.05 ? len / 2 : thick / 2), cx + (Math.abs(dx) > 0.05 ? len / 2 : thick / 2),
                      cz - (Math.abs(dz) > 0.05 ? len / 2 : thick / 2), cz + (Math.abs(dz) > 0.05 ? len / 2 : thick / 2));
        } else {
          const steps = Math.ceil(len / 0.18);
          for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const px = x1 + dx * t, pz = z1 + dz * t;
            addCollider(px - 0.14, px + 0.14, pz - 0.14, pz + 0.14);
          }
        }
      }

      function addDoor(x1, z1, x2, z2, swingDir = 1, label = 'Door', customMat = MAT.doorSixPanel, headerMat = MAT.trimWhite, isFrontDoor = false) {
        const dx = x2 - x1, dz = z2 - z1;
        const width = Math.hypot(dx, dz);
        const angle = Math.atan2(dx, dz);
        const doorH = 2.24;

        addWall(x1, z1, x2, z2, headerMat, 3.2 - doorH, 0.22);
        scene.children[scene.children.length - 2].position.y = doorH + (3.2 - doorH) / 2;
        scene.children[scene.children.length - 1].visible = false;
        colliders.pop();

        [0, 1].forEach(end => {
          const jx = end === 0 ? x1 : x2, jz = end === 0 ? z1 : z2;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, doorH, 0.08), MAT.trimWhite);
          post.position.set(jx, doorH / 2, jz);
          post.rotation.y = angle;
          scene.add(post);
        });

        const pivot = new THREE.Group();
        pivot.position.set(x1, 0, z1);
        pivot.rotation.y = angle;
        scene.add(pivot);

        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.085, doorH, width - 0.04), customMat);
        leaf.position.set(0, doorH / 2, width / 2);
        leaf.castShadow = true;
        leaf.receiveShadow = true;
        pivot.add(leaf);

        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.12), MAT.gold);
        handle.position.set(0, 1.02, width - 0.16);
        pivot.add(handle);

        const doorCols = [];
        const steps = Math.ceil(width / 0.18);
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const px = x1 + dx * t, pz = z1 + dz * t;
          doorCols.push(addCollider(px - 0.12, px + 0.12, pz - 0.12, pz + 0.12));
        }

        const doorObj = {
          pivot, leaf, doorCols,
          isFrontDoor,
          lockedByHunt: false,
          baseRotY: angle,
          open: false,
          currentOffset: 0,
          targetOffset: 0,
          swingAngle: swingDir * (Math.PI * 0.48),
          promptText: `[E] Open / Close ${label}`,
          onInteract() {
            if (this.lockedByHunt) {
              showToast('The Front Door is deadbolted shut during a Hunt!');
              playToolSound('switch');
              return;
            }
            this.open = !this.open;
            this.targetOffset = this.open ? this.swingAngle : 0;
            this.doorCols.forEach(c => c.active = !this.open);
            playToolSound(this.open ? 'doorOpen' : 'doorClose');
          }
        };
        leaf.userData.interactable = doorObj;
        interactiveObjects.push(leaf);
        doors.push(doorObj);
        return doorObj;
      }

      function addLightSwitch(x, z, rotY, roomKey, roomTitle) {
        const grp = new THREE.Group();
        grp.position.set(x, 1.28, z);
        grp.rotation.y = rotY;
        scene.add(grp);

        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.16, 0.1), MAT.trimWhite);
        grp.add(plate);
        const toggle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.025), MAT.trimWhite);
        toggle.position.set(0.015, 0.01, 0);
        toggle.rotation.z = 0.35;
        grp.add(toggle);

        const hitBox = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.22), new THREE.MeshBasicMaterial({ visible: false }));
        grp.add(hitBox);

        const swObj = {
          toggle, roomKey,
          promptText: `[E] Toggle ${roomTitle} Light`,
          onInteract() {
            const room = roomLights[roomKey];
            if (!room) return;
            if (!breakerOn) { showToast('Power is OFF! Flip the Fuse Box in the Pantry.'); return; }
            room.on = !room.on;
            toggle.rotation.z = room.on ? 0.35 : -0.35;
            updateLightingState();
          }
        };
        if (roomLights[roomKey]) {
          roomLights[roomKey].toggles.push(toggle);
        }
        hitBox.userData.interactable = swObj;
        interactiveObjects.push(hitBox);
      }

      // =========================================================================
      // 4B. EXACT 1:1 JUNIPER ROAD BLUEPRINT FLOORPLAN
      // =========================================================================
      const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 13.8), MAT.floorWood);
      mainFloor.rotation.x = -Math.PI / 2;
      mainFloor.receiveShadow = true;
      scene.add(mainFloor);

      const mainCeiling = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 13.8), MAT.ceilingPopcorn);
      mainCeiling.rotation.x = Math.PI / 2;
      mainCeiling.position.y = 3.2;
      scene.add(mainCeiling);

      function addWindowedExteriorWall(x1, z1, x2, z2, mat, windows = []) {
        const isHorizontal = Math.abs(z2 - z1) < 0.05;
        let cur = isHorizontal ? x1 : z1;
        const end = isHorizontal ? x2 : z2;
        const fixed = isHorizontal ? z1 : x1;
        const sorted = [...windows].sort((a, b) => a.center - b.center);

        sorted.forEach(w => {
          const wStart = w.center - w.width / 2;
          const wEnd = w.center + w.width / 2;
          if (wStart > cur + 0.01) {
            if (isHorizontal) addWall(cur, fixed, wStart, fixed, mat);
            else addWall(fixed, cur, fixed, wStart, mat);
          }
          const sillH = w.y - w.height / 2;
          const headY = w.y + w.height / 2;
          const headH = 3.2 - headY;
          if (isHorizontal) {
            addSolidBox(w.width, sillH, 0.22, mat, w.center, sillH / 2, fixed, true);
            addSolidBox(w.width, 0.14, 0.245, MAT.trimWhite, w.center, 0.07, fixed, false);
            addSolidBox(w.width, headH, 0.22, mat, w.center, headY + headH / 2, fixed, false);
          } else {
            addSolidBox(0.22, sillH, w.width, mat, fixed, sillH / 2, w.center, true);
            addSolidBox(0.245, 0.14, w.width, MAT.trimWhite, fixed, 0.07, w.center, false);
            addSolidBox(0.22, headH, w.width, mat, fixed, headY + headH / 2, w.center, false);
          }
          cur = wEnd;
        });

        if (end > cur + 0.01) {
          if (isHorizontal) addWall(cur, fixed, end, fixed, mat);
          else addWall(fixed, cur, fixed, end, mat);
        }
      }

      addWindowedExteriorWall(-7.5, -6.8, 7.5, -6.8, MAT.wallBedroomWP, [
        { center: -5.6, width: 1.44, y: 1.85, height: 1.38 },
        { center: -3.1, width: 1.44, y: 1.85, height: 1.38 }
      ]);
      addWall(-7.5, -6.8, -7.5, -2.2, MAT.wallBedroomWP);
      addWindowedExteriorWall(-7.5, -2.2, -7.5, 2.2, MAT.tileSubway, [
        { center: 0.1, width: 1.38, y: 1.75, height: 1.18 }
      ]);
      addWall(-7.5, 2.2, -7.5, 6.8, MAT.wallOfficeWP);
      addWindowedExteriorWall(7.5, -6.8, 7.5, 6.8, MAT.wallLivingDarkWP, [
        { center: -4.1, width: 4.2, y: 1.5, height: 2.35 }
      ]);

      addWindowedExteriorWall(-7.5, 6.8, -2.6, 6.8, MAT.wallOfficeWP, [
        { center: -5.05, width: 3.4, y: 1.55, height: 2.35 }
      ]);
      addWall(-2.6, 6.8, -2.06, 6.8, MAT.wallLivingDarkWP);
      const frontDoorObj = addDoor(-2.0, 6.8, -0.6, 6.8, 1, 'Front Entrance Door', MAT.doorGreenFront, MAT.wallLivingDarkWP, true);
      addWall(-0.54, 6.8, 7.5, 6.8, MAT.wallLivingDarkWP);

      // =========================================================================
      // 4C. ATMOSPHERIC EXTERIOR WORLD
      // =========================================================================
      const exteriorGroundMat = createFabricMaterial('#162618', 'rgba(10,18,12,0.55)', 36);
      const exteriorGround = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), exteriorGroundMat);
      exteriorGround.rotation.x = -Math.PI / 2;
      exteriorGround.position.y = -0.05;
      scene.add(exteriorGround);

      // =========================================================================
      // 4D. LIVELY SUBURBAN NEIGHBORHOOD ENVIRONMENT (OUTSIDE PROPERTY FENCE)
      // =========================================================================
      const asphaltMat = createWallpaperMaterial('#1e2229', 'rgba(15,17,22,0.75)', 'rgba(71,85,105,0.25)', 'plaster', 24, 24);
      const sidewalkMat = createWallpaperMaterial('#94a3b8', 'rgba(100,116,139,0.45)', 'rgba(203,213,225,0.35)', 'plaster', 16, 16);
      const roadLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

      // Main Suburban Street (South of Front Yard) & Cross Avenue (West & East)
      addSolidBox(130, 0.04, 8.2, asphaltMat, 0, -0.03, 18.4, false, false);
      addSolidBox(130, 0.06, 1.5, sidewalkMat, 0, -0.01, 14.0, false, false);
      addSolidBox(130, 0.06, 1.5, sidewalkMat, 0, -0.01, 22.8, false, false);

      // Cross Streets (West & East)
      addSolidBox(7.8, 0.04, 110, asphaltMat, -20.5, -0.03, 0, false, false);
      addSolidBox(1.4, 0.06, 110, sidewalkMat, -16.1, -0.01, 0, false, false);
      addSolidBox(7.8, 0.04, 110, asphaltMat, 20.5, -0.03, 0, false, false);
      addSolidBox(1.4, 0.06, 110, sidewalkMat, 16.1, -0.01, 0, false, false);

      // Dashed Yellow Center Road Lines
      for (let rx = -58; rx <= 58; rx += 4.2) {
        if (Math.abs(rx + 20.5) < 4.5 || Math.abs(rx - 20.5) < 4.5) continue;
        addSolidBox(2.1, 0.045, 0.14, roadLineMat, rx, -0.025, 18.4, false, false);
      }
      for (let rz = -48; rz <= 48; rz += 4.2) {
        if (Math.abs(rz - 18.4) < 4.5) continue;
        addSolidBox(0.14, 0.045, 2.1, roadLineMat, -20.5, -0.025, rz, false, false);
        addSolidBox(0.14, 0.045, 2.1, roadLineMat, 20.5, -0.025, rz, false, false);
      }

      // Streetlights along Juniper Road & Cross Streets
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 });
      const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      [
        [-13.5, 14.2, 0], [-4.2, 14.2, 0], [5.8, 14.2, 0], [13.5, 14.2, 0],
        [-9.5, 22.6, Math.PI], [2.5, 22.6, Math.PI], [12.0, 22.6, Math.PI],
        [-16.3, -8.5, Math.PI / 2], [-16.3, 4.5, Math.PI / 2],
        [16.3, -8.5, -Math.PI / 2], [16.3, 4.5, -Math.PI / 2]
      ].forEach(([sx, sz, sRot], idx) => {
        const slGrp = new THREE.Group();
        slGrp.position.set(sx, 0, sz);
        slGrp.rotation.y = sRot;
        scene.add(slGrp);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 4.8, 10), poleMat);
        pole.position.y = 2.4;
        slGrp.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.35), poleMat);
        arm.position.set(0, 4.75, 0.55);
        slGrp.add(arm);

        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.48), poleMat);
        housing.position.set(0, 4.72, 1.15);
        slGrp.add(housing);

        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.38), lampBulbMat);
        lens.position.set(0, 4.67, 1.15);
        slGrp.add(lens);

        if (idx < 6) {
          const stLight = new THREE.PointLight(0xffdf9e, 3.2, 15, 1.6);
          stLight.position.set(0, 4.45, 1.15);
          slGrp.add(stLight);
        }
      });

      // Helper to spawn Neighboring Suburban Houses (non-enterable scenic backdrop)
      const neighborSidingColors = ['#94a3b8', '#cbd5e1', '#b45309', '#475569', '#64748b', '#78716c'];
      const neighborRoofMat = createWallpaperMaterial('#0f172a', 'rgba(30,41,59,0.7)', 'rgba(51,65,85,0.4)', 'plaster', 12, 12);
      const warmWindowMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
        roughness: 0.2
      });
      const dimWindowMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.22,
        roughness: 0.15
      });

      function addNeighborHouse(hx, hz, rotY, width = 10.5, depth = 8.4, colorIdx = 0, litPattern = [1, 1, 0, 1]) {
        const hGrp = new THREE.Group();
        hGrp.position.set(hx, 0, hz);
        hGrp.rotation.y = rotY;
        scene.add(hGrp);

        const wallMat = createWallpaperMaterial(
          neighborSidingColors[colorIdx % neighborSidingColors.length],
          'rgba(15,23,42,0.28)',
          'rgba(255,255,255,0.22)',
          'stripe',
          10,
          10
        );

        // Main 2-story or 1.5-story body
        const bodyH = 4.2;
        const body = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, depth), wallMat);
        body.position.y = bodyH / 2;
        hGrp.add(body);

        // Pitched Roof
        const roofH = 2.1;
        const rSlope = Math.hypot(depth / 2 + 0.4, roofH);
        const rAng = Math.atan2(roofH, depth / 2 + 0.4);
        const rFront = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.18, rSlope), neighborRoofMat);
        rFront.position.set(0, bodyH + roofH / 2 - 0.05, depth / 4);
        rFront.rotation.x = rAng;
        hGrp.add(rFront);

        const rBack = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.18, rSlope), neighborRoofMat);
        rBack.position.set(0, bodyH + roofH / 2 - 0.05, -depth / 4);
        rBack.rotation.x = -rAng;
        hGrp.add(rBack);

        // Front Porch & Door
        const porch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.18, 1.6), sidewalkMat);
        porch.position.set(0, 0.09, depth / 2 + 0.8);
        hGrp.add(porch);

        const fDoor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.1, 0.12), MAT.doorSixPanel);
        fDoor.position.set(0, 1.15, depth / 2 + 0.04);
        hGrp.add(fDoor);

        const porchLamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), lampBulbMat);
        porchLamp.position.set(0.75, 2.05, depth / 2 + 0.16);
        hGrp.add(porchLamp);

        // Glowing & Dimmed Windows (2 rows)
        const winPositions = [
          [-width * 0.28, 1.35],
          [width * 0.28, 1.35],
          [-width * 0.28, 3.05],
          [width * 0.28, 3.05]
        ];
        winPositions.forEach(([wx, wy], wIdx) => {
          const isLit = litPattern[wIdx % litPattern.length] === 1;
          const frame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 1.18, 0.10), MAT.trimWhite);
          frame.position.set(wx, wy, depth / 2 + 0.03);
          hGrp.add(frame);

          const pane = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.02, 0.12), isLit ? warmWindowMat : dimWindowMat);
          pane.position.set(wx, wy, depth / 2 + 0.035);
          hGrp.add(pane);
        });

        // Driveway & Side Yard Trees
        const drive = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 5.5), sidewalkMat);
        drive.position.set(width * 0.34, 0.01, depth / 2 + 2.75);
        hGrp.add(drive);
      }

      // Helper to spawn Parked Cars & Paranormal Investigation Van
      function addParkedVehicle(vx, vz, rotY, bodyHex = 0x1e293b, isVan = false) {
        const carGrp = new THREE.Group();
        carGrp.position.set(vx, 0, vz);
        carGrp.rotation.y = rotY;
        scene.add(carGrp);

        const paintMat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.25, metalness: 0.65 });
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x090a0f, roughness: 0.85 });
        const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
        const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

        const chassisLen = isVan ? 4.4 : 4.1;
        const chassisW = isVan ? 1.85 : 1.75;
        const lowerH = isVan ? 0.72 : 0.56;

        const lower = new THREE.Mesh(new THREE.BoxGeometry(chassisW, lowerH, chassisLen), paintMat);
        lower.position.y = 0.28 + lowerH / 2;
        carGrp.add(lower);

        const cabinLen = isVan ? 3.2 : 2.1;
        const cabinH = isVan ? 0.78 : 0.54;
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(chassisW * 0.92, cabinH, cabinLen), paintMat);
        cabin.position.set(0, 0.28 + lowerH + cabinH / 2 - 0.02, isVan ? -0.35 : -0.15);
        carGrp.add(cabin);

        // Windows
        const glass = new THREE.Mesh(new THREE.BoxGeometry(chassisW * 0.94, cabinH * 0.72, cabinLen * 0.88), MAT.glassDark);
        glass.position.set(0, 0.28 + lowerH + cabinH * 0.45, isVan ? -0.35 : -0.15);
        carGrp.add(glass);

        // Wheels
        [[-chassisW / 2, chassisLen * 0.31], [chassisW / 2, chassisLen * 0.31], [-chassisW / 2, -chassisLen * 0.31], [chassisW / 2, -chassisLen * 0.31]].forEach(([wx, wz]) => {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 16), tireMat);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(wx, 0.32, wz);
          carGrp.add(wheel);
        });

        // Headlights & Taillights
        [-0.58, 0.58].forEach(lx => {
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), headLightMat);
          hl.position.set(lx, 0.62, chassisLen / 2 + 0.01);
          carGrp.add(hl);
          const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), tailLightMat);
          tl.position.set(lx, 0.62, -chassisLen / 2 - 0.01);
          carGrp.add(tl);
        });
      }

      // Place Neighboring Houses Across the Street & Down the Block
      addNeighborHouse(-11.5, 29.5, Math.PI, 10.2, 8.2, 0, [1, 0, 1, 1]);
      addNeighborHouse(1.8, 29.8, Math.PI, 11.0, 8.6, 1, [1, 1, 1, 0]);
      addNeighborHouse(14.5, 29.5, Math.PI, 10.0, 8.0, 2, [0, 1, 1, 1]);
      addNeighborHouse(-29.5, -4.5, Math.PI / 2, 10.4, 8.4, 3, [1, 1, 0, 1]);
      addNeighborHouse(-29.5, 9.5, Math.PI / 2, 10.8, 8.2, 4, [0, 1, 0, 1]);
      addNeighborHouse(29.5, -4.5, -Math.PI / 2, 10.4, 8.4, 5, [1, 0, 1, 0]);
      addNeighborHouse(29.5, 9.5, -Math.PI / 2, 10.6, 8.2, 1, [1, 1, 1, 1]);

      // Investigation Van parked outside Juniper Road & Neighborhood Cars
      addParkedVehicle(5.2, 15.6, -Math.PI / 2, 0xf8fafc, true);
      addParkedVehicle(-7.8, 24.4, Math.PI, 0x1e3a8a, false);
      addParkedVehicle(5.4, 24.4, Math.PI, 0x7f1d1d, false);
      addParkedVehicle(-24.2, -4.5, Math.PI / 2, 0x334155, false);

      // Suburban Mailbox & Fire Hydrant on the Front Curb
      const fenceMat = createSixPanelDoorMaterial('#3f2918', '#24160b', '#523620');
      addSolidBox(0.10, 1.05, 0.10, fenceMat, 2.2, 0.52, 13.5, false);
      addSolidBox(0.24, 0.22, 0.44, new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 }), 2.2, 1.12, 13.5, false);
      const hydrant = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.56, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
      hydrant.position.set(-6.4, 0.28, 13.55);
      scene.add(hydrant);
      const hydrantCap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }));
      hydrantCap.position.set(-6.4, 0.56, 13.55);
      scene.add(hydrantCap);

      const sidingMat = createWallpaperMaterial('#cbd5e1', 'rgba(100,116,139,0.45)', 'rgba(241,245,249,0.35)', 'stripe', 14, 14);
      const roofShingleMat = createWallpaperMaterial('#1e293b', 'rgba(15,23,42,0.75)', 'rgba(51,65,85,0.45)', 'plaster', 16, 16);
      const porchWoodMat = createSixPanelDoorMaterial('#5c3d24', '#331f10', '#755032');

      addSolidBox(1.18, 3.25, 0.03, sidingMat, -6.91, 1.625, -6.92, false);
      addSolidBox(1.06, 3.25, 0.03, sidingMat, -4.35, 1.625, -6.92, false);
      addSolidBox(9.88, 3.25, 0.03, sidingMat, 2.56, 1.625, -6.92, false);
      [-5.6, -3.1].forEach(wx => {
        addSolidBox(1.44, 1.16, 0.03, sidingMat, wx, 0.58, -6.92, false);
        addSolidBox(1.44, 0.71, 0.03, sidingMat, wx, 2.895, -6.92, false);
      });
      addSolidBox(0.03, 3.25, 6.21, sidingMat, -7.62, 1.625, -3.695, false);
      addSolidBox(0.03, 3.25, 6.01, sidingMat, -7.62, 1.625, 3.795, false);
      addSolidBox(0.03, 1.16, 1.38, sidingMat, -7.62, 0.58, 0.1, false);
      addSolidBox(0.03, 0.91, 1.38, sidingMat, -7.62, 2.795, 0.1, false);
      addSolidBox(0.03, 3.25, 0.6, sidingMat, 7.62, 1.625, -6.5, false);
      addSolidBox(0.03, 3.25, 8.8, sidingMat, 7.62, 1.625, 2.4, false);
      addSolidBox(0.03, 0.325, 4.2, sidingMat, 7.62, 0.1625, -4.1, false);
      addSolidBox(0.03, 0.575, 4.2, sidingMat, 7.62, 2.9625, -4.1, false);
      addSolidBox(0.75, 3.25, 0.03, sidingMat, -7.125, 1.625, 6.92, false);
      addSolidBox(1.35, 3.25, 0.03, sidingMat, -2.675, 1.625, 6.92, false);
      addSolidBox(8.1, 3.25, 0.03, sidingMat, 3.45, 1.625, 6.92, false);
      addSolidBox(3.4, 0.375, 0.03, sidingMat, -5.05, 0.1875, 6.92, false);
      addSolidBox(3.4, 0.525, 0.03, sidingMat, -5.05, 2.9875, 6.92, false);
      addSolidBox(1.4, 1.01, 0.03, sidingMat, -1.3, 2.745, 6.92, false);

      // Architectural Pitched Shingled Rooftop (100% Flush Gable Walls, Eaves, Soffits, Fascia & Ridge Cap)
      const roofBaseY = 3.20;
      const roofPeakH = 2.65;
      const wallSpanZ = 13.84; // Exterior wall outer Z span (-6.92 to +6.92)
      const wallSpanX = 15.26; // Exterior wall outer X span (-7.63 to +7.63)
      const eaveOverhangZ = 0.62;
      const rakeOverhangX = 0.55;
      const halfSpanZ = wallSpanZ / 2 + eaveOverhangZ; // 7.54
      const totalRoofLenX = wallSpanX + rakeOverhangX * 2; // 16.36
      const roofThick = 0.18;
      const slopeLen = Math.hypot(halfSpanZ, roofPeakH);
      const slopeAngle = Math.atan2(roofPeakH, halfSpanZ);
      const midRoofY = roofBaseY + roofPeakH / 2 + 0.06;

      // North (-Z) & South (+Z) Main Shingled Roof Slopes (tilted downward from Z=0 peak to ±halfSpanZ eaves)
      const northRoof = new THREE.Mesh(new THREE.BoxGeometry(totalRoofLenX, roofThick, slopeLen + 0.08), roofShingleMat);
      northRoof.position.set(0, midRoofY, -halfSpanZ / 2);
      northRoof.rotation.x = -slopeAngle;
      northRoof.castShadow = true;
      northRoof.receiveShadow = true;
      scene.add(northRoof);

      const southRoof = new THREE.Mesh(new THREE.BoxGeometry(totalRoofLenX, roofThick, slopeLen + 0.08), roofShingleMat);
      southRoof.position.set(0, midRoofY, halfSpanZ / 2);
      southRoof.rotation.x = slopeAngle;
      southRoof.castShadow = true;
      southRoof.receiveShadow = true;
      scene.add(southRoof);

      // Angled Ridge Cap along the Peak (Z = 0)
      const ridgeCapY = roofBaseY + roofPeakH + 0.14;
      const ridgeNorth = new THREE.Mesh(new THREE.BoxGeometry(totalRoofLenX + 0.04, 0.06, 0.34), roofShingleMat);
      ridgeNorth.position.set(0, ridgeCapY - 0.02, -0.14);
      ridgeNorth.rotation.x = -slopeAngle * 0.65;
      scene.add(ridgeNorth);

      const ridgeSouth = new THREE.Mesh(new THREE.BoxGeometry(totalRoofLenX + 0.04, 0.06, 0.34), roofShingleMat);
      ridgeSouth.position.set(0, ridgeCapY - 0.02, 0.14);
      ridgeSouth.rotation.x = slopeAngle * 0.65;
      scene.add(ridgeSouth);

      // Under-Eave White Soffits & Vertical Fascia Boards (North & South)
      const eaveTipY = roofBaseY - Math.tan(slopeAngle) * eaveOverhangZ + 0.08;
      addSolidBox(totalRoofLenX, 0.05, eaveOverhangZ + 0.16, MAT.trimWhite, 0, roofBaseY + 0.02, -(wallSpanZ / 2 + eaveOverhangZ / 2), false);
      addSolidBox(totalRoofLenX, 0.05, eaveOverhangZ + 0.16, MAT.trimWhite, 0, roofBaseY + 0.02, (wallSpanZ / 2 + eaveOverhangZ / 2), false);
      addSolidBox(totalRoofLenX + 0.04, 0.22, 0.06, MAT.trimWhite, 0, eaveTipY + 0.04, -halfSpanZ, false);
      addSolidBox(totalRoofLenX + 0.04, 0.22, 0.06, MAT.trimWhite, 0, eaveTipY + 0.04, halfSpanZ, false);

      // Solid Siding Gable Triangles (flush with West & East exterior walls from Z = -6.92 to +6.92)
      const gableHalfZ = wallSpanZ / 2;
      const gablePeakH = roofPeakH * (gableHalfZ / halfSpanZ) + 0.08;
      const gableShape = new THREE.Shape();
      gableShape.moveTo(-gableHalfZ, 0);
      gableShape.lineTo(gableHalfZ, 0);
      gableShape.lineTo(0, gablePeakH);
      gableShape.closePath();

      const gableDepth = 0.28;
      const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: gableDepth, bevelEnabled: false });
      const westGable = new THREE.Mesh(gableGeo, sidingMat);
      westGable.rotation.y = Math.PI / 2;
      westGable.position.set(-wallSpanX / 2 - 0.01, roofBaseY, 0);
      westGable.castShadow = true;
      scene.add(westGable);

      const eastGable = new THREE.Mesh(gableGeo, sidingMat);
      eastGable.rotation.y = Math.PI / 2;
      eastGable.position.set(wallSpanX / 2 - gableDepth + 0.01, roofBaseY, 0);
      eastGable.castShadow = true;
      scene.add(eastGable);

      // Horizontal White Trim Band & Sloped Rake Fascia Boards on West & East Gables
      addSolidBox(0.08, 0.16, wallSpanZ + 0.14, MAT.trimWhite, -wallSpanX / 2 - 0.02, roofBaseY + 0.04, 0, false);
      addSolidBox(0.08, 0.16, wallSpanZ + 0.14, MAT.trimWhite, wallSpanX / 2 + 0.02, roofBaseY + 0.04, 0, false);

      [-totalRoofLenX / 2, totalRoofLenX / 2].forEach(rx => {
        const rakeN = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, slopeLen + 0.10), MAT.trimWhite);
        rakeN.position.set(rx, midRoofY - 0.02, -halfSpanZ / 2);
        rakeN.rotation.x = -slopeAngle;
        scene.add(rakeN);

        const rakeS = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, slopeLen + 0.10), MAT.trimWhite);
        rakeS.position.set(rx, midRoofY - 0.02, halfSpanZ / 2);
        rakeS.rotation.x = slopeAngle;
        scene.add(rakeS);
      });

      // Brick Chimney with Flashing Collar & Stone Cap
      const chimneyMat = createWallpaperMaterial('#7f1d1d', 'rgba(69,10,10,0.65)', 'rgba(180,83,9,0.35)', 'plaster', 4, 8);
      addSolidBox(0.88, 2.55, 0.88, chimneyMat, 5.2, 5.15, -2.2, false);
      addSolidBox(0.96, 0.08, 0.96, MAT.metalBrushed, 5.2, 4.82, -2.2, false);
      addSolidBox(1.02, 0.12, 1.02, MAT.graniteCounter, 5.2, 6.45, -2.2, false);

      // Front Veranda Porch
      addSolidBox(10.6, 0.16, 2.55, porchWoodMat, -2.1, 0.03, 8.15, false);
      addSolidBox(10.7, 0.06, 2.62, MAT.trimWhite, -2.1, 0.12, 8.15, false);
      const verandaRoof = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.14, 2.85), roofShingleMat);
      verandaRoof.position.set(-2.1, 2.95, 8.22);
      verandaRoof.rotation.x = -0.14;
      scene.add(verandaRoof);
      addSolidBox(10.85, 0.14, 0.12, MAT.trimWhite, -2.1, 2.74, 9.58, false);

      [-7.2, -4.6, -2.15, -0.45, 1.35, 3.05].forEach(px => {
        addSolidBox(0.18, 2.66, 0.18, MAT.trimWhite, px, 1.45, 9.32, true);
        addSolidBox(0.26, 0.16, 0.26, MAT.trimWhite, px, 0.2, 9.32, false);
        addSolidBox(0.24, 0.14, 0.24, MAT.trimWhite, px, 2.72, 9.32, false);
      });
      [
        { x1: -7.2, x2: -2.15 },
        { x1: -0.45, x2: 3.05 }
      ].forEach(seg => {
        const rLen = seg.x2 - seg.x1;
        const rMid = (seg.x1 + seg.x2) / 2;
        addSolidBox(rLen, 0.07, 0.08, MAT.trimWhite, rMid, 0.96, 9.32, true);
        addSolidBox(rLen, 0.06, 0.07, MAT.trimWhite, rMid, 0.24, 9.32, false);
        const count = Math.floor(rLen / 0.24);
        for (let b = 1; b < count; b++) {
          addSolidBox(0.035, 0.72, 0.035, MAT.trimWhite, seg.x1 + b * 0.24, 0.6, 9.32, false);
        }
      });
      [-7.2, 3.05].forEach(rx => {
        addSolidBox(0.08, 0.07, 2.4, MAT.trimWhite, rx, 0.96, 8.12, true);
        addSolidBox(0.07, 0.06, 2.4, MAT.trimWhite, rx, 0.24, 8.12, false);
        for (let b = 1; b < 10; b++) {
          addSolidBox(0.035, 0.72, 0.035, MAT.trimWhite, rx, 0.6, 6.95 + b * 0.24, false);
        }
      });

      addSolidBox(1.75, 0.1, 0.42, porchWoodMat, -1.3, 0.02, 9.6, false);
      addSolidBox(1.65, 0.04, 3.8, MAT.graniteCounter, -1.3, -0.02, 11.6, false);

      [-2.15, -0.45].forEach(lx => {
        addSolidBox(0.16, 0.24, 0.16, MAT.glassDark, lx, 2.15, 9.46, false);
        const lanternBulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        lanternBulb.position.set(lx, 2.15, 9.46);
        scene.add(lanternBulb);
      });
      const verandaLight = new THREE.PointLight(0xffdfa8, 2.8, 12, 1.6);
      verandaLight.position.set(-1.3, 2.35, 8.6);
      scene.add(verandaLight);

      // Garden Bushes
      const bushDarkMat = new THREE.MeshStandardMaterial({ color: 0x14361d, roughness: 0.88 });
      const bushMidMat = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.84 });
      const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.6 });
      function addGardenBush(bx, bz, scale = 1.0, hasFlowers = false) {
        [
          [0, 0.36, 0, 0.48, bushDarkMat],
          [0.26, 0.3, 0.16, 0.36, bushMidMat],
          [-0.24, 0.32, -0.14, 0.38, bushMidMat],
          [0.05, 0.54, -0.06, 0.34, bushMidMat]
        ].forEach(([ox, oy, oz, rad, mat]) => {
          const clump = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * scale, 1), mat);
          clump.position.set(bx + ox * scale, oy * scale, bz + oz * scale);
          clump.castShadow = true;
          scene.add(clump);
        });
        if (hasFlowers) {
          for (let f = 0; f < 6; f++) {
            const ang = (f * Math.PI * 2) / 6;
            const fl = new THREE.Mesh(new THREE.SphereGeometry(0.045 * scale, 8, 8), flowerMat);
            fl.position.set(bx + Math.cos(ang) * 0.34 * scale, (0.45 + (f % 2) * 0.12) * scale, bz + Math.sin(ang) * 0.34 * scale);
            scene.add(fl);
          }
        }
      }

      [
        [-6.6, 9.85, 1.05, true], [-5.3, 9.8, 0.95, false], [-3.9, 9.85, 1.1, true], [-2.7, 9.8, 0.9, false],
        [0.1, 9.8, 0.95, true], [1.4, 9.85, 1.1, false], [2.7, 9.8, 1.0, true],
        [4.2, 7.55, 1.15, true], [5.6, 7.5, 1.0, false], [7.0, 7.55, 1.15, true],
        [8.35, -6.3, 1.1, false], [8.35, -1.6, 1.05, true], [8.35, 0.4, 1.15, false], [8.35, 2.8, 1.0, true], [8.35, 5.4, 1.1, false],
        [-7.1, -7.55, 1.1, false], [-4.3, -7.55, 1.0, true], [-1.5, -7.55, 1.15, false], [1.4, -7.55, 1.05, true], [4.5, -7.55, 1.15, false], [6.8, -7.55, 1.0, true],
        [-8.35, -5.6, 1.1, true], [-8.35, -2.5, 1.0, false], [-8.35, 2.4, 1.15, true], [-8.35, 5.5, 1.05, false]
      ].forEach(([bx, bz, sc, fl]) => addGardenBush(bx, bz, sc, fl));

      // Night Sky Dome, Moon, Fence & Trees
      const skyCanvas = document.createElement('canvas');
      skyCanvas.width = 1024; skyCanvas.height = 512;
      const sCtx = skyCanvas.getContext('2d');
      const skyGrad = sCtx.createLinearGradient(0, 0, 0, 512);
      skyGrad.addColorStop(0, '#060c1a');
      skyGrad.addColorStop(0.55, '#13233d');
      skyGrad.addColorStop(0.85, '#1e3554');
      skyGrad.addColorStop(1, '#0c1626');
      sCtx.fillStyle = skyGrad; sCtx.fillRect(0, 0, 1024, 512);
      for (let s = 0; s < 350; s++) {
        sCtx.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.65})`;
        sCtx.fillRect(Math.random() * 1024, Math.random() * 340, 1.8, 1.8);
      }
      const skyTex = new THREE.CanvasTexture(skyCanvas);
      const skyDome = new THREE.Mesh(
        new THREE.SphereGeometry(120, 32, 20),
        new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
      );
      scene.add(skyDome);

      const moonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xfef9c3, fog: false })
      );
      moonMesh.position.set(24, 20, -38);
      scene.add(moonMesh);

      const moonDirLight = new THREE.DirectionalLight(0x93c5fd, 0.95);
      moonDirLight.position.set(14, 15, -20);
      scene.add(moonDirLight);

      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2b1b10, roughness: 0.9 });
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x132a1a, roughness: 0.85 });

      [
        { x: 0, z: -13.5, w: 30, d: 0.24 },
        { x: 0, z: 13.5, w: 30, d: 0.24 },
        { x: -14.5, z: 0, w: 0.24, d: 28 },
        { x: 14.5, z: 0, w: 0.24, d: 28 }
      ].forEach(f => {
        addSolidBox(f.w, 1.85, f.d, fenceMat, f.x, 0.9, f.z, true);
      });

      [
        [-6.2, -9.8], [-2.8, -10.5], [1.8, -10.2], [5.8, -9.5],
        [10.2, -6.2], [10.8, -3.5], [10.0, -0.8], [10.6, 3.2],
        [-10.4, -4.5], [-10.2, 0.2], [-10.6, 4.2]
      ].forEach(([tx, tz], idx) => {
        const scale = 0.85 + (idx % 4) * 0.22;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * scale, 0.24 * scale, 2.2 * scale, 10), trunkMat);
        trunk.position.set(tx, 1.1 * scale, tz);
        scene.add(trunk);
        [2.4, 3.5, 4.5].forEach((cy, tier) => {
          const cone = new THREE.Mesh(new THREE.ConeGeometry((1.45 - tier * 0.32) * scale, 1.9 * scale, 10), foliageMat);
          cone.position.set(tx, cy * scale, tz);
          scene.add(cone);
        });
      });

      // Interior Dual-Sided Walls & Rooms
      function addHorizontalDualWall(x1, z1, x2, z2, matNorthInside, matSouthOutside, height = 3.2, thick = 0.22) {
        addWall(x1, z1, x2, z2, matNorthInside, height, thick);
        const len = Math.abs(x2 - x1);
        const cx = (x1 + x2) / 2;
        const outSkin = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, height, 0.015), matSouthOutside);
        outSkin.position.set(cx, height / 2, z1 + thick / 2 + 0.005);
        outSkin.receiveShadow = true;
        scene.add(outSkin);
      }

      function addDualWall(x1, z1, x2, z2, matInside, matOutside, height = 3.2, thick = 0.22) {
        addWall(x1, z1, x2, z2, matInside, height, thick);
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
        const outSkin = new THREE.Mesh(new THREE.BoxGeometry(0.012, height, Math.max(0.05, len - 0.12)), matOutside);
        outSkin.position.set(cx + thick / 2 + 0.012, height / 2, cz);
        outSkin.receiveShadow = true;
        scene.add(outSkin);
      }

      addDualWall(-0.8, -6.8, -0.8, -2.2, MAT.wallBedroomWP, MAT.wallLivingDarkWP);
      addDualWall(-0.8, -2.2, -0.8, 0.6, MAT.wallLaundryYellowWP, MAT.wallLivingDarkWP);
      const spineSeamCover = new THREE.Mesh(new THREE.BoxGeometry(0.015, 3.2, 7.45), MAT.wallLivingDarkWP);
      spineSeamCover.position.set(-0.682, 1.6, -3.1);
      spineSeamCover.receiveShadow = true;
      scene.add(spineSeamCover);
      addLightSwitch(-0.66, -1.7, 0, 'living', 'Living Room');

      addHorizontalDualWall(-7.5, -2.2, -3.4, -2.2, MAT.wallBedroomWP, MAT.wallLaundryYellowWP);
      addDoor(-3.4, -2.2, -2.2, -2.2, -1, 'Master Bedroom Door', MAT.doorSixPanel, MAT.wallLaundryYellowWP);
      addHorizontalDualWall(-2.2, -2.2, -0.92, -2.2, MAT.wallBedroomWP, MAT.wallLaundryYellowWP);
      addLightSwitch(-3.7, -2.33, Math.PI / 2, 'bedroom', 'Master Bedroom');

      addDualWall(-5.2, -2.2, -5.2, -1.7, MAT.tileSubway, MAT.wallLaundryYellowWP);
      addDoor(-5.2, -1.7, -5.2, -0.6, 1, 'Bathroom Door', MAT.doorSixPanel, MAT.wallLaundryYellowWP);
      addDualWall(-5.2, -0.6, -5.2, 2.2, MAT.tileSubway, MAT.wallLaundryYellowWP);
      addWall(-7.5, 2.2, -5.2, 2.2, MAT.tileSubway);
      addHorizontalDualWall(-7.5, -2.2, -5.2, -2.2, MAT.wallBedroomWP, MAT.tileSubway);
      addLightSwitch(-5.33, -1.95, Math.PI, 'bathroom', 'Bathroom');

      addWall(-5.2, 2.2, -2.6, 2.2, MAT.wallLaundryYellowWP);
      addLightSwitch(-2.85, 2.07, Math.PI / 2, 'foyer', 'Foyer');

      addDualWall(-2.6, 2.2, -2.6, 3.6, MAT.wallOfficeWP, MAT.wallLivingDarkWP);
      addDoor(-2.6, 3.6, -2.6, 4.8, -1, 'Office Door', MAT.doorSixPanel, MAT.wallLivingDarkWP);
      addDualWall(-2.6, 4.8, -2.6, 6.8, MAT.wallOfficeWP, MAT.wallLivingDarkWP);
      addLightSwitch(-2.73, 3.35, Math.PI, 'office', 'Office');

      addHorizontalDualWall(3.6, -1.4, 7.5, -1.4, MAT.wallLivingDarkWP, MAT.wallPantryWP);
      addHorizontalDualWall(3.6, 1.8, 7.5, 1.8, MAT.wallPantryWP, MAT.wallLivingDarkWP);
      addDualWall(3.6, -1.4, 3.6, -0.3, MAT.wallLivingDarkWP, MAT.wallPantryWP);
      addDoor(3.6, -0.3, 3.6, 0.9, 1, 'Pantry Door');
      addDualWall(3.6, 0.9, 3.6, 1.8, MAT.wallLivingDarkWP, MAT.wallPantryWP);
      addLightSwitch(4.1, -1.53, Math.PI / 2, 'living', 'Living Room');
      addLightSwitch(3.73, 1.25, 0, 'pantry', 'Pantry');
      addLightSwitch(4.2, 1.92, -Math.PI / 2, 'kitchen', 'Kitchen');

      addWall(0.6, 5.3, 0.6, 6.8, MAT.wallLivingDarkWP, 3.2, 0.24);
      addLightSwitch(0.1, 6.67, Math.PI / 2, 'foyer', 'Foyer');

      // =========================================================================
      // 5. SCULPTED MULTI-MATERIAL FURNITURE & PROPS
      // =========================================================================

      // --- A. MASTER BEDROOM ---
      const furRugMauveMat = createFabricMaterial('#6d4657', 'rgba(26,12,18,0.62)', 26);
      furRugMauveMat.normalScale = new THREE.Vector2(1.85, 1.85);
      const bedroomRug = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.028, 2.7), furRugMauveMat);
      bedroomRug.position.set(-3.8, 0.014, -4.4);
      bedroomRug.receiveShadow = true;
      scene.add(bedroomRug);
      addSolidBox(3.26, 0.014, 2.76, MAT.rugCream, -3.8, 0.007, -4.4, false, false);

      const bedSheetMat = createFabricMaterial('#e2e8f0', 'rgba(148,163,184,0.35)', 16);
      const duvetBlanketMat = createFabricMaterial('#334155', 'rgba(15,23,42,0.52)', 20);
      duvetBlanketMat.normalScale = new THREE.Vector2(1.3, 1.3);
      const blanketTrimMat = createFabricMaterial('#94a3b8', 'rgba(51,65,85,0.38)', 18);

      addSolidBox(1.88, 0.24, 2.18, MAT.doorSixPanel, -5.8, 0.12, -5.55, true);
      addSolidBox(1.82, 0.26, 2.12, bedSheetMat, -5.8, 0.37, -5.55, false);
      addSolidBox(1.90, 0.28, 1.42, duvetBlanketMat, -5.8, 0.39, -5.18, false);
      addSolidBox(1.92, 0.07, 0.28, blanketTrimMat, -5.8, 0.54, -5.78, false);
      addSolidBox(1.95, 1.15, 0.14, MAT.doorSixPanel, -5.8, 0.575, -6.62, true);
      addSolidBox(0.68, 0.13, 0.42, bedSheetMat, -6.25, 0.56, -6.25, false);
      addSolidBox(0.68, 0.13, 0.42, bedSheetMat, -5.35, 0.56, -6.25, false);
      addSolidBox(0.52, 0.11, 0.28, duvetBlanketMat, -6.25, 0.63, -6.08, false);
      addSolidBox(0.52, 0.11, 0.28, duvetBlanketMat, -5.35, 0.63, -6.08, false);
      addSolidBox(0.55, 0.55, 0.52, MAT.doorSixPanel, -6.95, 0.275, -6.35, true);

      addSolidBox(0.55, 0.55, 0.52, MAT.doorSixPanel, -4.65, 0.275, -6.35, true);
      [-6.95, -4.65].forEach(lx => {
        const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 16), MAT.gold);
        lampBase.position.set(lx, 0.64, -6.35);
        scene.add(lampBase);
        const lampShade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.17, 0.22, 18, 1, true),
          new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xd97706, emissiveIntensity: 0.45, side: THREE.DoubleSide, roughness: 0.7 })
        );
        lampShade.position.set(lx, 0.82, -6.35);
        scene.add(lampShade);
        const lampBulbLight = new THREE.PointLight(0xffdfa8, 2.2, 4.5, 2.0);
        lampBulbLight.position.set(lx, 0.82, -6.35);
        scene.add(lampBulbLight);
      });

      addSolidBox(0.64, 2.38, 2.76, MAT.trimWhite, -1.16, 1.19, -4.6, true);
      [-5.50, -4.60, -3.70].forEach(dz => {
        addSolidBox(0.03, 2.24, 0.87, MAT.applianceWhite, -1.49, 1.20, dz, false);
        addSolidBox(0.035, 2.26, 0.015, MAT.graniteCounter, -1.492, 1.20, dz + 0.445, false);
        addSolidBox(0.025, 0.34, 0.018, MAT.gold, -1.515, 1.15, dz + 0.34, false);
      });
      addSolidBox(0.68, 0.05, 2.82, MAT.trimWhite, -1.17, 2.39, -4.6, false);

      const windowGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        transparent: true,
        opacity: 0.22,
        roughness: 0.04,
        metalness: 0.25,
        reflectivity: 1.0,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        depthWrite: false,
        side: THREE.DoubleSide
      });

      [-5.6, -3.1].forEach(wx => {
        addSolidBox(1.48, 0.07, 0.24, MAT.trimWhite, wx, 1.16, -6.8, false);
        addSolidBox(1.48, 0.07, 0.24, MAT.trimWhite, wx, 2.54, -6.8, false);
        addSolidBox(0.07, 1.44, 0.24, MAT.trimWhite, wx - 0.72, 1.85, -6.8, false);
        addSolidBox(0.07, 1.44, 0.24, MAT.trimWhite, wx + 0.72, 1.85, -6.8, false);
        addSolidBox(1.38, 1.32, 0.02, windowGlassMat, wx, 1.85, -6.8, false, false);
        addSolidBox(0.025, 1.32, 0.04, MAT.trimWhite, wx, 1.85, -6.8, false);
        addSolidBox(1.38, 0.025, 0.04, MAT.trimWhite, wx, 1.85, -6.8, false);
        addSolidBox(0.30, 1.62, 0.12, MAT.curtainBlack, wx - 0.64, 1.84, -6.62, false);
        addSolidBox(0.30, 1.62, 0.12, MAT.curtainBlack, wx + 0.64, 1.84, -6.62, false);
      });

      // --- B. BATHROOM ---
      const bathFloor = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.4), MAT.tileOctagon);
      bathFloor.rotation.x = -Math.PI / 2; bathFloor.position.set(-6.35, 0.006, 0.0); scene.add(bathFloor);

      addSolidBox(0.24, 0.07, 1.42, MAT.trimWhite, -7.5, 1.16, 0.1, false);
      addSolidBox(0.24, 0.07, 1.42, MAT.trimWhite, -7.5, 2.34, 0.1, false);
      addSolidBox(0.24, 1.24, 0.07, MAT.trimWhite, -7.5, 1.75, -0.59, false);
      addSolidBox(0.24, 1.24, 0.07, MAT.trimWhite, -7.5, 1.75, 0.79, false);
      addSolidBox(0.02, 1.12, 1.32, windowGlassMat, -7.5, 1.75, 0.1, false, false);
      addSolidBox(0.04, 1.12, 0.025, MAT.trimWhite, -7.5, 1.75, 0.1, false);
      addSolidBox(0.04, 0.025, 1.32, MAT.trimWhite, -7.5, 1.75, 0.1, false);
      addSolidBox(0.12, 1.42, 0.30, MAT.curtainBlack, -7.32, 1.75, -0.56, false);
      addSolidBox(0.12, 1.42, 0.30, MAT.curtainBlack, -7.32, 1.75, 0.76, false);

      addSolidBox(0.92, 0.56, 1.74, MAT.applianceWhite, -6.92, 0.28, -1.25, true);
      addSolidBox(0.96, 0.055, 1.78, MAT.trimWhite, -6.92, 0.575, -1.25, false);
      addSolidBox(0.72, 0.045, 1.50, new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.08, metalness: 0.12 }), -6.92, 0.568, -1.25, false);
      const tubFaucet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.20, 12), MAT.stainlessSteel);
      tubFaucet.position.set(-7.26, 0.70, -1.96); scene.add(tubFaucet);
      addSolidBox(0.07, 0.025, 0.14, MAT.stainlessSteel, -7.22, 0.79, -1.92, false);
      const showerRiser = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.35, 12), MAT.stainlessSteel);
      showerRiser.position.set(-7.32, 1.42, -1.98); scene.add(showerRiser);
      const showerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 12), MAT.stainlessSteel);
      showerArm.rotation.x = Math.PI / 2;
      showerArm.position.set(-7.15, 2.08, -1.85); scene.add(showerArm);
      const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.025, 24), MAT.stainlessSteel);
      rainHead.position.set(-6.98, 2.05, -1.72); scene.add(rainHead);
      const curtainRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.82, 14), MAT.stainlessSteel);
      curtainRod.rotation.x = Math.PI / 2;
      curtainRod.position.set(-6.45, 2.16, -1.25); scene.add(curtainRod);
      const showerCurtainMat = createFabricMaterial('#f8fafc', 'rgba(148,163,184,0.28)', 14);
      showerCurtainMat.side = THREE.DoubleSide;
      [
        [-2.02, -1.94, -1.86, -1.78],
        [-0.72, -0.64, -0.56, -0.48]
      ].forEach(pleats => {
        pleats.forEach((pz, idx) => {
          const pleat = new THREE.Mesh(new THREE.BoxGeometry(idx % 2 === 0 ? 0.045 : 0.025, 1.98, 0.09), showerCurtainMat);
          pleat.position.set(-6.45 + (idx % 2 === 0 ? 0.012 : -0.012), 1.15, pz);
          pleat.castShadow = true;
          scene.add(pleat);
        });
      });

      addSolidBox(0.46, 0.44, 0.22, MAT.applianceWhite, -6.92, 0.62, 1.96, false);
      addSolidBox(0.48, 0.035, 0.24, MAT.applianceWhite, -6.92, 0.855, 1.96, false);
      const bowlPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.38, 18), MAT.applianceWhite);
      bowlPedestal.position.set(-6.92, 0.19, 1.72); scene.add(bowlPedestal);
      const bowlRim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.1, 18), MAT.applianceWhite);
      bowlRim.scale.set(0.88, 1, 1.15);
      bowlRim.position.set(-6.92, 0.41, 1.68); scene.add(bowlRim);
      const bowlWater = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.02, 16), new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.1 }));
      bowlWater.scale.set(0.85, 1, 1.1);
      bowlWater.position.set(-6.92, 0.43, 1.68); scene.add(bowlWater);
      addSolidBox(0.5, 0.5, 0.62, MAT.applianceWhite, -6.92, 0.25, 1.78, true, false);

      addSolidBox(0.62, 0.84, 1.35, MAT.trimWhite, -5.58, 0.42, 1.15, true);
      addSolidBox(0.68, 0.07, 1.42, MAT.graniteCounter, -5.58, 0.87, 1.15, false);
      const sinkBasin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.1, 18), MAT.applianceWhite);
      sinkBasin.position.set(-5.58, 0.92, 1.15); scene.add(sinkBasin);
      const sinkFaucet = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.18, 10), MAT.stainlessSteel);
      sinkFaucet.position.set(-5.38, 0.98, 1.15); scene.add(sinkFaucet);
      const tbCup = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.11, 12), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 }));
      tbCup.position.set(-5.55, 0.96, 0.72); scene.add(tbCup);
      const brush1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
      brush1.position.set(-5.54, 1.02, 0.71); brush1.rotation.z = 0.18; scene.add(brush1);
      const brush2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), new THREE.MeshStandardMaterial({ color: 0x22c55e }));
      brush2.position.set(-5.56, 1.02, 0.73); brush2.rotation.z = -0.15; scene.add(brush2);
      const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xf0f9ff,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.18,
        roughness: 0.03,
        metalness: 0.85,
        clearcoat: 1.0,
        reflectivity: 1.0
      });
      addSolidBox(0.06, 1.05, 1.2, MAT.oakFurniture, -5.33, 1.75, 1.15, false);
      addSolidBox(0.075, 0.92, 1.08, mirrorGlassMat, -5.34, 1.75, 1.15, false);

      // --- C. LAUNDRY ROOM ---
      addSolidBox(0.76, 0.92, 0.72, MAT.applianceWhite, -4.65, 0.46, 1.68, true);
      addSolidBox(0.78, 0.04, 0.74, MAT.graniteCounter, -4.65, 0.94, 1.68, false);
      addSolidBox(0.72, 0.14, 0.03, MAT.metalBrushed, -4.65, 0.82, 1.31, false);
      addSolidBox(0.18, 0.06, 0.035, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.55 }), -4.45, 0.82, 1.305, false);
      const washDial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 16), MAT.stainlessSteel);
      washDial.rotation.x = Math.PI / 2; washDial.position.set(-4.65, 0.82, 1.30); scene.add(washDial);
      const drumRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.028, 14, 28), MAT.stainlessSteel);
      drumRing.position.set(-4.65, 0.46, 1.31); scene.add(drumRing);
      const drumGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 24), MAT.glassDark);
      drumGlass.rotation.x = Math.PI / 2; drumGlass.position.set(-4.65, 0.46, 1.315); scene.add(drumGlass);

      addSolidBox(1.55, 0.68, 0.44, MAT.trimWhite, -4.25, 2.25, 1.86, false);
      addSolidBox(0.74, 0.62, 0.03, MAT.applianceWhite, -4.63, 2.25, 1.63, false);
      addSolidBox(0.74, 0.62, 0.03, MAT.applianceWhite, -3.87, 2.25, 1.63, false);
      addSolidBox(0.02, 0.24, 0.02, MAT.gold, -4.32, 2.22, 1.61, false);
      addSolidBox(0.02, 0.24, 0.02, MAT.gold, -4.18, 2.22, 1.61, false);
      const detJug = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.24, 14), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 }));
      detJug.position.set(-4.42, 1.08, 1.68); scene.add(detJug);
      const softBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.21, 14), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.35 }));
      softBottle.position.set(-4.85, 1.065, 1.72); scene.add(softBottle);

      const boardPadMat = createFabricMaterial('#e2e8f0', 'rgba(100,116,139,0.35)', 12);
      addSolidBox(1.12, 0.04, 0.38, boardPadMat, -3.45, 0.86, 1.45, true);
      const boardTip = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 18), boardPadMat);
      boardTip.scale.set(1.35, 1, 1);
      boardTip.position.set(-2.89, 0.86, 1.45); scene.add(boardTip);
      [1.33, 1.57].forEach(lz => {
        const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.12, 10), MAT.metalBrushed);
        legA.position.set(-3.45, 0.43, lz); legA.rotation.z = 0.68; scene.add(legA);
        const legB = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.12, 10), MAT.metalBrushed);
        legB.position.set(-3.45, 0.43, lz); legB.rotation.z = -0.68; scene.add(legB);
      });
      addSolidBox(0.22, 0.018, 0.11, MAT.stainlessSteel, -3.82, 0.89, 1.45, false);
      addSolidBox(0.18, 0.07, 0.095, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.25 }), -3.84, 0.93, 1.45, false);
      addSolidBox(0.16, 0.025, 0.04, MAT.trimWhite, -3.85, 0.985, 1.45, false);

      // --- D. OFFICE ROOM ---
      const officeRug = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 2.8), MAT.rugCream);
      officeRug.rotation.x = -Math.PI / 2;
      officeRug.position.set(-5.0, 0.008, 4.6);
      officeRug.receiveShadow = true;
      scene.add(officeRug);

      addSolidBox(1.85, 0.06, 0.88, MAT.oakFurniture, -5.2, 0.76, 5.75, true);
      [[-0.86, -0.38], [0.86, -0.38], [-0.86, 0.38], [0.86, 0.38]].forEach(([lx, lz]) => {
        addSolidBox(0.05, 0.74, 0.05, MAT.metalBrushed, -5.2 + lx, 0.37, 5.75 + lz, false);
      });
      addCollider(-6.15, -4.25, 5.3, 6.2);

      addSolidBox(0.24, 0.03, 0.18, MAT.metalBrushed, -5.2, 0.805, 5.95, false);
      addSolidBox(0.06, 0.22, 0.05, MAT.metalBrushed, -5.2, 0.92, 5.98, false);
      addSolidBox(0.84, 0.46, 0.04, MAT.glassDark, -5.2, 1.14, 5.94, false);
      addSolidBox(0.78, 0.4, 0.045, new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x1e293b, emissiveIntensity: 0.45 }), -5.2, 1.14, 5.935, false);
      addSolidBox(0.42, 0.02, 0.15, MAT.metalBrushed, -5.25, 0.8, 5.62, false);
      addSolidBox(0.07, 0.028, 0.11, MAT.applianceWhite, -4.92, 0.804, 5.62, false);

      const officePot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.06, 0.14, 14), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 }));
      officePot.position.set(-5.85, 0.86, 5.88); scene.add(officePot);
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 }));
        leaf.position.set(-5.85 + Math.cos(ang) * 0.04, 0.98, 5.88 + Math.sin(ang) * 0.04);
        leaf.rotation.z = Math.cos(ang) * 0.35; leaf.rotation.x = -Math.sin(ang) * 0.35;
        scene.add(leaf);
      }

      addSolidBox(0.24, 0.045, 0.18, new THREE.MeshStandardMaterial({ color: 0x7f1d1d }), -4.55, 0.812, 5.78, false);
      addSolidBox(0.22, 0.045, 0.17, new THREE.MeshStandardMaterial({ color: 0x1e3a8a }), -4.56, 0.857, 5.77, false);
      addSolidBox(0.2, 0.04, 0.16, new THREE.MeshStandardMaterial({ color: 0x14532d }), -4.54, 0.9, 5.79, false);

      const modernChairMat = createFabricMaterial('#334155', 'rgba(15,23,42,0.45)', 8);
      addSolidBox(0.5, 0.07, 0.48, modernChairMat, -5.2, 0.48, 4.95, true);
      addSolidBox(0.48, 0.56, 0.07, modernChairMat, -5.2, 0.78, 4.72, false);
      const chairStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 12), MAT.metalBrushed);
      chairStem.position.set(-5.2, 0.24, 4.95); scene.add(chairStem);
      addSolidBox(0.46, 0.04, 0.06, MAT.metalBrushed, -5.2, 0.04, 4.95, false);
      addSolidBox(0.06, 0.04, 0.46, MAT.metalBrushed, -5.2, 0.04, 4.95, false);

      addSolidBox(3.44, 0.08, 0.24, MAT.trimWhite, -5.05, 0.38, 6.8, false);
      addSolidBox(3.44, 0.08, 0.24, MAT.trimWhite, -5.05, 2.72, 6.8, false);
      addSolidBox(0.08, 2.40, 0.24, MAT.trimWhite, -6.75, 1.55, 6.8, false);
      addSolidBox(0.08, 2.40, 0.24, MAT.trimWhite, -3.35, 1.55, 6.8, false);
      addSolidBox(3.32, 2.28, 0.02, windowGlassMat, -5.05, 1.55, 6.8, false, false);
      addSolidBox(0.03, 2.28, 0.04, MAT.trimWhite, -5.05, 1.55, 6.8, false);
      addSolidBox(0.03, 2.28, 0.04, MAT.trimWhite, -6.12, 1.55, 6.8, false);
      addSolidBox(0.03, 2.28, 0.04, MAT.trimWhite, -3.98, 1.55, 6.8, false);
      addSolidBox(3.32, 0.03, 0.04, MAT.trimWhite, -5.05, 1.55, 6.8, false);
      addSolidBox(0.46, 2.52, 0.14, MAT.curtainBlack, -6.62, 1.52, 6.62, false);
      addSolidBox(0.46, 2.52, 0.14, MAT.curtainBlack, -3.48, 1.52, 6.62, false);

      addSolidBox(0.42, 2.25, 1.35, MAT.oakFurniture, -7.18, 1.125, 3.6, true);
      const offBookCols = [0x7f1d1d, 0x1e3a8a, 0x14532d, 0x78350f, 0x4c1d95, 0x0f766e, 0xb45309, 0x334155];
      [0.32, 0.78, 1.24, 1.72].forEach((sy, sIdx) => {
        addSolidBox(0.44, 0.035, 1.32, MAT.cabinetWood, -7.16, sy, 3.6, false);
        for (let b = 0; b < 11; b++) {
          if ((sIdx * 3 + b) % 8 === 6) continue;
          const bh = 0.28 + ((b + sIdx) % 3) * 0.04;
          const bookMat = new THREE.MeshStandardMaterial({ color: offBookCols[(b + sIdx * 2) % offBookCols.length], roughness: 0.65 });
          addSolidBox(0.28, bh, 0.085, bookMat, -7.06, sy + 0.02 + bh / 2, 3.04 + b * 0.11, false);
        }
      });

      // --- E. LIVING & DINING ROOM ---
      function createCalacattaMarbleMaterial() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 45; i++) {
          const grad = ctx.createRadialGradient(Math.random() * 512, Math.random() * 512, 5, Math.random() * 512, Math.random() * 512, 95);
          grad.addColorStop(0, 'rgba(148, 163, 184, 0.14)');
          grad.addColorStop(1, 'rgba(248, 250, 252, 0)');
          ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 512);
        }
        for (let v = 0; v < 14; v++) {
          ctx.strokeStyle = v % 3 === 0 ? 'rgba(120, 113, 108, 0.42)' : 'rgba(71, 85, 105, 0.34)';
          ctx.lineWidth = 1.2 + (v % 3) * 1.4;
          ctx.beginPath();
          let vx = Math.random() * 512, vy = 0;
          ctx.moveTo(vx, vy);
          while (vy < 512) {
            vy += 28;
            vx += (Math.random() - 0.38) * 36;
            ctx.lineTo(vx, vy);
          }
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 8;
        return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.14, metalness: 0.08 });
      }

      const tvMarbleMat = createCalacattaMarbleMaterial();
      const tvCabinetMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28, metalness: 0.05 });
      const tvTrimWhiteMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.05 });
      const tvLedGlowMat = new THREE.MeshBasicMaterial({ color: 0xffdf9e });
      const tvCenterX = 1.35;
      const tvWallZ = -6.68;

      addSolidBox(3.74, 3.04, 0.12, tvCabinetMat, tvCenterX, 1.52, tvWallZ + 0.06, true);
      addSolidBox(3.76, 0.52, 0.16, tvTrimWhiteMat, tvCenterX, 2.78, tvWallZ + 0.08, false);

      addSolidBox(2.08, 1.92, 0.04, tvMarbleMat, tvCenterX, 1.54, tvWallZ + 0.14, false);
      addSolidBox(0.012, 1.92, 0.045, MAT.metalBrushed, tvCenterX + 0.68, 1.54, tvWallZ + 0.142, false);
      addSolidBox(2.14, 0.025, 0.03, tvLedGlowMat, tvCenterX, 2.51, tvWallZ + 0.135, false);
      addSolidBox(2.14, 0.025, 0.03, tvLedGlowMat, tvCenterX, 0.57, tvWallZ + 0.135, false);
      addSolidBox(0.025, 1.96, 0.03, tvLedGlowMat, tvCenterX - 1.055, 1.54, tvWallZ + 0.135, false);
      addSolidBox(0.025, 1.96, 0.03, tvLedGlowMat, tvCenterX + 1.055, 1.54, tvWallZ + 0.135, false);
      addSolidBox(3.74, 0.025, 0.03, tvLedGlowMat, tvCenterX, 3.03, tvWallZ + 0.13, false);

      const tvFeatureLight = new THREE.PointLight(0xffdfa8, 2.2, 6.5, 1.8);
      tvFeatureLight.position.set(tvCenterX, 1.65, tvWallZ + 0.55);
      scene.add(tvFeatureLight);

      [-1.46, 1.46].forEach((offsetX, sideIdx) => {
        const sx = tvCenterX + offsetX;
        addSolidBox(0.76, 2.45, 0.03, tvTrimWhiteMat, sx, 1.75, tvWallZ + 0.125, false);
        addSolidBox(0.08, 2.45, 0.34, tvCabinetMat, sx - 0.38, 1.75, tvWallZ + 0.17, false);
        addSolidBox(0.08, 2.45, 0.34, tvCabinetMat, sx + 0.38, 1.75, tvWallZ + 0.17, false);
        [0.98, 1.48, 1.98, 2.48].forEach((sy, tier) => {
          addSolidBox(0.72, 0.04, 0.32, tvCabinetMat, sx, sy, tvWallZ + 0.17, false);
          addSolidBox(0.68, 0.015, 0.02, tvLedGlowMat, sx, sy - 0.024, tvWallZ + 0.16, false);
          if (tier === 0) {
            const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.22, 16), sideIdx === 0 ? MAT.gold : MAT.metalBrushed);
            vase.position.set(sx + (sideIdx === 0 ? 0.08 : -0.08), sy + 0.13, tvWallZ + 0.20);
            scene.add(vase);
          } else if (tier === 1) {
            addSolidBox(0.24, 0.04, 0.18, new THREE.MeshStandardMaterial({ color: 0x1e293b }), sx - 0.1, sy + 0.04, tvWallZ + 0.20, false);
            addSolidBox(0.22, 0.04, 0.17, new THREE.MeshStandardMaterial({ color: 0x78350f }), sx - 0.1, sy + 0.08, tvWallZ + 0.20, false);
          } else if (tier === 2) {
            const orb = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 1), sideIdx === 0 ? MAT.stainlessSteel : MAT.gold);
            orb.position.set(sx, sy + 0.13, tvWallZ + 0.20);
            scene.add(orb);
          }
        });
      });

      addSolidBox(3.74, 0.05, 0.48, tvCabinetMat, tvCenterX, 0.54, tvWallZ + 0.24, true);
      addSolidBox(3.74, 0.04, 0.46, tvTrimWhiteMat, tvCenterX, 0.18, tvWallZ + 0.23, false);
      addSolidBox(1.22, 0.31, 0.44, MAT.applianceWhite, tvCenterX - 1.24, 0.36, tvWallZ + 0.23, false);
      addSolidBox(1.22, 0.31, 0.44, MAT.applianceWhite, tvCenterX + 1.24, 0.36, tvWallZ + 0.23, false);
      addSolidBox(0.012, 0.31, 0.45, MAT.graniteCounter, tvCenterX - 1.24, 0.36, tvWallZ + 0.235, false);
      addSolidBox(0.012, 0.31, 0.45, MAT.graniteCounter, tvCenterX + 1.24, 0.36, tvWallZ + 0.235, false);
      addSolidBox(1.24, 0.31, 0.36, tvTrimWhiteMat, tvCenterX, 0.36, tvWallZ + 0.18, false);
      addSolidBox(0.46, 0.05, 0.26, MAT.glassDark, tvCenterX, 0.23, tvWallZ + 0.26, false);
      addSolidBox(1.20, 0.018, 0.02, tvLedGlowMat, tvCenterX, 0.505, tvWallZ + 0.22, false);
      addSolidBox(3.68, 0.02, 0.03, tvLedGlowMat, tvCenterX, 0.155, tvWallZ + 0.38, false);

      addSolidBox(1.76, 1.00, 0.045, MAT.glassDark, tvCenterX, 1.54, tvWallZ + 0.19, false);
      addSolidBox(1.70, 0.94, 0.05, new THREE.MeshStandardMaterial({ color: 0x090d16, emissive: 0x111827, emissiveIntensity: 0.38, roughness: 0.12, metalness: 0.4 }), tvCenterX, 1.54, tvWallZ + 0.192, false);

      function createPaintingTexture(type) {
        const c = document.createElement('canvas');
        const isMona = type === 'monalisa';
        c.width = isMona ? 1024 : 512;
        c.height = isMona ? 1280 : 640;
        const ctx = c.getContext('2d');
        if (isMona) {
          // 1. Leonardo da Vinci Sfumato Atmospheric Sky & Golden-Olive Horizon
          const sky = ctx.createLinearGradient(0, 0, 0, 740);
          sky.addColorStop(0.0, '#2a3d38');
          sky.addColorStop(0.32, '#4d6658');
          sky.addColorStop(0.68, '#8c9c78');
          sky.addColorStop(1.0, '#b5a87a');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, 1024, 1280);

          // Soft atmospheric mist wisps
          for (let m = 0; m < 18; m++) {
            const mx = (m * 97) % 1024;
            const my = 180 + (m * 37) % 440;
            const mist = ctx.createRadialGradient(mx, my, 10, mx, my, 160);
            mist.addColorStop(0, 'rgba(214, 206, 168, 0.16)');
            mist.addColorStop(1, 'rgba(214, 206, 168, 0)');
            ctx.fillStyle = mist;
            ctx.fillRect(mx - 160, my - 160, 320, 320);
          }

          // 2. Distant Jagged Dolomite Peaks (Left & Right)
          ctx.fillStyle = '#4e635a';
          ctx.beginPath();
          ctx.moveTo(0, 440);
          ctx.lineTo(95, 320); ctx.lineTo(175, 375); ctx.lineTo(270, 290); ctx.lineTo(380, 420);
          ctx.lineTo(640, 415); ctx.lineTo(745, 295); ctx.lineTo(845, 365); ctx.lineTo(940, 275); ctx.lineTo(1024, 380);
          ctx.lineTo(1024, 560); ctx.lineTo(0, 560);
          ctx.closePath();
          ctx.fill();

          // Mid-ground Terraced Rocky Hills & Winding River / Arched Stone Bridge
          const hillGrad = ctx.createLinearGradient(0, 410, 0, 760);
          hillGrad.addColorStop(0, '#5a6345');
          hillGrad.addColorStop(0.6, '#3d452e');
          hillGrad.addColorStop(1, '#24291b');
          ctx.fillStyle = hillGrad;
          ctx.beginPath();
          ctx.moveTo(0, 470);
          ctx.quadraticCurveTo(210, 415, 430, 495);
          ctx.quadraticCurveTo(720, 425, 1024, 480);
          ctx.lineTo(1024, 780);
          ctx.lineTo(0, 780);
          ctx.closePath();
          ctx.fill();

          // Left Winding S-Curve River & Right Arched Aqueduct Bridge
          ctx.strokeStyle = '#9fb0a4';
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.moveTo(65, 520);
          ctx.bezierCurveTo(230, 505, 140, 595, 330, 615);
          ctx.stroke();

          ctx.strokeStyle = '#7c765c';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(740, 595);
          ctx.quadraticCurveTo(845, 568, 955, 602);
          ctx.stroke();

          // Loggia Balcony Parapet & Flanking Column Bases
          ctx.fillStyle = '#2d2820';
          ctx.fillRect(0, 695, 1024, 44);
          ctx.fillStyle = '#473f32';
          ctx.fillRect(0, 692, 1024, 8);
          ctx.fillStyle = '#1f1b16';
          ctx.fillRect(0, 0, 54, 710);
          ctx.fillRect(970, 0, 54, 710);

          // 3. Flowing Dark Hair & Renaissance Gown Torso
          const hairBackGrad = ctx.createLinearGradient(512, 230, 512, 860);
          hairBackGrad.addColorStop(0, '#140e0a');
          hairBackGrad.addColorStop(0.5, '#241810');
          hairBackGrad.addColorStop(1, '#0d0906');
          ctx.fillStyle = hairBackGrad;
          ctx.beginPath();
          ctx.moveTo(355, 410);
          ctx.bezierCurveTo(300, 540, 290, 700, 325, 840);
          ctx.lineTo(699, 840);
          ctx.bezierCurveTo(734, 700, 724, 540, 669, 410);
          ctx.closePath();
          ctx.fill();

          const gownGrad = ctx.createRadialGradient(490, 860, 40, 512, 960, 420);
          gownGrad.addColorStop(0, '#4f4428');
          gownGrad.addColorStop(0.45, '#2e2919');
          gownGrad.addColorStop(0.85, '#19160e');
          gownGrad.addColorStop(1, '#0c0a07');
          ctx.fillStyle = gownGrad;
          ctx.beginPath();
          ctx.moveTo(215, 1280);
          ctx.bezierCurveTo(225, 920, 315, 720, 410, 680);
          ctx.lineTo(614, 680);
          ctx.bezierCurveTo(709, 720, 799, 920, 809, 1280);
          ctx.closePath();
          ctx.fill();

          const sleeveGrad = ctx.createLinearGradient(255, 860, 460, 1140);
          sleeveGrad.addColorStop(0, '#6e5628');
          sleeveGrad.addColorStop(0.45, '#473719');
          sleeveGrad.addColorStop(1, '#1e170b');
          ctx.fillStyle = sleeveGrad;
          ctx.beginPath();
          ctx.moveTo(260, 930);
          ctx.quadraticCurveTo(335, 855, 435, 935);
          ctx.quadraticCurveTo(475, 1060, 360, 1165);
          ctx.quadraticCurveTo(245, 1120, 260, 930);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(12, 10, 7, 0.55)';
          ctx.lineWidth = 7;
          for (let p = -4; p <= 4; p++) {
            ctx.beginPath();
            ctx.moveTo(512 + p * 26, 735);
            ctx.quadraticCurveTo(512 + p * 44, 910, 512 + p * 56, 1080);
            ctx.stroke();
          }

          ctx.fillStyle = 'rgba(15, 13, 10, 0.86)';
          ctx.beginPath();
          ctx.moveTo(355, 715);
          ctx.quadraticCurveTo(420, 860, 395, 1180);
          ctx.lineTo(310, 1180);
          ctx.quadraticCurveTo(315, 870, 355, 715);
          ctx.closePath();
          ctx.fill();

          // 4. Sculpted Neck, Décolletage & Gold-Embroidered Neckline Border
          const chestGrad = ctx.createRadialGradient(505, 650, 20, 512, 665, 165);
          chestGrad.addColorStop(0, '#e3b888');
          chestGrad.addColorStop(0.55, '#c49364');
          chestGrad.addColorStop(1, '#7a5434');
          ctx.fillStyle = chestGrad;
          ctx.beginPath();
          ctx.moveTo(418, 560);
          ctx.lineTo(596, 560);
          ctx.lineTo(632, 745);
          ctx.quadraticCurveTo(512, 785, 392, 745);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(105, 68, 38, 0.42)';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(415, 682);
          ctx.quadraticCurveTo(475, 696, 504, 688);
          ctx.moveTo(605, 682);
          ctx.quadraticCurveTo(548, 696, 520, 688);
          ctx.stroke();

          ctx.strokeStyle = '#9e7b36';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.moveTo(392, 738);
          ctx.quadraticCurveTo(512, 782, 632, 738);
          ctx.stroke();
          ctx.strokeStyle = '#3b2b12';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 6]);
          ctx.stroke();
          ctx.setLineDash([]);

          // 5. Iconic Sfumato Face, Serene Gaze & Enigmatic Smile
          const faceGrad = ctx.createRadialGradient(488, 435, 24, 508, 455, 168);
          faceGrad.addColorStop(0.0, '#edd0a8');
          faceGrad.addColorStop(0.45, '#d6a97a');
          faceGrad.addColorStop(0.80, '#a8784e');
          faceGrad.addColorStop(1.0, '#664327');
          ctx.fillStyle = faceGrad;
          ctx.beginPath();
          ctx.moveTo(404, 380);
          ctx.bezierCurveTo(404, 285, 616, 285, 616, 385);
          ctx.bezierCurveTo(618, 485, 578, 578, 508, 586);
          ctx.bezierCurveTo(438, 578, 402, 485, 404, 380);
          ctx.closePath();
          ctx.fill();

          const jawShade = ctx.createLinearGradient(545, 420, 618, 530);
          jawShade.addColorStop(0, 'rgba(68, 42, 22, 0)');
          jawShade.addColorStop(1, 'rgba(42, 24, 12, 0.52)');
          ctx.fillStyle = jawShade;
          ctx.fill();

          [454, 558].forEach((bx, bi) => {
            const blush = ctx.createRadialGradient(bx, 474, 4, bx, 474, 36);
            blush.addColorStop(0, bi === 0 ? 'rgba(180, 92, 68, 0.22)' : 'rgba(155, 76, 56, 0.16)');
            blush.addColorStop(1, 'rgba(180, 92, 68, 0)');
            ctx.fillStyle = blush;
            ctx.beginPath();
            ctx.arc(bx, 474, 36, 0, Math.PI * 2);
            ctx.fill();
          });

          ctx.fillStyle = '#18100a';
          ctx.beginPath();
          ctx.moveTo(508, 296);
          ctx.bezierCurveTo(430, 294, 386, 365, 378, 485);
          ctx.bezierCurveTo(372, 575, 355, 660, 342, 740);
          ctx.lineTo(395, 740);
          ctx.bezierCurveTo(406, 615, 412, 465, 426, 392);
          ctx.quadraticCurveTo(465, 345, 508, 336);
          ctx.quadraticCurveTo(552, 345, 592, 392);
          ctx.bezierCurveTo(606, 465, 612, 615, 624, 740);
          ctx.lineTo(676, 740);
          ctx.bezierCurveTo(662, 660, 646, 575, 640, 485);
          ctx.bezierCurveTo(632, 365, 586, 294, 508, 296);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(112, 72, 40, 0.35)';
          ctx.lineWidth = 3;
          for (let h = 0; h < 14; h++) {
            ctx.beginPath();
            ctx.moveTo(418 - h * 2, 410 + h * 18);
            ctx.quadraticCurveTo(392, 480 + h * 16, 376, 560 + h * 14);
            ctx.stroke();
          }

          ctx.fillStyle = 'rgba(28, 24, 18, 0.28)';
          ctx.beginPath();
          ctx.ellipse(508, 335, 126, 58, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(225, 210, 175, 0.25)';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          const drawDaVinciEye = (ex, ey, scaleX) => {
            const orb = ctx.createRadialGradient(ex, ey, 4, ex, ey, 34);
            orb.addColorStop(0, 'rgba(72, 44, 24, 0.45)');
            orb.addColorStop(1, 'rgba(72, 44, 24, 0)');
            ctx.fillStyle = orb;
            ctx.beginPath();
            ctx.ellipse(ex, ey, 34, 20, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = 'rgba(82, 52, 30, 0.32)';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(ex - 26 * scaleX, ey - 16);
            ctx.quadraticCurveTo(ex, ey - 23, ex + 24 * scaleX, ey - 14);
            ctx.stroke();

            ctx.fillStyle = '#d8c5a8';
            ctx.beginPath();
            ctx.moveTo(ex - 20, ey + 1);
            ctx.quadraticCurveTo(ex, ey - 11, ex + 20, ey + 1);
            ctx.quadraticCurveTo(ex, ey + 10, ex - 20, ey + 1);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#2b180c';
            ctx.beginPath();
            ctx.arc(ex - 1.5, ey, 8.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#090503';
            ctx.beginPath();
            ctx.arc(ex - 1.5, ey, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 244, 224, 0.72)';
            ctx.beginPath();
            ctx.arc(ex - 4, ey - 2.5, 1.8, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#2d1a0e';
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(ex - 21, ey + 1);
            ctx.quadraticCurveTo(ex, ey - 12, ex + 21, ey + 1);
            ctx.stroke();

            ctx.strokeStyle = 'rgba(78, 48, 28, 0.55)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(ex - 18, ey - 6);
            ctx.quadraticCurveTo(ex, ey - 16, ex + 18, ey - 6);
            ctx.stroke();
          };

          drawDaVinciEye(462, 424, 1);
          drawDaVinciEye(548, 424, -1);

          const noseBridge = ctx.createLinearGradient(492, 422, 520, 492);
          noseBridge.addColorStop(0, 'rgba(245, 222, 188, 0.58)');
          noseBridge.addColorStop(1, 'rgba(130, 86, 52, 0.35)');
          ctx.fillStyle = noseBridge;
          ctx.beginPath();
          ctx.moveTo(503, 422);
          ctx.lineTo(494, 486);
          ctx.quadraticCurveTo(504, 496, 516, 486);
          ctx.lineTo(510, 422);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = 'rgba(64, 38, 20, 0.55)';
          ctx.beginPath();
          ctx.ellipse(495, 490, 5.5, 3.2, -0.2, 0, Math.PI * 2);
          ctx.ellipse(515, 490, 5.5, 3.2, 0.2, 0, Math.PI * 2);
          ctx.fill();

          [472, 540].forEach(cx => {
            const cornerShadow = ctx.createRadialGradient(cx, 523, 1, cx, 523, 14);
            cornerShadow.addColorStop(0, 'rgba(66, 36, 20, 0.58)');
            cornerShadow.addColorStop(1, 'rgba(66, 36, 20, 0)');
            ctx.fillStyle = cornerShadow;
            ctx.beginPath();
            ctx.arc(cx, 523, 14, 0, Math.PI * 2);
            ctx.fill();
          });

          ctx.fillStyle = '#8f4c38';
          ctx.beginPath();
          ctx.moveTo(473, 524);
          ctx.quadraticCurveTo(494, 515, 506, 518);
          ctx.quadraticCurveTo(518, 515, 539, 524);
          ctx.quadraticCurveTo(506, 528, 473, 524);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#a85f48';
          ctx.beginPath();
          ctx.moveTo(476, 525);
          ctx.quadraticCurveTo(506, 539, 536, 525);
          ctx.quadraticCurveTo(506, 531, 476, 525);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#4a2518';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(472, 524);
          ctx.quadraticCurveTo(506, 531, 540, 524);
          ctx.stroke();

          // 6. Gracefully Clasped Hands on Chair Armrest
          ctx.fillStyle = '#2b1c10';
          ctx.fillRect(285, 1135, 450, 34);

          const leftHandGrad = ctx.createRadialGradient(485, 1118, 12, 485, 1118, 88);
          leftHandGrad.addColorStop(0, '#cfa072');
          leftHandGrad.addColorStop(1, '#7d5432');
          ctx.fillStyle = leftHandGrad;
          ctx.beginPath();
          ctx.ellipse(482, 1122, 82, 34, -0.08, 0, Math.PI * 2);
          ctx.fill();

          const rightHandGrad = ctx.createRadialGradient(465, 1074, 14, 485, 1085, 105);
          rightHandGrad.addColorStop(0, '#e6bd90');
          rightHandGrad.addColorStop(0.65, '#c69566');
          rightHandGrad.addColorStop(1, '#7a5230');
          ctx.fillStyle = rightHandGrad;
          ctx.beginPath();
          ctx.moveTo(395, 1072);
          ctx.quadraticCurveTo(465, 1044, 545, 1076);
          ctx.quadraticCurveTo(585, 1102, 565, 1122);
          ctx.quadraticCurveTo(515, 1106, 465, 1104);
          ctx.quadraticCurveTo(410, 1106, 395, 1072);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#6e4728';
          ctx.lineWidth = 2.5;
          for (let f = 0; f < 4; f++) {
            ctx.beginPath();
            ctx.moveTo(505 + f * 8, 1082 + f * 7);
            ctx.quadraticCurveTo(548 + f * 6, 1094 + f * 8, 572 - f * 4, 1114 + f * 7);
            ctx.stroke();
          }

          // 7. Authentic Louvre Varnish Warmth & Fine Oil Craquelure Aging
          const varnishGrad = ctx.createRadialGradient(512, 560, 180, 512, 640, 780);
          varnishGrad.addColorStop(0, 'rgba(212, 175, 95, 0.08)');
          varnishGrad.addColorStop(0.7, 'rgba(120, 88, 32, 0.16)');
          varnishGrad.addColorStop(1, 'rgba(28, 20, 8, 0.42)');
          ctx.fillStyle = varnishGrad;
          ctx.fillRect(0, 0, 1024, 1280);

          ctx.strokeStyle = 'rgba(42, 28, 12, 0.14)';
          ctx.lineWidth = 0.9;
          for (let cr = 0; cr < 260; cr++) {
            let cx = (cr * 173) % 1024;
            let cy = (cr * 293) % 1280;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            for (let seg = 0; seg < 4; seg++) {
              cx += (((cr + seg) * 47) % 36) - 18;
              cy += (((cr * 3 + seg) * 53) % 36) - 18;
              ctx.lineTo(cx, cy);
            }
            ctx.stroke();
          }
        } else {
          // Jacques-Louis David inspired "Napoleon Crossing the Alps"
          const sky = ctx.createLinearGradient(0, 0, 0, 440);
          sky.addColorStop(0.0, '#273549');
          sky.addColorStop(0.45, '#596c82');
          sky.addColorStop(0.82, '#9aa8b6');
          sky.addColorStop(1.0, '#c7ccd0');
          ctx.fillStyle = sky;
          ctx.fillRect(0, 0, 512, 640);

          // Wind-swept alpine cloud wisps
          for (let cl = 0; cl < 9; cl++) {
            const clX = 40 + cl * 56;
            const clY = 85 + (cl % 3) * 52;
            const cg = ctx.createRadialGradient(clX, clY, 6, clX, clY, 68);
            cg.addColorStop(0, 'rgba(235, 240, 245, 0.24)');
            cg.addColorStop(1, 'rgba(235, 240, 245, 0)');
            ctx.fillStyle = cg;
            ctx.beginPath();
            ctx.ellipse(clX, clY, 68, 24, -0.18, 0, Math.PI * 2);
            ctx.fill();
          }

          // Distant jagged snow-capped mountain ridge
          ctx.fillStyle = '#5c6b7c';
          ctx.beginPath();
          ctx.moveTo(0, 390);
          ctx.lineTo(52, 230); ctx.lineTo(108, 315); ctx.lineTo(174, 195);
          ctx.lineTo(245, 325); ctx.lineTo(328, 215); ctx.lineTo(415, 310);
          ctx.lineTo(512, 245); ctx.lineTo(512, 460); ctx.lineTo(0, 460);
          ctx.closePath();
          ctx.fill();

          // Snow highlights on mountain facets
          ctx.fillStyle = 'rgba(226, 234, 242, 0.55)';
          [[52, 230, 24, 65], [174, 195, 32, 85], [328, 215, 28, 72]].forEach(([px, py, pw, ph]) => {
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px + pw, py + ph);
            ctx.lineTo(px - pw * 0.4, py + ph * 0.85);
            ctx.closePath();
            ctx.fill();
          });

          // Steep rocky alpine crags & snow ledge
          const rockGrad = ctx.createLinearGradient(0, 340, 512, 640);
          rockGrad.addColorStop(0, '#4a433d');
          rockGrad.addColorStop(0.55, '#2e2925');
          rockGrad.addColorStop(1, '#181512');
          ctx.fillStyle = rockGrad;
          ctx.beginPath();
          ctx.moveTo(0, 475);
          ctx.lineTo(88, 415); ctx.lineTo(165, 455); ctx.lineTo(255, 410);
          ctx.lineTo(360, 465); ctx.lineTo(512, 415);
          ctx.lineTo(512, 640); ctx.lineTo(0, 640);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#dce3ea';
          ctx.beginPath();
          ctx.moveTo(155, 465);
          ctx.quadraticCurveTo(265, 442, 435, 478);
          ctx.lineTo(410, 502);
          ctx.quadraticCurveTo(260, 474, 145, 492);
          ctx.closePath();
          ctx.fill();

          // Flowing white horse tail
          const tailGrad = ctx.createLinearGradient(255, 415, 355, 535);
          tailGrad.addColorStop(0, '#f1f5f9');
          tailGrad.addColorStop(0.65, '#cbd5e1');
          tailGrad.addColorStop(1, '#64748b');
          ctx.fillStyle = tailGrad;
          ctx.beginPath();
          ctx.moveTo(262, 418);
          ctx.bezierCurveTo(318, 405, 358, 448, 342, 526);
          ctx.bezierCurveTo(324, 495, 304, 478, 286, 498);
          ctx.bezierCurveTo(276, 468, 265, 445, 255, 428);
          ctx.closePath();
          ctx.fill();

          // Rearing white stallion torso, muscular legs & arched neck
          const horseBodyGrad = ctx.createRadialGradient(215, 405, 16, 225, 425, 95);
          horseBodyGrad.addColorStop(0, '#f8fafc');
          horseBodyGrad.addColorStop(0.55, '#d8dee6');
          horseBodyGrad.addColorStop(1, '#64748b');
          ctx.fillStyle = horseBodyGrad;
          ctx.beginPath();
          ctx.ellipse(222, 418, 62, 36, -0.28, 0, Math.PI * 2);
          ctx.fill();

          // Saddle cloth & harness straps
          ctx.fillStyle = '#7f1d1d';
          ctx.beginPath();
          ctx.moveTo(188, 386);
          ctx.quadraticCurveTo(222, 376, 254, 398);
          ctx.lineTo(244, 432);
          ctx.quadraticCurveTo(212, 422, 184, 414);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#eab308';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Hind legs planted on crag
          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 13;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(256, 442); ctx.quadraticCurveTo(276, 490, 270, 542);
          ctx.moveTo(242, 446); ctx.quadraticCurveTo(248, 492, 240, 535);
          ctx.stroke();

          // Rearing front legs raised toward upper left
          ctx.strokeStyle = '#f1f5f9';
          ctx.lineWidth = 11;
          ctx.beginPath();
          ctx.moveTo(176, 398); ctx.quadraticCurveTo(132, 365, 108, 318);
          ctx.moveTo(188, 406); ctx.quadraticCurveTo(154, 388, 128, 355);
          ctx.stroke();

          // Arched stallion neck & head
          ctx.fillStyle = '#e2e8f0';
          ctx.beginPath();
          ctx.moveTo(164, 405);
          ctx.bezierCurveTo(156, 345, 178, 288, 214, 278);
          ctx.lineTo(242, 294);
          ctx.lineTo(228, 314);
          ctx.bezierCurveTo(202, 326, 194, 368, 198, 412);
          ctx.closePath();
          ctx.fill();

          // Flowing white mane
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(186, 286);
          ctx.quadraticCurveTo(152, 318, 146, 378);
          ctx.stroke();

          // Sweeping crimson/scarlet cloak billowing behind Napoleon
          const cloakGrad = ctx.createLinearGradient(225, 220, 385, 430);
          cloakGrad.addColorStop(0, '#dc2626');
          cloakGrad.addColorStop(0.55, '#991b1b');
          cloakGrad.addColorStop(1, '#450a0a');
          ctx.fillStyle = cloakGrad;
          ctx.beginPath();
          ctx.moveTo(222, 224);
          ctx.bezierCurveTo(285, 205, 362, 232, 392, 296);
          ctx.bezierCurveTo(368, 342, 326, 368, 272, 388);
          ctx.bezierCurveTo(248, 342, 232, 285, 222, 224);
          ctx.closePath();
          ctx.fill();

          // Fold shading on cape
          ctx.strokeStyle = 'rgba(30, 5, 5, 0.45)';
          ctx.lineWidth = 3;
          for (let f = 0; f < 4; f++) {
            ctx.beginPath();
            ctx.moveTo(248 + f * 18, 238 + f * 12);
            ctx.quadraticCurveTo(295 + f * 16, 285 + f * 14, 315 + f * 14, 355);
            ctx.stroke();
          }

          // Napoleon's navy/gold uniform coat & breeches
          ctx.fillStyle = '#172554';
          ctx.beginPath();
          ctx.moveTo(192, 232);
          ctx.lineTo(238, 235);
          ctx.lineTo(246, 328);
          ctx.lineTo(196, 326);
          ctx.closePath();
          ctx.fill();

          // Gold epaulettes, collar & chest trim
          ctx.fillStyle = '#facc15';
          ctx.fillRect(188, 230, 52, 6);
          ctx.fillRect(216, 236, 4, 76);

          // Cream breeches & riding boot
          ctx.fillStyle = '#f1f5f9';
          ctx.beginPath();
          ctx.moveTo(202, 324);
          ctx.lineTo(242, 324);
          ctx.lineTo(234, 388);
          ctx.lineTo(206, 386);
          ctx.closePath();
          ctx.fill();

          // Pointed right arm gesturing upward toward the peak
          ctx.strokeStyle = '#172554';
          ctx.lineWidth = 12;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(204, 244);
          ctx.lineTo(164, 186);
          ctx.stroke();
          ctx.fillStyle = '#eab688';
          ctx.beginPath(); ctx.arc(162, 183, 6, 0, Math.PI * 2); ctx.fill();

          // Napoleon's face, determined expression & bicorne hat
          ctx.fillStyle = '#eab688';
          ctx.beginPath();
          ctx.ellipse(216, 204, 15, 19, -0.12, 0, Math.PI * 2);
          ctx.fill();

          // Bicorne hat with tricolor cockade
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(176, 192);
          ctx.quadraticCurveTo(216, 174, 256, 188);
          ctx.lineTo(238, 198);
          ctx.quadraticCurveTo(216, 190, 192, 198);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Tricolor cockade badge
          ctx.fillStyle = '#dc2626';
          ctx.beginPath(); ctx.arc(214, 188, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath(); ctx.arc(214, 188, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#2563eb';
          ctx.beginPath(); ctx.arc(214, 188, 1.3, 0, Math.PI * 2); ctx.fill();

          // Warm oil-varnish glaze & subtle aged canvas texture
          const oilGlaze = ctx.createRadialGradient(230, 320, 90, 256, 320, 390);
          oilGlaze.addColorStop(0, 'rgba(255, 224, 163, 0.05)');
          oilGlaze.addColorStop(0.75, 'rgba(120, 82, 32, 0.12)');
          oilGlaze.addColorStop(1, 'rgba(20, 14, 6, 0.36)');
          ctx.fillStyle = oilGlaze;
          ctx.fillRect(0, 0, 512, 640);
        }
        ctx.strokeStyle = 'rgba(24,18,12,0.45)'; ctx.lineWidth = 14;
        ctx.strokeRect(0, 0, c.width, c.height);
        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 8;
        return tex;
      }

      const monaLisaMat = new THREE.MeshStandardMaterial({ map: createPaintingTexture('monalisa'), roughness: 0.36, metalness: 0.05 });
      const napoleonMat = new THREE.MeshStandardMaterial({ map: createPaintingTexture('napoleon'), roughness: 0.45 });

      addSolidBox(1.18, 1.42, 0.06, MAT.gold, 5.3, 1.82, -6.66, false);
      addSolidBox(1.04, 1.28, 0.07, monaLisaMat, 5.3, 1.82, -6.65, false);
      addSolidBox(0.06, 1.32, 1.08, MAT.oakFurniture, -0.66, 1.82, -4.5, false);
      addSolidBox(0.07, 1.18, 0.94, napoleonMat, -0.65, 1.82, -4.5, false);

      const furSofaMat = createFabricMaterial('#9ca3af', 'rgba(30,34,42,0.52)', 24);
      furSofaMat.normalScale = new THREE.Vector2(1.4, 1.4);
      addSolidBox(0.24, 0.08, 4.24, MAT.trimWhite, 7.5, 0.33, -4.1, false);
      addSolidBox(0.24, 0.08, 4.24, MAT.trimWhite, 7.5, 2.67, -4.1, false);
      addSolidBox(0.24, 2.40, 0.08, MAT.trimWhite, 7.5, 1.5, -6.2, false);
      addSolidBox(0.24, 2.40, 0.08, MAT.trimWhite, 7.5, 1.5, -2.0, false);
      addSolidBox(0.02, 2.28, 4.12, windowGlassMat, 7.5, 1.5, -4.1, false, false);
      addSolidBox(0.04, 2.28, 0.03, MAT.trimWhite, 7.5, 1.5, -4.1, false);
      addSolidBox(0.04, 2.28, 0.03, MAT.trimWhite, 7.5, 1.5, -5.45, false);
      addSolidBox(0.04, 2.28, 0.03, MAT.trimWhite, 7.5, 1.5, -2.75, false);
      addSolidBox(0.04, 0.03, 4.12, MAT.trimWhite, 7.5, 1.5, -4.1, false);
      addSolidBox(0.14, 2.48, 0.48, MAT.curtainBlack, 7.30, 1.48, -6.02, false);
      addSolidBox(0.14, 2.48, 0.48, MAT.curtainBlack, 7.30, 1.48, -2.18, false);

      addSolidBox(2.5, 0.44, 0.95, furSofaMat, 1.2, 0.22, -3.55, true);
      addSolidBox(2.5, 0.46, 0.24, furSofaMat, 1.2, 0.65, -3.18, true);
      addSolidBox(0.92, 0.44, 1.65, furSofaMat, 2.0, 0.22, -4.05, true);
      addSolidBox(0.22, 0.36, 0.95, furSofaMat, 0.05, 0.56, -3.55, true);
      addSolidBox(0.42, 0.36, 0.18, new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.95 }), 0.55, 0.58, -3.38, false);
      addSolidBox(0.42, 0.36, 0.18, new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.95 }), 1.85, 0.58, -3.38, false);

      const glassTopMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.25 });
      addSolidBox(1.35, 0.04, 0.68, glassTopMat, 1.1, 0.42, -4.85, true);
      [[-0.58, -0.26], [0.58, -0.26], [-0.58, 0.26], [0.58, 0.26]].forEach(([lx, lz]) => {
        addSolidBox(0.05, 0.4, 0.05, MAT.metalBrushed, 1.1 + lx, 0.2, -4.85 + lz, false);
      });
      const fruitBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.09, 0.09, 18), MAT.trimWhite);
      fruitBowl.position.set(1.1, 0.48, -4.85); scene.add(fruitBowl);
      [
        { pos: [1.05, 0.54, -4.83], col: 0xdc2626 },
        { pos: [1.15, 0.54, -4.87], col: 0xea580c },
        { pos: [1.08, 0.55, -4.90], col: 0x65a30d },
        { pos: [1.14, 0.55, -4.81], col: 0xfacc15 }
      ].forEach(f => {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 12), new THREE.MeshStandardMaterial({ color: f.col, roughness: 0.35 }));
        mesh.position.set(...f.pos); scene.add(mesh);
      });

      const roundRug = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.02, 48), MAT.rugCream);
      roundRug.position.set(5.3, 0.01, -3.6); roundRug.receiveShadow = true; scene.add(roundRug);
      addSolidBox(1.85, 0.05, 1.05, glassTopMat, 5.3, 0.78, -3.6, true);
      addSolidBox(0.16, 0.75, 0.16, MAT.metalBrushed, 5.3, 0.38, -3.6, false);
      addSolidBox(0.85, 0.04, 0.55, MAT.metalBrushed, 5.3, 0.02, -3.6, false);

      const whiteChairSeatMat = createFabricMaterial('#f8fafc', 'rgba(203,213,225,0.35)', 12);
      const whiteShellMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.24, metalness: 0.06 });
      [[4.75, -2.82, 0], [5.85, -2.82, 0], [4.75, -4.38, Math.PI], [5.85, -4.38, Math.PI]].forEach(([cx, cz, rot]) => {
        const chairGrp = new THREE.Group();
        chairGrp.position.set(cx, 0, cz);
        chairGrp.rotation.y = rot;
        scene.add(chairGrp);

        [[-0.17, -0.17, -0.08, -0.08], [0.17, -0.17, 0.08, -0.08], [-0.17, 0.17, -0.08, 0.08], [0.17, 0.17, 0.08, 0.08]].forEach(([lx, lz, rx, rz]) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.45, 10), MAT.stainlessSteel);
          leg.position.set(lx, 0.225, lz);
          leg.rotation.z = -rx;
          leg.rotation.x = rz;
          leg.castShadow = true;
          chairGrp.add(leg);
        });

        const seatShell = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.035, 24), whiteShellMat);
        seatShell.scale.set(1.05, 1, 0.96);
        seatShell.position.set(0, 0.455, 0);
        seatShell.castShadow = true;
        chairGrp.add(seatShell);

        const seatPad = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 24), whiteChairSeatMat);
        seatPad.scale.set(1.02, 1, 0.92);
        seatPad.position.set(0, 0.48, -0.01);
        chairGrp.add(seatPad);

        [-0.09, 0.09].forEach(bx => {
          const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.34, 10), MAT.stainlessSteel);
          spine.position.set(bx, 0.62, 0.19);
          spine.rotation.x = -0.14;
          chairGrp.add(spine);
        });

        const backRest = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.25, 0.24, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
          whiteShellMat
        );
        backRest.position.set(0, 0.74, -0.03);
        backRest.rotation.x = -0.12;
        backRest.castShadow = true;
        chairGrp.add(backRest);

        const backThickness = new THREE.Mesh(
          new THREE.CylinderGeometry(0.265, 0.265, 0.24, 24, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
          whiteShellMat
        );
        backThickness.position.set(0, 0.74, -0.03);
        backThickness.rotation.x = -0.12;
        chairGrp.add(backThickness);

        addCollider(cx - 0.22, cx + 0.22, cz - 0.22, cz + 0.22);
      });

      // --- F. PANTRY / STORAGE ROOM & BREAKER FUSE BOX ---
      const shelfYs = [0.45, 1.05, 1.65, 2.2];
      [[-1.0], [1.4]].forEach(([sz]) => {
        addSolidBox(0.05, 2.25, 0.05, MAT.metalBrushed, 6.86, 1.125, sz, false);
        addSolidBox(0.05, 2.25, 0.05, MAT.metalBrushed, 7.36, 1.125, sz, false);
      });
      shelfYs.forEach(sy => addSolidBox(0.55, 0.04, 2.45, MAT.oakFurniture, 7.11, sy, 0.2, false));
      addCollider(6.82, 7.4, -1.05, 1.45);

      [[5.1], [6.6]].forEach(([sx]) => {
        addSolidBox(0.05, 2.25, 0.05, MAT.metalBrushed, sx, 1.125, -1.28, false);
        addSolidBox(0.05, 2.25, 0.05, MAT.metalBrushed, sx, 1.125, -0.82, false);
      });
      shelfYs.forEach(sy => addSolidBox(1.55, 0.04, 0.5, MAT.oakFurniture, 5.85, sy, -1.05, false));
      addCollider(5.05, 6.65, -1.32, -0.78);

      [[7.05, 1.73, -0.55], [7.15, 1.71, -0.42], [5.45, 1.73, -1.02]].forEach(([cx, cy, cz]) => {
        const cBody = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.14, 12), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 }));
        cBody.position.set(cx, cy, cz); scene.add(cBody);
        const flame = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        flame.position.set(cx, cy + 0.085, cz); scene.add(flame);
      });
      [[7.08, 1.12, 0.3, 0x5c1d1d], [7.1, 1.18, 0.32, 0x264631], [7.06, 1.24, 0.28, 0x3b2818], [6.15, 1.12, -1.05, 0x1e3a5f]].forEach(([bx2, by2, bz2, col]) => {
        addSolidBox(0.24, 0.06, 0.18, new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 }), bx2, by2, bz2, false);
      });
      [[7.08, 1.7, 0.85], [7.12, 1.7, 0.94], [5.85, 1.7, -1.02]].forEach(([sx, sy, sz]) => {
        const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.32, 12), new THREE.MeshStandardMaterial({ color: 0xe7d5b0, roughness: 0.75 }));
        scroll.rotation.z = Math.PI / 2; scroll.rotation.y = 0.25;
        scroll.position.set(sx, sy, sz); scene.add(scroll);
        const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.03, 12), new THREE.MeshStandardMaterial({ color: 0xb91c1c }));
        ribbon.rotation.z = Math.PI / 2; ribbon.rotation.y = 0.25;
        ribbon.position.set(sx, sy, sz); scene.add(ribbon);
      });
      addSolidBox(0.11, 0.11, 0.11, new THREE.MeshStandardMaterial({ color: 0xef4444 }), 7.06, 0.53, -0.2, false);
      addSolidBox(0.11, 0.11, 0.11, new THREE.MeshStandardMaterial({ color: 0x3b82f6 }), 7.08, 0.53, -0.06, false);
      addSolidBox(0.11, 0.11, 0.11, new THREE.MeshStandardMaterial({ color: 0xeab308 }), 7.07, 0.64, -0.13, false);
      const bearBody = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 }));
      bearBody.position.set(6.35, 0.56, -1.05); scene.add(bearBody);
      const bearHead = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 12), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.95 }));
      bearHead.position.set(6.35, 0.69, -1.05); scene.add(bearHead);

      let breakerOn = true;
      const fuseMesh = addSolidBox(0.45, 0.62, 0.12, MAT.glassDark, 4.4, 1.55, -1.26, false);
      const fuseLed = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
      fuseLed.position.set(4.52, 1.72, -1.19); scene.add(fuseLed);
      fuseMesh.userData.interactable = {
        promptText: '[E] Toggle Main Fuse Box',
        onInteract() {
          breakerOn = !breakerOn;
          fuseLed.material.color.setHex(breakerOn ? 0x22c55e : 0xef4444);
          updateLightingState();
          showToast(breakerOn ? 'Main Power Restored' : 'Main Power Turned OFF');
        }
      };
      interactiveObjects.push(fuseMesh);

      // --- G. KITCHEN & OCCULT SUMMONING CIRCLE ---
      addSolidBox(0.78, 0.9, 3.8, MAT.marbleCabinet, 6.98, 0.45, 4.8, true);
      addSolidBox(0.82, 0.06, 3.85, MAT.graniteCounter, 6.96, 0.92, 4.8, false);
      addSolidBox(3.4, 0.9, 0.78, MAT.marbleCabinet, 5.1, 0.45, 6.3, true);
      addSolidBox(3.45, 0.06, 0.82, MAT.graniteCounter, 5.1, 0.92, 6.28, false);
      addSolidBox(0.06, 1.4, 3.8, MAT.tileSubway, 7.36, 1.65, 4.8, false);
      addSolidBox(3.4, 1.4, 0.06, MAT.tileSubway, 5.1, 1.65, 6.66, false);
      addSolidBox(0.42, 0.78, 3.6, MAT.marbleCabinet, 7.16, 2.45, 4.8, false);
      addSolidBox(0.02, 0.76, 0.02, MAT.stainlessSteel, 6.94, 2.45, 3.6, false);
      addSolidBox(0.02, 0.76, 0.02, MAT.stainlessSteel, 6.94, 2.45, 4.8, false);
      addSolidBox(0.02, 0.76, 0.02, MAT.stainlessSteel, 6.94, 2.45, 6.0, false);
      addSolidBox(0.45, 0.18, 1.2, MAT.glassDark, 7.12, 1.98, 4.8, false);

      addSolidBox(0.88, 2.15, 1.05, MAT.stainlessSteel, 6.95, 1.075, 2.35, true);
      addSolidBox(0.02, 1.48, 0.018, MAT.glassDark, 6.505, 1.38, 2.35, false);
      addSolidBox(0.02, 0.02, 1.04, MAT.glassDark, 6.505, 0.64, 2.35, false);
      addSolidBox(0.035, 0.72, 0.025, MAT.metalBrushed, 6.48, 1.35, 2.24, false);
      addSolidBox(0.035, 0.72, 0.025, MAT.metalBrushed, 6.48, 1.35, 2.46, false);
      addSolidBox(0.035, 0.025, 0.64, MAT.metalBrushed, 6.48, 0.54, 2.35, false);
      addSolidBox(0.03, 0.34, 0.22, MAT.glassDark, 6.502, 1.38, 2.04, false);

      addSolidBox(0.32, 0.36, 0.28, MAT.glassDark, 6.95, 1.11, 5.9, false);

      addSolidBox(0.76, 0.04, 0.92, MAT.glassDark, 6.96, 0.96, 4.8, false);
      addSolidBox(0.78, 0.045, 0.94, MAT.stainlessSteel, 6.96, 0.955, 4.8, false);
      [[6.80, 4.55], [7.10, 4.55], [6.80, 5.05], [7.10, 5.05]].forEach(([bx, bz]) => {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.08, 0.125, 24),
          new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x991b1b, emissiveIntensity: 0.35, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(bx, 0.982, bz);
        scene.add(ring);
      });
      for (let k = 0; k < 4; k++) {
        const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 12), MAT.stainlessSteel);
        knob.rotation.z = Math.PI / 2;
        knob.position.set(6.55, 0.86, 4.50 + k * 0.20);
        scene.add(knob);
      }
      const stockPot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.135, 0.18, 22), MAT.stainlessSteel);
      stockPot.position.set(6.80, 1.07, 4.55); scene.add(stockPot);
      const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 22), MAT.stainlessSteel);
      potLid.position.set(6.80, 1.165, 4.55); scene.add(potLid);
      const fryPan = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.05, 22), MAT.metalBrushed);
      fryPan.position.set(7.10, 1.005, 5.05); scene.add(fryPan);
      addSolidBox(0.22, 0.02, 0.03, MAT.metalBrushed, 6.88, 1.02, 5.05, false);

      function createFoodLabelMaterial(bgHex, bandHex, titleText, subText, accentHex) {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = bgHex; ctx.fillRect(0, 0, 512, 256);
        ctx.fillStyle = bandHex; ctx.fillRect(0, 48, 512, 160);
        ctx.fillStyle = accentHex; ctx.fillRect(0, 40, 512, 10); ctx.fillRect(0, 206, 512, 10);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(256, 128, 62, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = bgHex; ctx.lineWidth = 4; ctx.stroke();
        ctx.fillStyle = bgHex;
        ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(titleText, 256, 124);
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(subText, 256, 148);
        for (let b = 0; b < 14; b++) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(38 + b * 4, 96, (b % 2) + 1.5, 64);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 8;
        return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.15 });
      }

      const tomatoCanMat = createFoodLabelMaterial('#b91c1c', '#fef2f2', 'TOMATO', 'SOUP • 400g', '#facc15');
      const beansCanMat = createFoodLabelMaterial('#1d4ed8', '#eff6ff', 'BAKED', 'BEANS • 420g', '#f97316');
      const cornCanMat = createFoodLabelMaterial('#15803d', '#f0fdf4', 'SWEET', 'CORN • 380g', '#eab308');
      const cerealBoxMat = createFoodLabelMaterial('#d97706', '#fffbeb', 'CRUNCH', 'OATS • 500g', '#dc2626');

      [
        { pos: [6.82, 1.025, 3.35], r: 0.055, h: 0.15, mat: tomatoCanMat },
        { pos: [6.95, 1.025, 3.28], r: 0.055, h: 0.15, mat: beansCanMat },
        { pos: [6.88, 1.175, 3.31], r: 0.055, h: 0.15, mat: tomatoCanMat },
        { pos: [7.08, 1.025, 3.42], r: 0.055, h: 0.15, mat: cornCanMat },
        { pos: [4.55, 1.025, 6.18], r: 0.055, h: 0.15, mat: beansCanMat },
        { pos: [4.68, 1.025, 6.22], r: 0.055, h: 0.15, mat: cornCanMat }
      ].forEach(can => {
        const body = new THREE.Mesh(new THREE.CylinderGeometry(can.r, can.r, can.h, 20), [can.mat, MAT.stainlessSteel, MAT.stainlessSteel]);
        body.position.set(...can.pos);
        body.rotation.y = 1.4;
        body.castShadow = true;
        scene.add(body);
      });

      addSolidBox(0.11, 0.32, 0.22, cerealBoxMat, 6.95, 1.11, 3.72, false);
      addSolidBox(0.44, 0.025, 0.32, MAT.oakFurniture, 5.45, 0.962, 6.22, false);
      const breadLoaf = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.065, 0.18, 8, 14),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.82 })
      );
      breadLoaf.rotation.z = Math.PI / 2; breadLoaf.rotation.y = 0.35;
      breadLoaf.position.set(5.45, 1.02, 6.22); scene.add(breadLoaf);
      const plateMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.02, 20), MAT.trimWhite);
      plateMesh.position.set(4.98, 0.96, 6.22); scene.add(plateMesh);
      [[4.94, 1.00, 6.20, 0xdc2626], [5.03, 1.00, 6.24, 0xdc2626], [4.98, 1.00, 6.16, 0x65a30d]].forEach(([fx, fy, fz, fcol]) => {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 12), new THREE.MeshStandardMaterial({ color: fcol, roughness: 0.3 }));
        fruit.position.set(fx, fy, fz); scene.add(fruit);
      });

      // Kitchen Hiding Closet
      addWall(0.72, 5.75, 0.72, 6.8, MAT.oakFurniture, 2.24, 0.1);
      addWall(3.40, 5.75, 3.40, 6.8, MAT.oakFurniture, 2.24, 0.1);
      addSolidBox(2.68, 2.24, 0.05, MAT.oakFurniture, 2.06, 1.12, 6.66, false);
      addSolidBox(2.78, 0.06, 1.12, MAT.oakFurniture, 2.06, 2.27, 6.26, false);
      const kClosetLeft = addDoor(0.76, 5.75, 2.06, 5.75, 1, 'Kitchen Hiding Closet', MAT.doorSixPanel, MAT.oakFurniture);
      const kClosetRight = addDoor(3.36, 5.75, 2.06, 5.75, -1, 'Kitchen Hiding Closet', MAT.doorSixPanel, MAT.oakFurniture);
      [kClosetLeft, kClosetRight].forEach(d => {
        const meshes = scene.children.filter(c => c.isMesh && Math.abs(c.position.z - 5.75) < 0.05 && c.position.x >= 0.70 && c.position.x <= 3.42);
        meshes.forEach(m => {
          if (m.position.y > 2.25 || Math.abs(m.position.x - 2.06) < 0.05) m.visible = false;
          else if (m.material === MAT.trimWhite) m.material = MAT.oakFurniture;
        });
      });
      kClosetLeft.onInteract = kClosetRight.onInteract = function () {
        const nextState = !kClosetLeft.open;
        [kClosetLeft, kClosetRight].forEach(d => {
          d.open = nextState;
          d.targetOffset = nextState ? d.swingAngle : 0;
          d.doorCols.forEach(c => c.active = !nextState);
        });
        playToolSound(nextState ? 'doorOpen' : 'doorClose');
      };

      function isPlayerInKitchenClosetRadar(p) {
        return p.x >= 0.65 && p.x <= 3.48 && p.z >= 5.45 && p.z <= 6.85;
      }

      // Occult Summoning Circle
      const pentaCanvas = document.createElement('canvas');
      pentaCanvas.width = pentaCanvas.height = 512;
      const pCtx = pentaCanvas.getContext('2d');
      pCtx.strokeStyle = '#ef4444'; pCtx.lineWidth = 10;
      pCtx.beginPath(); pCtx.arc(256, 256, 228, 0, Math.PI * 2); pCtx.stroke();
      pCtx.beginPath(); pCtx.arc(256, 256, 206, 0, Math.PI * 2); pCtx.stroke();
      pCtx.beginPath();
      for (let i = 0; i <= 5; i++) {
        const ang = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
        const px = 256 + Math.cos(ang) * 206, py = 256 + Math.sin(ang) * 206;
        if (i === 0) pCtx.moveTo(px, py); else pCtx.lineTo(px, py);
      }
      pCtx.stroke();
      const pentaTex = new THREE.CanvasTexture(pentaCanvas);
      const pentaPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(2.3, 2.3),
        new THREE.MeshStandardMaterial({ map: pentaTex, transparent: true, emissive: 0xdc2626, emissiveIntensity: 0.75, roughness: 0.4 })
      );
      pentaPlane.rotation.x = -Math.PI / 2;
      pentaPlane.position.set(4.5, 0.008, 4.35);
      scene.add(pentaPlane);

      for (let c = 0; c < 5; c++) {
        const ang = -Math.PI / 2 + (c * 2 * Math.PI) / 5;
        const cx = 4.5 + Math.cos(ang) * 1.15, cz = 4.35 + Math.sin(ang) * 1.15;
        const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.16, 12), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35 }));
        candle.position.set(cx, 0.08, cz); scene.add(candle);
        const cFlame = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfbbf24 }));
        cFlame.position.set(cx, 0.175, cz); scene.add(cFlame);
      }

      // =========================================================================
      // 6. FULL HOUSE LIGHTING SYSTEM & CEILING FANS
      // =========================================================================
      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b2f26, 0.42);
      scene.add(hemiLight);

      const ceilingFans = [];
      function addCeilingFan(x, y, z, bladeMat = MAT.oakFurniture, bodyMat = MAT.metalBrushed) {
        const fanGroup = new THREE.Group();
        fanGroup.position.set(x, y, z);
        scene.add(fanGroup);

        const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.06, 20), bodyMat);
        canopy.position.y = -0.03;
        fanGroup.add(canopy);

        const downrod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 14), MAT.stainlessSteel);
        downrod.position.y = -0.15;
        fanGroup.add(downrod);

        const rotor = new THREE.Group();
        rotor.position.y = -0.28;
        fanGroup.add(rotor);

        const motorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.11, 24), bodyMat);
        motorHousing.castShadow = true;
        rotor.add(motorHousing);

        for (let i = 0; i < 5; i++) {
          const armGroup = new THREE.Group();
          armGroup.rotation.y = (i * Math.PI * 2) / 5;
          rotor.add(armGroup);

          const bladeIron = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.045), MAT.stainlessSteel);
          bladeIron.position.set(0.22, -0.01, 0);
          armGroup.add(bladeIron);

          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.014, 0.16), bladeMat);
          blade.position.set(0.56, -0.01, 0);
          blade.rotation.x = 0.22;
          blade.castShadow = true;
          armGroup.add(blade);
        }

        const lightBowl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.13, 0.10, 0.06, 20),
          new THREE.MeshStandardMaterial({ color: 0xfff8e7, emissive: 0xfde68a, emissiveIntensity: 0.65, roughness: 0.25 })
        );
        lightBowl.position.y = -0.36;
        fanGroup.add(lightBowl);

        ceilingFans.push({ rotor, lightBowl });
        return fanGroup;
      }

      addCeilingFan(3.35, 3.07, -4.1, MAT.oakFurniture, MAT.metalBrushed);
      addCeilingFan(-4.2, 3.18, -4.5, MAT.applianceWhite, MAT.stainlessSteel);

      const falseCeilingCoveMat = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
      addSolidBox(8.06, 0.11, 5.16, MAT.ceilingPopcorn, 3.35, 3.13, -4.1, false, false);
      addSolidBox(7.92, 0.025, 0.05, falseCeilingCoveMat, 3.35, 3.07, -1.55, false, false);
      addSolidBox(7.92, 0.025, 0.05, falseCeilingCoveMat, 3.35, 3.07, -6.65, false, false);
      addSolidBox(0.05, 0.025, 5.08, falseCeilingCoveMat, -0.64, 3.07, -4.1, false, false);
      addSolidBox(0.05, 0.025, 5.08, falseCeilingCoveMat, 7.34, 3.07, -4.1, false, false);

      const livingBulbMat2 = new THREE.MeshBasicMaterial({ color: 0xfff8e7 });
      const livingRing2 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.04, 24), MAT.trimWhite);
      livingRing2.position.set(5.3, 3.06, -4.1); scene.add(livingRing2);
      const livingLens2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.045, 24), livingBulbMat2);
      livingLens2.position.set(5.3, 3.055, -4.1); scene.add(livingLens2);
      const livingPt2 = new THREE.PointLight(0xfff1d6, 3.4, 14.0, 1.5);
      livingPt2.position.set(5.3, 2.95, -4.1);
      scene.add(livingPt2);

      [
        { key: 'bedroom',  x: -4.2, z: -4.5, y: 3.16, intensity: 3.1, dist: 12.0 },
        { key: 'living',   x:  1.4, z: -4.1, y: 3.05, intensity: 3.8, dist: 14.0 },
        { key: 'bathroom', x: -6.35, z: 0.0, y: 3.16, intensity: 2.9, dist: 9.5 },
        { key: 'laundry',  x: -3.2, z:  0.0, y: 3.16, intensity: 2.9, dist: 10.0 },
        { key: 'office',   x: -5.0, z:  4.5, y: 3.16, intensity: 3.1, dist: 11.5 },
        { key: 'pantry',   x:  5.5, z:  0.2, y: 3.16, intensity: 2.6, dist: 9.5 },
        { key: 'foyer',    x: -0.6, z:  3.4, y: 3.16, intensity: 3.2, dist: 12.5 },
        { key: 'kitchen',  x:  4.5, z:  4.3, y: 3.16, intensity: 3.6, dist: 13.0 }
      ].forEach(cfg => {
        const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
        const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.04, 24), MAT.trimWhite);
        trim.position.set(cfg.x, cfg.y, cfg.z); scene.add(trim);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.045, 24), bulbMat);
        lens.position.set(cfg.x, cfg.y - 0.005, cfg.z); scene.add(lens);

        const pt = new THREE.PointLight(0xffe6c2, cfg.intensity, cfg.dist, 1.5);
        pt.position.set(cfg.x, cfg.y - 0.14, cfg.z);
        scene.add(pt);
        roomLights[cfg.key] = { on: true, pt, bulbMat, maxIntensity: cfg.intensity, toggles: [] };
      });
      interactiveObjects.forEach(obj => {
        const inter = obj.userData.interactable;
        if (inter && inter.roomKey && roomLights[inter.roomKey] && inter.toggle) {
          roomLights[inter.roomKey].toggles.push(inter.toggle);
        }
      });

      let huntFlickerMult = 1.0;
      function updateLightingState() {
        Object.entries(roomLights).forEach(([key, r]) => {
          const active = breakerOn && r.on;
          r.pt.intensity = active ? r.maxIntensity * huntFlickerMult : 0;
          r.bulbMat.color.setHex(active && huntFlickerMult > 0.35 ? 0xfff6e0 : 0x111318);
          if (key === 'living') {
            falseCeilingCoveMat.color.setHex(active && huntFlickerMult > 0.35 ? 0xfff8e7 : 0x111318);
            livingBulbMat2.color.setHex(active && huntFlickerMult > 0.35 ? 0xfff8e7 : 0x111318);
            livingPt2.intensity = active ? 3.4 * huntFlickerMult : 0;
            if (ceilingFans[0]) ceilingFans[0].lightBowl.material.emissiveIntensity = active ? 0.65 * huntFlickerMult : 0;
          }
          if (key === 'bedroom' && ceilingFans[1]) {
            ceilingFans[1].lightBowl.material.emissiveIntensity = active ? 0.65 * huntFlickerMult : 0;
          }
        });
      }

      const flashlight = new THREE.SpotLight(0xfff5e4, 4.6, 22, Math.PI / 5.5, 0.45, 1.5);
      flashlight.castShadow = true;
      flashlight.shadow.mapSize.set(512, 512);
      flashlight.shadow.bias = -0.0004;
      camera.add(flashlight);
      camera.add(flashlight.target);
      flashlight.target.position.set(0, 0, -1);
      scene.add(camera);

      // =========================================================================
      // 6B. PROCEDURAL WEB AUDIO ENGINE (LOUD HORROR SFX, SCREAMS, WHISPERS & DRONE)
      // =========================================================================
      let audioCtx = null;
      let masterHorrorGain = null;
      let droneStarted = false;
      let droneGainNode = null;

      function createDistortionCurve(amount = 45) {
        const samples = 44100;
        const curve = new Float32Array(samples);
        const deg = Math.PI / 180;
        for (let i = 0; i < samples; i++) {
          const x = (i * 2) / samples - 1;
          curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
        }
        return curve;
      }

      function ensureAudio() {
        if (!audioCtx) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (Ctx) {
            audioCtx = new Ctx();
            masterHorrorGain = audioCtx.createGain();
            masterHorrorGain.gain.setValueAtTime(1.35, audioCtx.currentTime);
            const comp = audioCtx.createDynamicsCompressor();
            comp.threshold.setValueAtTime(-12, audioCtx.currentTime);
            comp.knee.setValueAtTime(18, audioCtx.currentTime);
            comp.ratio.setValueAtTime(6, audioCtx.currentTime);
            comp.attack.setValueAtTime(0.003, audioCtx.currentTime);
            comp.release.setValueAtTime(0.2, audioCtx.currentTime);
            masterHorrorGain.connect(comp);
            comp.connect(audioCtx.destination);
          }
        }
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        if (audioCtx && !droneStarted) {
          droneStarted = true;
          try {
            const now = audioCtx.currentTime;
            droneGainNode = audioCtx.createGain();
            droneGainNode.gain.setValueAtTime(0.14, now);
            droneGainNode.connect(masterHorrorGain);

            const lfo = audioCtx.createOscillator();
            const lfoGain = audioCtx.createGain();
            lfo.type = 'sine';
            lfo.frequency.setValueAtTime(0.22, now);
            lfoGain.gain.setValueAtTime(0.055, now);
            lfo.connect(lfoGain);
            lfoGain.connect(droneGainNode.gain);
            lfo.start(now);

            [32.70, 34.65, 46.25, 65.41, 92.50].forEach((freq, idx) => {
              const osc = audioCtx.createOscillator();
              const filt = audioCtx.createBiquadFilter();
              osc.type = idx < 2 ? 'sawtooth' : (idx % 2 === 0 ? 'triangle' : 'sawtooth');
              osc.frequency.setValueAtTime(freq, now);
              osc.detune.setValueAtTime((idx - 2) * 14, now);
              filt.type = 'lowpass';
              filt.frequency.setValueAtTime(165, now);
              osc.connect(filt);
              filt.connect(droneGainNode);
              osc.start(now);
            });
          } catch (_) {}
        }
      }

      function playToolSound(type, intensity = 1.0) {
        ensureAudio();
        if (!audioCtx || !masterHorrorGain) return;
        try {
          const now = audioCtx.currentTime;
          const out = masterHorrorGain;

          if (type === 'switch') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.exponentialRampToValueAtTime(160, now + 0.055);
            gain.gain.setValueAtTime(0.16, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
            osc.connect(gain); gain.connect(out);
            osc.start(now); osc.stop(now + 0.065);
          } else if (type === 'doorOpen') {
            [0, 0.048].forEach((offset, stage) => {
              const clickLen = Math.floor(audioCtx.sampleRate * 0.032);
              const clickBuf = audioCtx.createBuffer(1, clickLen, audioCtx.sampleRate);
              const cData = clickBuf.getChannelData(0);
              for (let i = 0; i < clickLen; i++) {
                const t = i / audioCtx.sampleRate;
                cData[i] = (Math.random() * 2 - 1) * Math.exp(-t * 145) + Math.sin(t * (stage === 0 ? 1850 : 1320) * Math.PI * 2) * 0.35 * Math.exp(-t * 120);
              }
              const src = audioCtx.createBufferSource();
              src.buffer = clickBuf;
              const bp = audioCtx.createBiquadFilter();
              bp.type = 'bandpass';
              bp.frequency.setValueAtTime(stage === 0 ? 1650 : 1180, now + offset);
              bp.Q.setValueAtTime(3.8, now + offset);
              const g = audioCtx.createGain();
              g.gain.setValueAtTime(stage === 0 ? 0.55 : 0.72, now + offset);
              src.connect(bp); bp.connect(g); g.connect(out);
              src.start(now + offset);
            });

            [142, 278].forEach((freq, idx) => {
              const woodOsc = audioCtx.createOscillator();
              const woodGain = audioCtx.createGain();
              woodOsc.type = 'sine';
              woodOsc.frequency.setValueAtTime(freq, now + 0.045);
              woodOsc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.16);
              woodGain.gain.setValueAtTime(idx === 0 ? 0.42 : 0.24, now + 0.045);
              woodGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
              woodOsc.connect(woodGain); woodGain.connect(out);
              woodOsc.start(now + 0.045); woodOsc.stop(now + 0.18);
            });

            const creakDur = 0.52;
            const creakLen = Math.floor(audioCtx.sampleRate * creakDur);
            const creakBuf = audioCtx.createBuffer(1, creakLen, audioCtx.sampleRate);
            const crData = creakBuf.getChannelData(0);
            let phase = 0;
            for (let i = 0; i < creakLen; i++) {
              const t = i / audioCtx.sampleRate;
              const slipRate = 38 + Math.sin(t * 11.5) * 24 + Math.sin(t * 27) * 14;
              phase += slipRate / audioCtx.sampleRate;
              const sawImpulse = (phase % 1) < 0.18 ? (1 - (phase % 1) / 0.18) : -0.15;
              const env = Math.sin(Math.min(1, t / creakDur) * Math.PI) * (0.65 + 0.35 * Math.sin(t * 34));
              crData[i] = (sawImpulse * 0.78 + (Math.random() * 2 - 1) * 0.22) * env;
            }
            const creakSrc = audioCtx.createBufferSource();
            creakSrc.buffer = creakBuf;

            const creakMaster = audioCtx.createGain();
            creakMaster.gain.setValueAtTime(0.58, now + 0.07);
            creakMaster.gain.exponentialRampToValueAtTime(0.001, now + 0.07 + creakDur);
            creakMaster.connect(out);

            [
              { f: 195, q: 6.5, g: 0.7 },
              { f: 340, q: 7.5, g: 0.85 },
              { f: 590, q: 8.0, g: 0.45 }
            ].forEach(mode => {
              const fNode = audioCtx.createBiquadFilter();
              fNode.type = 'bandpass';
              fNode.frequency.setValueAtTime(mode.f * 0.88, now + 0.07);
              fNode.frequency.linearRampToValueAtTime(mode.f * 1.14, now + 0.28);
              fNode.frequency.linearRampToValueAtTime(mode.f * 0.92, now + 0.56);
              fNode.Q.setValueAtTime(mode.q, now + 0.07);
              const mGain = audioCtx.createGain();
              mGain.gain.setValueAtTime(mode.g, now + 0.07);
              creakSrc.connect(fNode); fNode.connect(mGain); mGain.connect(creakMaster);
            });
            creakSrc.start(now + 0.07);
          } else if (type === 'doorClose') {
            const swingDur = 0.11;
            const swingLen = Math.floor(audioCtx.sampleRate * swingDur);
            const swingBuf = audioCtx.createBuffer(1, swingLen, audioCtx.sampleRate);
            const sData = swingBuf.getChannelData(0);
            for (let i = 0; i < swingLen; i++) {
              const p = i / swingLen;
              sData[i] = (Math.random() * 2 - 1) * Math.pow(p, 1.8);
            }
            const swingSrc = audioCtx.createBufferSource();
            swingSrc.buffer = swingBuf;
            const swingLp = audioCtx.createBiquadFilter();
            swingLp.type = 'lowpass';
            swingLp.frequency.setValueAtTime(240, now);
            swingLp.frequency.linearRampToValueAtTime(480, now + swingDur);
            const swingGain = audioCtx.createGain();
            swingGain.gain.setValueAtTime(0.32, now);
            swingSrc.connect(swingLp); swingLp.connect(swingGain); swingGain.connect(out);
            swingSrc.start(now);

            const hitTime = now + swingDur;

            [
              { fStart: 138, fEnd: 62,  dur: 0.19, amp: 0.85 },
              { fStart: 245, fEnd: 148, dur: 0.14, amp: 0.58 },
              { fStart: 410, fEnd: 275, dur: 0.09, amp: 0.34 }
            ].forEach(mode => {
              const osc = audioCtx.createOscillator();
              const g = audioCtx.createGain();
              osc.type = 'triangle';
              osc.frequency.setValueAtTime(mode.fStart, hitTime);
              osc.frequency.exponentialRampToValueAtTime(mode.fEnd, hitTime + mode.dur);
              g.gain.setValueAtTime(mode.amp, hitTime);
              g.gain.exponentialRampToValueAtTime(0.001, hitTime + mode.dur + 0.015);
              osc.connect(g); g.connect(out);
              osc.start(hitTime); osc.stop(hitTime + mode.dur + 0.02);
            });

            const impLen = Math.floor(audioCtx.sampleRate * 0.14);
            const impBuf = audioCtx.createBuffer(1, impLen, audioCtx.sampleRate);
            const impData = impBuf.getChannelData(0);
            for (let i = 0; i < impLen; i++) {
              const t = i / audioCtx.sampleRate;
              const env1 = Math.exp(-t * 58);
              const env2 = t > 0.026 ? 0.38 * Math.exp(-(t - 0.026) * 72) : 0;
              impData[i] = (Math.random() * 2 - 1) * (env1 + env2);
            }
            const impSrc = audioCtx.createBufferSource();
            impSrc.buffer = impBuf;

            [
              { f: 285, q: 4.2, gain: 1.05 },
              { f: 620, q: 5.0, gain: 0.55 }
            ].forEach(band => {
              const bp = audioCtx.createBiquadFilter();
              bp.type = 'bandpass';
              bp.frequency.setValueAtTime(band.f, hitTime);
              bp.Q.setValueAtTime(band.q, hitTime);
              const bGain = audioCtx.createGain();
              bGain.gain.setValueAtTime(band.gain, hitTime);
              impSrc.connect(bp); bp.connect(bGain); bGain.connect(out);
            });
            impSrc.start(hitTime);

            const boltTime = hitTime + 0.062;
            const boltLen = Math.floor(audioCtx.sampleRate * 0.045);
            const boltBuf = audioCtx.createBuffer(1, boltLen, audioCtx.sampleRate);
            const bData = boltBuf.getChannelData(0);
            for (let i = 0; i < boltLen; i++) {
              const t = i / audioCtx.sampleRate;
              bData[i] = ((Math.random() * 2 - 1) * 0.65 + Math.sin(t * 1540 * Math.PI * 2) * 0.35) * Math.exp(-t * 110);
            }
            const boltSrc = audioCtx.createBufferSource();
            boltSrc.buffer = boltBuf;
            const boltBp = audioCtx.createBiquadFilter();
            boltBp.type = 'bandpass';
            boltBp.frequency.setValueAtTime(1380, boltTime);
            boltBp.Q.setValueAtTime(3.2, boltTime);
            const boltGain = audioCtx.createGain();
            boltGain.gain.setValueAtTime(0.62, boltTime);
            boltSrc.connect(boltBp); boltBp.connect(boltGain); boltGain.connect(out);
            boltSrc.start(boltTime);
          } else if (type === 'equip') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(340, now);
            osc.frequency.exponentialRampToValueAtTime(520, now + 0.07);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
            osc.connect(gain); gain.connect(out);
            osc.start(now); osc.stop(now + 0.085);
          } else if (type === 'emfBeep') {
            const norm = THREE.MathUtils.clamp((intensity - 1.2) / 3.8, 0, 1);
            const freq = 960 + norm * 1450;
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = norm > 0.65 ? 'square' : 'sine';
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.075 + norm * 0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
            osc.connect(gain); gain.connect(out);
            osc.start(now); osc.stop(now + 0.065);
          } else if (type === 'nightcamWhir') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(920, now + 0.16);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
            osc.connect(gain); gain.connect(out);
            osc.start(now); osc.stop(now + 0.18);
          } else if (type === 'place') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(190, now);
            osc.frequency.exponentialRampToValueAtTime(85, now + 0.11);
            gain.gain.setValueAtTime(0.20, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.connect(gain); gain.connect(out);
            osc.start(now); osc.stop(now + 0.13);
          } else if (type === 'jumpscare') {
            const shaper = audioCtx.createWaveShaper();
            shaper.curve = createDistortionCurve(165);
            shaper.connect(out);

            const panL = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
            const panR = audioCtx.createStereoPanner ? audioCtx.createStereoPanner() : null;
            if (panL && panR) {
              panL.pan.setValueAtTime(-0.9, now);
              panL.pan.linearRampToValueAtTime(0.85, now + 0.35);
              panL.pan.linearRampToValueAtTime(-0.4, now + 1.55);
              panR.pan.setValueAtTime(0.9, now);
              panR.pan.linearRampToValueAtTime(-0.85, now + 0.35);
              panR.pan.linearRampToValueAtTime(0.4, now + 1.55);
              panL.connect(shaper);
              panR.connect(shaper);
            }
            const wetBusL = panL || shaper;
            const wetBusR = panR || shaper;

            const shriekLen = Math.floor(audioCtx.sampleRate * 1.62);
            const shriekBuf = audioCtx.createBuffer(1, shriekLen, audioCtx.sampleRate);
            const shriekData = shriekBuf.getChannelData(0);
            for (let i = 0; i < shriekLen; i++) {
              const t = i / audioCtx.sampleRate;
              const glitchChop = Math.sin(t * 210) > -0.25 ? 1.0 : 0.25;
              const env = t < 0.02 ? (t / 0.02) : Math.exp(-(t - 0.02) * 1.15);
              shriekData[i] = (Math.random() * 2 - 1) * glitchChop * env;
            }
            const shriekSrc = audioCtx.createBufferSource();
            shriekSrc.buffer = shriekBuf;

            const shriekFilter1 = audioCtx.createBiquadFilter();
            shriekFilter1.type = 'bandpass';
            shriekFilter1.frequency.setValueAtTime(1450, now);
            shriekFilter1.frequency.linearRampToValueAtTime(1950, now + 0.18);
            shriekFilter1.frequency.exponentialRampToValueAtTime(780, now + 1.6);
            shriekFilter1.Q.setValueAtTime(2.8, now);

            const shriekFilter2 = audioCtx.createBiquadFilter();
            shriekFilter2.type = 'peaking';
            shriekFilter2.frequency.setValueAtTime(2400, now);
            shriekFilter2.gain.setValueAtTime(14, now);

            const shriekGain = audioCtx.createGain();
            shriekGain.gain.setValueAtTime(1.45, now);
            shriekGain.gain.setValueAtTime(1.35, now + 0.65);
            shriekGain.gain.exponentialRampToValueAtTime(0.001, now + 1.62);

            shriekSrc.connect(shriekFilter1);
            shriekFilter1.connect(shriekFilter2);
            shriekFilter2.connect(shriekGain);
            shriekGain.connect(wetBusL);
            shriekGain.connect(wetBusR);
            shriekSrc.start(now);

            const carrierMod = audioCtx.createOscillator();
            const carrierModGain = audioCtx.createGain();
            carrierMod.type = 'sawtooth';
            carrierMod.frequency.setValueAtTime(95, now);
            carrierMod.frequency.linearRampToValueAtTime(52, now + 1.55);
            carrierModGain.gain.setValueAtTime(320, now);
            carrierMod.connect(carrierModGain);
            carrierMod.start(now);
            carrierMod.stop(now + 1.6);

            [310, 465, 620, 930].forEach((freq, idx) => {
              const robOsc = audioCtx.createOscillator();
              const robGain = audioCtx.createGain();
              robOsc.type = idx % 2 === 0 ? 'square' : 'sawtooth';
              robOsc.frequency.setValueAtTime(freq * 1.18, now);
              robOsc.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 1.55);
              robOsc.detune.setValueAtTime((idx - 1.5) * 35, now);
              carrierModGain.connect(robOsc.frequency);

              robGain.gain.setValueAtTime(0.001, now);
              robGain.gain.linearRampToValueAtTime(0.42, now + 0.015);
              robGain.gain.exponentialRampToValueAtTime(0.001, now + 1.58);

              robOsc.connect(robGain);
              robGain.connect(idx % 2 === 0 ? wetBusL : wetBusR);
              robOsc.start(now);
              robOsc.stop(now + 1.6);
            });

            [0.0, 0.16, 0.34].forEach((sTime, sIdx) => {
              const servo = audioCtx.createOscillator();
              const sGain = audioCtx.createGain();
              servo.type = 'sawtooth';
              servo.frequency.setValueAtTime(420 + sIdx * 180, now + sTime);
              servo.frequency.exponentialRampToValueAtTime(1650 - sIdx * 220, now + sTime + 0.14);
              sGain.gain.setValueAtTime(0.48, now + sTime);
              sGain.gain.exponentialRampToValueAtTime(0.001, now + sTime + 0.15);
              servo.connect(sGain);
              sGain.connect(sIdx % 2 === 0 ? wetBusL : wetBusR);
              servo.start(now + sTime);
              servo.stop(now + sTime + 0.16);
            });

            [0, 0.11, 0.26].forEach((hitOff, idx) => {
              const slam = audioCtx.createOscillator();
              const slamG = audioCtx.createGain();
              slam.type = 'triangle';
              slam.frequency.setValueAtTime(idx === 0 ? 165 : 115, now + hitOff);
              slam.frequency.exponentialRampToValueAtTime(24, now + hitOff + 0.32);
              slamG.gain.setValueAtTime(idx === 0 ? 1.35 : 0.95, now + hitOff);
              slamG.gain.exponentialRampToValueAtTime(0.001, now + hitOff + 0.34);
              slam.connect(slamG);
              slamG.connect(out);
              slam.start(now + hitOff);
              slam.stop(now + hitOff + 0.36);
            });
          } else if (type === 'footstep') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(84 + Math.random() * 16, now);
            osc.frequency.exponentialRampToValueAtTime(36, now + 0.075);
            gain.gain.setValueAtTime(0.11, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
            osc.connect(gain); gain.connect(out);
            osc.start(now); osc.stop(now + 0.085);
          } else if (type === 'heartbeat') {
            [0, 0.16].forEach((offset, beatIdx) => {
              const hbOsc = audioCtx.createOscillator();
              const hbGain = audioCtx.createGain();
              hbOsc.type = 'sine';
              hbOsc.frequency.setValueAtTime(beatIdx === 0 ? 74 : 58, now + offset);
              hbOsc.frequency.exponentialRampToValueAtTime(22, now + offset + 0.16);
              hbGain.gain.setValueAtTime((beatIdx === 0 ? 0.68 : 0.48) * intensity, now + offset);
              hbGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
              hbOsc.connect(hbGain);
              hbGain.connect(out);
              hbOsc.start(now + offset);
              hbOsc.stop(now + offset + 0.19);
            });
          } else if (type === 'whisper') {
            const wLen = Math.floor(audioCtx.sampleRate * 2.1);
            const wBuf = audioCtx.createBuffer(1, wLen, audioCtx.sampleRate);
            const wData = wBuf.getChannelData(0);
            for (let i = 0; i < wLen; i++) {
              const env = Math.sin((i / wLen) * Math.PI);
              wData[i] = (Math.random() * 2 - 1) * env;
            }
            const wSrc = audioCtx.createBufferSource();
            wSrc.buffer = wBuf;
            const bp = audioCtx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(980, now);
            bp.frequency.exponentialRampToValueAtTime(240, now + 2.1);
            bp.Q.setValueAtTime(10.0, now);
            const wGain = audioCtx.createGain();
            wGain.gain.setValueAtTime(0.72, now);
            wGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
            wSrc.connect(bp); bp.connect(wGain); wGain.connect(out);
            wSrc.start(now);

            [246.94, 261.63, 369.99].forEach(f => {
              const mOsc = audioCtx.createOscillator();
              const mGain = audioCtx.createGain();
              mOsc.type = 'sawtooth';
              mOsc.frequency.setValueAtTime(f, now);
              mOsc.frequency.linearRampToValueAtTime(f * 0.64, now + 1.95);
              mGain.gain.setValueAtTime(0.001, now);
              mGain.gain.linearRampToValueAtTime(0.22, now + 0.4);
              mGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
              mOsc.connect(mGain); mGain.connect(out);
              mOsc.start(now); mOsc.stop(now + 2.05);
            });
          } else if (type === 'screechStinger') {
            const shaper = audioCtx.createWaveShaper();
            shaper.curve = createDistortionCurve(75);
            shaper.connect(out);
            [587.33, 622.25, 1174.66, 1661.22].forEach(f => {
              const sOsc = audioCtx.createOscillator();
              const sGain = audioCtx.createGain();
              sOsc.type = 'sawtooth';
              sOsc.frequency.setValueAtTime(f, now);
              sOsc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.95);
              sGain.gain.setValueAtTime(0.34, now);
              sGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
              sOsc.connect(sGain); sGain.connect(shaper);
              sOsc.start(now); sOsc.stop(now + 1.02);
            });
          } else if (type === 'doorSlam') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(145, now);
            osc.frequency.exponentialRampToValueAtTime(22, now + 0.38);
            gain.gain.setValueAtTime(0.85, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
            osc.connect(gain); gain.connect(out);
            osc.start(now); osc.stop(now + 0.44);

            const nLen = Math.floor(audioCtx.sampleRate * 0.32);
            const nBuf = audioCtx.createBuffer(1, nLen, audioCtx.sampleRate);
            const nData = nBuf.getChannelData(0);
            for (let i = 0; i < nLen; i++) nData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.08));
            const nSrc = audioCtx.createBufferSource();
            nSrc.buffer = nBuf;
            const nGain = audioCtx.createGain();
            nGain.gain.setValueAtTime(0.65, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
            nSrc.connect(nGain); nGain.connect(out);
            nSrc.start(now);
          } else if (type === 'huntStart') {
            const shaper = audioCtx.createWaveShaper();
            shaper.curve = createDistortionCurve(65);
            shaper.connect(out);

            [55, 82.41, 116.54].forEach((f, idx) => {
              const osc = audioCtx.createOscillator();
              const gain = audioCtx.createGain();
              osc.type = 'sawtooth';
              osc.frequency.setValueAtTime(f * 1.3, now);
              osc.frequency.exponentialRampToValueAtTime(f * 0.55, now + 1.65);
              gain.gain.setValueAtTime(idx === 0 ? 0.58 : 0.34, now);
              gain.gain.exponentialRampToValueAtTime(0.001, now + 1.75);
              osc.connect(gain); gain.connect(shaper);
              osc.start(now); osc.stop(now + 1.8);
            });
          } else if (type === 'ghostStep') {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(68 + Math.random() * 14, now);
            osc.frequency.exponentialRampToValueAtTime(20, now + 0.14);
            gain.gain.setValueAtTime(0.42 * intensity, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.connect(gain); gain.connect(out);
            osc.start(now); osc.stop(now + 0.16);
          }
        } catch (_) {}
      }

      // =========================================================================
      // 6C. FIRST-PERSON HANDHELD EQUIPMENT VIEWMODEL & SPIRIT FLOWER
      // =========================================================================
      const viewmodelRig = new THREE.Group();
      viewmodelRig.position.set(0.24, -0.22, -0.44);
      camera.add(viewmodelRig);

      function createRoundedDeviceGeo(width, height, depth, radius = 0.01) {
        const shape = new THREE.Shape();
        const x = -width / 2, y = -depth / 2;
        shape.moveTo(x + radius, y);
        shape.lineTo(x + width - radius, y);
        shape.quadraticCurveTo(x + width, y, x + width, y + radius);
        shape.lineTo(x + width, y + depth - radius);
        shape.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth);
        shape.lineTo(x + radius, y + depth);
        shape.quadraticCurveTo(x, y + depth, x, y + depth - radius);
        shape.lineTo(x, y + radius);
        shape.quadraticCurveTo(x, y, x + radius, y);

        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: height,
          bevelEnabled: true,
          bevelSegments: 4,
          steps: 1,
          bevelSize: 0.0025,
          bevelThickness: 0.0025
        });
        geo.rotateX(Math.PI / 2);
        geo.center();
        return geo;
      }

      function createEmfFaceplateTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 1024;
        const ctx = c.getContext('2d');

        ctx.fillStyle = '#0f131a';
        ctx.fillRect(0, 0, 512, 1024);

        for (let i = 0; i < 6000; i++) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.12)';
          ctx.fillRect(Math.random() * 512, Math.random() * 1024, 3, 1);
        }

        ctx.strokeStyle = '#eab308';
        ctx.lineWidth = 10;
        ctx.strokeRect(36, 70, 440, 460);

        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 44px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('K-II EMF METER', 256, 138);

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 22px monospace';
        ctx.fillText('PARANORMAL SPECTRUM ANALYZER', 256, 174);

        const scaleLabels = ['1.5 mG', '2.5 mG', '5.0 mG', '10 mG', '20+ mG'];
        const ledHex = ['#22c55e', '#84cc16', '#eab308', '#f97316', '#ef4444'];
        for (let i = 0; i < 5; i++) {
          const lx = 86 + i * 85;
          const ly = 285;
          ctx.fillStyle = '#1e293b';
          ctx.beginPath(); ctx.arc(lx, ly, 26, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = ledHex[i];
          ctx.lineWidth = 4;
          ctx.stroke();

          ctx.fillStyle = '#cbd5e1';
          ctx.font = 'bold 17px monospace';
          ctx.fillText(scaleLabels[i], lx, ly + 52);
        }

        ctx.fillStyle = '#1e293b';
        for (let g = 0; g < 6; g++) {
          ctx.fillRect(72, 620 + g * 24, 368, 10);
        }
        ctx.fillStyle = '#f59e0b';
        ctx.font = 'bold 24px monospace';
        ctx.fillText('MODEL JR-2026 • CALIBRATED', 256, 840);

        const tex = new THREE.CanvasTexture(c);
        tex.anisotropy = 8;
        return tex;
      }

      // Slot 1: Ultra-HD K-II EMF Reader
      const heldEmfGroup = new THREE.Group();
      const emfChassisMat = new THREE.MeshStandardMaterial({
        color: 0x161b24,
        roughness: 0.38,
        metalness: 0.45
      });
      const emfRubberGripMat = new THREE.MeshStandardMaterial({
        color: 0x090b10,
        roughness: 0.88,
        metalness: 0.05
      });

      const emfBody = new THREE.Mesh(createRoundedDeviceGeo(0.078, 0.024, 0.162, 0.012), emfChassisMat);
      emfBody.castShadow = true;
      heldEmfGroup.add(emfBody);

      const emfFaceplate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.072, 0.154),
        new THREE.MeshStandardMaterial({ map: createEmfFaceplateTexture(), roughness: 0.32, metalness: 0.25 })
      );
      emfFaceplate.rotation.x = -Math.PI / 2;
      emfFaceplate.position.set(0, 0.0148, 0);
      heldEmfGroup.add(emfFaceplate);

      [-0.041, 0.041].forEach(sx => {
        const grip = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.020, 0.115), emfRubberGripMat);
        grip.position.set(sx, 0, 0.01);
        heldEmfGroup.add(grip);
        for (let r = -4; r <= 4; r++) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.004), emfChassisMat);
          rib.position.set(sx, 0, 0.01 + r * 0.011);
          heldEmfGroup.add(rib);
        }
      });

      const sensorCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.013, 0.014, 18),
        new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.25, metalness: 0.88 })
      );
      sensorCap.rotation.x = Math.PI / 2;
      sensorCap.position.set(-0.02, 0.002, -0.088);
      heldEmfGroup.add(sensorCap);

      const antennaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.018, 16), MAT.stainlessSteel);
      antennaBase.rotation.x = Math.PI / 2;
      antennaBase.position.set(0.022, 0.002, -0.088);
      const antennaRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0038, 0.055, 14), MAT.stainlessSteel);
      antennaRod.rotation.x = Math.PI / 2;
      antennaRod.position.set(0.022, 0.002, -0.118);
      const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 14, 14), MAT.stainlessSteel);
      antennaTip.position.set(0.022, 0.002, -0.146);
      heldEmfGroup.add(antennaBase, antennaRod, antennaTip);

      const emfBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.007, 0.007, 0.006, 18),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
      );
      emfBtn.position.set(0, 0.016, 0.046);
      heldEmfGroup.add(emfBtn);

      const heldEmfLeds = [];
      const ledColors = [0x22c55e, 0x84cc16, 0xeab308, 0xf97316, 0xef4444];
      for (let i = 0; i < 5; i++) {
        const lx = -0.024 + i * 0.012;
        const lz = -0.036;
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.0046, 0.0012, 10, 20), MAT.stainlessSteel);
        bezel.rotation.x = Math.PI / 2;
        bezel.position.set(lx, 0.0155, lz);
        heldEmfGroup.add(bezel);

        const lMat = new THREE.MeshStandardMaterial({
          color: 0x1e293b,
          emissive: ledColors[i],
          emissiveIntensity: 0,
          roughness: 0.12,
          metalness: 0.1
        });
        const ledDome = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), lMat);
        ledDome.position.set(lx, 0.0155, lz);
        heldEmfGroup.add(ledDome);
        heldEmfLeds.push(lMat);
      }
      heldEmfGroup.rotation.set(0.24, -0.18, 0.08);
      viewmodelRig.add(heldEmfGroup);

      // Slot 2: Ultra-HD Digital Infrared Thermometer
      const heldThermoGroup = new THREE.Group();
      const thermoShellMat = new THREE.MeshStandardMaterial({
        color: 0xea580c,
        roughness: 0.32,
        metalness: 0.15
      });
      const thermoDarkTrim = new THREE.MeshStandardMaterial({
        color: 0x111827,
        roughness: 0.65,
        metalness: 0.35
      });

      const thermoBody = new THREE.Mesh(createRoundedDeviceGeo(0.064, 0.024, 0.152, 0.014), thermoShellMat);
      thermoBody.castShadow = true;
      heldThermoGroup.add(thermoBody);

      const thermoCollar = new THREE.Mesh(createRoundedDeviceGeo(0.068, 0.018, 0.092, 0.014), thermoDarkTrim);
      thermoCollar.position.set(0, -0.002, 0.026);
      heldThermoGroup.add(thermoCollar);

      const irShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.022, 22), thermoDarkTrim);
      irShroud.rotation.x = Math.PI / 2;
      irShroud.position.set(0, 0.001, -0.084);
      const irLensRing = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 12, 24), MAT.stainlessSteel);
      irLensRing.position.set(0, 0.001, -0.095);
      const irOpticGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, 0.004, 20),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0369a1, emissiveIntensity: 0.45, roughness: 0.08, metalness: 0.9 })
      );
      irOpticGlass.rotation.x = Math.PI / 2;
      irOpticGlass.position.set(0, 0.001, -0.094);
      heldThermoGroup.add(irShroud, irLensRing, irOpticGlass);

      const lcdBezel = new THREE.Mesh(createRoundedDeviceGeo(0.052, 0.005, 0.046, 0.006), thermoDarkTrim);
      lcdBezel.position.set(0, 0.014, -0.024);
      heldThermoGroup.add(lcdBezel);

      const thermoCanvas = document.createElement('canvas');
      thermoCanvas.width = 512;
      thermoCanvas.height = 384;
      const thermoCtx = thermoCanvas.getContext('2d');
      thermoCtx.fillStyle = '#06121e';
      thermoCtx.fillRect(0, 0, 512, 384);
      thermoCtx.fillStyle = '#34d399';
      thermoCtx.font = 'bold 116px monospace';
      thermoCtx.textAlign = 'center';
      thermoCtx.fillText('21.0°C', 256, 235);
      const thermoTex = new THREE.CanvasTexture(thermoCanvas);
      thermoTex.anisotropy = 8;

      const thermoScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.045, 0.036),
        new THREE.MeshBasicMaterial({ map: thermoTex })
      );
      thermoScreen.rotation.x = -Math.PI / 2;
      thermoScreen.position.set(0, 0.0172, -0.024);
      heldThermoGroup.add(thermoScreen);

      [
        { x: -0.015, z: 0.016, col: 0x38bdf8, r: 0.0055 },
        { x:  0.015, z: 0.016, col: 0x94a3b8, r: 0.0055 },
        { x:  0.000, z: 0.036, col: 0xfacc15, r: 0.0075 }
      ].forEach(b => {
        const btn = new THREE.Mesh(
          new THREE.CylinderGeometry(b.r, b.r * 1.1, 0.005, 18),
          new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.4 })
        );
        btn.position.set(b.x, 0.0155, b.z);
        heldThermoGroup.add(btn);
      });

      heldThermoGroup.rotation.set(0.78, -0.16, 0.05);
      heldThermoGroup.position.set(0.0, 0.018, 0.02);
      heldThermoGroup.visible = false;
      viewmodelRig.add(heldThermoGroup);

      // Slot 3: Ultra-HD Infrared Night Vision Cinema Camcorder
      const heldCamGroup = new THREE.Group();
      const camAlloyMat = new THREE.MeshStandardMaterial({
        color: 0x161b24,
        roughness: 0.34,
        metalness: 0.68
      });
      const camGripLeatherMat = new THREE.MeshStandardMaterial({
        color: 0x090b0f,
        roughness: 0.85,
        metalness: 0.08
      });

      const camBody = new THREE.Mesh(createRoundedDeviceGeo(0.068, 0.072, 0.138, 0.010), camAlloyMat);
      camBody.castShadow = true;
      heldCamGroup.add(camBody);

      const sideStrap = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.044, 0.095), camGripLeatherMat);
      sideStrap.position.set(0.038, -0.004, 0.004);
      heldCamGroup.add(sideStrap);
      [-0.042, 0.048].forEach(bz => {
        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.014, 0.008), MAT.stainlessSteel);
        buckle.position.set(0.036, -0.004, bz);
        heldCamGroup.add(buckle);
      });

      const handleFrontPost = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.018), camAlloyMat);
      handleFrontPost.position.set(0, 0.046, -0.038);
      const handleRearPost = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.018), camAlloyMat);
      handleRearPost.position.set(0, 0.046, 0.044);
      const handleBar = new THREE.Mesh(createRoundedDeviceGeo(0.024, 0.014, 0.106, 0.005), camGripLeatherMat);
      handleBar.position.set(0, 0.058, 0.003);
      heldCamGroup.add(handleFrontPost, handleRearPost, handleBar);

      const micMount = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.007, 0.016, 12), MAT.stainlessSteel);
      micMount.position.set(0, 0.068, -0.036);
      const micBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0085, 0.0085, 0.078, 18),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.75 })
      );
      micBarrel.rotation.x = Math.PI / 2;
      micBarrel.position.set(0, 0.076, -0.056);
      const micFoam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0105, 0.0105, 0.042, 18),
        camGripLeatherMat
      );
      micFoam.rotation.x = Math.PI / 2;
      micFoam.position.set(0, 0.076, -0.082);
      heldCamGroup.add(micMount, micBarrel, micFoam);

      const lensBarrelBase = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.032, 28), camAlloyMat);
      lensBarrelBase.rotation.x = Math.PI / 2;
      lensBarrelBase.position.set(0, 0.002, -0.082);

      const focusRing = new THREE.Mesh(new THREE.CylinderGeometry(0.0285, 0.0285, 0.014, 28), camGripLeatherMat);
      focusRing.rotation.x = Math.PI / 2;
      focusRing.position.set(0, 0.002, -0.084);

      const chromeLensTrim = new THREE.Mesh(new THREE.TorusGeometry(0.0265, 0.0018, 12, 28), MAT.stainlessSteel);
      chromeLensTrim.position.set(0, 0.002, -0.098);

      const lensHood = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.028, 0.020, 28, 1, true),
        camGripLeatherMat
      );
      lensHood.rotation.x = Math.PI / 2;
      lensHood.position.set(0, 0.002, -0.106);

      const camLensGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.023, 0.023, 0.005, 24),
        new THREE.MeshPhysicalMaterial({
          color: 0x059669,
          emissive: 0x10b981,
          emissiveIntensity: 0.55,
          roughness: 0.05,
          metalness: 0.85,
          clearcoat: 1.0
        })
      );
      camLensGlass.rotation.x = Math.PI / 2;
      camLensGlass.position.set(0, 0.002, -0.097);
      heldCamGroup.add(lensBarrelBase, focusRing, chromeLensTrim, lensHood, camLensGlass);

      const irPod = new THREE.Mesh(createRoundedDeviceGeo(0.022, 0.024, 0.028, 0.005), camAlloyMat);
      irPod.position.set(-0.026, 0.024, -0.072);
      const irEmitterLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.0065, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.4, roughness: 0.15 })
      );
      irEmitterLed.position.set(-0.026, 0.024, -0.086);
      heldCamGroup.add(irPod, irEmitterLed);

      const evfBody = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.024, 0.032), camAlloyMat);
      evfBody.position.set(0, 0.024, 0.078);
      const evfRubberCup = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0045, 12, 20), camGripLeatherMat);
      evfRubberCup.position.set(0, 0.024, 0.095);
      const recTallyLed = new THREE.Mesh(
        new THREE.SphereGeometry(0.0038, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      recTallyLed.position.set(0.022, 0.030, 0.070);
      heldCamGroup.add(evfBody, evfRubberCup, recTallyLed);

      const lcdHinge = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.032, 12), MAT.stainlessSteel);
      lcdHinge.position.set(-0.038, 0.0, -0.018);
      heldCamGroup.add(lcdHinge);

      const camLcdPivot = new THREE.Group();
      camLcdPivot.position.set(-0.040, 0.0, -0.018);
      camLcdPivot.rotation.y = 0.42;
      heldCamGroup.add(camLcdPivot);

      const camLcdFrame = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.038, 0.006), camAlloyMat);
      camLcdFrame.position.set(-0.028, 0, 0);
      camLcdPivot.add(camLcdFrame);

      const camLcdCanvas = document.createElement('canvas');
      camLcdCanvas.width = 256;
      camLcdCanvas.height = 160;
      const camLcdCtx = camLcdCanvas.getContext('2d');
      const camLcdTex = new THREE.CanvasTexture(camLcdCanvas);
      camLcdTex.anisotropy = 4;

      const camLcdScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(0.050, 0.032),
        new THREE.MeshBasicMaterial({ map: camLcdTex })
      );
      camLcdScreen.position.set(-0.028, 0, 0.0035);
      camLcdPivot.add(camLcdScreen);

      heldCamGroup.rotation.set(0.14, -0.18, 0.04);
      heldCamGroup.position.set(0.02, 0.01, 0.01);
      heldCamGroup.visible = false;
      viewmodelRig.add(heldCamGroup);

      function createTerracottaTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 0, 512);
        grad.addColorStop(0, '#c2410c');
        grad.addColorStop(0.5, '#9a3412');
        grad.addColorStop(1, '#7c2d12');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 8000; i++) {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(255,237,213,0.06)' : 'rgba(28,10,4,0.08)';
          ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
        }
        ctx.fillStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.fillRect(0, 96, 512, 12);
        ctx.fillRect(0, 120, 512, 5);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      function createPetalVeinsTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        const grad = ctx.createLinearGradient(0, 256, 0, 0);
        grad.addColorStop(0, '#881337');
        grad.addColorStop(0.45, '#e11d48');
        grad.addColorStop(0.85, '#fb7185');
        grad.addColorStop(1, '#ffe4e6');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);

        ctx.strokeStyle = 'rgba(136, 19, 55, 0.35)';
        ctx.lineWidth = 2;
        for (let v = -5; v <= 5; v++) {
          ctx.beginPath();
          ctx.moveTo(128, 256);
          ctx.quadraticCurveTo(128 + v * 16, 128, 128 + v * 22, 10);
          ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        return tex;
      }

      const sharedPotTex = createTerracottaTexture();
      const sharedPetalTex = createPetalVeinsTexture();

      function buildSpiritFlowerAsset(scale = 1.0) {
        const group = new THREE.Group();

        const potProfile = [
          new THREE.Vector2(0.000, 0.000),
          new THREE.Vector2(0.044 * scale, 0.000),
          new THREE.Vector2(0.048 * scale, 0.008 * scale),
          new THREE.Vector2(0.041 * scale, 0.012 * scale),
          new THREE.Vector2(0.056 * scale, 0.076 * scale),
          new THREE.Vector2(0.062 * scale, 0.080 * scale),
          new THREE.Vector2(0.062 * scale, 0.092 * scale),
          new THREE.Vector2(0.052 * scale, 0.092 * scale),
          new THREE.Vector2(0.048 * scale, 0.075 * scale),
          new THREE.Vector2(0.000, 0.075 * scale)
        ];
        const potMat = new THREE.MeshStandardMaterial({
          map: sharedPotTex,
          roughness: 0.48,
          metalness: 0.08
        });
        const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 28), potMat);
        pot.castShadow = true;
        pot.receiveShadow = true;
        group.add(pot);

        const soilGeo = new THREE.SphereGeometry(0.050 * scale, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45);
        soilGeo.scale(1, 0.32, 1);
        const soil = new THREE.Mesh(
          soilGeo,
          new THREE.MeshStandardMaterial({ color: 0x1c120c, roughness: 0.96 })
        );
        soil.position.y = 0.074 * scale;
        group.add(soil);

        const stemPivot = new THREE.Group();
        stemPivot.position.y = 0.082 * scale;
        group.add(stemPivot);

        const stemMat = new THREE.MeshStandardMaterial({
          color: 0x15803d,
          roughness: 0.55,
          metalness: 0.04
        });

        const stemCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0.006 * scale, 0.055 * scale, 0.004 * scale),
          new THREE.Vector3(-0.004 * scale, 0.115 * scale, -0.003 * scale),
          new THREE.Vector3(0.002 * scale, 0.172 * scale, 0.002 * scale)
        ]);
        const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 18, 0.0052 * scale, 10, false), stemMat);
        stem.castShadow = true;
        stemPivot.add(stem);

        const leafMat = new THREE.MeshStandardMaterial({
          color: 0x16a34a,
          roughness: 0.42,
          metalness: 0.05,
          side: THREE.DoubleSide
        });
        const leafShape = new THREE.Shape();
        leafShape.moveTo(0, 0);
        leafShape.bezierCurveTo(0.018 * scale, 0.012 * scale, 0.024 * scale, 0.036 * scale, 0, 0.058 * scale);
        leafShape.bezierCurveTo(-0.024 * scale, 0.036 * scale, -0.018 * scale, 0.012 * scale, 0, 0);
        const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
        const lPos = leafGeo.attributes.position;
        for (let i = 0; i < lPos.count; i++) {
          const ly = lPos.getY(i) / (0.058 * scale);
          const lx = lPos.getX(i);
          lPos.setZ(i, Math.sin(ly * Math.PI) * 0.007 * scale - Math.abs(lx) * 0.22);
        }
        leafGeo.computeVertexNormals();

        [
          { y: 0.048 * scale, rotY: 0.4, tiltX: 0.85, s: 1.05 },
          { y: 0.088 * scale, rotY: 2.6, tiltX: 0.78, s: 0.92 },
          { y: 0.122 * scale, rotY: -1.7, tiltX: 0.72, s: 0.80 }
        ].forEach(lf => {
          const leafHolder = new THREE.Group();
          leafHolder.position.set(0, lf.y, 0);
          leafHolder.rotation.y = lf.rotY;
          const leafMesh = new THREE.Mesh(leafGeo, leafMat);
          leafMesh.rotation.x = lf.tiltX;
          leafMesh.scale.setScalar(lf.s);
          leafHolder.add(leafMesh);
          stemPivot.add(leafHolder);
        });

        const bloomGroup = new THREE.Group();
        bloomGroup.position.set(0.002 * scale, 0.172 * scale, 0.002 * scale);
        stemPivot.add(bloomGroup);

        for (let s = 0; s < 5; s++) {
          const sepalPivot = new THREE.Group();
          sepalPivot.rotation.y = (s * Math.PI * 2) / 5;
          const sepal = new THREE.Mesh(leafGeo, stemMat);
          sepal.scale.set(0.45, 0.42, 0.45);
          sepal.rotation.x = 1.18;
          sepalPivot.add(sepal);
          bloomGroup.add(sepalPivot);
        }

        const petalMat = new THREE.MeshPhysicalMaterial({
          map: sharedPetalTex,
          color: 0xffffff,
          emissive: 0x9f1239,
          emissiveIntensity: 0.22,
          roughness: 0.36,
          sheen: 0.75,
          sheenColor: new THREE.Color(0xffccd5),
          side: THREE.DoubleSide
        });

        function createCuppedPetalGeo(pWidth, pLen) {
          const geo = new THREE.PlaneGeometry(pWidth, pLen, 8, 12);
          const pos = geo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const px = pos.getX(i);
            const py = pos.getY(i);
            const vNorm = THREE.MathUtils.clamp((py + pLen / 2) / pLen, 0, 1);
            const uNorm = pWidth > 0 ? px / (pWidth / 2) : 0;
            const widthProfile = Math.sin(Math.pow(vNorm, 0.72) * Math.PI);
            const cupZ = Math.sin(vNorm * Math.PI) * 0.011 * scale - (uNorm * uNorm) * 0.006 * scale;
            const tipCurl = Math.pow(Math.max(0, vNorm - 0.65) / 0.35, 2) * -0.008 * scale;
            pos.setXYZ(i, px * widthProfile, py + pLen / 2, cupZ + tipCurl);
          }
          geo.computeVertexNormals();
          geo.computeBoundingSphere();
          return geo;
        }

        const outerPetalGeo = createCuppedPetalGeo(0.036 * scale, 0.052 * scale);
        const innerPetalGeo = createCuppedPetalGeo(0.028 * scale, 0.042 * scale);
        const petals = [];

        for (let i = 0; i < 7; i++) {
          const ang = (i * Math.PI * 2) / 7;
          const pPivot = new THREE.Group();
          pPivot.rotation.y = ang;
          const pMesh = new THREE.Mesh(outerPetalGeo, petalMat);
          pMesh.rotation.x = 0.88;
          pMesh.position.set(0, 0.002 * scale, 0.006 * scale);
          pPivot.add(pMesh);
          bloomGroup.add(pPivot);
          petals.push(pPivot);
        }

        for (let i = 0; i < 5; i++) {
          const ang = (i * Math.PI * 2) / 5 + 0.32;
          const pPivot = new THREE.Group();
          pPivot.rotation.y = ang;
          const pMesh = new THREE.Mesh(innerPetalGeo, petalMat);
          pMesh.rotation.x = 0.44;
          pMesh.position.set(0, 0.004 * scale, 0.004 * scale);
          pPivot.add(pMesh);
          bloomGroup.add(pPivot);
          petals.push(pPivot);
        }

        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.011 * scale, 16, 16),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.45, roughness: 0.3 })
        );
        core.scale.set(1, 0.75, 1);
        core.position.y = 0.010 * scale;
        bloomGroup.add(core);

        for (let st = 0; st < 8; st++) {
          const sAng = (st * Math.PI * 2) / 8;
          const filament = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0008 * scale, 0.001 * scale, 0.018 * scale, 6),
            new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xeab308, emissiveIntensity: 0.35 })
          );
          filament.position.set(Math.cos(sAng) * 0.008 * scale, 0.015 * scale, Math.sin(sAng) * 0.008 * scale);
          filament.rotation.z = -Math.cos(sAng) * 0.35;
          filament.rotation.x = Math.sin(sAng) * 0.35;
          bloomGroup.add(filament);

          const anther = new THREE.Mesh(
            new THREE.SphereGeometry(0.002 * scale, 8, 8),
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.5 })
          );
          anther.position.set(Math.cos(sAng) * 0.011 * scale, 0.023 * scale, Math.sin(sAng) * 0.011 * scale);
          bloomGroup.add(anther);
        }

        return { group, stemPivot, bloomGroup, stemMat, leafMat, petalMat, petals };
      }

      const heldFlowerObj = buildSpiritFlowerAsset(0.85);
      heldFlowerObj.group.position.set(0.02, -0.06, 0.02);
      heldFlowerObj.group.visible = false;
      viewmodelRig.add(heldFlowerObj.group);

      const spiritFlowerObj = buildSpiritFlowerAsset(1.15);
      const spiritFlowerGroup = spiritFlowerObj.group;
      spiritFlowerGroup.visible = false;
      scene.add(spiritFlowerGroup);

      let flowerIsCarried = true;
      let flowerHealth = 100.0;
      let flowerExposureTimer = 0;
      let roomColdExposureTimer = 0;
      let currentEMF = 1.2;
      let currentTemp = 21.0;
      let currentOrbs = 0.0;

      function updateFlowerVisuals(flowerAsset, health) {
        const wiltFactor = 1.0 - THREE.MathUtils.clamp(health / 100, 0, 1);
        flowerAsset.stemPivot.rotation.z = wiltFactor * 0.88;
        flowerAsset.stemPivot.rotation.x = wiltFactor * 0.35;
        flowerAsset.bloomGroup.rotation.x = wiltFactor * 0.85;
        flowerAsset.bloomGroup.scale.setScalar(1.0 - wiltFactor * 0.34);
        flowerAsset.petalMat.color.setHex(0xffffff).lerp(new THREE.Color(0x271308), wiltFactor);
        flowerAsset.petalMat.emissiveIntensity = 0.22 * (1.0 - wiltFactor);
        flowerAsset.stemMat.color.setHex(0x15803d).lerp(new THREE.Color(0x291d0e), wiltFactor);
        if (flowerAsset.leafMat) {
          flowerAsset.leafMat.color.setHex(0x16a34a).lerp(new THREE.Color(0x2b1d0e), wiltFactor);
        }
        flowerAsset.petals.forEach(p => {
          p.rotation.x = wiltFactor * 0.88;
          p.scale.set(1.0 - wiltFactor * 0.25, 1.0, 1.0 - wiltFactor * 0.18);
        });
      }

      function updateHeldEquipmentVisibility() {
        heldEmfGroup.visible = (equippedSlot === 1);
        heldThermoGroup.visible = (equippedSlot === 2);
        heldCamGroup.visible = (equippedSlot === 3);
        heldFlowerObj.group.visible = (equippedSlot === 4 && flowerIsCarried);
        spiritFlowerGroup.visible = !flowerIsCarried;
        document.getElementById('nightcam-overlay').classList.toggle('hidden', equippedSlot !== 3);
      }

      // =========================================================================
      // 7A. FUZZY LOGIC MEMBERSHIP HELPERS, GHOST ENTITIES & HOUSE WAYPOINTS
      // =========================================================================
      const GHOST_TYPES = [
        {
          name: 'Vex',
          evidence: ['Cold', 'Clear Orbs', 'Withered'],
          desc: 'Drains warmth and lifeforce, causing nearby Spirit Flowers to rapidly wither.'
        },
        {
          name: 'Demon',
          evidence: ['High EMF', 'Cold', 'Live'],
          desc: 'Hyper-aggressive entity emitting intense electromagnetic spikes and sub-zero frost.'
        },
        {
          name: 'Nightmare',
          evidence: ['High EMF', 'Clear Orbs', 'Warm'],
          desc: 'Thrives in darkness with strong EMF surges and dense spectral orbs without freezing.'
        },
        {
          name: 'Banshee',
          evidence: ['Cold', 'Clear Orbs', 'Live'],
          desc: 'Stalks a single target with piercing shrieks, freezing air, and bright orbs.'
        },
        {
          name: 'Aswang / Siren',
          evidence: ['High EMF', 'Withered', 'Absent Orbs'],
          desc: 'Corrupts living flora and spikes EMF detectors while leaving zero spectral orbs.'
        },
        {
          name: 'Dullahan / Dybbuk',
          evidence: ['Cold', 'Withered', 'Absent Orbs'],
          desc: 'Harbinger of decay that freezes rooms and withers Spirit Flowers without orbs.'
        },
        {
          name: 'Doppelganger',
          evidence: ['High EMF', 'Cold', 'Clear Orbs'],
          desc: 'Mimics human presence while saturating the room with EMF, frost, and orbs.'
        }
      ];

      const GHOST_ROOM_CANDIDATES = [
        { name: 'BEDROOM', center: new THREE.Vector3(-4.2, 0, -4.5), spawnPoint: new THREE.Vector3(-3.6, 0, -4.4), orbSpanX: 2.2, orbSpanZ: 1.8 },
        { name: 'BATHROOM', center: new THREE.Vector3(-6.35, 0, 0.0), spawnPoint: new THREE.Vector3(-6.0, 0, 0.2), orbSpanX: 0.7, orbSpanZ: 1.4 },
        { name: 'LAUNDRY', center: new THREE.Vector3(-3.0, 0, 0.0), spawnPoint: new THREE.Vector3(-2.8, 0, -0.2), orbSpanX: 1.4, orbSpanZ: 1.4 },
        { name: 'OFFICE', center: new THREE.Vector3(-5.0, 0, 4.5), spawnPoint: new THREE.Vector3(-4.5, 0, 4.2), orbSpanX: 1.8, orbSpanZ: 1.6 },
        { name: 'LIVING ROOM', center: new THREE.Vector3(3.2, 0, -4.1), spawnPoint: new THREE.Vector3(3.4, 0, -4.2), orbSpanX: 2.8, orbSpanZ: 1.8 },
        { name: 'PANTRY', center: new THREE.Vector3(5.5, 0, 0.2), spawnPoint: new THREE.Vector3(5.2, 0, 0.3), orbSpanX: 1.2, orbSpanZ: 1.0 },
        { name: 'FOYER', center: new THREE.Vector3(-0.6, 0, 3.4), spawnPoint: new THREE.Vector3(-0.8, 0, 3.2), orbSpanX: 1.4, orbSpanZ: 1.8 },
        { name: 'KITCHEN', center: new THREE.Vector3(4.5, 0, 4.1), spawnPoint: new THREE.Vector3(4.6, 0, 3.8), orbSpanX: 1.8, orbSpanZ: 1.5 }
      ];

      const HOUSE_ROAM_WAYPOINTS = [
        { id: 'bed', pos: new THREE.Vector3(-3.2, 0, -4.2), links: ['laundry'] },
        { id: 'bath', pos: new THREE.Vector3(-6.0, 0, -0.8), links: ['laundry'] },
        { id: 'laundry', pos: new THREE.Vector3(-2.8, 0, -0.8), links: ['bed', 'bath', 'foyer'] },
        { id: 'foyer', pos: new THREE.Vector3(-0.8, 0, 3.6), links: ['laundry', 'office', 'living', 'kitchen'] },
        { id: 'office', pos: new THREE.Vector3(-4.5, 0, 4.2), links: ['foyer'] },
        { id: 'living', pos: new THREE.Vector3(2.2, 0, -2.5), links: ['foyer', 'dining', 'pantry'] },
        { id: 'dining', pos: new THREE.Vector3(4.2, 0, -2.6), links: ['living'] },
        { id: 'pantry', pos: new THREE.Vector3(4.8, 0, 0.3), links: ['living'] },
        { id: 'kitchen', pos: new THREE.Vector3(4.4, 0, 3.8), links: ['foyer'] }
      ];

      // =========================================================================
      // 7B. SCULPTED GHOST ENTITY
      // =========================================================================
      function createGhostTexture(type) {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 512;
        const ctx = c.getContext('2d');

        if (type === 'ghost_skin') {
          c.width = 1024;
          c.height = 1024;
          ctx.fillStyle = '#9aa4b2';
          ctx.fillRect(0, 0, 1024, 1024);

          const skinGrad = ctx.createRadialGradient(512, 470, 60, 512, 512, 510);
          skinGrad.addColorStop(0, '#c2cad6');
          skinGrad.addColorStop(0.50, '#9aa4b2');
          skinGrad.addColorStop(0.80, '#5a6577');
          skinGrad.addColorStop(1, '#1e2634');
          ctx.fillStyle = skinGrad;
          ctx.fillRect(0, 0, 1024, 1024);

          for (let g = 0; g < 9500; g++) {
            ctx.fillStyle = g % 2 === 0 ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.07)';
            ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
          }

          const veinPaths = [
            [[240, 290], [275, 345], [310, 390], [335, 445]],
            [[784, 290], [748, 345], [714, 390], [688, 445]],
            [[225, 495], [270, 535], [320, 575], [358, 635]],
            [[799, 495], [754, 535], [704, 575], [666, 635]],
            [[390, 190], [420, 250], [445, 305]],
            [[634, 190], [604, 250], [579, 305]]
          ];
          veinPaths.forEach((pts, vi) => {
            ctx.strokeStyle = vi % 2 === 0 ? 'rgba(59, 24, 68, 0.34)' : 'rgba(110, 22, 34, 0.30)';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(pts[0][0], pts[0][1]);
            for (let p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
            ctx.stroke();
          });

          ctx.strokeStyle = 'rgba(22, 28, 38, 0.38)';
          ctx.lineWidth = 1.6;
          [
            [[305, 515], [322, 548], [308, 582], [332, 614]],
            [[718, 515], [698, 550], [716, 584], [692, 616]],
            [[465, 195], [478, 232], [462, 268]],
            [[558, 195], [546, 232], [562, 268]]
          ].forEach(crack => {
            ctx.beginPath();
            ctx.moveTo(crack[0][0], crack[0][1]);
            for (let k = 1; k < crack.length; k++) ctx.lineTo(crack[k][0], crack[k][1]);
            ctx.stroke();
          });

          ctx.fillStyle = 'rgba(115, 18, 24, 0.86)';
          ctx.beginPath();
          ctx.moveTo(476, 95);
          ctx.bezierCurveTo(568, 105, 586, 230, 530, 322);
          ctx.bezierCurveTo(510, 355, 492, 302, 496, 225);
          ctx.closePath();
          ctx.fill();

          const hollowL = ctx.createRadialGradient(278, 560, 12, 278, 560, 125);
          hollowL.addColorStop(0, 'rgba(12, 17, 26, 0.58)');
          hollowL.addColorStop(1, 'rgba(12, 17, 26, 0)');
          ctx.fillStyle = hollowL;
          ctx.fillRect(150, 420, 260, 280);

          const hollowR = ctx.createRadialGradient(746, 560, 12, 746, 560, 125);
          hollowR.addColorStop(0, 'rgba(12, 17, 26, 0.58)');
          hollowR.addColorStop(1, 'rgba(12, 17, 26, 0)');
          ctx.fillStyle = hollowR;
          ctx.fillRect(614, 420, 260, 280);

          ctx.fillStyle = '#3f070a';
          ctx.beginPath();
          ctx.moveTo(646, 464);
          ctx.quadraticCurveTo(732, 472, 772, 534);
          ctx.quadraticCurveTo(718, 548, 650, 496);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#991b1b';
          ctx.lineWidth = 5;
          ctx.stroke();

          ctx.strokeStyle = '#090a0d';
          ctx.lineWidth = 15;
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(270, 336); ctx.quadraticCurveTo(372, 310, 466, 366); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(754, 336); ctx.quadraticCurveTo(652, 310, 558, 366); ctx.stroke();

          const sockL = ctx.createRadialGradient(382, 408, 22, 382, 408, 108);
          sockL.addColorStop(0, '#050608');
          sockL.addColorStop(0.75, 'rgba(12, 15, 22, 0.92)');
          sockL.addColorStop(1, 'rgba(12, 15, 22, 0)');
          ctx.fillStyle = sockL;
          ctx.beginPath(); ctx.ellipse(382, 408, 106, 74, 0.08, 0, Math.PI * 2); ctx.fill();

          const sockR = ctx.createRadialGradient(642, 408, 22, 642, 408, 108);
          sockR.addColorStop(0, '#050608');
          sockR.addColorStop(0.75, 'rgba(12, 15, 22, 0.92)');
          sockR.addColorStop(1, 'rgba(12, 15, 22, 0)');
          ctx.fillStyle = sockR;
          ctx.beginPath(); ctx.ellipse(642, 408, 106, 74, -0.08, 0, Math.PI * 2); ctx.fill();

          [382, 642].forEach((ex, idx) => {
            const ey = 408;
            ctx.fillStyle = '#4c0519';
            ctx.beginPath(); ctx.ellipse(ex, ey, 84, 62, 0, 0, Math.PI * 2); ctx.fill();

            const eyeGrad = ctx.createRadialGradient(ex, ey, 6, ex, ey, 74);
            eyeGrad.addColorStop(0, '#ffe4e6');
            eyeGrad.addColorStop(0.32, '#f87171');
            eyeGrad.addColorStop(0.68, '#dc2626');
            eyeGrad.addColorStop(1, '#450a0a');
            ctx.fillStyle = eyeGrad;
            ctx.beginPath(); ctx.ellipse(ex, ey, 78, 56, 0, 0, Math.PI * 2); ctx.fill();

            ctx.strokeStyle = '#7f1d1d';
            ctx.lineWidth = 2.8;
            for (let v = 0; v < 42; v++) {
              const ang = (v / 42) * Math.PI * 2 + idx * 0.3;
              ctx.beginPath();
              ctx.moveTo(ex + Math.cos(ang) * 74, ey + Math.sin(ang) * 53);
              ctx.lineTo(ex + Math.cos(ang + 0.14) * 26, ey + Math.sin(ang + 0.14) * 20);
              ctx.stroke();
            }

            ctx.fillStyle = '#020305';
            ctx.beginPath(); ctx.arc(ex, ey, 28, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = '#450a0a';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(ex - 9, ey - 9, 5.2, 0, Math.PI * 2); ctx.fill();

            ctx.fillStyle = 'rgba(136, 19, 55, 0.90)';
            ctx.beginPath();
            ctx.moveTo(ex - 32, ey + 44);
            ctx.lineTo(ex + 32, ey + 44);
            ctx.lineTo(ex + 16, ey + 178);
            ctx.quadraticCurveTo(ex, ey + 198, ex - 14, ey + 170);
            ctx.closePath();
            ctx.fill();
          });

          ctx.strokeStyle = 'rgba(15, 23, 42, 0.52)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(432, 488);
          ctx.quadraticCurveTo(366, 565, 344, 648);
          ctx.moveTo(592, 488);
          ctx.quadraticCurveTo(658, 565, 680, 648);
          ctx.stroke();

          ctx.fillStyle = 'rgba(42, 52, 68, 0.48)';
          ctx.beginPath();
          ctx.moveTo(512, 372);
          ctx.lineTo(476, 528);
          ctx.lineTo(548, 528);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(488, 420); ctx.lineTo(474, 518);
          ctx.moveTo(536, 420); ctx.lineTo(550, 518);
          ctx.stroke();

          ctx.fillStyle = '#07080b';
          ctx.beginPath(); ctx.ellipse(486, 528, 17, 11, -0.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(538, 528, 17, 11, 0.2, 0, Math.PI * 2); ctx.fill();

          ctx.fillStyle = '#991b1b';
          ctx.beginPath();
          ctx.moveTo(482, 534); ctx.lineTo(496, 534); ctx.lineTo(492, 608); ctx.lineTo(480, 604);
          ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(532, 534); ctx.lineTo(544, 534); ctx.lineTo(540, 598); ctx.lineTo(530, 594);
          ctx.closePath(); ctx.fill();

          ctx.fillStyle = 'rgba(127, 29, 29, 0.88)';
          ctx.beginPath();
          ctx.moveTo(256, 564);
          ctx.quadraticCurveTo(512, 688, 768, 564);
          ctx.quadraticCurveTo(736, 776, 512, 796);
          ctx.quadraticCurveTo(288, 776, 256, 564);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#7f1d1d';
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(240, 552);
          ctx.quadraticCurveTo(266, 578, 286, 592);
          ctx.moveTo(784, 552);
          ctx.quadraticCurveTo(758, 578, 738, 592);
          ctx.stroke();

          ctx.fillStyle = '#070204';
          ctx.beginPath();
          ctx.moveTo(272, 578);
          ctx.quadraticCurveTo(512, 692, 752, 578);
          ctx.quadraticCurveTo(712, 760, 512, 776);
          ctx.quadraticCurveTo(312, 760, 272, 578);
          ctx.closePath();
          ctx.fill();

          for (let tx = 290; tx <= 734; tx += 22) {
            const norm = (tx - 272) / 480;
            const curveY = Math.sin(norm * Math.PI) * 58;
            const fangH = 26 + ((tx * 7) % 16);

            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath();
            ctx.moveTo(tx - 9, 578 + curveY);
            ctx.lineTo(tx + 9, 578 + curveY);
            ctx.lineTo(tx, 578 + curveY + fangH);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#7f1d1d';
            ctx.lineWidth = 2.4;
            ctx.stroke();

            const botY = 678 + curveY * 1.12;
            ctx.fillStyle = '#cbd5e1';
            ctx.beginPath();
            ctx.moveTo(tx - 8, botY + fangH * 0.88);
            ctx.lineTo(tx + 8, botY + fangH * 0.88);
            ctx.lineTo(tx, botY);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          ctx.fillStyle = '#881337';
          ctx.fillRect(410, 742, 16, 118);
          ctx.fillRect(502, 760, 24, 138);
          ctx.fillRect(592, 740, 16, 112);

        } else if (type === 'ghost_robe') {
          c.width = 1024;
          c.height = 1024;
          const robeGrad = ctx.createLinearGradient(0, 0, 0, 1024);
          robeGrad.addColorStop(0, '#eef2f6');
          robeGrad.addColorStop(0.25, '#e2e8f0');
          robeGrad.addColorStop(0.65, '#cbd5e1');
          robeGrad.addColorStop(0.88, '#94a3b8');
          robeGrad.addColorStop(1, '#475569');
          ctx.fillStyle = robeGrad;
          ctx.fillRect(0, 0, 1024, 1024);

          for (let i = 0; i < 18000; i++) {
            const x = Math.random() * 1024;
            const y = Math.random() * 1024;
            ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.045)';
            ctx.fillRect(x, y, 2, 1);
            ctx.fillRect(y, x, 1, 2);
          }

          const imgData = ctx.getImageData(0, 0, 1024, 1024);
          const data = imgData.data;
          for (let y = 0; y < 1024; y++) {
            const vNorm = y / 1024;
            const foldStrength = 0.06 + vNorm * 0.14;
            for (let x = 0; x < 1024; x++) {
              const uAngle = (x / 1024) * Math.PI * 2;
              const wave =
                Math.sin(uAngle * 14 + Math.sin(vNorm * 5) * 0.7) * 0.55 +
                Math.cos(uAngle * 7 - vNorm * 3.0) * 0.30 +
                Math.sin(uAngle * 23 + vNorm * 6.0) * 0.15;
              const shade = 1.0 + wave * foldStrength;
              const idx = (y * 1024 + x) * 4;
              data[idx] = Math.min(255, Math.max(0, data[idx] * shade));
              data[idx + 1] = Math.min(255, Math.max(0, data[idx + 1] * shade));
              data[idx + 2] = Math.min(255, Math.max(0, data[idx + 2] * shade));
            }
          }
          ctx.putImageData(imgData, 0, 0);

          ctx.strokeStyle = 'rgba(71, 85, 105, 0.24)';
          ctx.lineWidth = 1.6;
          for (let tx = 380; tx <= 644; tx += 22) {
            ctx.beginPath();
            ctx.moveTo(tx, 150);
            ctx.lineTo(tx, 345);
            ctx.stroke();
          }

          ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
          ctx.fillRect(0, 118, 1024, 24);
          ctx.fillRect(0, 922, 1024, 32);
          for (let lx = 0; lx < 1024; lx += 16) {
            ctx.fillStyle = 'rgba(30, 41, 59, 0.35)';
            ctx.beginPath(); ctx.arc(lx + 8, 130, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(lx + 8, 938, 4.2, 0, Math.PI * 2); ctx.fill();
          }

          const bloodSpots = [
            [495, 235, 84], [535, 275, 68], [450, 315, 54],
            [285, 440, 76], [740, 470, 82], [512, 575, 115],
            [355, 760, 98], [670, 795, 104], [505, 895, 126]
          ];
          bloodSpots.forEach(([bx, by, br]) => {
            for (let lobe = 0; lobe < 5; lobe++) {
              const ox = bx + Math.cos(lobe * 1.3) * (br * 0.24);
              const oy = by + Math.sin(lobe * 1.7) * (br * 0.28);
              const lr = br * (0.55 + (lobe % 3) * 0.18);
              const bg = ctx.createRadialGradient(ox, oy, 4, ox, oy, lr);
              bg.addColorStop(0, 'rgba(69, 10, 10, 0.88)');
              bg.addColorStop(0.45, 'rgba(127, 29, 29, 0.58)');
              bg.addColorStop(0.78, 'rgba(153, 27, 27, 0.22)');
              bg.addColorStop(1, 'rgba(153, 27, 27, 0)');
              ctx.fillStyle = bg;
              ctx.beginPath(); ctx.arc(ox, oy, lr, 0, Math.PI * 2); ctx.fill();
            }
          });
        } else {
          c.width = 512;
          c.height = 512;
          ctx.fillStyle = '#07080b';
          ctx.fillRect(0, 0, 512, 512);
          for (let s = 0; s < 2400; s++) {
            const x = Math.random() * 512;
            ctx.strokeStyle = s % 3 === 0 ? '#030406' : (s % 2 === 0 ? '#11151c' : '#1e2430');
            ctx.lineWidth = 1 + Math.random() * 1.8;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.bezierCurveTo(x + (Math.random() - 0.5) * 18, 170, x + (Math.random() - 0.5) * 18, 340, x, 512);
            ctx.stroke();
          }
        }

        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      function createDemonologyGhost() {
        const texGhostSkin = createGhostTexture('ghost_skin');
        const texGhostRobe = createGhostTexture('ghost_robe');
        const texGhostHair = createGhostTexture('ghost_hair');

        const hantuGroup = new THREE.Group();

        const hantuLight = new THREE.PointLight(0xef4444, 0, 6.5, 1.7);
        hantuLight.position.set(0, 1.55, 0.55);
        hantuGroup.add(hantuLight);

        const gownMat = new THREE.MeshPhysicalMaterial({
          map: texGhostRobe,
          bumpMap: texGhostRobe,
          bumpScale: 0.0085,
          roughness: 0.86,
          metalness: 0.0,
          sheen: 0.65,
          sheenColor: new THREE.Color(0x94a3b8),
          clearcoat: 0.04,
          clearcoatRoughness: 0.85,
          side: THREE.DoubleSide
        });
        const dressGeo = new THREE.CylinderGeometry(0.118, 0.345, 1.46, 128, 96, true);
        const dPos = dressGeo.attributes.position;
        const dUv = dressGeo.attributes.uv;
        const baseDressPositions = new Float32Array(dPos.array.length);

        for (let i = 0; i < dPos.count; i++) {
          const vx = dPos.getX(i);
          const vy = dPos.getY(i);
          const vz = dPos.getZ(i);
          const normY = (vy + 0.73) / 1.46;
          const angle = Math.atan2(vx, vz);

          let radiusFactor = 1.0;
          let depthRatio = 0.72;
          if (normY > 0.86) {
            const t = (normY - 0.86) / 0.14;
            radiusFactor = 0.74 - Math.pow(t, 1.4) * 0.24;
            depthRatio = 0.68;
          } else if (normY > 0.68) {
            const t = (normY - 0.68) / 0.18;
            radiusFactor = 0.64 + Math.sin(t * Math.PI * 0.82) * 0.12;
            depthRatio = 0.66 + Math.sin(t * Math.PI) * 0.08;
          } else {
            const t = (0.68 - normY) / 0.68;
            radiusFactor = 0.64 + Math.pow(t, 0.88) * 0.56;
            depthRatio = 0.66 + Math.pow(t, 0.9) * 0.16;
          }

          const skirtWeight = Math.pow(Math.max(0, 1.0 - normY), 1.35);
          const pleatAmp = 0.008 + skirtWeight * 0.048;
          const pleats =
            1.0 +
            Math.sin(angle * 12 + Math.sin(normY * 4.5) * 0.65) * pleatAmp +
            Math.cos(angle * 7 - normY * 2.5) * (pleatAmp * 0.55) +
            Math.sin(angle * 19 + normY * 3.2) * (pleatAmp * 0.22);

          const hemWeight = Math.max(0, 1.0 - normY / 0.09);
          const tatterY = vy - Math.pow(hemWeight, 1.6) * (0.018 + Math.sin(angle * 17) * 0.014 + Math.cos(angle * 9) * 0.010);

          const fx = vx * radiusFactor * pleats * 1.12;
          const fz = vz * radiusFactor * pleats * depthRatio;
          dPos.setXYZ(i, fx, tatterY, fz);
          baseDressPositions[i * 3] = fx;
          baseDressPositions[i * 3 + 1] = tatterY;
          baseDressPositions[i * 3 + 2] = fz;

          const u = 0.5 + (angle / (Math.PI * 2));
          dUv.setXY(i, u, normY);
        }
        dressGeo.computeVertexNormals();
        const dressMesh = new THREE.Mesh(dressGeo, gownMat);
        dressMesh.position.y = 0.74;
        hantuGroup.add(dressMesh);

        const collarRuffleGeo = new THREE.TorusGeometry(0.096, 0.012, 18, 64);
        const cPos = collarRuffleGeo.attributes.position;
        for (let i = 0; i < cPos.count; i++) {
          const cx = cPos.getX(i), cy = cPos.getY(i), cz = cPos.getZ(i);
          const a = Math.atan2(cy, cx);
          cPos.setZ(i, cz + Math.sin(a * 20) * 0.0045);
        }
        collarRuffleGeo.computeVertexNormals();
        const collarRuffle = new THREE.Mesh(collarRuffleGeo, gownMat);
        collarRuffle.rotation.x = Math.PI / 2;
        collarRuffle.scale.set(1.16, 0.82, 1.0);
        collarRuffle.position.set(0, 1.445, 0.008);
        hantuGroup.add(collarRuffle);

        const neckMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.062, 0.16, 32),
          new THREE.MeshStandardMaterial({ color: 0x9aa4b2, bumpMap: texGhostSkin, bumpScale: 0.016, roughness: 0.52 })
        );
        neckMesh.position.set(0, 1.50, 0.012);
        hantuGroup.add(neckMesh);

        [-1, 1].forEach(side => {
          const clavicle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.008, 0.011, 0.11, 14),
            new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.5 })
          );
          clavicle.position.set(side * 0.065, 1.44, 0.088);
          clavicle.rotation.z = Math.PI / 2 - side * 0.14;
          clavicle.rotation.y = -side * 0.24;
          hantuGroup.add(clavicle);
        });

        const skinLimbMat = new THREE.MeshStandardMaterial({
          color: 0x9aa4b2,
          roughness: 0.48,
          metalness: 0.04
        });
        const nailMat = new THREE.MeshStandardMaterial({
          color: 0x261c24,
          roughness: 0.35
        });
        const leftArmPivot = new THREE.Group();
        leftArmPivot.position.set(-0.148, 1.385, 0.004);
        const rightArmPivot = new THREE.Group();
        rightArmPivot.position.set(0.148, 1.385, 0.004);
        const foreArmPivots = [];

        function createSeamlessLimbGeo(topR, botR, length) {
          const geo = new THREE.CylinderGeometry(topR, botR, length, 28, 24, false);
          const pos = geo.attributes.position;
          const halfL = length / 2;
          for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i);
            const vy = pos.getY(i);
            const vz = pos.getZ(i);
            const norm = (vy + halfL) / length;
            const taper = 1.0 + Math.sin(norm * Math.PI) * 0.06;
            pos.setXYZ(i, vx * taper, vy, vz * taper);
          }
          geo.computeVertexNormals();
          return geo;
        }

        [leftArmPivot, rightArmPivot].forEach((armP, idx) => {
          const sign = idx === 0 ? -1 : 1;
          armP.rotation.z = sign * 0.24;

          const sleeveGeo = new THREE.SphereGeometry(0.064, 32, 28);
          const sPos = sleeveGeo.attributes.position;
          for (let i = 0; i < sPos.count; i++) {
            const sx = sPos.getX(i);
            const sy = sPos.getY(i);
            const sz = sPos.getZ(i);
            const ang = Math.atan2(sx, sz);
            const gather = sy < -0.02 ? 0.64 : 1.0 + Math.sin(ang * 10) * 0.06;
            sPos.setXYZ(i, sx * gather * 0.94, sy * 1.40, sz * gather * 0.94);
          }
          sleeveGeo.computeVertexNormals();
          const puffSleeve = new THREE.Mesh(sleeveGeo, gownMat);
          puffSleeve.position.set(0, -0.036, 0);

          const shoulderJoint = new THREE.Mesh(new THREE.SphereGeometry(0.038, 24, 24), skinLimbMat);
          shoulderJoint.position.set(0, -0.015, 0);

          const upperLen = 0.265;
          const upperArm = new THREE.Mesh(createSeamlessLimbGeo(0.036, 0.030, upperLen), skinLimbMat);
          upperArm.position.set(0, -0.015 - upperLen / 2, 0);

          const elbowPivot = new THREE.Group();
          elbowPivot.position.set(0, -0.015 - upperLen, 0);
          elbowPivot.rotation.x = -0.14;

          const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.030, 24, 24), skinLimbMat);

          const foreLen = 0.250;
          const foreArm = new THREE.Mesh(createSeamlessLimbGeo(0.030, 0.021, foreLen), skinLimbMat);
          foreArm.position.set(0, -foreLen / 2, 0);

          const wristJoint = new THREE.Mesh(new THREE.SphereGeometry(0.021, 20, 20), skinLimbMat);
          wristJoint.position.set(0, -foreLen, 0);

          const handGroup = new THREE.Group();
          handGroup.position.set(0, -foreLen, 0);

          const palmGeo = new THREE.SphereGeometry(0.024, 24, 24);
          const pPos = palmGeo.attributes.position;
          for (let i = 0; i < pPos.count; i++) {
            const px = pPos.getX(i);
            const py = pPos.getY(i);
            const pz = pPos.getZ(i);
            const yNorm = (py + 0.024) / 0.048;
            const widthTaper = 1.08 - yNorm * 0.34;
            const palmCup = px * (-sign) > 0 ? 0.72 : 0.92;
            pPos.setXYZ(i, px * 0.44 * palmCup, py * 1.32, pz * 1.18 * widthTaper);
          }
          palmGeo.computeVertexNormals();
          const palm = new THREE.Mesh(palmGeo, skinLimbMat);
          palm.position.set(0, -0.028, 0.002);
          handGroup.add(palm);

          function createArticulatedFinger(len1, len2, len3, baseR, curlAngle, splayZ) {
            const fRoot = new THREE.Group();
            fRoot.rotation.z = -sign * curlAngle;
            fRoot.rotation.x = splayZ;

            const knuckle = new THREE.Mesh(new THREE.SphereGeometry(baseR * 1.08, 12, 12), skinLimbMat);
            fRoot.add(knuckle);

            const p1 = new THREE.Mesh(createSeamlessLimbGeo(baseR, baseR * 0.88, len1), skinLimbMat);
            p1.position.y = -len1 / 2;
            fRoot.add(p1);

            const j1 = new THREE.Group();
            j1.position.y = -len1;
            j1.rotation.z = -sign * (curlAngle * 1.15);
            j1.add(new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.88, 10, 10), skinLimbMat));

            const p2 = new THREE.Mesh(createSeamlessLimbGeo(baseR * 0.88, baseR * 0.76, len2), skinLimbMat);
            p2.position.y = -len2 / 2;
            j1.add(p2);

            const j2 = new THREE.Group();
            j2.position.y = -len2;
            j2.rotation.z = -sign * (curlAngle * 0.95);
            j2.add(new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.76, 10, 10), skinLimbMat));

            const p3 = new THREE.Mesh(createSeamlessLimbGeo(baseR * 0.76, baseR * 0.56, len3), skinLimbMat);
            p3.position.y = -len3 / 2;
            const tip = new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.56, 10, 10), skinLimbMat);
            tip.position.y = -len3;

            const nail = new THREE.Mesh(new THREE.SphereGeometry(baseR * 0.50, 8, 8), nailMat);
            nail.scale.set(0.35, 1.35, 0.85);
            nail.position.set(sign * baseR * 0.44, -len3 * 0.72, 0);

            j2.add(p3, tip, nail);
            j1.add(j2);
            fRoot.add(j1);
            return fRoot;
          }

          const fingerSpecs = [
            { z: 0.017,  y: -0.054, l1: 0.022, l2: 0.015, l3: 0.011, r: 0.0044, curl: 0.22, splay: 0.06 },
            { z: 0.006,  y: -0.056, l1: 0.025, l2: 0.017, l3: 0.012, r: 0.0046, curl: 0.26, splay: 0.01 },
            { z: -0.005, y: -0.054, l1: 0.023, l2: 0.015, l3: 0.011, r: 0.0043, curl: 0.30, splay: -0.04 },
            { z: -0.015, y: -0.050, l1: 0.018, l2: 0.012, l3: 0.009, r: 0.0037, curl: 0.34, splay: -0.09 }
          ];
          fingerSpecs.forEach(fs => {
            const finger = createArticulatedFinger(fs.l1, fs.l2, fs.l3, fs.r, fs.curl, fs.splay);
            finger.position.set(0, fs.y, fs.z);
            handGroup.add(finger);
          });

          const thumbBase = new THREE.Group();
          thumbBase.position.set(0, -0.025, 0.017);
          thumbBase.rotation.set(-0.62, 0, -sign * 0.24);

          const thenar = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 14, 14), skinLimbMat);
          thenar.scale.set(0.85, 1.55, 1.05);
          thenar.position.y = -0.006;

          const thumbProx = new THREE.Mesh(createSeamlessLimbGeo(0.0072, 0.0060, 0.024), skinLimbMat);
          thumbProx.position.y = -0.015;

          const thumbDistPivot = new THREE.Group();
          thumbDistPivot.position.y = -0.027;
          thumbDistPivot.rotation.set(0.28, 0, -sign * 0.22);
          thumbDistPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.0060, 12, 12), skinLimbMat));

          const thumbDist = new THREE.Mesh(createSeamlessLimbGeo(0.0060, 0.0046, 0.019), skinLimbMat);
          thumbDist.position.y = -0.0095;
          const thumbTip = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 12, 12), skinLimbMat);
          thumbTip.position.y = -0.019;

          const thumbNail = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 8, 8), nailMat);
          thumbNail.scale.set(0.35, 1.35, 0.85);
          thumbNail.position.set(sign * 0.0038, -0.014, 0);

          thumbDistPivot.add(thumbDist, thumbTip, thumbNail);
          thumbBase.add(thenar, thumbProx, thumbDistPivot);
          handGroup.add(thumbBase);

          elbowPivot.add(elbowJoint, foreArm, wristJoint, handGroup);
          armP.add(shoulderJoint, puffSleeve, upperArm, elbowPivot);
          foreArmPivots.push(elbowPivot);
          hantuGroup.add(armP);
        });

        const headPivot = new THREE.Group();
        headPivot.position.set(0, 1.63, 0.015);
        hantuGroup.add(headPivot);

        const headGeo = new THREE.SphereGeometry(0.124, 112, 112);
        const hPos = headGeo.attributes.position;
        const hUv = headGeo.attributes.uv;
        for (let i = 0; i < hPos.count; i++) {
          let vx = hPos.getX(i);
          let vy = hPos.getY(i);
          let vz = hPos.getZ(i);

          if (vy < 0) {
            const jawT = Math.abs(vy) / 0.124;
            vx *= (1.0 - Math.pow(jawT, 1.15) * 0.34);
            vy *= 1.32;
          } else {
            const crownT = vy / 0.124;
            vx *= (0.91 + Math.sin(crownT * Math.PI) * 0.04);
          }
          vz *= 0.96;

          if (vz > 0.02 && vy > 0.002 && vy < 0.048 && Math.abs(vx) > 0.068) {
            const tempT = 1.0 - Math.abs(vy - 0.024) / 0.024;
            vx -= Math.sign(vx) * tempT * 0.011;
          }

          if (vz > 0.02) {
            const browDist = Math.abs(vy - 0.036 + Math.abs(vx) * 0.14);
            if (browDist < 0.019 && Math.abs(vx) < 0.076) {
              vz += (1.0 - browDist / 0.019) * 0.0145;
            }

            const eyeDistL = Math.hypot((vx + 0.038) * 0.92, (vy - 0.016) * 1.18);
            const eyeDistR = Math.hypot((vx - 0.038) * 0.92, (vy - 0.016) * 1.18);
            if (eyeDistL < 0.036) vz -= (1.0 - eyeDistL / 0.036) * 0.025;
            if (eyeDistR < 0.036) vz -= (1.0 - eyeDistR / 0.036) * 0.025;

            const malarDistL = Math.hypot((vx + 0.056) * 0.95, (vy + 0.004) * 1.25);
            const malarDistR = Math.hypot((vx - 0.056) * 0.95, (vy + 0.004) * 1.25);
            if (malarDistL < 0.034) {
              vz += (1.0 - malarDistL / 0.034) * 0.016;
              vx -= (1.0 - malarDistL / 0.034) * 0.007;
            }
            if (malarDistR < 0.034) {
              vz += (1.0 - malarDistR / 0.034) * 0.016;
              vx += (1.0 - malarDistR / 0.034) * 0.007;
            }

            const hollowDistL = Math.hypot((vx + 0.052) * 1.15, (vy + 0.034) * 0.95);
            const hollowDistR = Math.hypot((vx - 0.052) * 1.15, (vy + 0.034) * 0.95);
            if (hollowDistL < 0.034) {
              vz -= (1.0 - hollowDistL / 0.034) * 0.017;
              vx += (1.0 - hollowDistL / 0.034) * 0.006;
            }
            if (hollowDistR < 0.034) {
              vz -= (1.0 - hollowDistR / 0.034) * 0.017;
              vx -= (1.0 - hollowDistR / 0.034) * 0.006;
            }

            if (vy > -0.024 && vy < 0.024 && Math.abs(vx) < 0.022) {
              const noseT = 1.0 - Math.abs(vx) / 0.022;
              const noseY = 1.0 - Math.abs(vy + 0.004) / 0.028;
              if (noseY > 0) vz += noseT * noseY * 0.025;
            }

            const upperLipDist = Math.hypot(vx * 0.95, (vy + 0.035) * 2.3);
            if (upperLipDist < 0.036) {
              vz += (1.0 - upperLipDist / 0.036) * 0.0085;
            }

            const smileArcY = -0.056 + Math.pow(vx / 0.068, 2) * 0.030;
            const mouthDist = Math.hypot(vx * 0.78, (vy - smileArcY) * 1.48);
            if (mouthDist < 0.056 && Math.abs(vx) < 0.072) {
              vz -= (1.0 - mouthDist / 0.056) * 0.022;
            }

            const grinBulgeL = Math.hypot(vx + 0.068, vy + 0.032);
            const grinBulgeR = Math.hypot(vx - 0.068, vy + 0.032);
            if (grinBulgeL < 0.022) vz += (1.0 - grinBulgeL / 0.022) * 0.0095;
            if (grinBulgeR < 0.022) vz += (1.0 - grinBulgeR / 0.022) * 0.0095;

            const creaseDist = Math.hypot(vx * 1.4, (vy + 0.088) * 3.0);
            if (creaseDist < 0.022) vz -= (1.0 - creaseDist / 0.022) * 0.007;

            const chinDist = Math.hypot(vx * 1.55, (vy + 0.114) * 1.45);
            if (chinDist < 0.026) vz += (1.0 - chinDist / 0.026) * 0.016;
          }

          hPos.setXYZ(i, vx, vy, vz);
          const u = 0.5 + (vx / 0.215);
          const v = 0.5 + ((vy + 0.022) / 0.305);
          hUv.setXY(i, Math.max(0.02, Math.min(0.98, u)), Math.max(0.02, Math.min(0.98, v)));
        }
        headGeo.computeVertexNormals();
        const headMesh = new THREE.Mesh(
          headGeo,
          new THREE.MeshStandardMaterial({
            map: texGhostSkin,
            bumpMap: texGhostSkin,
            bumpScale: 0.024,
            roughness: 0.42,
            metalness: 0.04,
            emissive: 0x1e2634,
            emissiveMap: texGhostSkin,
            emissiveIntensity: 0.28
          })
        );
        headPivot.add(headMesh);

        const earMat = new THREE.MeshStandardMaterial({ color: 0x8b95a5, bumpMap: texGhostSkin, bumpScale: 0.012, roughness: 0.5 });
        [-1, 1].forEach(side => {
          const ear = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.006, 10, 20, Math.PI * 1.25), earMat);
          ear.position.set(side * 0.104, 0.002, -0.014);
          ear.rotation.y = side * (Math.PI / 2 - 0.18);
          ear.rotation.z = side * 0.15;
          headPivot.add(ear);
        });

        const eyeballMat = new THREE.MeshPhysicalMaterial({
          color: 0xdc2626,
          emissive: 0x7f1d1d,
          emissiveIntensity: 0.38,
          roughness: 0.10,
          metalness: 0.05,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06
        });
        const pupilMat = new THREE.MeshBasicMaterial({ color: 0x030305 });
        const eyelidMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, bumpMap: texGhostSkin, bumpScale: 0.012, roughness: 0.48 });

        [-1, 1].forEach(side => {
          const eyeGroup = new THREE.Group();
          eyeGroup.position.set(side * 0.037, 0.016, 0.086);

          const globe = new THREE.Mesh(new THREE.SphereGeometry(0.0195, 28, 28), eyeballMat);
          globe.scale.set(1.14, 1.04, 0.96);
          const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0092, 18, 18), pupilMat);
          pupil.position.set(0, 0, 0.0142);

          const upperLid = new THREE.Mesh(
            new THREE.TorusGeometry(0.0205, 0.0036, 10, 26, Math.PI),
            eyelidMat
          );
          upperLid.scale.set(1.14, 1.04, 1.0);
          upperLid.rotation.z = side * 0.14;
          upperLid.position.set(0, 0.001, 0.002);

          const lowerLid = new THREE.Mesh(
            new THREE.TorusGeometry(0.0205, 0.0030, 10, 26, Math.PI),
            eyelidMat
          );
          lowerLid.scale.set(1.14, 1.04, 1.0);
          lowerLid.rotation.z = Math.PI + side * 0.08;
          lowerLid.position.set(0, -0.001, 0.002);

          eyeGroup.add(globe, pupil, upperLid, lowerLid);
          headPivot.add(eyeGroup);
        });

        const hairMat = new THREE.MeshStandardMaterial({
          map: texGhostHair,
          bumpMap: texGhostHair,
          bumpScale: 0.024,
          roughness: 0.36,
          metalness: 0.22,
          side: THREE.DoubleSide
        });

        const hairCrown = new THREE.Mesh(
          new THREE.SphereGeometry(0.130, 44, 44, 0, Math.PI * 2, 0, Math.PI * 0.62),
          hairMat
        );
        hairCrown.scale.set(0.94, 1.12, 0.98);
        hairCrown.position.set(0, 0.024, -0.028);
        hairCrown.rotation.x = -0.16;
        headPivot.add(hairCrown);

        function getSkullRoot(ang, rootY) {
          const yNorm = Math.max(-1, Math.min(1, rootY / 0.145));
          const rXZ = Math.sqrt(Math.max(0.05, 1 - yNorm * yNorm)) * 0.116;
          const scaleX = rootY < 0 ? 0.86 : 0.92;
          return {
            x: Math.sin(ang) * rXZ * scaleX,
            y: rootY,
            z: Math.cos(ang) * rXZ * 0.95
          };
        }

        const bangPivots = [];
        for (let b = 0; b < 18; b++) {
          const t = (b / 17) - 0.5;
          const ang = t * 1.18;
          const rootY = 0.096 - Math.abs(t) * 0.022;
          const root = getSkullRoot(ang, rootY);

          const bPivot = new THREE.Group();
          bPivot.position.set(root.x, root.y, root.z - 0.004);

          const bLen = 0.046 + ((b * 7) % 4) * 0.006 - Math.abs(t) * 0.010;
          const bW = 0.015;
          const bangGeo = new THREE.PlaneGeometry(bW, bLen, 4, 10);
          const bp = bangGeo.attributes.position;
          for (let i = 0; i < bp.count; i++) {
            const px = bp.getX(i);
            const py = bp.getY(i);
            const norm = Math.max(0, Math.min(1, (bLen / 2 - py) / bLen));
            const taper = 1.0 - Math.pow(norm, 1.45) * 0.85;
            const archZ = Math.sin(norm * Math.PI * 0.78) * 0.017 - Math.pow(norm, 2) * 0.004;
            bp.setXYZ(i, px * taper, py - bLen / 2, archZ);
          }
          bangGeo.computeVertexNormals();
          const bangMesh = new THREE.Mesh(bangGeo, hairMat);
          bangMesh.rotation.y = ang;
          bangMesh.rotation.z = -t * 0.25;
          bPivot.add(bangMesh);
          headPivot.add(bPivot);
          bangPivots.push({ pivot: bPivot, phase: b * 0.55, baseZ: -t * 0.10 });
        }

        const veilSidePivots = [];
        for (let s = 0; s < 36; s++) {
          const ang = Math.PI * 0.44 + (s / 35) * Math.PI * 1.12;
          const sideFactor = Math.abs(Math.sin(ang));
          const rootY = 0.052 + sideFactor * 0.032;
          const root = getSkullRoot(ang, rootY);

          const lockPivot = new THREE.Group();
          lockPivot.position.set(root.x * 0.96, root.y, root.z * 0.96);

          const strandLen = 0.78 + (s % 5) * 0.055;
          const strandW = 0.038 + (s % 2) * 0.008;
          const ribbonGeo = new THREE.PlaneGeometry(strandW, strandLen, 6, 28);
          const rPos = ribbonGeo.attributes.position;
          for (let i = 0; i < rPos.count; i++) {
            const rx = rPos.getX(i);
            const ry = rPos.getY(i);
            const norm = Math.max(0, Math.min(1, (strandLen / 2 - ry) / strandLen));
            const taper = 1.0 - Math.pow(norm, 1.35) * 0.78;
            const skullHug = Math.sin(Math.min(1, norm * 4.5) * (Math.PI / 2)) * 0.022;
            const waveZ = skullHug + Math.sin(norm * 8.5 + s) * 0.012 * norm;
            const flareX = Math.sin(ang) * norm * 0.036;
            rPos.setXYZ(i, rx * taper + flareX, ry - strandLen / 2, waveZ);
          }
          ribbonGeo.computeVertexNormals();
          const lockMesh = new THREE.Mesh(ribbonGeo, hairMat);
          lockMesh.rotation.y = ang;
          lockPivot.add(lockMesh);
          headPivot.add(lockPivot);
          veilSidePivots.push(lockPivot);
        }

        const veilBackPivot = new THREE.Group();
        veilBackPivot.position.set(0, 0.072, -0.095);
        const veilBackGeo = new THREE.PlaneGeometry(0.28, 0.98, 24, 32);
        const vbPos = veilBackGeo.attributes.position;
        for (let i = 0; i < vbPos.count; i++) {
          const bx = vbPos.getX(i);
          const by = vbPos.getY(i);
          const norm = Math.max(0, Math.min(1, (0.49 - by) / 0.98));
          const xNorm = Math.max(-1, Math.min(1, bx / 0.14));
          const wrapZ = Math.pow(xNorm, 2) * 0.068;
          const archZ = -Math.cos(xNorm * (Math.PI / 2)) * 0.028 + wrapZ;
          const wave = Math.sin(norm * 8 + bx * 26) * 0.015 * norm;
          const taper = 1.0 - Math.pow(norm, 1.5) * 0.25;
          vbPos.setXYZ(i, bx * taper, by - 0.49, archZ + wave);
        }
        veilBackGeo.computeVertexNormals();
        const veilBack = new THREE.Mesh(veilBackGeo, hairMat);
        veilBackPivot.add(veilBack);
        headPivot.add(veilBackPivot);

        const ghostPhysics = {
          prevPos: new THREE.Vector3(),
          vel: new THREE.Vector3(),
          clothPitch: 0,
          clothPitchVel: 0,
          clothRoll: 0,
          clothRollVel: 0,
          bangPitch: 0,
          bangPitchVel: 0
        };

        function resetPhysics(pos) {
          if (pos) ghostPhysics.prevPos.copy(pos);
          ghostPhysics.vel.set(0, 0, 0);
          ghostPhysics.clothPitch = 0;
          ghostPhysics.clothPitchVel = 0;
          ghostPhysics.clothRoll = 0;
          ghostPhysics.clothRollVel = 0;
          ghostPhysics.bangPitch = 0;
          ghostPhysics.bangPitchVel = 0;
        }

        function updatePhysics(dt, timeSec, isInverted = false) {
          const safeDt = Math.min(dt, 0.05);
          if (safeDt > 0.0001) {
            const worldVel = new THREE.Vector3().subVectors(hantuGroup.position, ghostPhysics.prevPos).divideScalar(safeDt);
            if (worldVel.length() > 10) worldVel.set(0, 0, 0);
            ghostPhysics.vel.lerp(worldVel, 0.25);
          }
          ghostPhysics.prevPos.copy(hantuGroup.position);

          const cosY = Math.cos(-hantuGroup.rotation.y);
          const sinY = Math.sin(-hantuGroup.rotation.y);
          const localVelX = ghostPhysics.vel.x * cosY - ghostPhysics.vel.z * sinY;
          const localVelZ = ghostPhysics.vel.x * sinY + ghostPhysics.vel.z * cosY;

          const targetPitch = THREE.MathUtils.clamp(-localVelZ * 0.09, -0.22, 0.22);
          const targetRoll = THREE.MathUtils.clamp(localVelX * 0.08, -0.18, 0.18);

          ghostPhysics.clothPitchVel += (targetPitch - ghostPhysics.clothPitch) * 28 * safeDt;
          ghostPhysics.clothPitchVel *= Math.exp(-7 * safeDt);
          ghostPhysics.clothPitch += ghostPhysics.clothPitchVel * safeDt;

          ghostPhysics.clothRollVel += (targetRoll - ghostPhysics.clothRoll) * 28 * safeDt;
          ghostPhysics.clothRollVel *= Math.exp(-7 * safeDt);
          ghostPhysics.clothRoll += ghostPhysics.clothRollVel * safeDt;

          const speed = Math.hypot(localVelX, localVelZ);
          const walkStride = Math.sin(timeSec * (speed > 0.2 ? 9.5 : 2.2));
          const walkBob = Math.cos(timeSec * (speed > 0.2 ? 9.5 : 2.2));

          dressMesh.rotation.x = ghostPhysics.clothPitch * 0.55;
          dressMesh.rotation.z = ghostPhysics.clothRoll * 0.55;

          const posArr = dPos.array;
          for (let i = 0; i < dPos.count; i++) {
            const bx = baseDressPositions[i * 3];
            const by = baseDressPositions[i * 3 + 1];
            const bz = baseDressPositions[i * 3 + 2];
            const normY = (by + 0.73) / 1.46;
            const hemLag = Math.pow(Math.max(0, 1.0 - normY), 1.6);
            const ripple = Math.sin(timeSec * 4.5 + bx * 14 + bz * 14) * 0.011 * hemLag;
            posArr[i * 3] = bx + ghostPhysics.clothRoll * 0.14 * hemLag + ripple;
            posArr[i * 3 + 1] = by;
            posArr[i * 3 + 2] = bz + ghostPhysics.clothPitch * 0.16 * hemLag + ripple;
          }
          dPos.needsUpdate = true;

          if (isJumpscareActive) {
            leftArmPivot.rotation.x = -1.15 + Math.sin(timeSec * 36) * 0.22;
            rightArmPivot.rotation.x = -1.15 - Math.sin(timeSec * 36) * 0.22;
            foreArmPivots[0].rotation.x = -0.55 + Math.cos(timeSec * 42) * 0.2;
            foreArmPivots[1].rotation.x = -0.55 - Math.cos(timeSec * 42) * 0.2;
            headPivot.rotation.x = Math.sin(timeSec * 48) * 0.08;
            headPivot.rotation.z = Math.sin(timeSec * 38) * 0.16;
            headPivot.rotation.y = Math.cos(timeSec * 44) * 0.09;
          } else {
            leftArmPivot.rotation.x = -0.12 + walkStride * (speed > 0.2 ? 0.32 : 0.05);
            rightArmPivot.rotation.x = -0.12 - walkStride * (speed > 0.2 ? 0.32 : 0.05);
            foreArmPivots[0].rotation.x = -0.25 - Math.max(0, -walkStride) * 0.22;
            foreArmPivots[1].rotation.x = -0.25 - Math.max(0, walkStride) * 0.22;
            headPivot.rotation.x = 0.06 + walkBob * 0.035;
            headPivot.rotation.z = Math.sin(timeSec * 3.1) * 0.055;
            headPivot.rotation.y = Math.sin(timeSec * 2.3) * 0.06;
          }

          bangPivots.forEach(bp => {
            bp.pivot.rotation.x = 0.04 + Math.sin(timeSec * 5.2 + bp.phase) * 0.045 + Math.abs(ghostPhysics.clothPitch) * 0.35;
            bp.pivot.rotation.z = bp.baseZ + Math.cos(timeSec * 3.8 + bp.phase) * 0.03;
          });
          veilSidePivots.forEach((vp, idx) => {
            vp.rotation.x = ghostPhysics.clothPitch * 0.65 + Math.sin(timeSec * 3.6 + idx) * 0.03;
            vp.rotation.z = ghostPhysics.clothRoll * 0.55;
          });
          veilBackPivot.rotation.x = Math.max(0, ghostPhysics.clothPitch * 0.85) + 0.04 + Math.sin(timeSec * 3.2) * 0.025;
        }

        return {
          root: hantuGroup,
          headPivot,
          leftArmPivot,
          rightArmPivot,
          light: hantuLight,
          resetPhysics,
          updatePhysics
        };
      }

      const demonGhost = createDemonologyGhost();
      const ghostEntity = demonGhost.root;
      const ghostEerieLight = demonGhost.light;
      ghostEntity.visible = false;
      scene.add(ghostEntity);

      const orbCanvas = document.createElement('canvas');
      orbCanvas.width = orbCanvas.height = 128;
      const oCtx = orbCanvas.getContext('2d');
      const oGrad = oCtx.createRadialGradient(64, 64, 2, 64, 64, 60);
      oGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      oGrad.addColorStop(0.28, 'rgba(110, 231, 183, 0.92)');
      oGrad.addColorStop(0.65, 'rgba(52, 211, 153, 0.32)');
      oGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      oCtx.fillStyle = oGrad;
      oCtx.fillRect(0, 0, 128, 128);
      const orbTex = new THREE.CanvasTexture(orbCanvas);

      const singleOrbMat = new THREE.SpriteMaterial({
        map: orbTex,
        color: 0xa7f3d0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const singleGhostOrb = new THREE.Sprite(singleOrbMat);
      singleGhostOrb.scale.set(0.11, 0.11, 1);
      singleGhostOrb.visible = false;
      scene.add(singleGhostOrb);

      // =========================================================================
      // 8. GAME STATE, EVIDENCE PROGRESSION & HUNT SYSTEM
      // =========================================================================
      let activeGhost = GHOST_TYPES[0];
      let ghostRoom = GHOST_ROOM_CANDIDATES[0];
      let difficultyMode = 'normal';
      const DIFFICULTY_SETTINGS = {
        easy:   { label: 'EASY',   chaseSpeed: 1.95, roamSpeed: 1.55, badgeClass: 'text-emerald-400', desc: 'Forgiving entity hunt speed (1.95 m/s) for relaxed investigation.' },
        normal: { label: 'NORMAL', chaseSpeed: 1.55, roamSpeed: 1.05, badgeClass: 'text-amber-400',   desc: 'Balanced paranormal pacing & standard entity chase speed (1.55 m/s).' },
        hard:   { label: 'HARD',   chaseSpeed: 3.55, roamSpeed: 3.05, badgeClass: 'text-rose-500',    desc: 'Relentless high-speed hunt (3.55 m/s) — hide immediately when hunted!' }
      };
      let sanity = 100;
      let equippedSlot = 1;
      let flashlightOn = true;
      let isHunting = false;
      let isPlayerDead = false;
      let isJumpscareActive = false;
      let investigationUpsideDownJumpscare = Math.random() < 0.50;
      let isUpsideDownJumpscare = false;
      let jumpscareBaseYaw = 0;
      let jumpscareBasePitch = 0;
      let jumpscareTimer = 0;
      let huntTimeRemaining = 0;
      let houseElapsedTime = 0;
      let nextHuntTriggerTime = 35;
      let selectedSuspectName = null;

      let nextGhostEventTime = 11;
      let heartbeatTimer = 0;
      let ghostFootstepTimer = 0;

      let ghostTargetWp = HOUSE_ROAM_WAYPOINTS[0];
      let ghostPrevWp = null;
      let ghostHuntTargetPos = new THREE.Vector3();
      let ghostStuckTimer = 0;
      let ghostLastCheckPos = new THREE.Vector3();

      function getNearestWaypoint(pos) {
        let best = HOUSE_ROAM_WAYPOINTS[0];
        let bestDist = Infinity;
        for (const wp of HOUSE_ROAM_WAYPOINTS) {
          const d = pos.distanceTo(wp.pos);
          if (d < bestDist) {
            bestDist = d;
            best = wp;
          }
        }
        return best;
      }

      function pickNextRoamWaypoint(currentWp, prevWp) {
        const links = currentWp.links || [];
        const choices = links.filter(id => !prevWp || id !== prevWp.id);
        const pool = choices.length > 0 ? choices : links;
        const nextId = pool[Math.floor(Math.random() * pool.length)];
        return HOUSE_ROAM_WAYPOINTS.find(w => w.id === nextId) || currentWp;
      }

      function isPlayerInsideHouse(p) {
        return p.x >= -7.45 && p.x <= 7.45 && p.z >= -6.75 && p.z <= 6.75;
      }

      function getRoomNameAt(p) {
        if (!isPlayerInsideHouse(p)) return 'OUTSIDE / VERANDA';
        if (isPlayerInKitchenClosetRadar(p)) return 'KITCHEN CLOSET (SAFE)';
        if (p.x < -0.8 && p.z < -2.2) return 'BEDROOM';
        if (p.x < -5.2 && p.z >= -2.2 && p.z <= 2.2) return 'BATHROOM';
        if (p.x >= -5.2 && p.x < -0.8 && p.z >= -2.2 && p.z <= 2.2) return 'LAUNDRY';
        if (p.x < -2.6 && p.z > 2.2) return 'OFFICE';
        if (p.x >= 3.6 && p.z >= -1.4 && p.z <= 1.8) return 'PANTRY';
        if (p.x >= -0.8 && p.z < -1.4) return 'LIVING ROOM';
        if (p.x >= 0.6 && p.z > 1.8) return 'KITCHEN';
        return 'FOYER';
      }

      const toastEl = document.getElementById('toast');
      let toastTimeout = null;
      function showToast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.remove('opacity-0');
        toastEl.classList.add('opacity-100');
        if (toastTimeout) clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
          toastEl.classList.remove('opacity-100');
          toastEl.classList.add('opacity-0');
        }, 3200);
      }

      function startHunt(bannerText = '⚠️ HUNT INITIATED — FIND A CLOSET OR RUN!') {
        if (isHunting || isPlayerDead || isJumpscareActive) return;
        isHunting = true;
        huntTimeRemaining = 26 + Math.random() * 8;
        ghostEntity.position.copy(ghostRoom.spawnPoint);
        ghostEntity.rotation.set(0, 0, 0);
        demonGhost.resetPhysics(ghostEntity.position);
        ghostEntity.visible = true;
        ghostEerieLight.intensity = 3.8;
        ghostTargetWp = getNearestWaypoint(ghostEntity.position);
        ghostPrevWp = null;
        ghostHuntTargetPos.copy(ghostTargetWp.pos);
        ghostStuckTimer = 0;
        ghostLastCheckPos.copy(ghostEntity.position);

        if (frontDoorObj.open) {
          frontDoorObj.open = false;
          frontDoorObj.targetOffset = 0;
          frontDoorObj.doorCols.forEach(c => c.active = true);
        }
        frontDoorObj.lockedByHunt = true;

        playToolSound('doorSlam');
        playToolSound('huntStart');
        showToast(bannerText);
      }

      function endHunt() {
        isHunting = false;
        ghostEntity.visible = false;
        ghostEerieLight.intensity = 0;
        huntFlickerMult = 1.0;
        frontDoorObj.lockedByHunt = false;
        updateLightingState();
        nextHuntTriggerTime = houseElapsedTime + 35 + Math.random() * 55;
        showToast('The hunt has subsided.');
      }

      function triggerJumpscare() {
        if (isJumpscareActive || isPlayerDead) return;
        isJumpscareActive = true;
        jumpscareTimer = 1.65;
        isUpsideDownJumpscare = investigationUpsideDownJumpscare;
        jumpscareBaseYaw = camera.rotation.y;
        jumpscareBasePitch = isUpsideDownJumpscare ? 0.14 : 0.04;
        ghostEntity.visible = true;
        ghostEerieLight.intensity = 6.8;
        playToolSound('jumpscare');
        document.getElementById('jumpscare-overlay').classList.remove('hidden');
        document.body.classList.add('jumpscare-shake');
      }

      function startNewCase() {
        document.getElementById('test-mode').checked = false;
        testSaved = null;
        activeGhost = GHOST_TYPES[Math.floor(Math.random() * GHOST_TYPES.length)];
        const otherRooms = GHOST_ROOM_CANDIDATES.filter(r => r.name !== ghostRoom.name);
        ghostRoom = otherRooms[Math.floor(Math.random() * otherRooms.length)];

        camera.rotation.order = 'YXZ';
        camera.position.set(-1.3, 1.65, 11.4);
        camera.rotation.set(0, 0, 0);
        camera.updateMatrixWorld(true);

        moveKeys.w = moveKeys.a = moveKeys.s = moveKeys.d = moveKeys.shift = false;
        document.getElementById('hunt-overlay').style.opacity = '0';
        document.getElementById('hallucination-overlay').style.opacity = '0';
        document.getElementById('freezing-overlay').style.opacity = '0';

        sanity = 100;
        equippedSlot = 1;
        flashlightOn = true;
        flashlight.intensity = 4.6;
        flowerIsCarried = true;
        spiritFlowerGroup.position.set(0, 0, 0);
        isHunting = false;
        isJumpscareActive = false;
        investigationUpsideDownJumpscare = Math.random() < 0.50;
        isUpsideDownJumpscare = false;
        isPlayerDead = false;
        selectedSuspectName = null;
        houseElapsedTime = 0;
        nextHuntTriggerTime = 18 + Math.random() * 95;
        nextGhostEventTime = 9 + Math.random() * 10;
        currentEMF = 1.2;
        currentTemp = 21.0;
        currentOrbs = 0.0;
        flowerHealth = 100.0;
        flowerExposureTimer = 0;
        roomColdExposureTimer = 0;
        updateFlowerVisuals(heldFlowerObj, 100);
        updateFlowerVisuals(spiritFlowerObj, 100);

        ghostEntity.visible = false;
        ghostEntity.rotation.set(0, 0, 0);
        ghostEntity.position.copy(ghostRoom.spawnPoint);
        demonGhost.resetPhysics(ghostEntity.position);
        ghostEerieLight.intensity = 0;
        huntFlickerMult = 1.0;

        doors.forEach(d => {
          d.lockedByHunt = false;
          d.open = false;
          d.currentOffset = 0;
          d.targetOffset = 0;
          d.pivot.rotation.y = d.baseRotY;
          d.doorCols.forEach(c => c.active = true);
        });
        breakerOn = true;
        fuseLed.material.color.setHex(0x22c55e);
        Object.values(roomLights).forEach(r => {
          r.on = true;
          if (r.toggles) r.toggles.forEach(t => t.rotation.z = 0.35);
        });
        updateLightingState();

        ['chk-emf', 'chk-freezing', 'chk-orbs', 'chk-wither'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.checked = false;
        });
        document.getElementById('select-guess').value = GHOST_TYPES[0].name;
        switchJournalTab('evidence');

        document.getElementById('jumpscare-overlay').classList.add('hidden');
        document.body.classList.remove('jumpscare-shake');
        document.getElementById('death-modal').classList.add('hidden');
        document.getElementById('death-modal').classList.remove('flex');
        document.getElementById('verify-modal').classList.add('hidden');
        document.getElementById('verify-modal').classList.remove('flex');
        journalModal.classList.add('hidden');
        journalModal.classList.remove('flex');

        updateHeldEquipmentVisibility();
        updateFuzzyAndUI(0);
        showToast('New Investigation Started — Spawned Outside Juniper Road');
      }

      // =========================================================================
      // 9. FUZZY LOGIC MEMBERSHIP EVALUATION, GRAPHS & JOURNAL UI
      // =========================================================================
      const mfCanvases = {
        sanity: document.getElementById('mf-sanity'),
        temp: document.getElementById('mf-temp'),
        emf: document.getElementById('mf-emf'),
        orbs: document.getElementById('mf-orbs'),
        flower: document.getElementById('mf-flower'),
        mini: document.getElementById('mini-mf-canvas')
      };

      function drawMFChart(canvas, minX, maxX, crispVal, curves) {
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        for (let g = 1; g < 4; g++) {
          ctx.beginPath(); ctx.moveTo(0, (h * g) / 4); ctx.lineTo(w, (h * g) / 4); ctx.stroke();
        }

        curves.forEach(c => {
          ctx.strokeStyle = c.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let px = 0; px <= w; px += 2) {
            const xVal = minX + (px / w) * (maxX - minX);
            const mu = c.fn(xVal);
            const py = h - 4 - mu * (h - 10);
            if (px === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        });

        const cx = THREE.MathUtils.clamp(((crispVal - minX) / (maxX - minX)) * w, 2, w - 2);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
        ctx.setLineDash([]);
      }

      function drawOutputChart({ fired, crisp }) {
        const sets = [
          ['#38bdf8', fired.Dormant, x => trapmf(x, -1, 0, 20, 40)],
          ['#fbbf24', fired.Agitated, x => trimf(x, 30, 50, 70)],
          ['#f43f5e', fired.Hunting, x => trapmf(x, 60, 80, 100, 101)]
        ];
        const canvas = document.getElementById('mf-output');
        drawMFChart(canvas, 0, 100, crisp, sets.map(([color, , fn]) => ({ color, fn })));
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
        ctx.beginPath();
        ctx.moveTo(0, h - 4);
        for (let x = 0; x <= 100; x++) {
          const mu = Math.max(...sets.map(([, s, fn]) => Math.min(s, fn(x))));
          ctx.lineTo((x / 100) * w, h - 4 - mu * (h - 10));
        }
        ctx.lineTo(w, h - 4);
        ctx.fill();
      }

      // Test Mode: sliders override the live sensor readings
      let testSaved = null;
      function applyTestValues() {
        const on = document.getElementById('test-mode').checked;
        if (on) {
          if (!testSaved) testSaved = { sanity, flowerHealth };
          const val = id => Number(document.getElementById(id).value);
          sanity = val('test-sanity');
          currentTemp = val('test-temp');
          currentEMF = val('test-emf');
          currentOrbs = val('test-orbs');
          flowerHealth = val('test-flower');
        } else if (testSaved) {
          ({ sanity, flowerHealth } = testSaved);
          testSaved = null;
        }
        ['sanity', 'temp', 'emf', 'orbs', 'flower'].forEach(k => {
          document.getElementById('test-' + k + '-val').textContent = document.getElementById('test-' + k).value;
        });
      }

      function getCheckedEvidenceList() {
        const list = [];
        if (document.getElementById('chk-emf')?.checked) list.push('High EMF');
        if (document.getElementById('chk-freezing')?.checked) list.push('Cold');
        if (document.getElementById('chk-orbs')?.checked) list.push('Clear Orbs');
        if (document.getElementById('chk-wither')?.checked) list.push('Withered');
        return list;
      }

      function isGhostCompatibleWithChecked(ghost, checkedList) {
        return checkedList.every(ev => ghost.evidence.includes(ev));
      }

      function updateFuzzyAndUI(elapsed) {
        applyTestValues();
        const fz = computeFuzzyState({ sanity, currentTemp, currentEMF, currentOrbs, flowerHealth });
        const checkedEv = getCheckedEvidenceList();

        const hudSanity = document.getElementById('hud-sanity');
        hudSanity.textContent = `${Math.round(sanity)}%`;
        hudSanity.className = sanity > 60 ? 'text-emerald-400' : sanity > 30 ? 'text-amber-400' : 'text-rose-500';

        const gearNames = ['EMF READER', 'THERMOMETER', 'NIGHTCAM IR', 'SPIRIT FLOWER'];
        document.getElementById('hud-gear').textContent = gearNames[equippedSlot - 1];

        const hudAgg = document.getElementById('hud-aggression');
        const jAggPill = document.getElementById('j-aggression-pill');
        if (isHunting) {
          hudAgg.textContent = 'HUNTING!';
          hudAgg.className = 'text-rose-500 animate-pulse';
          jAggPill.textContent = 'AGGRESSION: HUNTING';
          jAggPill.className = 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-400/40';
        } else if (fz.aggression.label !== 'Dormant') {
          hudAgg.textContent = fz.aggression.label === 'Hunting' ? 'HUNT RISK' : 'AGITATED';
          hudAgg.className = 'text-amber-400';
          jAggPill.textContent = `AGGRESSION: ${hudAgg.textContent}`;
          jAggPill.className = 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30';
        } else {
          hudAgg.textContent = 'DORMANT';
          hudAgg.className = 'text-sky-300';
          jAggPill.textContent = 'AGGRESSION: DORMANT';
          jAggPill.className = 'text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30';
        }

        const roomLabel = getRoomNameAt(camera.position);
        document.getElementById('room-badge').textContent = roomLabel;
        const closetBadge = document.getElementById('closet-safe-badge');
        if (isPlayerInKitchenClosetRadar(camera.position)) {
          closetBadge.classList.remove('hidden');
        } else {
          closetBadge.classList.add('hidden');
        }

        const sensorTitle = document.getElementById('sensor-title');
        const sensorBadge = document.getElementById('sensor-badge');
        const sensorVisual = document.getElementById('sensor-visual');
        const miniTitle = document.getElementById('mini-mf-title');
        const miniVal = document.getElementById('mini-mf-val');
        const miniTerms = document.getElementById('mini-mf-terms');

        if (equippedSlot === 1) {
          sensorTitle.textContent = 'EMF READER K-II';
          sensorBadge.textContent = `${currentEMF.toFixed(1)} mG`;
          const activeLeds = Math.min(5, Math.max(1, Math.round(currentEMF)));
          const cols = ['bg-emerald-400', 'bg-lime-400', 'bg-yellow-400', 'bg-orange-500', 'bg-rose-500'];
          sensorVisual.innerHTML = `<div class="flex gap-2 w-full justify-center">${[0, 1, 2, 3, 4].map(i =>
            `<span class="w-6 h-3 rounded-sm ${i < activeLeds ? cols[i] + ' shadow-lg' : 'bg-slate-800'}"></span>`
          ).join('')}</div>`;
          heldEmfLeds.forEach((m, i) => { m.emissiveIntensity = i < activeLeds ? 1.4 : 0; });

          miniTitle.textContent = 'FUZZY μ(x): EMF SIGNAL';
          miniVal.textContent = `${currentEMF.toFixed(1)} mG`;
          miniTerms.innerHTML = `<span>Low:${Math.round(fz.muEMF.low * 100)}%</span><span>Med:${Math.round(fz.muEMF.med * 100)}%</span><span>High:${Math.round(fz.muEMF.high * 100)}%</span>`;
          drawMFChart(mfCanvases.mini, 0, 5.5, currentEMF, [
            { color: '#38bdf8', fn: x => trapmf(x, -1, 0, 1.8, 2.6) },
            { color: '#fbbf24', fn: x => trimf(x, 2.0, 3.1, 4.1) },
            { color: '#f43f5e', fn: x => trapmf(x, 3.6, 4.3, 5.5, 6.0) }
          ]);
        } else if (equippedSlot === 2) {
          sensorTitle.textContent = 'DIGITAL THERMOMETER';
          sensorBadge.textContent = `${currentTemp.toFixed(1)} °C`;
          const freezing = currentTemp <= 0;
          sensorVisual.innerHTML = `<span class="font-mono font-bold text-sm ${freezing ? 'text-sky-300 animate-pulse' : 'text-amber-300'}">${currentTemp.toFixed(1)} °C ${freezing ? '❄️ FREEZING' : ''}</span>`;

          thermoCtx.fillStyle = freezing ? '#041e30' : '#061814';
          thermoCtx.fillRect(0, 0, 512, 384);
          thermoCtx.strokeStyle = freezing ? '#38bdf8' : '#10b981';
          thermoCtx.lineWidth = 10;
          thermoCtx.strokeRect(14, 14, 484, 356);

          thermoCtx.fillStyle = '#94a3b8';
          thermoCtx.font = 'bold 30px monospace';
          thermoCtx.textAlign = 'left';
          thermoCtx.fillText('IR-TEMP SCAN', 34, 58);
          thermoCtx.textAlign = 'right';
          thermoCtx.fillText(freezing ? 'SUB-ZERO' : 'AMBIENT', 478, 58);

          thermoCtx.fillStyle = freezing ? '#38bdf8' : '#34d399';
          thermoCtx.font = 'bold 124px monospace';
          thermoCtx.textAlign = 'center';
          thermoCtx.fillText(`${currentTemp.toFixed(1)}°C`, 256, 232);

          thermoCtx.fillStyle = freezing ? '#7dd3fc' : '#6ee7b7';
          thermoCtx.font = 'bold 32px monospace';
          thermoCtx.fillText(freezing ? '❄ FREEZING DETECTED ❄' : 'LASER TARGET: LOCKED', 256, 326);
          thermoTex.needsUpdate = true;

          miniTitle.textContent = 'FUZZY μ(x): TEMPERATURE';
          miniVal.textContent = `${currentTemp.toFixed(1)} °C`;
          miniTerms.innerHTML = `<span>Cold:${Math.round(fz.muTemp.cold * 100)}%</span><span>Warm:${Math.round(fz.muTemp.warm * 100)}%</span><span>Hot:${Math.round(fz.muTemp.hot * 100)}%</span>`;
          drawMFChart(mfCanvases.mini, -10, 32, currentTemp, [
            { color: '#38bdf8', fn: x => trapmf(x, -15, -10, 0, 6) },
            { color: '#34d399', fn: x => trimf(x, 3, 15, 24) },
            { color: '#f97316', fn: x => trapmf(x, 21, 26, 35, 40) }
          ]);
        } else if (equippedSlot === 3) {
          sensorTitle.textContent = 'NIGHT VISION CAMCORDER';
          const orbLabel = currentOrbs >= 0.72 ? 'CLEAR ORB' : currentOrbs >= 0.28 ? 'FAINT ORB' : 'ABSENT';
          sensorBadge.textContent = orbLabel;
          sensorVisual.innerHTML = `<span class="font-mono text-xs ${currentOrbs >= 0.72 ? 'text-emerald-300 font-bold' : currentOrbs >= 0.28 ? 'text-purple-300' : 'text-slate-400'}">IR OPTIC: ${orbLabel} (${currentOrbs.toFixed(2)})</span>`;
          document.getElementById('nightcam-orb-status').textContent = `ORB SCAN: ${orbLabel}`;
          const secs = Math.floor(elapsed);
          const mins = String(Math.floor(secs / 60)).padStart(2, '0');
          const remS = String(secs % 60).padStart(2, '0');
          document.getElementById('nightcam-tc').textContent = `TC 00:${mins}:${remS}:12 • ISO 12800 • F1.4`;

          camLcdCtx.fillStyle = '#022c22';
          camLcdCtx.fillRect(0, 0, 256, 160);
          camLcdCtx.strokeStyle = '#34d399';
          camLcdCtx.lineWidth = 4;
          camLcdCtx.strokeRect(8, 8, 240, 144);
          camLcdCtx.fillStyle = '#ef4444';
          camLcdCtx.beginPath();
          camLcdCtx.arc(28, 28, 7, 0, Math.PI * 2);
          camLcdCtx.fill();
          camLcdCtx.fillStyle = '#6ee7b7';
          camLcdCtx.font = 'bold 20px monospace';
          camLcdCtx.textAlign = 'left';
          camLcdCtx.fillText(`REC ${mins}:${remS}`, 44, 35);
          camLcdCtx.textAlign = 'center';
          camLcdCtx.fillStyle = currentOrbs >= 0.72 ? '#a7f3d0' : '#34d399';
          camLcdCtx.font = 'bold 26px monospace';
          camLcdCtx.fillText(orbLabel, 128, 92);
          camLcdCtx.font = 'bold 18px monospace';
          camLcdCtx.fillText(`IR: ${currentOrbs.toFixed(2)}`, 128, 128);
          camLcdTex.needsUpdate = true;

          miniTitle.textContent = 'FUZZY μ(x): GHOST ORBS';
          miniVal.textContent = currentOrbs.toFixed(2);
          miniTerms.innerHTML = `<span>Abs:${Math.round(fz.muOrbs.absent * 100)}%</span><span>Fnt:${Math.round(fz.muOrbs.faint * 100)}%</span><span>Clr:${Math.round(fz.muOrbs.clear * 100)}%</span>`;
          drawMFChart(mfCanvases.mini, 0, 1, currentOrbs, [
            { color: '#94a3b8', fn: x => trapmf(x, -0.1, 0, 0.14, 0.28) },
            { color: '#c084fc', fn: x => trimf(x, 0.22, 0.48, 0.74) },
            { color: '#34d399', fn: x => trapmf(x, 0.68, 0.84, 1.0, 1.1) }
          ]);
        } else {
          sensorTitle.textContent = 'SPIRIT FLOWER';
          const flState = flowerHealth <= 30 ? 'WITHERED' : flowerHealth <= 70 ? 'WILTING' : 'LIVE';
          sensorBadge.textContent = `${Math.round(flowerHealth)}% (${flState})`;
          sensorVisual.innerHTML = `<span class="font-mono text-xs ${flState === 'WITHERED' ? 'text-rose-400' : flState === 'WILTING' ? 'text-amber-300' : 'text-emerald-300'}">${flowerIsCarried ? 'HELD IN HAND' : 'PLACED ON FLOOR'} • ${flState}</span>`;

          miniTitle.textContent = 'FUZZY μ(x): SPIRIT FLOWER';
          miniVal.textContent = `${Math.round(flowerHealth)}%`;
          miniTerms.innerHTML = `<span>With:${Math.round(fz.muFlower.withered * 100)}%</span><span>Wilt:${Math.round(fz.muFlower.wilting * 100)}%</span><span>Live:${Math.round(fz.muFlower.live * 100)}%</span>`;
          drawMFChart(mfCanvases.mini, 0, 100, flowerHealth, [
            { color: '#f43f5e', fn: x => trapmf(x, -1, 0, 22, 42) },
            { color: '#fbbf24', fn: x => trimf(x, 28, 52, 76) },
            { color: '#10b981', fn: x => trapmf(x, 62, 82, 100, 101) }
          ]);
        }

        const topTerm = (mu, names) => {
          const best = Object.keys(mu).reduce((a, b) => (mu[b] > mu[a] ? b : a));
          return names[best];
        };
        const sanTerm = topTerm(fz.muSanity, { low: 'Low', mod: 'Moderate', high: 'High' });
        const tmpTerm = topTerm(fz.muTemp, { cold: 'Cold', warm: 'Warm', hot: 'Hot' });
        const emfTerm = topTerm(fz.muEMF, { low: 'Low', med: 'Medium', high: 'High' });
        const orbTerm = topTerm(fz.muOrbs, { absent: 'Absent', faint: 'Faint', clear: 'Clear' });
        const flwTerm = topTerm(fz.muFlower, { withered: 'Withered', wilting: 'Wilting', live: 'Live' });

        document.getElementById('j-crisp-sanity').textContent = `${Math.round(sanity)}% → ${sanTerm}`;
        document.getElementById('j-crisp-temp').textContent = `${currentTemp.toFixed(1)}°C → ${tmpTerm}`;
        document.getElementById('j-crisp-emf').textContent = `${currentEMF.toFixed(1)} mG → ${emfTerm}`;
        document.getElementById('j-crisp-orbs').textContent = `${currentOrbs.toFixed(2)} → ${orbTerm}`;
        document.getElementById('j-crisp-flower').textContent = `${Math.round(flowerHealth)}% → ${flwTerm}`;

        let eligibleWeightSum = 0;
        const enrichedGhosts = GHOST_TYPES.map(g => {
          const compatible = isGhostCompatibleWithChecked(g, checkedEv);
          const raw = compatible ? fz.rawScores[g.name] : 0;
          eligibleWeightSum += raw;
          return { ...g, compatible, raw };
        });

        enrichedGhosts.forEach(g => {
          g.pct = (g.compatible && eligibleWeightSum > 0)
            ? Math.round((g.raw / eligibleWeightSum) * 100)
            : 0;
        });

        const sortedSuspects = [...enrichedGhosts].sort((a, b) => {
          if (a.compatible !== b.compatible) return a.compatible ? -1 : 1;
          return b.pct - a.pct;
        });

        const cardsContainer = document.getElementById('suspect-cards');
        const nextCardsHTML = sortedSuspects.map(g => {
          const isSelected = selectedSuspectName === g.name;
          const borderCls = !g.compatible
            ? 'border-white/5 bg-black/30 opacity-45'
            : isSelected
              ? 'border-yellow-400 bg-yellow-400/25 shadow-[0_0_24px_rgba(250,204,21,0.45)] ring-2 ring-yellow-400'
              : 'border-white/10 bg-black/45 hover:border-yellow-400/40';
          const titleCls = !g.compatible
            ? 'line-through text-slate-500'
            : isSelected
              ? 'text-yellow-300 font-extrabold'
              : 'text-slate-100';
          const evCls = !g.compatible
            ? 'line-through text-slate-500'
            : isSelected
              ? 'text-yellow-200'
              : 'text-amber-200/80';
          return `
            <div data-ghost="${g.name}" class="suspect-card select-none cursor-pointer rounded-xl border p-3 transition-all duration-200 ${borderCls}">
              <div class="flex items-center justify-between gap-2 mb-1 pointer-events-none">
                <span class="font-bold text-sm ${titleCls}">${g.name}</span>
                <div class="flex items-center gap-1.5">
                  ${isSelected && g.compatible
                    ? '<span class="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-yellow-400 text-slate-950 shadow-[0_0_10px_rgba(250,204,21,0.85)]">SELECTED</span>'
                    : ''}
                  ${!g.compatible
                    ? '<span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-950/80 text-rose-400 border border-rose-500/30">RULED OUT</span>'
                    : `<span class="font-mono font-bold ${isSelected ? 'text-yellow-300' : 'text-emerald-400'}">${g.pct}%</span>`}
                </div>
              </div>
              <div class="text-[11px] font-semibold ${evCls} mb-1 pointer-events-none">${g.evidence.join(' • ')}</div>
              <div class="text-[10px] ${isSelected && g.compatible ? 'text-yellow-100/90' : 'text-slate-400'} leading-snug pointer-events-none">${g.desc}</div>
            </div>
          `;
        }).join('');

        if (cardsContainer.dataset.lastHtml !== nextCardsHTML) {
          cardsContainer.innerHTML = nextCardsHTML;
          cardsContainer.dataset.lastHtml = nextCardsHTML;
        }

        const selectEl = document.getElementById('select-guess');
        Array.from(selectEl.options).forEach(opt => {
          const gObj = enrichedGhosts.find(x => x.name === opt.value);
          opt.disabled = gObj ? !gObj.compatible : false;
        });
        const curOpt = enrichedGhosts.find(x => x.name === selectEl.value);
        if (curOpt && !curOpt.compatible) {
          const firstValid = sortedSuspects.find(x => x.compatible);
          if (firstValid) selectEl.value = firstValid.name;
        }

        if (!document.getElementById('journal-tab-fuzzy').classList.contains('hidden')) {
          drawMFChart(mfCanvases.sanity, 0, 100, sanity, [
            { color: '#f43f5e', fn: x => trapmf(x, -1, 0, 25, 45) },
            { color: '#fbbf24', fn: x => trimf(x, 30, 55, 80) },
            { color: '#10b981', fn: x => trapmf(x, 65, 85, 100, 101) }
          ]);
          drawMFChart(mfCanvases.temp, -10, 32, currentTemp, [
            { color: '#38bdf8', fn: x => trapmf(x, -15, -10, 0, 6) },
            { color: '#34d399', fn: x => trimf(x, 3, 15, 24) },
            { color: '#f97316', fn: x => trapmf(x, 21, 26, 35, 40) }
          ]);
          drawMFChart(mfCanvases.emf, 0, 5.5, currentEMF, [
            { color: '#38bdf8', fn: x => trapmf(x, -1, 0, 1.8, 2.6) },
            { color: '#fbbf24', fn: x => trimf(x, 2.0, 3.1, 4.1) },
            { color: '#f43f5e', fn: x => trapmf(x, 3.6, 4.3, 5.5, 6.0) }
          ]);
          drawMFChart(mfCanvases.orbs, 0, 1, currentOrbs, [
            { color: '#94a3b8', fn: x => trapmf(x, -0.1, 0, 0.14, 0.28) },
            { color: '#c084fc', fn: x => trimf(x, 0.22, 0.48, 0.74) },
            { color: '#34d399', fn: x => trapmf(x, 0.68, 0.84, 1.0, 1.1) }
          ]);
          drawMFChart(mfCanvases.flower, 0, 100, flowerHealth, [
            { color: '#f43f5e', fn: x => trapmf(x, -1, 0, 22, 42) },
            { color: '#fbbf24', fn: x => trimf(x, 28, 52, 76) },
            { color: '#10b981', fn: x => trapmf(x, 62, 82, 100, 101) }
          ]);

          const fmt = mu => Object.entries(mu).map(([k, v]) => `${k}=${v.toFixed(2)}`).join('  ');
          [['sanity', fz.muSanity], ['temp', fz.muTemp], ['emf', fz.muEMF], ['orbs', fz.muOrbs], ['flower', fz.muFlower]]
            .forEach(([k, mu]) => { document.getElementById('mu-' + k).textContent = fmt(mu); });
          document.getElementById('fz-values').innerHTML = [['Sanity', fz.muSanity], ['Temperature', fz.muTemp], ['EMF', fz.muEMF], ['Orbs', fz.muOrbs], ['Flower', fz.muFlower]]
            .map(([n, mu]) => `<div><span class="inline-block w-28 text-slate-400">${n}</span> ${fmt(mu)}</div>`).join('');
          drawOutputChart(fz.aggression);

          const ag = fz.aggression;
          const topSuspect = sortedSuspects[0].pct > 0 ? sortedSuspects[0] : null;
          document.getElementById('defuzz-summary').innerHTML = `
            <div>Top Entity: <span class="text-amber-300 font-bold">${topSuspect ? `${topSuspect.name} (${topSuspect.pct}%)` : 'No ghost rule fired'}</span></div>
            <div>1. Rule strength (max): Dormant ${ag.fired.Dormant.toFixed(2)}, Agitated ${ag.fired.Agitated.toFixed(2)}, Hunting ${ag.fired.Hunting.toFixed(2)}</div>
            <div>2. Centroid: Σx·μ / Σμ = ${ag.num.toFixed(1)} / ${ag.den.toFixed(1)}</div>
            <div>3. Aggression: <span class="text-amber-300 font-bold">${ag.crisp.toFixed(1)} / 100 → ${ag.label}</span></div>
            <div>Hunt State: <span class="text-sky-300">${isHunting ? 'ACTIVE HUNT' : 'DORMANT'}</span></div>
            <div>Active Filters: <span class="text-emerald-300">${checkedEv.length ? checkedEv.join(', ') : 'None'}</span></div>
          `;

          document.getElementById('fuzzy-rules-list').innerHTML = fz.rules.map(r => `
            <div class="flex justify-between items-center bg-black/40 px-2.5 py-1.5 rounded border border-white/5">
              <span class="text-slate-300 truncate pr-2"><strong class="text-amber-400">${r.id}:</strong> ${r.text}</span>
              <span class="text-emerald-400 font-bold">w=${r.w.toFixed(2)}</span>
            </div>
          `).join('');
        }
      }

      // =========================================================================
      // 10. CONTROLS, INTERACTION & EVENT LISTENERS
      // =========================================================================
      const controls = new PointerLockControls(camera, document.body);
      const journalModal = document.getElementById('journal-modal');
      const deathModal = document.getElementById('death-modal');
      const verifyModal = document.getElementById('verify-modal');
      const welcomeModal = document.getElementById('welcome-modal');

      function isAnyModalOpen() {
        return !welcomeModal.classList.contains('hidden') ||
               !journalModal.classList.contains('hidden') ||
               !deathModal.classList.contains('hidden') ||
               !verifyModal.classList.contains('hidden');
      }

      function showFuzzyView(view) {
        document.querySelectorAll('[data-section]').forEach(el => {
          el.classList.toggle('hidden', view !== 'all' && el.dataset.section !== view);
        });
        document.querySelectorAll('.view-tab').forEach(btn => {
          const active = btn.dataset.view === view;
          btn.classList.toggle('bg-amber-500', active);
          btn.classList.toggle('text-slate-950', active);
          btn.classList.toggle('bg-slate-800', !active);
          btn.classList.toggle('text-slate-300', !active);
        });
      }
      function openFuzzyPanel(view) {
        showFuzzyView(view);
        switchJournalTab('fuzzy');
        if (journalModal.classList.contains('hidden')) toggleJournal();
        else updateFuzzyAndUI(0);
      }
      document.querySelectorAll('.menu-view-btn, .view-tab').forEach(btn => {
        btn.addEventListener('click', () => openFuzzyPanel(btn.dataset.view));
      });
      document.getElementById('btn-hud-fuzzy').addEventListener('click', () => openFuzzyPanel('all'));
      showFuzzyView('all');

      document.getElementById('btn-start-game').addEventListener('click', () => {
        ensureAudio();
        playToolSound('equip');
        document.getElementById('test-mode').checked = false;
        updateFuzzyAndUI(0);
        welcomeModal.classList.add('hidden');
        welcomeModal.classList.remove('flex');
        if (!controls.isLocked) {
          controls.lock();
        }
        showToast('Welcome to Spirit Seekers — Enter Juniper Road when ready!');
      });

      renderer.domElement.addEventListener('click', () => {
        ensureAudio();
        if (!controls.isLocked && !isAnyModalOpen()) {
          controls.lock();
        }
      });

      function switchJournalTab(tab) {
        const evTab = document.getElementById('journal-tab-evidence');
        const fzTab = document.getElementById('journal-tab-fuzzy');
        const btnEv = document.getElementById('tab-btn-evidence');
        const btnFz = document.getElementById('tab-btn-fuzzy');
        if (tab === 'evidence') {
          evTab.classList.remove('hidden');
          fzTab.classList.add('hidden');
          btnEv.className = 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition';
          btnFz.className = 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 transition';
        } else {
          evTab.classList.add('hidden');
          fzTab.classList.remove('hidden');
          btnFz.className = 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 transition';
          btnEv.className = 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-slate-800 text-slate-300 hover:bg-slate-700 transition';
        }
      }

      function toggleJournal() {
        const isOpen = !journalModal.classList.contains('hidden');
        if (isOpen) {
          journalModal.classList.add('hidden');
          journalModal.classList.remove('flex');
        } else {
          if (controls.isLocked) controls.unlock();
          journalModal.classList.remove('hidden');
          journalModal.classList.add('flex');
          updateFuzzyAndUI(0);
        }
      }

      document.getElementById('tab-btn-evidence').addEventListener('click', () => { switchJournalTab('evidence'); updateFuzzyAndUI(0); });
      document.getElementById('tab-btn-fuzzy').addEventListener('click', () => { switchJournalTab('fuzzy'); updateFuzzyAndUI(0); });
      document.getElementById('btn-close-journal').addEventListener('click', toggleJournal);
      document.getElementById('btn-new-case').addEventListener('click', startNewCase);
      document.getElementById('btn-respawn').addEventListener('click', startNewCase);
      document.getElementById('btn-verify-play-again').addEventListener('click', startNewCase);

      function setDifficultyMode(mode) {
        if (!DIFFICULTY_SETTINGS[mode]) return;
        difficultyMode = mode;
        const cfg = DIFFICULTY_SETTINGS[mode];
        const hudDiff = document.getElementById('hud-difficulty');
        hudDiff.textContent = cfg.label;
        hudDiff.className = cfg.badgeClass;

        const modalDesc = document.getElementById('modal-diff-desc');
        if (modalDesc) modalDesc.textContent = cfg.desc;

        ['easy', 'normal', 'hard'].forEach(m => {
          const btn = document.getElementById(`btn-diff-${m}`);
          if (btn) {
            if (m === mode) {
              const activeBg = m === 'easy' ? 'bg-emerald-500 text-slate-950' : m === 'hard' ? 'bg-rose-600 text-white' : 'bg-amber-500 text-slate-950';
              btn.className = `diff-btn px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${activeBg}`;
            } else {
              btn.className = 'diff-btn px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider text-slate-300 hover:text-white transition cursor-pointer';
            }
          }

          const modalBtn = document.getElementById(`btn-modal-diff-${m}`);
          if (modalBtn) {
            if (m === mode) {
              const activeModalCls = m === 'easy'
                ? 'border-emerald-400 bg-emerald-500 text-slate-950 shadow-md'
                : m === 'hard'
                  ? 'border-rose-400 bg-rose-600 text-white shadow-md'
                  : 'border-amber-400 bg-amber-500 text-slate-950 shadow-md';
              modalBtn.className = `modal-diff-btn py-2 px-3 rounded-lg text-xs font-extrabold uppercase tracking-wider border transition cursor-pointer ${activeModalCls}`;
            } else {
              modalBtn.className = 'modal-diff-btn py-2 px-3 rounded-lg text-xs font-extrabold uppercase tracking-wider border border-white/10 bg-slate-800/80 text-slate-300 hover:text-white transition cursor-pointer';
            }
          }
        });
        playToolSound('switch');
        if (welcomeModal.classList.contains('hidden')) {
          showToast(`Difficulty set to ${cfg.label} (Chase: ${cfg.chaseSpeed.toFixed(2)} m/s)`);
        }
      }

      document.getElementById('btn-diff-easy').addEventListener('click', () => setDifficultyMode('easy'));
      document.getElementById('btn-diff-normal').addEventListener('click', () => setDifficultyMode('normal'));
      document.getElementById('btn-diff-hard').addEventListener('click', () => setDifficultyMode('hard'));

      document.getElementById('btn-modal-diff-easy').addEventListener('click', () => setDifficultyMode('easy'));
      document.getElementById('btn-modal-diff-normal').addEventListener('click', () => setDifficultyMode('normal'));
      document.getElementById('btn-modal-diff-hard').addEventListener('click', () => setDifficultyMode('hard'));

      document.getElementById('btn-taunt-ghost').addEventListener('click', () => {
        startHunt('🩸 TAUNTED ENTITY — IT IS HUNTING YOU!');
      });

      ['chk-emf', 'chk-freezing', 'chk-orbs', 'chk-wither'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', () => updateFuzzyAndUI(0));
      });

      ['sanity', 'temp', 'emf', 'orbs', 'flower'].forEach(k => {
        document.getElementById('test-' + k).addEventListener('input', () => {
          document.getElementById('test-mode').checked = true;
          updateFuzzyAndUI(0);
        });
      });
      document.getElementById('test-mode').addEventListener('change', () => updateFuzzyAndUI(0));

      document.getElementById('suspect-cards').addEventListener('click', (e) => {
        const card = e.target.closest('.suspect-card');
        if (!card) return;
        const gName = card.dataset.ghost;
        selectedSuspectName = (selectedSuspectName === gName) ? null : gName;
        if (selectedSuspectName) {
          document.getElementById('select-guess').value = selectedSuspectName;
        }
        playToolSound('switch');
        updateFuzzyAndUI(0);
      });

      document.getElementById('btn-submit-guess').addEventListener('click', () => {
        const guess = document.getElementById('select-guess').value;
        const correct = guess === activeGhost.name;
        journalModal.classList.add('hidden');
        journalModal.classList.remove('flex');

        document.getElementById('verify-modal-icon').textContent = correct ? '🏆' : '❌';
        document.getElementById('verify-modal-title').textContent = correct ? 'ENTITY IDENTIFIED!' : 'INCORRECT DEDUCTION';
        document.getElementById('verify-modal-title').className = `text-xl font-black tracking-widest uppercase ${correct ? 'text-emerald-400' : 'text-rose-400'}`;
        document.getElementById('verify-modal-msg').textContent = correct
          ? `Outstanding work! Your fuzzy sensor readings accurately pinpointed the ${activeGhost.name}.`
          : `The haunting entity was actually a ${activeGhost.name} (${activeGhost.evidence.join(' + ')}).`;
        document.getElementById('verify-modal-guess').textContent = guess;
        document.getElementById('verify-modal-truth').textContent = activeGhost.name;
        document.getElementById('verify-modal-room').textContent = ghostRoom.name;

        verifyModal.classList.remove('hidden');
        verifyModal.classList.add('flex');
      });

      const moveKeys = { w: false, a: false, s: false, d: false, shift: false };
      let showMinimap = true;

      window.addEventListener('keydown', (e) => {
        if (!welcomeModal.classList.contains('hidden')) return;
        const k = e.key.toLowerCase();
        if (k === 'w') moveKeys.w = true;
        if (k === 'a') moveKeys.a = true;
        if (k === 's') moveKeys.s = true;
        if (k === 'd') moveKeys.d = true;
        if (e.key === 'Shift') moveKeys.shift = true;

        if (k === 'j') {
          toggleJournal();
        } else if (k === 'm') {
          showMinimap = !showMinimap;
          document.getElementById('minimap-wrap').classList.toggle('hidden', !showMinimap);
        } else if (k === 'f') {
          flashlightOn = !flashlightOn;
          flashlight.intensity = flashlightOn ? 4.6 : 0;
          playToolSound('switch');
        } else if (k === 't') {
          startHunt('🩸 TAUNTED ENTITY — IT IS HUNTING YOU!');
        } else if (k === '1' || k === '2' || k === '3' || k === '4') {
          equippedSlot = Number(k);
          updateHeldEquipmentVisibility();
          playToolSound(equippedSlot === 3 ? 'nightcamWhir' : 'equip');
        } else if (k === 'e') {
          handleInteractKey();
        }
      });

      window.addEventListener('keyup', (e) => {
        const k = e.key.toLowerCase();
        if (k === 'w') moveKeys.w = false;
        if (k === 'a') moveKeys.a = false;
        if (k === 's') moveKeys.s = false;
        if (k === 'd') moveKeys.d = false;
        if (e.key === 'Shift') moveKeys.shift = false;
      });

      const raycaster = new THREE.Raycaster();
      const centerNDC = new THREE.Vector2(0, 0);
      const interactPromptEl = document.getElementById('interact-prompt');

      function handleInteractKey() {
        if (isAnyModalOpen()) return;
        raycaster.setFromCamera(centerNDC, camera);
        const hits = raycaster.intersectObjects(interactiveObjects, false);
        if (hits.length > 0 && hits[0].distance <= 2.45) {
          const inter = hits[0].object.userData.interactable;
          if (inter && inter.onInteract) {
            inter.onInteract();
            return;
          }
        }
        if (!flowerIsCarried && camera.position.distanceTo(spiritFlowerGroup.position) < 2.4) {
          flowerIsCarried = true;
          equippedSlot = 4;
          updateHeldEquipmentVisibility();
          playToolSound('equip');
          showToast('Picked up Spirit Flower');
        } else if (equippedSlot === 4 && flowerIsCarried) {
          const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
          forward.y = 0; forward.normalize();
          spiritFlowerGroup.position.set(
            camera.position.x + forward.x * 0.75,
            0.01,
            camera.position.z + forward.z * 0.75
          );
          flowerIsCarried = false;
          updateHeldEquipmentVisibility();
          playToolSound('place');
          showToast('Placed Spirit Flower on floor');
        }
      }

      // =========================================================================
      // 11. LIVE BLUEPRINT MINIMAP RADAR
      // =========================================================================
      const minimapCanvas = document.getElementById('minimap');
      const mCtx = minimapCanvas.getContext('2d');

      function renderMinimap() {
        if (!showMinimap) return;
        const w = minimapCanvas.width, h = minimapCanvas.height;
        mCtx.clearRect(0, 0, w, h);
        mCtx.fillStyle = '#060a12';
        mCtx.fillRect(0, 0, w, h);

        const toMapX = (wx) => ((wx + 8.5) / 17.0) * w;
        const toMapY = (wz) => ((wz + 7.8) / 17.8) * h;

        mCtx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
        mCtx.lineWidth = 1.5;
        mCtx.strokeRect(toMapX(-7.5), toMapY(-6.8), toMapX(7.5) - toMapX(-7.5), toMapY(6.8) - toMapY(-6.8));

        mCtx.beginPath();
        mCtx.moveTo(toMapX(-0.8), toMapY(-6.8)); mCtx.lineTo(toMapX(-0.8), toMapY(0.6));
        mCtx.moveTo(toMapX(-7.5), toMapY(-2.2)); mCtx.lineTo(toMapX(-0.8), toMapY(-2.2));
        mCtx.moveTo(toMapX(-5.2), toMapY(-2.2)); mCtx.lineTo(toMapX(-5.2), toMapY(2.2));
        mCtx.moveTo(toMapX(-7.5), toMapY(2.2));  mCtx.lineTo(toMapX(-2.6), toMapY(2.2));
        mCtx.moveTo(toMapX(-2.6), toMapY(2.2));  mCtx.lineTo(toMapX(-2.6), toMapY(6.8));
        mCtx.moveTo(toMapX(3.6), toMapY(-1.4));  mCtx.lineTo(toMapX(7.5), toMapY(-1.4));
        mCtx.moveTo(toMapX(3.6), toMapY(1.8));   mCtx.lineTo(toMapX(7.5), toMapY(1.8));
        mCtx.moveTo(toMapX(3.6), toMapY(-1.4));  mCtx.lineTo(toMapX(3.6), toMapY(1.8));
        mCtx.stroke();

        mCtx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        mCtx.fillRect(toMapX(0.72), toMapY(5.75), toMapX(3.40) - toMapX(0.72), toMapY(6.8) - toMapY(5.75));

        if (isHunting && ghostEntity.visible) {
          mCtx.fillStyle = '#ef4444';
          mCtx.beginPath();
          mCtx.arc(toMapX(ghostEntity.position.x), toMapY(ghostEntity.position.z), 4.2, 0, Math.PI * 2);
          mCtx.fill();
        }

        const px = toMapX(camera.position.x);
        const py = toMapY(camera.position.z);
        const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        const ang = Math.atan2(dir.z, dir.x);

        mCtx.save();
        mCtx.translate(px, py);
        mCtx.rotate(ang);
        mCtx.fillStyle = '#38bdf8';
        mCtx.beginPath();
        mCtx.moveTo(6, 0);
        mCtx.lineTo(-4, -3.5);
        mCtx.lineTo(-2, 0);
        mCtx.lineTo(-4, 3.5);
        mCtx.closePath();
        mCtx.fill();
        mCtx.restore();
      }

      // =========================================================================
      // 12. COLLISION CHECKER & MAIN ANIMATION LOOP
      // =========================================================================
      function collidesAt(nx, nz, radius = 0.28) {
        for (const c of colliders) {
          if (!c.active) continue;
          if (nx + radius > c.minX && nx - radius < c.maxX &&
              nz + radius > c.minZ && nz - radius < c.maxZ) {
            return true;
          }
        }
        return false;
      }

      // PERFORMANCE: shading cost grows with every light, so only the nearest ones are drawn.
      // The scene's lights keep their on/off logic; a fixed set of stand-ins copies them.
      // (A fixed count matters: changing the number of lights makes three.js rebuild shaders.)
      const LIGHT_SLOTS = 8;
      const sourceLights = [];
      scene.traverse(o => { if (o.isPointLight) sourceLights.push(o); });
      sourceLights.forEach(l => { l.visible = false; });
      const lightPool = Array.from({ length: LIGHT_SLOTS }, () => {
        const l = new THREE.PointLight(0xffffff, 0);
        scene.add(l);
        return l;
      });
      const lightCandidates = sourceLights.map(src => ({ src, pos: new THREE.Vector3(), score: 0 }));

      function updateLightPool() {
        lightCandidates.forEach(c => {
          c.src.getWorldPosition(c.pos);
          let lit = c.src.intensity > 0;
          for (let n = c.src.parent; n && lit; n = n.parent) lit = n.visible;
          c.score = lit ? c.pos.distanceTo(camera.position) - c.src.distance * 0.5 : Infinity;
        });
        lightCandidates.sort((a, b) => a.score - b.score);
        lightPool.forEach((l, i) => {
          const c = lightCandidates[i];
          if (!c || c.score === Infinity) { l.intensity = 0; return; }
          l.position.copy(c.pos);
          l.color.copy(c.src.color);
          l.intensity = c.src.intensity;
          l.distance = c.src.distance;
          l.decay = c.src.decay;
        });
      }

      let uiTimer = 0;    // HUD and graphs refresh 10 times a second
      let idleTimer = 0;  // the 3D view slows down while a pop-up covers it
      let lowRes = false;
      window.addEventListener('keydown', e => {
        if (e.key.toLowerCase() !== 'l') return;
        lowRes = !lowRes;
        renderer.setPixelRatio(lowRes ? 0.65 : Math.min(window.devicePixelRatio, 1));
        showToast(lowRes ? 'Performance mode ON' : 'Performance mode OFF');
      });

      let lastTime = performance.now();
      let footstepTimer = 0;
      let sensorBeepTimer = 0;

      function animate() {
        requestAnimationFrame(animate);
        const now = performance.now();
        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;
        const elapsed = now / 1000;

        if (breakerOn) {
          ceilingFans.forEach(f => { f.rotor.rotation.y += dt * 3.2; });
        }

        doors.forEach(d => {
          d.currentOffset += (d.targetOffset - d.currentOffset) * Math.min(1, dt * 10);
          d.pivot.rotation.y = d.baseRotY + d.currentOffset;
        });

        if (controls.isLocked && !isPlayerDead && !isJumpscareActive && !isAnyModalOpen()) {
          const speed = moveKeys.shift ? 4.35 : 2.65;
          const forward = new THREE.Vector3();
          camera.getWorldDirection(forward);
          forward.y = 0;
          forward.normalize();
          const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();

          const moveVec = new THREE.Vector3();
          if (moveKeys.w) moveVec.add(forward);
          if (moveKeys.s) moveVec.sub(forward);
          if (moveKeys.d) moveVec.add(right);
          if (moveKeys.a) moveVec.sub(right);

          if (moveVec.lengthSq() > 0) {
            moveVec.normalize().multiplyScalar(speed * dt);
            if (!collidesAt(camera.position.x + moveVec.x, camera.position.z)) {
              camera.position.x += moveVec.x;
            }
            if (!collidesAt(camera.position.x, camera.position.z + moveVec.z)) {
              camera.position.z += moveVec.z;
            }
            footstepTimer -= dt * (moveKeys.shift ? 1.5 : 1.0);
            if (footstepTimer <= 0) {
              playToolSound('footstep');
              footstepTimer = 0.44;
            }
            viewmodelRig.position.y = -0.22 + Math.sin(elapsed * (moveKeys.shift ? 13 : 9)) * 0.008;
          } else {
            viewmodelRig.position.y += (-0.22 - viewmodelRig.position.y) * 0.15;
          }
        }

        if (controls.isLocked && !isAnyModalOpen()) {
          raycaster.setFromCamera(centerNDC, camera);
          const hits = raycaster.intersectObjects(interactiveObjects, false);
          if (hits.length > 0 && hits[0].distance <= 2.45 && hits[0].object.userData.interactable) {
            interactPromptEl.textContent = hits[0].object.userData.interactable.promptText;
            interactPromptEl.classList.remove('hidden');
          } else if (!flowerIsCarried && camera.position.distanceTo(spiritFlowerGroup.position) < 2.4) {
            interactPromptEl.textContent = '[E] Pick Up Spirit Flower';
            interactPromptEl.classList.remove('hidden');
          } else if (equippedSlot === 4 && flowerIsCarried) {
            interactPromptEl.textContent = '[E] Place Spirit Flower';
            interactPromptEl.classList.remove('hidden');
          } else {
            interactPromptEl.classList.add('hidden');
          }
        } else {
          interactPromptEl.classList.add('hidden');
        }

        const insideHouse = isPlayerInsideHouse(camera.position);
        const currentRoomName = getRoomNameAt(camera.position);
        const inGhostRoom = currentRoomName === ghostRoom.name;

        if (droneGainNode && audioCtx) {
          const targetDrone = isHunting ? 0.32 : (insideHouse ? (inGhostRoom ? 0.24 : 0.16) : 0.08);
          droneGainNode.gain.setTargetAtTime(targetDrone, audioCtx.currentTime, 0.3);
        }

        if (!isPlayerDead && !isJumpscareActive && insideHouse) {
          houseElapsedTime += dt;
          const drainRate = isHunting ? 1.85 : (inGhostRoom ? 0.68 : 0.32);
          sanity = Math.max(0, sanity - drainRate * dt);

          if (!isHunting) {
            if (houseElapsedTime >= nextGhostEventTime) {
              nextGhostEventTime = houseElapsedTime + 8.5 + Math.random() * 10.5;
              const eventRoll = Math.random();
              if (eventRoll < 0.42) {
                const interiorDoors = doors.filter(d => !d.isFrontDoor && d !== kClosetLeft && d !== kClosetRight);
                if (interiorDoors.length > 0) {
                  const rndDoor = interiorDoors[Math.floor(Math.random() * interiorDoors.length)];
                  rndDoor.open = !rndDoor.open;
                  rndDoor.targetOffset = rndDoor.open ? rndDoor.swingAngle : 0;
                  rndDoor.doorCols.forEach(c => c.active = !rndDoor.open);
                  playToolSound('doorSlam');
                }
              } else if (eventRoll < 0.78) {
                playToolSound('whisper');
                sanity = Math.max(0, sanity - 4);
              } else {
                playToolSound('screechStinger');
              }
            }
          }

          if (!isHunting && houseElapsedTime >= nextHuntTriggerTime) {
            startHunt('⚠️ THE ENTITY IS HUNTING — HIDE IN THE KITCHEN CLOSET!');
          }
        }

        const hasHighEMF = activeGhost.evidence.includes('High EMF');
        const hasCold = activeGhost.evidence.includes('Cold');
        const hasClearOrbs = activeGhost.evidence.includes('Clear Orbs');
        const hasWither = activeGhost.evidence.includes('Withered');

        if (inGhostRoom || isHunting) {
          const pulse = Math.sin(elapsed * 2.1) * 0.5 + 0.5;
          const targetEMF = hasHighEMF ? (pulse > 0.25 ? 4.85 : 2.8) : 1.45;
          currentEMF += (targetEMF - currentEMF) * Math.min(1, dt * 2.5);

          roomColdExposureTimer = Math.min(16, roomColdExposureTimer + dt);
          const coldProgress = roomColdExposureTimer / 16;
          const targetTemp = hasCold
            ? THREE.MathUtils.lerp(18.0, -4.8, coldProgress)
            : 15.5;
          currentTemp += (targetTemp - currentTemp) * Math.min(1, dt * 1.4);
        } else {
          currentEMF += (1.2 - currentEMF) * Math.min(1, dt * 2.0);
          roomColdExposureTimer = Math.max(0, roomColdExposureTimer - dt * 0.5);
          currentTemp += (21.0 - currentTemp) * Math.min(1, dt * 1.2);
        }

        const isFreezing = currentTemp <= 2.0;
        const freezeFactor = isFreezing ? THREE.MathUtils.clamp((2.5 - currentTemp) / 7.0, 0.35, 1.0) : 0;
        const freezingOverlayEl = document.getElementById('freezing-overlay');
        const breathPuffEl = document.getElementById('breath-fog-puff');
        freezingOverlayEl.style.opacity = isFreezing ? String(freezeFactor) : '0';
        if (isFreezing) {
          breathPuffEl.classList.add('breath-puff-active');
        } else {
          breathPuffEl.classList.remove('breath-puff-active');
        }

        if (equippedSlot === 1 && !isPlayerDead && !isJumpscareActive && !isAnyModalOpen()) {
          sensorBeepTimer -= dt;
          if (sensorBeepTimer <= 0) {
            playToolSound('emfBeep', currentEMF);
            const emfNorm = THREE.MathUtils.clamp((currentEMF - 1.2) / 3.8, 0, 1);
            sensorBeepTimer = THREE.MathUtils.lerp(1.15, 0.13, emfNorm);
          }
        } else {
          sensorBeepTimer = 0;
        }

        const orbWorldPos = new THREE.Vector3(
          ghostRoom.center.x + Math.sin(elapsed * 0.75) * (ghostRoom.orbSpanX * 0.65),
          1.35 + Math.sin(elapsed * 1.4) * 0.28,
          ghostRoom.center.z + Math.cos(elapsed * 0.62) * (ghostRoom.orbSpanZ * 0.65)
        );
        singleGhostOrb.position.copy(orbWorldPos);

        const camForward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
        const toOrbVec = new THREE.Vector3().subVectors(orbWorldPos, camera.position);
        const distToOrb = toOrbVec.length();
        const dirToOrb = toOrbVec.clone().normalize();
        const viewAlignment = camForward.dot(dirToOrb);

        const orbRoomName = getRoomNameAt(orbWorldPos);
        const sameRoomAsOrb = (currentRoomName === orbRoomName) || (inGhostRoom && distToOrb < 6.5);
        const inCameraViewfinder = (equippedSlot === 3) && sameRoomAsOrb && distToOrb <= 6.2 && viewAlignment > 0.72;

        const opticClarity = inCameraViewfinder
          ? THREE.MathUtils.clamp((viewAlignment - 0.72) / 0.23, 0, 1) * THREE.MathUtils.clamp(1.15 - distToOrb / 6.5, 0.35, 1.0)
          : 0;

        let targetOrbReading = 0.0;
        if (hasClearOrbs) {
          singleGhostOrb.visible = (equippedSlot === 3) && sameRoomAsOrb;
          singleOrbMat.color.setHex(0x6ee7b7);
          singleOrbMat.opacity = 0.92;
          singleGhostOrb.scale.set(0.11, 0.11, 1);
          targetOrbReading = inCameraViewfinder ? THREE.MathUtils.lerp(0.32, 0.96, opticClarity) : 0.0;
        } else if (activeGhost.evidence.includes('Absent Orbs')) {
          singleGhostOrb.visible = false;
          singleOrbMat.opacity = 0;
          targetOrbReading = 0.0;
        } else {
          const flickerWave = Math.sin(elapsed * 7.5) * Math.cos(elapsed * 11.3);
          singleGhostOrb.visible = (equippedSlot === 3) && sameRoomAsOrb && flickerWave > -0.15;
          singleOrbMat.color.setHex(0xc084fc);
          singleOrbMat.opacity = 0.25 + Math.max(0, flickerWave) * 0.35;
          singleGhostOrb.scale.set(0.075, 0.075, 1);
          targetOrbReading = (inCameraViewfinder && flickerWave > -0.25)
            ? THREE.MathUtils.lerp(0.24, 0.52, opticClarity)
            : 0.0;
        }

        currentOrbs += (targetOrbReading - currentOrbs) * Math.min(1, dt * 3.8);
        if (currentOrbs < 0.01) currentOrbs = 0.0;

        const flowerPos = flowerIsCarried ? camera.position : spiritFlowerGroup.position;
        const flowerRoomName = getRoomNameAt(flowerPos);
        const distFlowerToGhostCenter = Math.hypot(
          flowerPos.x - ghostRoom.center.x,
          flowerPos.z - ghostRoom.center.z
        );
        const flowerInOrNearGhostRoom =
          (flowerRoomName === ghostRoom.name) ||
          (isPlayerInsideHouse(flowerPos) && distFlowerToGhostCenter <= 4.2);

        if (hasWither && flowerInOrNearGhostRoom) {
          flowerExposureTimer = Math.min(14, flowerExposureTimer + dt);
          flowerHealth = Math.max(0, 100 - (flowerExposureTimer / 14) * 100);
          updateFlowerVisuals(heldFlowerObj, flowerHealth);
          updateFlowerVisuals(spiritFlowerObj, flowerHealth);
        }

        if (isJumpscareActive) {
          jumpscareTimer -= dt;
          const shakeIntensity = 0.095 * Math.max(0.38, jumpscareTimer / 1.65);
          camera.rotation.y = jumpscareBaseYaw + (Math.random() - 0.5) * shakeIntensity * 2.4;
          camera.rotation.x = jumpscareBasePitch + (Math.random() - 0.5) * shakeIntensity * 2.4;
          camera.rotation.z = (Math.random() - 0.5) * shakeIntensity * 2.8;

          const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
          const distToFace = 0.52 + Math.sin(elapsed * 46) * 0.035;
          const facePos = new THREE.Vector3().copy(camera.position).addScaledVector(forward, distToFace);

          if (isUpsideDownJumpscare) {
            ghostEntity.position.set(facePos.x, facePos.y + 1.63, facePos.z);
          } else {
            ghostEntity.position.set(facePos.x, facePos.y - 1.63, facePos.z);
          }

          const faceYaw = Math.atan2(camera.position.x - ghostEntity.position.x, camera.position.z - ghostEntity.position.z);
          ghostEntity.rotation.order = 'YXZ';
          ghostEntity.rotation.set(0, faceYaw, isUpsideDownJumpscare ? Math.PI : 0);

          ghostEerieLight.intensity = 4.8 + Math.sin(elapsed * 58) * 2.6;
          demonGhost.updatePhysics(dt, elapsed, isUpsideDownJumpscare);

          if (jumpscareTimer <= 0) {
            isJumpscareActive = false;
            isPlayerDead = true;
            isHunting = false;
            ghostEntity.visible = false;
            ghostEntity.rotation.set(0, 0, 0);
            camera.rotation.z = 0;
            frontDoorObj.lockedByHunt = false;
            document.getElementById('jumpscare-overlay').classList.add('hidden');
            document.body.classList.remove('jumpscare-shake');
            if (controls.isLocked) controls.unlock();
            document.getElementById('death-summary').textContent =
              `The ${activeGhost.name} (${activeGhost.evidence.join(' + ')}) caught you in the ${currentRoomName}.`;
            deathModal.classList.remove('hidden');
            deathModal.classList.add('flex');
          }
        } else if (isHunting) {
          huntTimeRemaining -= dt;
          document.getElementById('hunt-overlay').style.opacity = '1';
          document.getElementById('hallucination-overlay').style.opacity = '0';
          huntFlickerMult = Math.random() > 0.28 ? (0.18 + Math.random() * 0.72) : 0.02;
          if (flashlightOn) {
            flashlight.intensity = Math.random() > 0.22 ? (1.2 + Math.random() * 3.0) : 0.1;
          }
          updateLightingState();

          const inSafeCloset = isPlayerInKitchenClosetRadar(camera.position);
          const distToPlayer = Math.hypot(
            camera.position.x - ghostEntity.position.x,
            camera.position.z - ghostEntity.position.z
          );
          const canSee = insideHouse && !inSafeCloset && distToPlayer < 12.5;
          const diffCfg = DIFFICULTY_SETTINGS[difficultyMode] || DIFFICULTY_SETTINGS.normal;
          const ghostSpeed = canSee ? diffCfg.chaseSpeed : diffCfg.roamSpeed;

          if (canSee) {
            ghostHuntTargetPos.set(camera.position.x, 0, camera.position.z);
          } else {
            if (ghostEntity.position.distanceTo(ghostHuntTargetPos) < 0.55) {
              ghostPrevWp = ghostTargetWp;
              ghostTargetWp = pickNextRoamWaypoint(ghostTargetWp, ghostPrevWp);
              ghostHuntTargetPos.copy(ghostTargetWp.pos);
            }
          }

          const toTarget = new THREE.Vector3().subVectors(ghostHuntTargetPos, ghostEntity.position);
          toTarget.y = 0;
          const distToTarget = toTarget.length();
          if (distToTarget > 0.05) {
            toTarget.normalize();
            const stepX = toTarget.x * ghostSpeed * dt;
            const stepZ = toTarget.z * ghostSpeed * dt;
            let moved = false;

            if (!collidesAt(ghostEntity.position.x + stepX, ghostEntity.position.z, 0.24)) {
              ghostEntity.position.x += stepX;
              moved = true;
            }
            if (!collidesAt(ghostEntity.position.x, ghostEntity.position.z + stepZ, 0.24)) {
              ghostEntity.position.z += stepZ;
              moved = true;
            }

            if (!moved) {
              const perpX = -toTarget.z * ghostSpeed * dt;
              const perpZ = toTarget.x * ghostSpeed * dt;
              if (!collidesAt(ghostEntity.position.x + perpX, ghostEntity.position.z + perpZ, 0.24)) {
                ghostEntity.position.x += perpX;
                ghostEntity.position.z += perpZ;
              } else {
                ghostPrevWp = ghostTargetWp;
                ghostTargetWp = pickNextRoamWaypoint(ghostTargetWp, ghostPrevWp);
                ghostHuntTargetPos.copy(ghostTargetWp.pos);
              }
            }

            const moveYaw = Math.atan2(toTarget.x, toTarget.z);
            ghostEntity.rotation.y = moveYaw;
          }

          ghostStuckTimer += dt;
          if (ghostStuckTimer >= 1.2) {
            if (ghostEntity.position.distanceTo(ghostLastCheckPos) < 0.25) {
              ghostPrevWp = ghostTargetWp;
              ghostTargetWp = pickNextRoamWaypoint(ghostTargetWp, ghostPrevWp);
              ghostHuntTargetPos.copy(ghostTargetWp.pos);
            }
            ghostLastCheckPos.copy(ghostEntity.position);
            ghostStuckTimer = 0;
          }

          ghostFootstepTimer -= dt * (canSee ? 2.6 : 1.7);
          if (ghostFootstepTimer <= 0 && distToPlayer < 14) {
            const prox = THREE.MathUtils.clamp(1 - distToPlayer / 14, 0.15, 1.0);
            playToolSound('ghostStep', prox);
            ghostFootstepTimer = 0.45;
          }

          heartbeatTimer -= dt;
          if (heartbeatTimer <= 0) {
            const prox = THREE.MathUtils.clamp(1 - distToPlayer / 13, 0.25, 1.0);
            playToolSound('heartbeat', prox);
            heartbeatTimer = THREE.MathUtils.lerp(0.95, 0.36, prox);
          }

          demonGhost.updatePhysics(dt, elapsed, false);

          if (!inSafeCloset && insideHouse && distToPlayer < 0.92) {
            triggerJumpscare();
          } else if (huntTimeRemaining <= 0) {
            endHunt();
          }
        } else {
          document.getElementById('hunt-overlay').style.opacity = '0';
          if (!isPlayerDead && !isJumpscareActive && insideHouse && sanity < 35) {
            const hallPulse = (Math.sin(elapsed * 5.2) * 0.5 + 0.5) * ((35 - sanity) / 35) * 0.48;
            document.getElementById('hallucination-overlay').style.opacity = String(hallPulse);
          } else {
            document.getElementById('hallucination-overlay').style.opacity = '0';
          }
        }

        uiTimer += dt;
        if (uiTimer >= 0.1) {
          uiTimer = 0;
          updateFuzzyAndUI(elapsed);
          renderMinimap();
        }

        idleTimer += dt;
        if (!isAnyModalOpen() || idleTimer >= 0.25) {
          idleTimer = 0;
          updateLightPool();
          renderer.render(scene, camera);
        }
      }

      window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      });

      updateHeldEquipmentVisibility();
      updateFuzzyAndUI(0);
      updateLightPool();
      renderer.compile(scene, camera);
      animate();
    } catch (err) {
      console.error('Juniper Road Runtime Error:', err);
      const toast = document.getElementById('toast');
      if (toast) {
        toast.textContent = 'Simulation error occurred — check console for details.';
        toast.classList.remove('opacity-0');
        toast.classList.add('opacity-100');
      }
    }
  
