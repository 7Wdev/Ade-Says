/** The cloth moves slowly. A 90 or 120 Hz phone gains nothing from drawing it more than 60 times a second. */
const MIN_FRAME_MS = 1000 / 75;

export type SilkOptions = {
  color: string;
  noiseIntensity: number;
  rotation: number;
  scale: number;
  speed: number;
};

export type SilkSize = { width: number; height: number };

// Sample the visible region of the original texture without allocating its full canvas.
const SILK_CROP = {
  left: 339,
  bottom: 336,
  width: 282,
  height: 281,
  textureWidth: 960,
  textureHeight: 955,
};

const vertexShader = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const fragmentShader = `
precision mediump float;

varying vec2 vUv;

uniform float uTime;
uniform vec3  uColor;
uniform float uSpeed;
uniform float uScale;
uniform float uRotation;
uniform float uNoiseIntensity;
uniform vec2 uResolution;

const vec2 cropSize = vec2(${SILK_CROP.width}.0, ${SILK_CROP.height}.0);
const vec2 cropOffset = vec2(${SILK_CROP.left}.0, ${SILK_CROP.bottom}.0);
const vec2 textureSize = vec2(${SILK_CROP.textureWidth}.0, ${SILK_CROP.textureHeight}.0);

const float e = 2.71828182845904523536;

float noise(vec2 texCoord) {
  float G = e;
  vec2  r = (G * sin(G * texCoord));
  return fract(r.x * r.y * (1.0 + texCoord.x));
}

vec2 rotateUvs(vec2 uv, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  mat2  rot = mat2(c, -s, s, c);
  return rot * uv;
}

void main() {
  vec2 textureUv = (cropOffset + vUv * cropSize) / textureSize;
  vec2 texturePixel = floor(gl_FragCoord.xy + uResolution * cropOffset / cropSize) + 0.5;
  float rnd     = noise(texturePixel);
  vec2  uv      = rotateUvs(textureUv * uScale, uRotation);
  vec2  tex     = uv * uScale;
  float tOffset = uSpeed * uTime;

  tex.y += 0.03 * sin(8.0 * tex.x - tOffset);

  float pattern = 0.6 +
                  0.4 * sin(5.0 * (tex.x + tex.y +
                                   cos(3.0 * tex.x + 5.0 * tex.y) +
                                   0.02 * tOffset) +
                           sin(20.0 * (tex.x + tex.y - 0.1 * tOffset)));

  vec4 col = vec4(uColor, 1.0) * vec4(pattern) - rnd / 15.0 * uNoiseIntensity;
  col.a = 1.0;
  gl_FragColor = col;
}
`;

const quadVertices = new Float32Array([
  -1, -1,
  1, -1,
  -1, 1,
  -1, 1,
  1, -1,
  1, 1,
]);

const hexToNormalizedRGB = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '').trim();
  const normalized = clean.length === 3
    ? clean.split('').map((part) => part + part).join('')
    : clean.padEnd(6, '0').slice(0, 6);

  const r = parseInt(normalized.slice(0, 2), 16) / 255;
  const g = parseInt(normalized.slice(2, 4), 16) / 255;
  const b = parseInt(normalized.slice(4, 6), 16) / 255;

  return [r, g, b];
};

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);

  if (!shader) {
    return null;
  }

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }

  return shader;
}

function createProgram(gl: WebGLRenderingContext) {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexShader);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShader);

  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }

  const program = gl.createProgram();

  if (!program) {
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  return program;
}

/** Draws the silk and owns its animation time on the main thread or in the worker. */
export function createSilkRenderer(canvas: HTMLCanvasElement | OffscreenCanvas, options: SilkOptions) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    powerPreference: 'high-performance',
  }) as WebGLRenderingContext | null;
  if (!gl) return;

  const program = createProgram(gl);
  if (!program) return;

  const vertexBuffer = gl.createBuffer();
  if (!vertexBuffer) {
    gl.deleteProgram(program);
    return;
  }

  const positionLocation = gl.getAttribLocation(program, 'aPosition');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uResolution = gl.getUniformLocation(program, 'uResolution');

  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, quadVertices, gl.STATIC_DRAW);
  gl.useProgram(program);
  gl.enableVertexAttribArray(positionLocation);
  gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
  gl.uniform3f(gl.getUniformLocation(program, 'uColor'), ...hexToNormalizedRGB(options.color));
  gl.uniform1f(gl.getUniformLocation(program, 'uSpeed'), options.speed);
  gl.uniform1f(gl.getUniformLocation(program, 'uScale'), options.scale);
  gl.uniform1f(gl.getUniformLocation(program, 'uRotation'), (options.rotation * Math.PI) / 180);
  gl.uniform1f(gl.getUniformLocation(program, 'uNoiseIntensity'), options.noiseIntensity);

  let initialized = false;
  let animationFrame = 0;
  let elapsed = 0;
  let lastTime = 0;
  let running = false;

  const render = (time: number) => {
    if (!running) return;
    animationFrame = requestAnimationFrame(render);
    if (time - lastTime < MIN_FRAME_MS) return;

    elapsed += 0.1 * ((time - lastTime) / 1000);
    lastTime = time;
    gl.uniform1f(uTime, elapsed);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  const setRunning = (nextRunning: boolean) => {
    if (running === nextRunning) return;

    running = nextRunning;
    if (running) {
      lastTime = performance.now();
      animationFrame = requestAnimationFrame(render);
    } else {
      cancelAnimationFrame(animationFrame);
    }
  };

  return {
    setRunning,
    resize({ width, height }: SilkSize) {
      // Mobile toolbar changes can fire window resize without resizing the portrait.
      // The first draw still needs its uniforms even if the default buffer already fits.
      if (initialized && canvas.width === width && canvas.height === height) return;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uResolution, width, height);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      initialized = true;
    },
    dispose() {
      setRunning(false);
      gl.deleteBuffer(vertexBuffer);
      gl.deleteProgram(program);
    },
  };
}
