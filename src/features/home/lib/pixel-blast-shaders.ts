/** WebGL program setup and the shader that turns the calculated field into colored squares. */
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
  // A field texel holds one noise/ripple value for an entire 8 × 8 group of squares.
  vec2 field = texture2D(uField, (cell + 0.5) / uFieldResolution).rg;
  float feed = 3.0 * (field.r + field.g / 255.0) - 1.0;
  if (!(feed + bayer8(gl_FragCoord.xy / uPixelSize) >= 1.0)) {
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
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
  gl_FragColor = vec4(pixelColor * (alpha / 255.0), 1.0);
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
