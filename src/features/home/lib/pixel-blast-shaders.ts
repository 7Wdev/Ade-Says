/** Shared WebGL program setup and the two pixel-background passes. */
const vertexShader = `
attribute vec2 aPosition;

void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const precision = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

// A field texel holds one noise/ripple value for an entire 8 × 8 group of squares.
export const fieldShader = `
${precision}
uniform vec2 uResolution;
uniform vec2 uFieldOrigin;
uniform float uCellSize;
uniform float uTime;
uniform vec2 uClickPos[10];
uniform float uClickTimes[10];

float hash11(float n) {
  return fract(sin(n) * 43758.5453123);
}

float valueNoise(vec3 p) {
  vec3 ip = floor(p);
  vec3 fp = fract(p);
  vec3 w = fp * fp * (3.0 - 2.0 * fp);

  float n000 = hash11(dot(ip + vec3(0.0, 0.0, 0.0), vec3(1.0, 57.0, 113.0)));
  float n100 = hash11(dot(ip + vec3(1.0, 0.0, 0.0), vec3(1.0, 57.0, 113.0)));
  float n010 = hash11(dot(ip + vec3(0.0, 1.0, 0.0), vec3(1.0, 57.0, 113.0)));
  float n110 = hash11(dot(ip + vec3(1.0, 1.0, 0.0), vec3(1.0, 57.0, 113.0)));
  float n001 = hash11(dot(ip + vec3(0.0, 0.0, 1.0), vec3(1.0, 57.0, 113.0)));
  float n101 = hash11(dot(ip + vec3(1.0, 0.0, 1.0), vec3(1.0, 57.0, 113.0)));
  float n011 = hash11(dot(ip + vec3(0.0, 1.0, 1.0), vec3(1.0, 57.0, 113.0)));
  float n111 = hash11(dot(ip + vec3(1.0, 1.0, 1.0), vec3(1.0, 57.0, 113.0)));

  float x00 = mix(n000, n100, w.x);
  float x10 = mix(n010, n110, w.x);
  float x01 = mix(n001, n101, w.x);
  float x11 = mix(n011, n111, w.x);
  float y0 = mix(x00, x10, w.y);
  float y1 = mix(x01, x11, w.y);

  return mix(y0, y1, w.z) * 2.0 - 1.0;
}

float fbm(vec2 uv, float t) {
  vec3 p = vec3(uv * 2.0, t);
  float amp = 0.7;
  float sum = 0.0;

  for (int i = 0; i < 3; ++i) {
    sum += amp * valueNoise(p);
    p *= 1.55;
    amp *= 0.58;
  }

  return sum * 0.5 + 0.5;
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy) + uFieldOrigin;
  vec2 uv = cell * uCellSize / uResolution * vec2(uResolution.x / uResolution.y, 1.0);
  float feed = fbm(uv, uTime * 0.045) * 0.58 - 0.26;

  for (int i = 0; i < 10; ++i) {
    vec2 pos = uClickPos[i];
    if (pos.x >= 0.0) {
      vec2 clickUv = ((pos - uResolution * 0.5 - uCellSize * 0.5) / uResolution) * vec2(uResolution.x / uResolution.y, 1.0);
      float t = max(uTime - uClickTimes[i], 0.0);
      float r = distance(uv, clickUv);
      // GLSL pow is undefined for a negative base, even with an exponent of 2.
      float distanceToRing = (r - 0.4 * t) / 0.12;
      float ring = exp(-distanceToRing * distanceToRing);
      float atten = exp(-1.05 * t) * exp(-9.0 * r);
      feed = max(feed, ring * atten * 1.5);
    }
  }

  // Store fractional precision in two channels without needing a float render target.
  float value = clamp((feed + 1.0) / 3.0, 0.0, 1.0) * 255.0;
  gl_FragColor = vec4(floor(value) / 255.0, fract(value), 0.0, 1.0);
}
`;

export const compositeShader = `
${precision}
uniform sampler2D uField;
uniform vec2 uResolution;
uniform vec2 uFieldOrigin;
uniform vec2 uFieldResolution;
uniform float uPixelSize;

float bayer2(vec2 a) {
  // Only the parity of each axis matters after fract. Keep intermediates small on mediump GPUs.
  a = mod(floor(a), 2.0);
  return fract(a.x / 2.0 + a.y * a.y * 0.75);
}

float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}

float bayer8(vec2 a) {
  return bayer4(0.5 * a) * 0.25 + bayer2(a);
}

void main() {
  vec2 centered = gl_FragCoord.xy - uResolution * 0.5;
  vec2 cell = floor(centered / (8.0 * uPixelSize)) - uFieldOrigin;
  vec2 field = texture2D(uField, (cell + 0.5) / uFieldResolution).rg;
  float feed = 3.0 * (field.r + field.g / 255.0) - 1.0;
  if (!(feed + bayer8(gl_FragCoord.xy / uPixelSize) >= 1.0)) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec2 pixelId = floor(centered / uPixelSize);
  float jitter = fract(sin(dot(pixelId, vec2(127.1, 311.7))) * 43758.5453123);
  float index = floor(jitter * 4.0);
  vec3 pixelColor = vec3(66.0, 133.0, 244.0);
  if (index >= 3.0) {
    pixelColor = vec3(52.0, 168.0, 83.0);
  } else if (index >= 2.0) {
    pixelColor = vec3(251.0, 188.0, 5.0);
  } else if (index >= 1.0) {
    pixelColor = vec3(234.0, 67.0, 53.0);
  }

  vec2 norm = gl_FragCoord.xy / uResolution;
  float edge = min(min(norm.x, norm.y), min(1.0 - norm.x, 1.0 - norm.y));
  float alpha = smoothstep(0.0, 0.25, edge);
  gl_FragColor = vec4(pixelColor * (alpha / 255.0), alpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);

  if (!shader) return null;

  gl.shaderSource(shader, source);
  gl.compileShader(shader);

  return shader;
}

export async function createProgram(gl: WebGLRenderingContext, fragmentShader: string) {
  const parallelCompile = gl.getExtension('KHR_parallel_shader_compile');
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

  // Poll completion before querying link status, which can block on driver compilation.
  if (parallelCompile) {
    while (!gl.isContextLost() && !gl.getProgramParameter(program, parallelCompile.COMPLETION_STATUS_KHR)) {
      await new Promise<number>((resolve) => requestAnimationFrame(resolve));
    }
  }

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  return program;
}
