// Import Three.js for 3D graphics and WebGL rendering
import * as THREE from "three";
// Import GSAP for smooth animations and timeline control
import gsap from "gsap";
// Import ScrollTrigger plugin for scroll-based animations
import { ScrollTrigger } from "gsap/ScrollTrigger";

// Register the ScrollTrigger plugin with GSAP
gsap.registerPlugin(ScrollTrigger);

// Vertex shader: runs once per vertex, handles vertex positioning
const vertexShader = `
  varying vec2 v_uv;           // Pass UV coordinates to fragment shader

  void main() {
    vec3 pos = position;       // Get vertex position
    // Transform vertex to clip space using MVP matrix
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    v_uv = uv;                 // Pass UV coordinates to fragment shader
  }
`;

// Fragment shader: simple UV-based coloring
const fragmentShader = `
  varying vec2 v_uv;                 // UV coordinates from vertex shader

  void main() {
    // Simple UV-based coloring
    // Red channel: UV.x (0 to 1)
    // Green channel: UV.y (0 to 1)  
    // Blue channel: mix of both UVs
    vec3 color = vec3(
      v_uv.x,                    // Red: horizontal UV
      v_uv.y,                    // Green: vertical UV
      (v_uv.x + v_uv.y) * 0.5    // Blue: average of both UVs
    );
    gl_FragColor = vec4(color, 1.);     // Output final color with full alpha
  }
`;

// Global variables for Three.js scene components
let scene, camera, renderer, plane;

/**
 * Initialize the Three.js scene, camera, renderer, and 3D objects
 * This function sets up the entire WebGL environment
 */
function init() {
  // Get the canvas element from the HTML where WebGL will render
  const canvas = document.getElementById("canvas");

  // Create a new Three.js scene to hold all 3D objects
  scene = new THREE.Scene();

  // Create a perspective camera with 75° field of view
  // Aspect ratio matches window dimensions, near/far clipping planes
  camera = new THREE.PerspectiveCamera(
    75, // Field of view in degrees
    window.innerWidth / window.innerHeight, // Aspect ratio
    0.1, // Near clipping plane
    1000 // Far clipping plane
  );
  // Position camera 2 units back on Z-axis to view the plane
  camera.position.z = 2;

  // Create WebGL renderer with antialiasing for smooth edges
  renderer = new THREE.WebGLRenderer({
    canvas, // Use the canvas element from HTML
    antialias: true, // Enable antialiasing for better visual quality
    alpha: true, // Enable transparency for transparent background
  });
  // Set renderer size to match window dimensions
  renderer.setSize(window.innerWidth, window.innerHeight);
  // Use device pixel ratio for crisp rendering on high-DPI displays
  renderer.setPixelRatio(window.devicePixelRatio);

  // Create a smaller plane geometry (1x1 units)
  const geometry = new THREE.PlaneGeometry(1, 1);

  // Create custom shader material with our vertex and fragment shaders
  const material = new THREE.ShaderMaterial({
    vertexShader: vertexShader, // Custom vertex shader
    fragmentShader: fragmentShader, // Custom fragment shader
    uniforms: {
      // No uniforms needed for simple UV shader
    },
    side: THREE.DoubleSide, // Render both sides of faces
  });

  // Create mesh by combining geometry and material
  plane = new THREE.Mesh(geometry, material);
  // Add plane to the scene
  scene.add(plane);

  // Start the animation loop
  animate();
}

/**
 * Main animation loop that runs continuously
 * Renders the scene with the UV-colored plane
 */
function animate() {
  // Schedule the next frame of animation (typically 60fps)
  requestAnimationFrame(animate);

  // Render the scene from the camera's perspective
  renderer.render(scene, camera);
}

/**
 * Handle window resize events to maintain proper aspect ratio
 * Updates camera and renderer when window dimensions change
 */
function onWindowResize() {
  // Update camera aspect ratio to match new window dimensions
  camera.aspect = window.innerWidth / window.innerHeight;
  // Recalculate camera's projection matrix with new aspect ratio
  camera.updateProjectionMatrix();
  // Update renderer size to match new window dimensions
  renderer.setSize(window.innerWidth, window.innerHeight);
}

// Event listeners
// Listen for window resize events and update camera/renderer accordingly
window.addEventListener("resize", onWindowResize);

// Initialize the application when the script loads
init();
