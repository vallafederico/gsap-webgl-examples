// Import Three.js for 3D graphics and WebGL rendering
import * as THREE from "three";
// Import GSAP for smooth animations and timeline control
import gsap from "gsap";
// Import ScrollTrigger plugin for scroll-based animations
import { ScrollTrigger } from "gsap/ScrollTrigger";
// Import Draggable plugin for drag interactions
import { Draggable } from "gsap/Draggable";

// Register the GSAP plugins
gsap.registerPlugin(ScrollTrigger, Draggable);

// Vertex shader: runs once per vertex, handles vertex positioning with bending
const vertexShader = `
  uniform vec2 u_dragDirection;  // Direction of drag (normalized)
  uniform float u_dragStrength;  // Strength of drag effect
  varying vec2 v_uv;             // Pass UV coordinates to fragment shader

  void main() {
    vec3 pos = position;         // Get vertex position
    
    // Calculate bending based on drag direction and position - center to sides
    float bendAmount = u_dragStrength * 0.3; // More subtle bending
    
    // Calculate distance from center to create center-to-sides effect
    float distanceFromCenter = sqrt(pos.x * pos.x + pos.y * pos.y);
    
    // Create sine wave that starts at center and ripples outward
    float wave = sin(distanceFromCenter * 6.0) * bendAmount;
    
    // Apply bending in the direction of drag (center first, sides follow)
    pos.x += u_dragDirection.x * wave * 1.5;
    pos.y += u_dragDirection.y * wave * 1.5;
    pos.z += abs(wave) * 0.4; // Z displacement for depth
    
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
// Variables for drag functionality
let isDragging = false;
let dragStartPosition = { x: 0, y: 0 };
let planePosition = { x: 0, y: 0 };
let dragInstance = null;
let dragVelocity = { x: 0, y: 0 };
let lastDragPosition = { x: 0, y: 0 };

// Tweening targets for smooth interpolation
let targetPlanePosition = { x: 0, y: 0 };
let targetDragDirection = { x: 0, y: 0 };
let targetDragStrength = 0;
let targetPlaneScale = 1.0; // Target scale for plane (1.0 = normal size)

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

  // Create a plane geometry with more subdivisions for smooth bending (1x1 units, 32x32 segments)
  const geometry = new THREE.PlaneGeometry(1, 1, 64, 64);

  // Create custom shader material with our vertex and fragment shaders
  const material = new THREE.ShaderMaterial({
    vertexShader: vertexShader, // Custom vertex shader
    fragmentShader: fragmentShader, // Custom fragment shader
    uniforms: {
      u_dragDirection: { value: new THREE.Vector2(0, 0) }, // Drag direction
      u_dragStrength: { value: 0.0 }, // Drag strength
    },
    side: THREE.DoubleSide, // Render both sides of faces
  });

  // Create mesh by combining geometry and material
  plane = new THREE.Mesh(geometry, material);
  // Add plane to the scene
  scene.add(plane);

  // Initialize drag functionality
  initDraggable();

  // Start the animation loop
  animate();
}

/**
 * Initialize GSAP Draggable functionality
 * Sets up drag interactions on the canvas element
 */
function initDraggable() {
  // Create a Draggable instance for the canvas
  dragInstance = Draggable.create(canvas, {
    type: "x,y", // Allow dragging in both x and y directions
    onDrag: onDrag, // Call onDrag function during drag
    onDragStart: onDragStart, // Call onDragStart when drag begins
    onDragEnd: onDragEnd, // Call onDragEnd when drag ends
    cursor: "grab", // Set cursor style
    trigger: canvas, // Use canvas as trigger
    allowNativeTouchScrolling: false, // Prevent scrolling on touch devices
    inertia: {
      resistance: 300, // Natural resistance for realistic momentum
      velocityScale: 0.8, // Scale velocity for more controlled momentum
      minDuration: 0.3, // Minimum momentum duration
      maxDuration: 2, // Maximum momentum duration
    },
    // No bounds - allow unlimited movement
  })[0];
}

/**
 * Handle drag start event
 * @param {Object} event - The drag event object
 */
function onDragStart(event) {
  isDragging = true;
  // Store the starting position for relative movement calculation
  dragStartPosition.x = dragInstance.x;
  dragStartPosition.y = dragInstance.y;
  // Initialize last drag position
  lastDragPosition.x = dragInstance.x;
  lastDragPosition.y = dragInstance.y;

  // Scale up the plane slightly when clicked
  targetPlaneScale = 1.1;
}

/**
 * Handle drag event - make plane follow mouse directly with bending effect
 * @param {Object} event - The drag event object
 */
function onDrag(event) {
  if (!isDragging) return;

  // Calculate the delta movement from start position
  const deltaX = (dragInstance.x - dragStartPosition.x) / window.innerWidth;
  const deltaY = -(dragInstance.y - dragStartPosition.y) / window.innerHeight; // Invert Y for 3D space

  // Calculate drag velocity (direction and speed)
  const currentDragX = dragInstance.x;
  const currentDragY = dragInstance.y;

  dragVelocity.x = currentDragX - lastDragPosition.x;
  dragVelocity.y = -(currentDragY - lastDragPosition.y); // Invert Y

  // Normalize drag direction
  const dragLength = Math.sqrt(
    dragVelocity.x * dragVelocity.x + dragVelocity.y * dragVelocity.y
  );
  const normalizedDragX = dragLength > 0 ? dragVelocity.x / dragLength : 0;
  const normalizedDragY = dragLength > 0 ? dragVelocity.y / dragLength : 0;

  // Calculate drag strength based on velocity - more dramatic but smooth
  const dragStrength = Math.min(dragLength * 0.04, 1.5); // More dramatic effect

  // Set targets for tweening (no direct updates)
  targetPlanePosition.x = deltaX * 1.0; // 1:1 ratio with mouse movement
  targetPlanePosition.y = deltaY * 1.0;

  targetDragDirection.x = normalizedDragX;
  targetDragDirection.y = normalizedDragY;
  targetDragStrength = dragStrength;

  // Update last drag position for next frame
  lastDragPosition.x = currentDragX;
  lastDragPosition.y = currentDragY;
}

/**
 * Handle drag end event - let momentum carry the object naturally
 * @param {Object} event - The drag event object
 */
function onDragEnd(event) {
  isDragging = false;

  // Reset targets for smooth return to neutral
  targetPlanePosition.x = 0;
  targetPlanePosition.y = 0;
  targetDragDirection.x = 0;
  targetDragDirection.y = 0;
  targetDragStrength = 0;

  // Scale back to normal size when released
  targetPlaneScale = 1.0;
}

/**
 * Main animation loop that runs continuously
 * Renders the scene with the UV-colored plane and handles smooth tweening
 */
function animate() {
  // Schedule the next frame of animation (typically 60fps)
  requestAnimationFrame(animate);

  // Smooth tweening for plane position with custom easing
  planePosition.x = gsap.utils.interpolate(
    planePosition.x,
    targetPlanePosition.x,
    0.08
  );
  planePosition.y = gsap.utils.interpolate(
    planePosition.y,
    targetPlanePosition.y,
    0.08
  );

  // Apply position to plane
  plane.position.x = planePosition.x;
  plane.position.y = planePosition.y;

  // Smooth tweening for distortion effects with different easing
  const currentDirection = plane.material.uniforms.u_dragDirection.value;
  const currentStrength = plane.material.uniforms.u_dragStrength.value;

  // Direction changes very slowly for smooth transitions
  const newDirectionX = gsap.utils.interpolate(
    currentDirection.x,
    targetDragDirection.x,
    0.03
  );
  const newDirectionY = gsap.utils.interpolate(
    currentDirection.y,
    targetDragDirection.y,
    0.03
  );

  // Strength changes with different rates for growth vs decay
  const strengthRate = targetDragStrength > currentStrength ? 0.12 : 0.05; // Fast growth, slow decay
  const newStrength = gsap.utils.interpolate(
    currentStrength,
    targetDragStrength,
    strengthRate
  );

  // Update shader uniforms with smoothly interpolated values
  plane.material.uniforms.u_dragDirection.value.set(
    newDirectionX,
    newDirectionY
  );
  plane.material.uniforms.u_dragStrength.value = newStrength;

  // Smooth scaling interpolation
  const currentScale = plane.scale.x; // Assuming uniform scaling
  const newScale = gsap.utils.interpolate(currentScale, targetPlaneScale, 0.15);
  plane.scale.setScalar(newScale);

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
