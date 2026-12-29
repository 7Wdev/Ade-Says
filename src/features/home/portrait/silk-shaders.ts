/** The part of the full cloth that shows behind the portrait. */
const CROP = {
  left: 339,
  bottom: 336,
  width: 282,
  height: 281,
  textureWidth: 960,
  textureHeight: 955,
};

export const vertexShader = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const fragmentShader = `
precision mediump float;

varying vec2 vUv;

uniform float uTime;
uniform vec3  uColor;
uniform float uSpeed;
uniform float uScale;
uniform float uRotation;
uniform float uNoiseIntensity;
uniform vec2 uResolution;

const vec2 cropSize = vec2(${CROP.width}.0, ${CROP.height}.0);
const vec2 cropOffset = vec2(${CROP.left}.0, ${CROP.bottom}.0);
const vec2 textureSize = vec2(${CROP.textureWidth}.0, ${CROP.textureHeight}.0);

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
