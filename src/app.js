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
  uniform float u_time;        // Time uniform for animation
  varying vec2 v_uv;           // Pass UV coordinates to fragment shader

  void main() {
    vec3 pos = position;       // Get vertex position
    // Transform vertex to clip space using MVP matrix
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    v_uv = uv;                 // Pass UV coordinates to fragment shader
  }
`;

// Fragment shader: runs once per pixel, handles color calculation
const fragmentShader = `
  uniform float u_time;              // Time uniform for animation
  uniform float u_scrollProgress;    // Scroll progress (0.0 to 1.0)
  varying vec2 v_uv;                 // UV coordinates from vertex shader

  void main() {
    // Create a dynamic color that changes based on scroll progress
    // Red channel: UV.x + scroll influence
    // Green channel: UV.y + scroll influence  
    // Blue channel: pure scroll progress
    vec3 color = vec3(
      v_uv.x + u_scrollProgress * 0.5,  // Red: horizontal UV + scroll
      v_uv.y + u_scrollProgress * 0.3,  // Green: vertical UV + scroll
      u_scrollProgress                   // Blue: pure scroll progress
    );
    gl_FragColor = vec4(color, 1.);     // Output final color with full alpha
  }
`;

// Global variables for Three.js scene components
let scene, camera, renderer, cube;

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
  // Position camera 5 units back on Z-axis to view the cube
  camera.position.z = 5;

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

  // Create a 3x3x3 cube geometry
  const geometry = new THREE.BoxGeometry(3, 3, 3);

  // Create custom shader material with our vertex and fragment shaders
  const material = new THREE.ShaderMaterial({
    vertexShader: vertexShader, // Custom vertex shader
    fragmentShader: fragmentShader, // Custom fragment shader
    uniforms: {
      u_time: { value: 0.0 }, // Time uniform for animation
      u_scrollProgress: { value: 0.0 }, // Scroll progress uniform
    },
    side: THREE.DoubleSide, // Render both sides of faces
  });

  // Create mesh by combining geometry and material
  cube = new THREE.Mesh(geometry, material);
  // Add cube to the scene
  scene.add(cube);

  // Initialize scroll-based animation system
  initScrollTrigger();

  // Start the animation loop
  animate();
}

/**
 * Initialize GSAP ScrollTrigger to create scroll-based animations
 * This connects the scroll position to the shader uniforms and cube rotation
 */
function initScrollTrigger() {
  // Create a ScrollTrigger instance that tracks the canvas element
  ScrollTrigger.create({
    trigger: canvas, // Element to track for scroll position
    start: "top center", // Animation starts when top of canvas hits center of viewport
    end: "bottom center", // Animation ends when bottom of canvas hits center of viewport
    scrub: 2, // Smoothly scrub through animation based on scroll position
    onUpdate: (self) => {
      // Update the scroll progress uniform in the shader
      // self.progress is a value between 0 and 1 representing scroll progress
      cube.material.uniforms.u_scrollProgress.value = self.progress;

      // Rotate cube based on scroll progress
      // Full rotation (2π radians) as user scrolls through the trigger
      cube.rotation.x = self.progress * Math.PI * 0.5; // Rotate around X-axis
      cube.rotation.y = self.progress * Math.PI * 0.5; // Rotate around Y-axis
    },
  });
}

/**
 * Main animation loop that runs continuously
 * Updates shader uniforms and renders the scene
 * Note: Cube rotation is now handled by ScrollTrigger, not here
 */
function animate() {
  // Schedule the next frame of animation (typically 60fps)
  requestAnimationFrame(animate);

  // Calculate time in seconds for shader animation
  // performance.now() returns milliseconds, so divide by 1000
  const time = performance.now() * 0.001;
  // Update the time uniform in the shader for time-based effects
  cube.material.uniforms.u_time.value = time;

  // Note: Cube rotation is now controlled by ScrollTrigger in initScrollTrigger()
  // The cube will rotate based on scroll position instead of constant rotation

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
