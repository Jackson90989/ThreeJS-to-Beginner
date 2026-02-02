import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export default function App() {
  const containerRef = useRef(null);
  const [isStarted, setIsStarted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detecta se é mobile na montagem
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    if (!isStarted) return;

    // ===========================
    // 🎬 SETUP BÁSICO THREE.JS
    // ===========================
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#1a1d21");

    const container = containerRef.current;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(
      75,
      width / height,
      0.1,
      1000
    );
    camera.position.set(0, 1.6, 5);

    const renderer = new THREE.WebGLRenderer({ 
      antialias: true,
      alpha: true
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // ===========================
    // 💡 LUZES
    // ===========================
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 20, 5);
    directionalLight.castShadow = true;
    directionalLight.shadow.camera.left = -50;
    directionalLight.shadow.camera.right = 50;
    directionalLight.shadow.camera.top = 50;
    directionalLight.shadow.camera.bottom = -50;
    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;
    scene.add(directionalLight);

    // ===========================
    // 🧱 CENÁRIO
    // ===========================
    const floorGeometry = new THREE.PlaneGeometry(100, 100);
    const floorMaterial = new THREE.MeshStandardMaterial({ 
      color: "#333333",
      roughness: 0.8
    });
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const tableGeometry = new THREE.BoxGeometry(2, 0.1, 1);
    const tableMaterial = new THREE.MeshStandardMaterial({ 
      color: "#8B4513",
      roughness: 0.9
    });
    const table = new THREE.Mesh(tableGeometry, tableMaterial);
    table.position.set(0, 0.8, -3);
    table.castShadow = true;
    table.receiveShadow = true;
    scene.add(table);

    // ===========================
    // 🧯 SISTEMA DE EXTINTOR
    // ===========================
    let extinguisherHandle = null;
    let extinguisherInHand = false;
    
    const sceneExtinguisherGroup = new THREE.Group();
    sceneExtinguisherGroup.position.set(0, 1.1, -3);
    sceneExtinguisherGroup.scale.set(0.4, 0.4, 0.4);
    scene.add(sceneExtinguisherGroup);

    const handExtinguisherGroup = new THREE.Group();
    scene.add(handExtinguisherGroup);
    handExtinguisherGroup.visible = false;

    let extinguisherBoundingBox = null;

    const loader = new GLTFLoader();
    
    loader.load(
      '/models/extinguisher/scene.gltf',
      (gltf) => {
        // Modelo visual na cena
        const sceneModel = gltf.scene.clone();
        sceneModel.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            
            if (child.material) {
              child.material.roughness = 0.7;
              child.material.metalness = 0.3;
            }
          }
        });
        sceneExtinguisherGroup.add(sceneModel);
        
        // Bounding box para colisão
        const boxSize = 0.8;
        const boxGeometry = new THREE.BoxGeometry(boxSize, boxSize, boxSize);
        const boxMaterial = new THREE.MeshBasicMaterial({
          color: 0xff0000,
          transparent: true,
          opacity: 0.0,
          wireframe: false
        });
        extinguisherBoundingBox = new THREE.Mesh(boxGeometry, boxMaterial);
        extinguisherBoundingBox.position.set(0, 0.4, 0);
        extinguisherBoundingBox.userData.isExtinguisher = true;
        extinguisherBoundingBox.userData.canInteract = true;
        sceneExtinguisherGroup.add(extinguisherBoundingBox);
        
        // Modelo para a mão
        const handModel = gltf.scene.clone();
        handModel.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
            
            if (child.material) {
              child.material.roughness = 0.7;
              child.material.metalness = 0.3;
            }
            
            if (child.name && (
              child.name.toLowerCase().includes('handle') ||
              child.name.toLowerCase().includes('lever') ||
              child.name.toLowerCase().includes('trigger')
            )) {
              extinguisherHandle = child;
            }
          }
        });
        handModel.scale.set(0.3, 0.3, 0.3);
        handModel.rotation.y = Math.PI;
        handExtinguisherGroup.add(handModel);
        
        updateMessage('✅ Modelo pronto! 1) Botão DIREITO → 2) Clique no extintor');
        showClickableArea();
      },
      (progress) => {
        const percent = (progress.loaded / progress.total * 100).toFixed(0);
        updateMessage(`Carregando modelo: ${percent}%`);
      },
      (error) => {
        console.error('Erro:', error);
        updateMessage('Usando modelo alternativo.');
        createFallbackExtinguisher();
      }
    );

    function showClickableArea() {
      if (!extinguisherBoundingBox) return;
      
      const highlightGeometry = new THREE.BoxGeometry(1, 1, 1);
      const highlightMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ff00,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        wireframe: true
      });
      const highlight = new THREE.Mesh(highlightGeometry, highlightMaterial);
      highlight.position.copy(extinguisherBoundingBox.position);
      highlight.scale.set(1.1, 1.1, 1.1);
      sceneExtinguisherGroup.add(highlight);
      
      setTimeout(() => {
        if (highlight.parent) {
          sceneExtinguisherGroup.remove(highlight);
        }
      }, 5000);
    }

    function createFallbackExtinguisher() {
      const sceneGroup = new THREE.Group();
      
      const bodyGeometry = new THREE.CylinderGeometry(0.12, 0.15, 0.6, 16);
      const bodyMaterial = new THREE.MeshStandardMaterial({ 
        color: 0xff3333,
        roughness: 0.3
      });
      const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
      body.castShadow = true;
      sceneGroup.add(body);
      
      sceneExtinguisherGroup.add(sceneGroup);
      
      const boxSize = 0.8;
      const boxGeometry = new THREE.BoxGeometry(boxSize, boxSize, boxSize);
      const boxMaterial = new THREE.MeshBasicMaterial({
        color: 0xff0000,
        transparent: true,
        opacity: 0.0
      });
      extinguisherBoundingBox = new THREE.Mesh(boxGeometry, boxMaterial);
      extinguisherBoundingBox.position.set(0, 0.4, 0);
      extinguisherBoundingBox.userData.isExtinguisher = true;
      extinguisherBoundingBox.userData.canInteract = true;
      sceneExtinguisherGroup.add(extinguisherBoundingBox);
      
      const handGroup = new THREE.Group();
      
      const handBody = body.clone();
      handGroup.add(handBody);
      
      const handleGeometry = new THREE.BoxGeometry(0.2, 0.04, 0.04);
      const handleMaterial = new THREE.MeshStandardMaterial({ 
        color: 0x333333
      });
      const handle = new THREE.Mesh(handleGeometry, handleMaterial);
      handle.position.set(0.15, 0.32, 0.05);
      handle.castShadow = true;
      handGroup.add(handle);
      extinguisherHandle = handle;
      
      handGroup.scale.set(0.3, 0.3, 0.3);
      handGroup.rotation.y = Math.PI;
      handExtinguisherGroup.add(handGroup);
    }

    function pickupExtinguisher() {
      if (extinguisherInHand) return;
      
      extinguisherInHand = true;
      sceneExtinguisherGroup.visible = false;
      handExtinguisherGroup.visible = true;
      
      showPickupEffect();
      
      updateMessage('🎉 EXTINTOR PEGO! Agora vá até o fogo e clique para apagar.');
      updateUI();
    }

    function showPickupEffect() {
      const effectGeometry = new THREE.SphereGeometry(0.5, 16, 16);
      const effectMaterial = new THREE.MeshBasicMaterial({
        color: 0x00ff00,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide
      });
      const effect = new THREE.Mesh(effectGeometry, effectMaterial);
      effect.position.copy(handExtinguisherGroup.position);
      scene.add(effect);
      
      let scale = 1;
      const animateEffect = () => {
        scale += 0.1;
        effect.scale.setScalar(scale);
        effect.material.opacity -= 0.05;
        
        if (effect.material.opacity > 0) {
          requestAnimationFrame(animateEffect);
        } else {
          scene.remove(effect);
        }
      };
      animateEffect();
    }

    function updateHandExtinguisherPosition() {
      if (!extinguisherInHand) return;
      
      const offset = new THREE.Vector3(0.5, -0.4, -1);
      offset.applyQuaternion(camera.quaternion);
      handExtinguisherGroup.position.copy(camera.position).add(offset);
      handExtinguisherGroup.rotation.copy(camera.rotation);
      handExtinguisherGroup.rotateY(Math.PI);
      handExtinguisherGroup.rotateX(-0.1);
    }

    // ===========================
    // 🔥 FOGO
    // ===========================
    const fireGroup = new THREE.Group();
    fireGroup.position.set(0, 0.5, -15);
    scene.add(fireGroup);

    const fireGeometry = new THREE.SphereGeometry(1.5, 32, 32);
    const fireMaterial = new THREE.MeshStandardMaterial({
      color: 0xff5500,
      emissive: 0xff2200,
      emissiveIntensity: 2,
      transparent: true,
      opacity: 0.9
    });
    const fire = new THREE.Mesh(fireGeometry, fireMaterial);
    fire.castShadow = true;
    fireGroup.add(fire);

    const baseGeometry = new THREE.CylinderGeometry(2, 2, 0.2, 32);
    const baseMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x222222
    });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.receiveShadow = true;
    fireGroup.add(base);

    let fireIntensity = 1.0;

    // ===========================
    // 💨 SPRAY
    // ===========================
    const sprayGroup = new THREE.Group();
    handExtinguisherGroup.add(sprayGroup);
    
    const sprayGeometry = new THREE.ConeGeometry(0.08, 1.5, 16, 1, true);
    const sprayMaterial = new THREE.MeshBasicMaterial({
      color: 0x88ccff,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const spray = new THREE.Mesh(sprayGeometry, sprayMaterial);
    spray.rotation.x = Math.PI / 2;
    spray.position.set(0.3, 0, 0);
    spray.visible = false;
    sprayGroup.add(spray);

    const particles = [];
    const particleCount = 50;
    
    for (let i = 0; i < particleCount; i++) {
      const particleGeometry = new THREE.SphereGeometry(0.03, 8, 8);
      const particleMaterial = new THREE.MeshBasicMaterial({
        color: 0x88ccff,
        transparent: true
      });
      
      const particle = new THREE.Mesh(particleGeometry, particleMaterial);
      particle.visible = false;
      particle.userData = {
        velocity: new THREE.Vector3(),
        life: 0,
        maxLife: 1 + Math.random()
      };
      sprayGroup.add(particle);
      particles.push(particle);
    }

    let spraying = false;
    let charge = 1.0;
    let particleIndex = 0;

    // ===========================
    // 🎮 CONTROLES
    // ===========================
    const keys = {};
    let mouseLocked = false;
    
    let pitch = 0;
    let yaw = 0;
    
    const moveSpeed = 5;
    const lookSpeed = 0.002;

    const handleKeyDown = (e) => {
      keys[e.key.toLowerCase()] = true;
      
      if (e.key === 'r' || e.key === 'R') {
        charge = 1.0;
        updateMessage("Extintor recarregado!");
      }
      
      if (e.key === 'f' || e.key === 'F') {
        fireIntensity = 1.0;
        fire.visible = true;
        updateMessage("Novo fogo!");
      }
      
      if (e.key === 'g' || e.key === 'G') {
        if (extinguisherInHand) {
          dropExtinguisher();
        }
      }
      
      if (e.key === 'Escape') {
        mouseLocked = false;
        renderer.domElement.style.cursor = 'auto';
        updateMessage("Mouse destravado");
      }
    };

    const handleKeyUp = (e) => {
      keys[e.key.toLowerCase()] = false;
    };

    const handleMouseDown = (e) => {
      if (e.button === 2) {
        e.preventDefault();
        mouseLocked = true;
        renderer.domElement.style.cursor = 'none';
        updateMessage("✅ Mouse travado! Mire no extintor e clique.");
      }
      
      if (e.button === 0) {
        if (!mouseLocked) {
          updateMessage("❌ Primeiro: BOTÃO DIREITO para travar mouse");
          return;
        }
        
        if (!extinguisherInHand) {
          const clicked = checkExtinguisherClick(e);
          if (!clicked) {
            updateMessage("💡 Mire melhor no extintor e tente novamente!");
          }
        } else if (extinguisherInHand && charge > 0) {
          spraying = true;
          spray.visible = true;
          
          if (extinguisherHandle) {
            extinguisherHandle.rotation.x = -0.4;
          }
        }
      }
    };

    const handleMouseUp = (e) => {
      if (e.button === 0) {
        spraying = false;
        spray.visible = false;
        
        if (extinguisherHandle) {
          extinguisherHandle.rotation.x = 0;
        }
      }
    };

    const handleMouseMove = (e) => {
      if (!mouseLocked) return;
      
      const movementX = e.movementX || e.mozMovementX || 0;
      const movementY = e.movementY || e.mozMovementY || 0;
      
      yaw -= movementX * lookSpeed;
      pitch -= movementY * lookSpeed;
      
      pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch));
      
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('contextmenu', handleContextMenu);
    
    renderer.domElement.addEventListener('click', () => {
      renderer.domElement.focus();
    });

    function dropExtinguisher() {
      if (!extinguisherInHand) return;
      
      extinguisherInHand = false;
      sceneExtinguisherGroup.visible = true;
      handExtinguisherGroup.visible = false;
      
      const offset = new THREE.Vector3(0, 0, -2);
      offset.applyQuaternion(camera.quaternion);
      sceneExtinguisherGroup.position.copy(camera.position).add(offset);
      sceneExtinguisherGroup.position.y = 0.8;
      
      updateMessage('Extintor solto. Pode pegá-lo novamente.');
    }

    // ===========================
    //  SISTEMA DE CLIQUE
    // ===========================
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    
    function checkExtinguisherClick(event) {
      if (extinguisherInHand) return false;
      
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      
      raycaster.setFromCamera(mouse, camera);
      
      if (extinguisherBoundingBox) {
        const intersects = raycaster.intersectObject(extinguisherBoundingBox, true);
        
        if (intersects.length > 0) {
          pickupExtinguisher();
          return true;
        }
      }
      
      const allIntersects = [];
      sceneExtinguisherGroup.traverse((obj) => {
        if (obj !== extinguisherBoundingBox && obj.isMesh) {
          const intersects = raycaster.intersectObject(obj, true);
          if (intersects.length > 0) {
            allIntersects.push(...intersects);
          }
        }
      });
      
      allIntersects.sort((a, b) => a.distance - b.distance);
      
      if (allIntersects.length > 0) {
        if (allIntersects[0].distance < 10) {
          pickupExtinguisher();
          return true;
        }
      }
      
      return false;
    }

    // ===========================
    // 🚶‍♂️ MOVIMENTO
    // ===========================
    function updateMovement(deltaTime) {
      const forward = new THREE.Vector3(0, 0, -1);
      const right = new THREE.Vector3(1, 0, 0);
      
      forward.applyQuaternion(camera.quaternion);
      right.applyQuaternion(camera.quaternion);
      
      forward.y = 0;
      right.y = 0;
      forward.normalize();
      right.normalize();
      
      if (keys['w']) camera.position.addScaledVector(forward, moveSpeed * deltaTime);
      if (keys['s']) camera.position.addScaledVector(forward, -moveSpeed * deltaTime);
      if (keys['a']) camera.position.addScaledVector(right, -moveSpeed * deltaTime);
      if (keys['d']) camera.position.addScaledVector(right, moveSpeed * deltaTime);
      
      camera.position.y = 1.6;
    }

    // ===========================
    // 💨 SISTEMA DE SPRAY
    // ===========================
    function updateSpray(deltaTime) {
      if (!extinguisherInHand) return;
      
      particles.forEach(particle => {
        if (particle.visible) {
          particle.position.addScaledVector(particle.userData.velocity, deltaTime * 10);
          particle.userData.life -= deltaTime;
          particle.material.opacity = particle.userData.life / particle.userData.maxLife;
          
          if (particle.userData.life <= 0) {
            particle.visible = false;
          }
        }
      });
      
      if (!spraying || charge <= 0) return;
      
      charge -= 0.2 * deltaTime;
      if (charge < 0) charge = 0;
      
      for (let i = 0; i < 3; i++) {
        const particle = particles[particleIndex];
        
        const sprayPos = new THREE.Vector3(0.3, 0, 0);
        sprayPos.applyQuaternion(handExtinguisherGroup.quaternion);
        particle.position.copy(handExtinguisherGroup.position).add(sprayPos);
        
        const direction = new THREE.Vector3(0, 0, -1);
        direction.applyQuaternion(camera.quaternion);
        direction.normalize();
        
        direction.x += (Math.random() - 0.5) * 0.1;
        direction.y += (Math.random() - 0.5) * 0.05;
        
        particle.userData.velocity.copy(direction).multiplyScalar(15);
        particle.userData.life = particle.userData.maxLife;
        particle.visible = true;
        
        particleIndex = (particleIndex + 1) % particles.length;
      }
      
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      const intersects = raycaster.intersectObjects(fireGroup.children, true);
      
      if (intersects.length > 0 && intersects[0].distance < 20) {
        const distanceFactor = Math.max(0.1, 1 - (intersects[0].distance / 20));
        fireIntensity -= 0.3 * distanceFactor * deltaTime;
        
        if (fireIntensity < 0) fireIntensity = 0;
        
        const scale = 0.5 + fireIntensity;
        fire.scale.setScalar(scale);
        fire.material.emissiveIntensity = 0.5 + fireIntensity * 1.5;
        
        if (fireIntensity <= 0.1) {
          fire.visible = false;
          updateMessage("🔥 FOGO APAGADO! Pressione F para novo fogo");
        }
      }
      
      if (charge <= 0) {
        spraying = false;
        spray.visible = false;
        if (extinguisherHandle) extinguisherHandle.rotation.x = 0;
        updateMessage("Extintor vazio! Pressione R para recarregar");
      }
    }

    // ===========================
    // 🖥️ INTERFACE
    // ===========================
    const uiContainer = document.createElement('div');
    uiContainer.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 100;
    `;
    container.appendChild(uiContainer);
    
    const infoPanel = document.createElement('div');
    infoPanel.style.cssText = `
      position: absolute;
      top: 10px;
      left: 10px;
      color: white;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 14px;
      background: rgba(0, 0, 0, 0.7);
      padding: 10px;
      border-radius: 5px;
      min-width: 250px;
      backdrop-filter: blur(5px);
      border: 1px solid rgba(255, 255, 255, 0.1);
    `;
    uiContainer.appendChild(infoPanel);
    
    const crosshair = document.createElement('div');
    crosshair.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      font-size: 30px;
      font-weight: bold;
      text-shadow: 0 0 5px black;
      transition: all 0.2s ease;
      pointer-events: none;
    `;
    crosshair.innerHTML = '○';
    uiContainer.appendChild(crosshair);
    
    const clickFeedback = document.createElement('div');
    clickFeedback.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: rgba(0, 255, 0, 0);
      border: 3px solid rgba(0, 255, 0, 0);
      transition: all 0.3s ease;
      pointer-events: none;
      z-index: -1;
    `;
    uiContainer.appendChild(clickFeedback);
    
    const chargeBarContainer = document.createElement('div');
    chargeBarContainer.style.cssText = `
      position: absolute;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      width: min(300px, 90vw);
      height: 20px;
      background: rgba(0, 0, 0, 0.7);
      border: 2px solid rgba(255, 255, 255, 0.5);
      border-radius: 10px;
      overflow: hidden;
      display: none;
      backdrop-filter: blur(5px);
    `;
    
    const chargeBar = document.createElement('div');
    chargeBar.style.cssText = `
      width: 100%;
      height: 100%;
      background: linear-gradient(to right, #00ff00, #ffff00, #ff0000);
      transition: width 0.3s;
    `;
    chargeBarContainer.appendChild(chargeBar);
    uiContainer.appendChild(chargeBarContainer);
    
    const messageDisplay = document.createElement('div');
    messageDisplay.style.cssText = `
      position: absolute;
      top: 20%;
      left: 50%;
      transform: translate(-50%, 0);
      color: #ffcc00;
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 18px;
      font-weight: bold;
      text-align: center;
      text-shadow: 0 0 5px black;
      background: rgba(0, 0, 0, 0.8);
      padding: 15px 30px;
      border-radius: 10px;
      opacity: 0;
      transition: opacity 0.5s;
      pointer-events: none;
      backdrop-filter: blur(5px);
      max-width: 90vw;
      box-sizing: border-box;
      border: 1px solid rgba(255, 204, 0, 0.3);
    `;
    uiContainer.appendChild(messageDisplay);
    
    const instructions = document.createElement('div');
    instructions.style.cssText = `
      position: absolute;
      bottom: 60px;
      left: 10px;
      color: rgba(255, 255, 255, 0.8);
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 12px;
      background: rgba(0, 0, 0, 0.7);
      padding: 10px;
      border-radius: 5px;
      max-width: 400px;
      backdrop-filter: blur(5px);
      border: 1px solid rgba(255, 255, 255, 0.1);
    `;
    instructions.innerHTML = `
      <div style="margin-bottom: 5px;"><strong>🎮 CONTROLES:</strong></div>
      <div><strong>BOTÃO DIREITO</strong> - Travar mouse</div>
      <div><strong>CLIQUE ESQUERDO</strong> - Interagir</div>
      <div><strong>WASD</strong> - Movimentar</div>
      <div><strong>R</strong> - Recarregar | <strong>F</strong> - Novo fogo</div>
      <div><strong>G</strong> - Soltar extintor | <strong>ESC</strong> - Destravar mouse</div>
    `;
    uiContainer.appendChild(instructions);
    
    let isAimingAtExtinguisher = false;
    let lastAimCheck = 0;
    let clickAnimationTimeout = null;
    
    function updateUI() {
      infoPanel.innerHTML = `
        <div style="margin-bottom: 5px;"><strong>🧯 STATUS:</strong></div>
        <div>Mouse: ${mouseLocked ? '<span style="color:#4CAF50">✅ TRAVADO</span>' : '<span style="color:#ff5555">❌ NÃO TRAVADO</span>'}</div>
        <div>Extintor: ${extinguisherInHand ? '<span style="color:#4CAF50">✅ NA MÃO</span>' : '<span style="color:#FFC107">📦 NA MESA</span>'}</div>
        <div>Carga: <span style="color: ${charge > 0.5 ? '#00ff00' : charge > 0.2 ? '#ffff00' : '#ff0000'}">${Math.round(charge * 100)}%</span></div>
        <div>Fogo: ${fireIntensity > 0.1 ? '🔥 ' + Math.round(fireIntensity * 100) + '%' : '✅ APAGADO'}</div>
        <div style="margin-top: 5px; font-size: 12px; color: #aaa">
          ${!extinguisherInHand ? 'Clique em qualquer lugar próximo ao extintor!' : ''}
        </div>
      `;
      
      chargeBarContainer.style.display = extinguisherInHand ? 'block' : 'none';
      chargeBar.style.width = `${charge * 100}%`;
      
      crosshair.style.display = mouseLocked ? 'block' : 'none';
      
      if (mouseLocked) {
        if (extinguisherInHand) {
          crosshair.style.color = '#2196F3';
          crosshair.innerHTML = '◎';
        } else if (isAimingAtExtinguisher) {
          crosshair.style.color = '#4CAF50';
          crosshair.innerHTML = '●';
        } else {
          crosshair.style.color = '#FFFFFF';
          crosshair.innerHTML = '○';
        }
      }
      
      const now = Date.now();
      if (mouseLocked && !extinguisherInHand && now - lastAimCheck > 150) {
        lastAimCheck = now;
        checkAimingAtExtinguisher();
      }
    }
    
    function checkAimingAtExtinguisher() {
      if (extinguisherInHand) {
        isAimingAtExtinguisher = false;
        return;
      }
      
      raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
      
      if (extinguisherBoundingBox) {
        const intersects = raycaster.intersectObject(extinguisherBoundingBox, false);
        isAimingAtExtinguisher = intersects.length > 0;
        return;
      }
      
      const allIntersects = [];
      sceneExtinguisherGroup.traverse((obj) => {
        if (obj.isMesh && obj !== extinguisherBoundingBox) {
          const intersects = raycaster.intersectObject(obj, false);
          if (intersects.length > 0) {
            allIntersects.push(...intersects);
          }
        }
      });
      
      isAimingAtExtinguisher = allIntersects.length > 0;
    }
    
    function showClickAnimation(success) {
      if (clickAnimationTimeout) {
        clearTimeout(clickAnimationTimeout);
      }
      
      clickFeedback.style.borderColor = success ? 'rgba(0, 255, 0, 0.8)' : 'rgba(255, 0, 0, 0.8)';
      clickFeedback.style.background = success ? 'rgba(0, 255, 0, 0.2)' : 'rgba(255, 0, 0, 0.2)';
      clickFeedback.style.width = '60px';
      clickFeedback.style.height = '60px';
      clickFeedback.style.opacity = '1';
      
      setTimeout(() => {
        clickFeedback.style.width = '80px';
        clickFeedback.style.height = '80px';
        clickFeedback.style.opacity = '0';
      }, 50);
      
      clickAnimationTimeout = setTimeout(() => {
        clickFeedback.style.width = '0px';
        clickFeedback.style.height = '0px';
      }, 300);
    }
    
    let messageTimeout;
    function updateMessage(text) {
      messageDisplay.textContent = text;
      messageDisplay.style.opacity = '1';
      
      clearTimeout(messageTimeout);
      messageTimeout = setTimeout(() => {
        messageDisplay.style.opacity = '0';
      }, 4000);
    }

    // ===========================
    // 🔄 LOOP PRINCIPAL
    // ===========================
    const clock = new THREE.Clock();
    
    function animate() {
      requestAnimationFrame(animate);
      
      const deltaTime = Math.min(clock.getDelta(), 0.033);
      
      updateMovement(deltaTime);
      if (extinguisherInHand) updateHandExtinguisherPosition();
      updateSpray(deltaTime);
      
      if (fire.visible) {
        const time = clock.elapsedTime;
        const pulse = Math.sin(time * 6) * 0.1 + 0.9;
        fire.material.emissiveIntensity = (0.5 + fireIntensity * 1.5) * pulse;
      }
      
      updateUI();
      renderer.render(scene, camera);
    }
    
    animate();
    updateMessage("✅ SISTEMA OTIMIZADO! Clique funciona instantaneamente.");

    // ===========================
    // 📏 RESIZE
    // ===========================
    function handleResize() {
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    }
    
    const resizeObserver = new ResizeObserver(() => {
      handleResize();
    });
    
    resizeObserver.observe(container);
    
    window.addEventListener('resize', handleResize);
    
    handleResize();

    // ===========================
    // 🧹 LIMPEZA
    // ===========================
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('contextmenu', handleContextMenu);
      
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      
      if (container?.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      if (container?.contains(uiContainer)) {
        container.removeChild(uiContainer);
      }
      
      renderer.dispose();
      
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          if (Array.isArray(object.material)) {
            object.material.forEach(material => material.dispose());
          } else {
            object.material.dispose();
          }
        }
      });
    };
  }, [isStarted]);

  // ===========================
  // 🏠 TELA INICIAL RESPONSIVA
  // ===========================
  if (!isStarted) {
    return (
      <div
        ref={containerRef}
        style={{
          width: '100vw',
          height: '100vh',
          minHeight: '600px',
          background: 'linear-gradient(135deg, #0c0c0c 0%, #1a1a2e 50%, #16213e 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: "'Segoe UI', 'Roboto', 'Helvetica Neue', sans-serif",
          overflow: 'auto',
          padding: isMobile ? '15px' : '20px',
          position: 'relative'
        }}
      >
        <div style={{
          position: 'absolute',
          width: '100%',
          height: '100%',
          zIndex: 0,
          background: `
            radial-gradient(circle at 20% 50%, rgba(255, 51, 51, 0.1) 0%, transparent 40%),
            radial-gradient(circle at 80% 20%, rgba(76, 175, 80, 0.08) 0%, transparent 40%),
            radial-gradient(circle at 40% 80%, rgba(255, 215, 0, 0.05) 0%, transparent 40%)
          `,
        }} />
        
        <div style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: '1200px',
          minWidth: '320px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isMobile ? '25px' : '40px',
          padding: isMobile ? '20px 15px' : '40px 20px'
        }}>
          
          {/* Cabeçalho */}
          <div style={{
            textAlign: 'center',
            width: '100%',
            padding: '0 10px'
          }}>
            <div style={{
              fontSize: isMobile ? '10px' : '12px',
              color: '#ff6b6b',
              fontWeight: 600,
              letterSpacing: '2px',
              textTransform: 'uppercase',
              marginBottom: '8px'
            }}>
              🔥 SIMULADOR DE EMERGÊNCIA 🔥
            </div>
            
            <h1 style={{
              fontSize: isMobile ? '28px' : 'clamp(32px, 4vw, 56px)',
              fontWeight: 800,
              background: 'linear-gradient(90deg, #ff6b6b, #ffd93d)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              margin: '0 0 12px 0',
              lineHeight: 1.1,
              padding: '0 5px',
              wordWrap: 'break-word'
            }}>
              Sistema de Extintor
            </h1>
            
            <p style={{
              fontSize: isMobile ? '14px' : 'clamp(16px, 1.8vw, 22px)',
              color: '#e0e0e0',
              maxWidth: '800px',
              margin: '0 auto',
              lineHeight: 1.6,
              opacity: 0.9,
              padding: '0 10px',
              textAlign: 'center',
              wordWrap: 'break-word',
              overflowWrap: 'break-word'
            }}>
              Clique no extintor com <strong style={{color: '#4CAF50'}}>resposta instantânea</strong> e área ampliada
            </p>
          </div>
          
          {/* Cards de Comparação */}
          <div style={{
            display: 'flex',
            flexDirection: isMobile ? 'column' : 'row',
            gap: isMobile ? '25px' : '40px',
            width: '100%',
            maxWidth: '1000px',
            justifyContent: 'center',
            alignItems: 'stretch'
          }}>
            
            {/* Card ANTES */}
            <div style={{
              flex: 1,
              minWidth: isMobile ? '100%' : '300px',
              maxWidth: '500px',
              background: 'rgba(20, 20, 30, 0.85)',
              borderRadius: '20px',
              padding: isMobile ? '25px 20px' : '35px 30px',
              border: '2px solid rgba(255, 107, 107, 0.3)',
              backdropFilter: 'blur(10px)',
              transform: 'translateY(0)',
              transition: 'all 0.3s ease',
              display: 'flex',
              flexDirection: 'column',
              cursor: 'pointer',
              WebkitBackdropFilter: 'blur(10px)'
            }}
            onMouseEnter={(e) => {
              if (!isMobile) {
                e.currentTarget.style.transform = 'translateY(-10px)';
                e.currentTarget.style.borderColor = '#ff6b6b';
              }
            }}
            onMouseLeave={(e) => {
              if (!isMobile) {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = 'rgba(255, 107, 107, 0.3)';
              }
            }}>
              
              <div style={{
                width: isMobile ? '50px' : '60px',
                height: isMobile ? '50px' : '60px',
                background: 'rgba(255, 107, 107, 0.1)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px',
                border: '2px solid rgba(255, 107, 107, 0.3)'
              }}>
                <span style={{ fontSize: isMobile ? '24px' : '28px', color: '#ff6b6b' }}>1</span>
              </div>
              
              <h3 style={{
                color: '#ff6b6b',
                fontSize: isMobile ? '22px' : '26px',
                margin: '0 0 15px 0',
                fontWeight: 700,
                lineHeight: 1.2
              }}>
                Apagar Incendio
              </h3>
              
              <ul style={{
                flex: 1,
                listStyle: 'none',
                padding: 0,
                margin: 0,
                marginBottom: '20px'
              }}>
                <li style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  marginBottom: '15px',
                  color: '#aaa',
                  fontSize: isMobile ? '13px' : '14px',
                  lineHeight: 1.5
                }}>
                  <span style={{ color: '#ff6b6b', marginRight: '10px', flexShrink: 0 }}>•</span>
                  Pegue o Institor
                </li>
                <li style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  marginBottom: '15px',
                  color: '#aaa',
                  fontSize: isMobile ? '13px' : '14px',
                  lineHeight: 1.5
                }}>
                  <span style={{ color: '#ff6b6b', marginRight: '10px', flexShrink: 0 }}>•</span>
                  Área de clique pequena
                </li>
                <li style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  marginBottom: '15px',
                  color: '#aaa',
                  fontSize: isMobile ? '13px' : '14px',
                  lineHeight: 1.5
                }}>
                  <span style={{ color: '#ff6b6b', marginRight: '10px', flexShrink: 0 }}>•</span>
                  Se atente ao nivel do extintor
                </li>
                <li style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  color: '#aaa',
                  fontSize: isMobile ? '13px' : '14px',
                  lineHeight: 1.5
                }}>
                  <span style={{ color: '#ff6b6b', marginRight: '10px', flexShrink: 0 }}>•</span>
                  Se atente ao aombiente
                </li>
              </ul>
              
              <div style={{
                padding: '12px',
                background: 'rgba(255, 107, 107, 0.1)',
                borderRadius: '10px',
                textAlign: 'center',
                border: '1px solid rgba(255, 107, 107, 0.2)'
              }}>
                <span style={{ 
                  color: '#ff6b6b', 
                  fontSize: isMobile ? '12px' : '13px',
                  fontWeight: 500
                }}>
                  Precisão milimétrica exigida
                </span>
              </div>
            </div>
            
            {/* Seta */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#4CAF50',
              fontSize: isMobile ? '28px' : '40px',
              padding: isMobile ? '10px 0' : '0 20px',
              minWidth: isMobile ? 'auto' : '80px'
            }}>
              <span style={{ 
                transform: isMobile ? 'rotate(90deg)' : 'none',
                animation: 'pulse 2s infinite',
                display: 'inline-block'
              }}>
                {isMobile ? '⬇️' : '➡️'}
              </span>
            </div>
            
            {/* Card AGORA */}
            <div style={{
              flex: 1,
              minWidth: isMobile ? '100%' : '300px',
              maxWidth: '500px',
              background: 'rgba(20, 30, 20, 0.85)',
              borderRadius: '20px',
              padding: isMobile ? '25px 20px' : '35px 30px',
              border: '2px solid rgba(76, 175, 80, 0.3)',
              backdropFilter: 'blur(10px)',
              transform: 'translateY(0)',
              transition: 'all 0.3s ease',
              display: 'flex',
              flexDirection: 'column',
              cursor: 'pointer',
              WebkitBackdropFilter: 'blur(10px)'
            }}
            onMouseEnter={(e) => {
              if (!isMobile) {
                e.currentTarget.style.transform = 'translateY(-10px)';
                e.currentTarget.style.borderColor = '#4CAF50';
              }
            }}
            onMouseLeave={(e) => {
              if (!isMobile) {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.borderColor = 'rgba(76, 175, 80, 0.3)';
              }
            }}>
              
              <div style={{
                width: isMobile ? '50px' : '60px',
                height: isMobile ? '50px' : '60px',
                background: 'rgba(76, 175, 80, 0.1)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '20px',
                border: '2px solid rgba(76, 175, 80, 0.3)'
              }}>
                <span style={{ fontSize: isMobile ? '24px' : '28px', color: '#4CAF50' }}>2</span>
              </div>
              
              <h3 style={{
                color: '#4CAF50',
                fontSize: isMobile ? '22px' : '26px',
                margin: '0 0 15px 0',
                fontWeight: 700,
                lineHeight: 1.2
              }}>
                Evacuação
              </h3>
              
              <ul style={{
                flex: 1,
                listStyle: 'none',
                padding: 0,
                margin: 0,
                marginBottom: '20px'
              }}>
                <li style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  marginBottom: '15px',
                  color: '#e0e0e0',
                  fontSize: isMobile ? '13px' : '14px',
                  lineHeight: 1.5
                }}>
                  <span style={{ color: '#4CAF50', marginRight: '10px', flexShrink: 0 }}></span>
                  <strong>Se atente ao Alarme</strong>
                </li>
                <li style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  marginBottom: '15px',
                  color: '#e0e0e0',
                  fontSize: isMobile ? '13px' : '14px',
                  lineHeight: 1.5
                }}>
                  <span style={{ color: '#4CAF50', marginRight: '10px', flexShrink: 0 }}></span>
                  <strong>Olhe os Sinais</strong>
                </li>
                <li style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  marginBottom: '15px',
                  color: '#e0e0e0',
                  fontSize: isMobile ? '13px' : '14px',
                  lineHeight: 1.5
                }}>
                  <span style={{ color: '#4CAF50', marginRight: '10px', flexShrink: 0 }}></span>
                  <strong>Esteja acompanhado</strong>
                </li>
                <li style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  color: '#e0e0e0',
                  fontSize: isMobile ? '13px' : '14px',
                  lineHeight: 1.5
                }}>
                  <span style={{ color: '#4CAF50', marginRight: '10px', flexShrink: 0 }}></span>
                  <strong>Fácil para todos</strong>
                </li>
              </ul>
              
              <div style={{
                padding: '12px',
                background: 'rgba(76, 175, 80, 0.1)',
                borderRadius: '10px',
                textAlign: 'center',
                border: '1px solid rgba(76, 175, 80, 0.2)'
              }}>
                <span style={{ 
                  color: '#4CAF50', 
                  fontSize: isMobile ? '12px' : '13px',
                  fontWeight: 500
                }}>
                  Se movimente
                </span>
              </div>
            </div>
          </div>
          
          {/* Botão de Iniciar */}
          <button
            onClick={() => setIsStarted(true)}
            style={{
              padding: isMobile ? '16px 40px' : '18px 50px',
              fontSize: isMobile ? '16px' : '18px',
              fontWeight: 700,
              background: 'linear-gradient(135deg, #ff6b6b 0%, #4CAF50 100%)',
              color: 'white',
              border: 'none',
              borderRadius: '50px',
              cursor: 'pointer',
              transition: 'all 0.3s ease',
              boxShadow: '0 8px 25px rgba(255, 107, 107, 0.4)',
              position: 'relative',
              overflow: 'hidden',
              zIndex: 1,
              marginTop: isMobile ? '15px' : '25px',
              minWidth: '200px',
              maxWidth: '350px',
              width: 'auto'
            }}
            onMouseEnter={(e) => {
              if (!isMobile) {
                e.currentTarget.style.transform = 'scale(1.05)';
                e.currentTarget.style.boxShadow = '0 12px 35px rgba(255, 107, 107, 0.6)';
              }
            }}
            onMouseLeave={(e) => {
              if (!isMobile) {
                e.currentTarget.style.transform = 'scale(1)';
                e.currentTarget.style.boxShadow = '0 8px 25px rgba(255, 107, 107, 0.4)';
              }
            }}
            onTouchStart={(e) => {
              e.currentTarget.style.transform = 'scale(0.95)';
            }}
            onTouchEnd={(e) => {
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            <span style={{ position: 'relative', zIndex: 2 }}>
               INICIAR SIMULAÇÃO
            </span>
            <div style={{
              position: 'absolute',
              top: 0,
              left: '-100%',
              width: '100%',
              height: '100%',
              background: 'linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.2), transparent)',
              transition: 'left 0.6s',
              zIndex: 1
            }}
            onMouseEnter={(e) => {
              if (!isMobile) {
                e.currentTarget.style.left = '100%';
              }
            }}
            />
          </button>
          
          {/* Instruções */}
          <div style={{
            background: 'rgba(255, 255, 255, 0.05)',
            borderRadius: '15px',
            padding: isMobile ? '18px 15px' : '22px 25px',
            maxWidth: '700px',
            width: '100%',
            marginTop: isMobile ? '15px' : '25px',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            textAlign: 'center'
          }}>
            <p style={{
              margin: 0,
              color: '#aaa',
              fontSize: isMobile ? '13px' : 'clamp(14px, 1.4vw, 16px)',
              lineHeight: 1.6,
              padding: '0 5px',
              wordWrap: 'break-word',
              overflowWrap: 'break-word',
              hyphens: 'auto'
            }}>
              <span style={{ color: '#4CAF50', fontWeight: 600, whiteSpace: 'nowrap' }}>💡 DICA:</span>{' '}
              Não precisa mirar com precisão! A nova área de clique é ampla e a mira fica{' '}
              <span style={{color: '#4CAF50', fontWeight: 600, whiteSpace: 'nowrap'}}>VERDE</span> quando você está perto do alvo.
            </p>
          </div>
          
          {/* Rodapé */}
          <div style={{
            marginTop: isMobile ? '20px' : '30px',
            display: 'flex',
            gap: isMobile ? '15px' : '25px',
            flexWrap: 'wrap',
            justifyContent: 'center',
            opacity: 0.7,
            width: '100%',
            maxWidth: '600px'
          }}>
            <div style={{ 
              textAlign: 'center',
              flex: isMobile ? '1 1 100px' : 'none',
              minWidth: isMobile ? '100px' : 'auto'
            }}>
              <div style={{ 
                fontSize: isMobile ? '11px' : '12px', 
                color: '#666',
                marginBottom: '4px'
              }}>
                CONTROLES
              </div>
              <div style={{ 
                fontSize: isMobile ? '10px' : '11px', 
                color: '#888',
                lineHeight: 1.4
              }}>
                Botão direito + Clique
              </div>
            </div>
            
            <div style={{ 
              textAlign: 'center',
              flex: isMobile ? '1 1 100px' : 'none',
              minWidth: isMobile ? '100px' : 'auto'
            }}>
              <div style={{ 
                fontSize: isMobile ? '11px' : '12px', 
                color: '#666',
                marginBottom: '4px'
              }}>
                MOUSE
              </div>
              <div style={{ 
                fontSize: isMobile ? '10px' : '11px', 
                color: '#888',
                lineHeight: 1.4
              }}>
                Travado durante o jogo
              </div>
            </div>
            
            <div style={{ 
              textAlign: 'center',
              flex: isMobile ? '1 1 100px' : 'none',
              minWidth: isMobile ? '100px' : 'auto'
            }}>
              <div style={{ 
                fontSize: isMobile ? '11px' : '12px', 
                color: '#666',
                marginBottom: '4px'
              }}>
                EXPERIÊNCIA
              </div>
              <div style={{ 
                fontSize: isMobile ? '10px' : '11px', 
                color: '#888',
                lineHeight: 1.4
              }}>
                100% otimizada
              </div>
            </div>
          </div>
        </div>
        
        {/* Estilos globais */}
        <style>{`
          @keyframes pulse {
            0%, 100% { transform: scale(1); }
            50% { transform: scale(1.1); }
          }
          
          * {
            box-sizing: border-box;
          }
          
          body {
            margin: 0;
            padding: 0;
            overflow: hidden;
          }
          
          button {
            outline: none;
          }
        `}</style>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{
        width: '100vw',
        height: '100vh',
        position: 'fixed',
        top: 0,
        left: 0,
        overflow: 'hidden',
        margin: 0,
        padding: 0
      }}
    />
  );
}

