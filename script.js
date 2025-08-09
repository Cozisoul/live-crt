// --- Global Variables ---
let webcam;
let crtShader;
let loadingOverlay;
let uiElements;

// --- THE DEFINITIVE FIX: Shader code is embedded directly as strings ---

// VERTEX SHADER - Handles geometry and aspect ratio correction.
const vertShaderSrc = `
attribute vec3 aPosition;
attribute vec2 aTexCoord;

uniform float u_screenAspect;
uniform float u_textureAspect;

varying vec2 vTexCoord;

void main() {
  float scale = u_screenAspect / u_textureAspect;
  float offsetX = (1.0 - scale) / 2.0;

  vTexCoord = vec2(aTexCoord.x * scale + offsetX, 1.0 - aTexCoord.y);

  vec4 positionVec4 = vec4(aPosition, 1.0);
  positionVec4.xy = positionVec4.xy * 2.0 - 1.0;
  gl_Position = positionVec4;
}
`;

// FRAGMENT SHADER - Handles all visual effects.
const fragShaderSrc = `
#ifdef GL_ES
precision mediump float;
#endif

varying vec2 vTexCoord;
uniform sampler2D u_tex0;
uniform float u_time;

float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
}

void main() {
    float distortion_s = 0.02;
    float glow_s = 0.2;
    float static_s = 0.15;
    float scanline_s = 0.1;
    float fine_noise_s = 0.05;

    if (vTexCoord.x < 0.0 || vTexCoord.x > 1.0 || vTexCoord.y < 0.0 || vTexCoord.y > 1.0) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }

    float horiz_wobble = sin(vTexCoord.y * 10.0 + u_time * 1.5) * distortion_s;
    vec2 distorted_uv = vTexCoord + vec2(horiz_wobble, 0.0);

    vec3 source_color = texture2D(u_tex0, distorted_uv).rgb;
    float luminance = dot(source_color, vec3(0.299, 0.587, 0.114));
    vec3 color = vec3(luminance);
    
    color = pow(color, vec3(1.4));

    float scanline = sin(vTexCoord.y * 480.0 * 1.5) * scanline_s;
    color -= scanline;

    float tracking_pos = fract(u_time * 0.1);
    float tracking_bar = smoothstep(0.4, 0.0, abs(vTexCoord.y - tracking_pos) * 5.0);
    color -= tracking_bar * static_s * random(vTexCoord + u_time);

    color += (random(vTexCoord) - 0.5) * fine_noise_s;

    float glow = pow(luminance, 4.0) * glow_s;
    color += glow;

    gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
`;


// --- The `preload()` function is not needed and has been removed ---

function setup() {
  const canvas = createCanvas(640, 480, WEBGL);
  canvas.parent('canvas-container');
  noStroke();

  loadingOverlay = select('#loading-overlay');

  // THE FIX: Compile the shader directly from the strings in memory.
  // This bypasses all file loading and its associated conflicts.
  crtShader = createShader(vertShaderSrc, fragShaderSrc);

  // Now it is safe to initialize the webcam.
  webcam = createCapture(VIDEO);
  webcam.size(854, 480);
  webcam.hide();

  // Initialize UI Elements
  uiElements = {
    infoButton: select('#info-toggle'),
    saveButton: select('#save-button'),
    overlay: select('#project-statement-overlay')
  };
  
  // Attach event listeners
  if (uiElements.infoButton) uiElements.infoButton.mousePressed(toggleInfo);
  if (uiElements.saveButton) uiElements.saveButton.mousePressed(saveArtFrame);
  if (uiElements.overlay) uiElements.overlay.mousePressed(toggleInfo);
}

function draw() {
  if (!webcam || !webcam.loadedmetadata) {
    return; // Wait until webcam is ready
  }
  
  // Hide loading overlay on the first successful frame
  if (loadingOverlay) {
    loadingOverlay.addClass('hidden');
    loadingOverlay = null;
  }
  
  shader(crtShader);
  
  crtShader.setUniform('u_tex0', webcam);
  crtShader.setUniform('u_time', millis() / 1000.0);
  crtShader.setUniform('u_screenAspect', width / height);
  crtShader.setUniform('u_textureAspect', webcam.width / webcam.height);

  rect(-width / 2, -height / 2, width, height);
}

// --- UI Interactivity Functions ---
function toggleInfo() {
  if (uiElements.overlay) uiElements.overlay.toggleClass('visible');
}

function saveArtFrame() {
  saveCanvas('analog-signal-tmm', 'png');
}