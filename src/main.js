import { useEffect } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export default function App() {
  useEffect(() => {
    // Cena
    const scene = new THREE.Scene();

    // Câmera
    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    camera.position.set(2, 2, 3);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    // Luz suave
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 1.5);
    scene.add(hemiLight);

    // Luz direta
    const dirLight = new THREE.DirectionalLight(0xffffff, 2);
    dirLight.position.set(5, 10, 5);
    scene.add(dirLight);

    // Controles
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = false;


    let personagem = null;

    let cameraTarget = new THREE.Vector3();
const cameraOffset = new THREE.Vector3(0, 1.5, 3); // altura + distância atrás


    // ============================
    // 🔥 MOVIMENTO DO PERSONAGEM
    // ============================
    const keys = {};

    window.addEventListener("keydown", (e) => {
      keys[e.key.toLowerCase()] = true;
    });
    window.addEventListener("keyup", (e) => {
      keys[e.key.toLowerCase()] = false;
    });

  function moverPersonagem() {
  if (!personagem) return;

  const speed = 0.05;

  // Frente
  if (keys["w"]) {
    personagem.position.z -= speed;
  }

  // Trás
  if (keys["s"]) {
    personagem.position.z += speed;
  }

  // Esquerda
  if (keys["a"]) {
    personagem.position.x -= speed;
  }

  // Direita
  if (keys["d"]) {
    personagem.position.x += speed;
  }
}


    // ============================
    // Carregar PERSONAGEM
    // ============================
    const loader = new GLTFLoader();
    loader.load(
      
      "/model.gltf",
      (gltf) => {
        console.log(gltf);
        personagem = gltf.scene;
        

        personagem.scale.set(0.4, 0.4, 0.4);
        personagem.position.set(0, 0, 0);

        scene.add(personagem);
        console.log("Modelo carregado!");
        console.log(gltf);

      },
      undefined,
      (err) => console.error("Erro ao carregar modelo:", err)
    );

    // ============================
    // Carregar CENÁRIO
    // ============================
    const loader2 = new GLTFLoader();
    loader2.load(
      "/scene.gltf",
      (gltf) => {
        const cenario = gltf.scene;
        cenario.scale.set(4, 4, 4);
        cenario.position.set(1, -0.35, -7);

        scene.add(cenario);
        console.log("Cenário carregado!");
      },
      undefined,
      (err) => console.error("Erro carregando cenário:", err)
    );

    // Resize
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);
function atualizarCameraSeguindo() {
  // Posição desejada da câmera (atrás do personagem)
  const posDesejada = new THREE.Vector3();
  posDesejada.copy(personagem.position).add(cameraOffset);

  // Suavizar movimento da câmera
  camera.position.lerp(posDesejada, 0.1);

  // Deixa a câmera olhando para o personagem
  cameraTarget.copy(personagem.position);
  camera.lookAt(cameraTarget);
}

function atualizarCamera() {
  if (!personagem) return;

  const offset = new THREE.Vector3(0, 1.5, 3);

  const pos = personagem.position.clone().add(offset);

  camera.position.lerp(pos, 0.1);

  camera.lookAt(personagem.position);
}


    // Loop
  function animate() {
  requestAnimationFrame(animate);
  moverPersonagem();
  atualizarCamera();   // adiciona aqui
  renderer.render(scene, camera);
}


    animate();

    console.log(gltf);

    // Cleanup
    return () => {
      window.removeEventListener("resize", onResize);
      document.body.removeChild(renderer.domElement);
    };
  }, []);

  return null;
}
