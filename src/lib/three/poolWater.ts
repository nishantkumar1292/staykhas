import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

export function createPoolWater(renderer: T.WebGLRenderer, mahe = false) {
  const mesh = new Reflector(new T.PlaneGeometry(410, 410), {
    textureWidth: 1024,
    textureHeight: 640,
    multisample: renderer.domElement.clientWidth < 740 ? 0 : 2,
    shader: {
      uniforms: {
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        color: { value: null },
        time: { value: 0 },
      },
      vertexShader: `
        uniform mat4 textureMatrix;
        varying vec4 reflected;
        varying vec3 world;
        void main() {
          reflected = textureMatrix * vec4(position, 1.);
          world = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float time;
        varying vec4 reflected;
        varying vec3 world;
        vec2 ripple(vec2 p) {
          vec2 cell = floor(p), u = fract(p);
          vec4 h = fract(dot(cell, vec2(.1031,.11369)) + vec4(0., .1031, .11369, .21679));
          h *= h + 33.33;
          h = fract(h * (h + h));
          vec2 s = u * u * (3. - 2. * u);
          return (h.yz - h.xx + (h.x - h.y - h.z + h.w) * s.yx) * 6. * u * (1. - u);
        }
        void main() {
          vec3 eye = normalize(cameraPosition - world);
          vec2 p = world.xz, uv = reflected.xy / reflected.w;
          vec2 f = time * vec2(.17, -.21);
          vec2 swell = ripple(p * vec2(1.6,3.5) + f);
          vec2 chops = ripple(p * vec2(4.,9.) - f.yx * 1.35);
          // Suppress detail smaller than a pixel at grazing angles.
          float footprint = length(fwidth(p));
          float fine = 1.-smoothstep(.018,.068,footprint);
          float mid = 1.-smoothstep(.042,.17,footprint);
          float broad = 1.-smoothstep(.115,.45,footprint);
          vec2 waves = .75 * broad*swell + .43 * mid*chops + .23 * fine*ripple(p * vec2(9.,20.) + f*1.7);
          vec3 N = normalize(vec3(waves.x*.026,1.,waves.y*.04));
          float cosV = clamp(dot(eye, N), .0, 1.);
          float fresnel = .08 + .71 * pow(1.-cosV, 3.7);
          vec3 mirror = texture2D(tDiffuse, clamp(uv + waves * vec2(.002, .007),.002,.998)).rgb;
          vec2 b = p - eye.xz * .88 + waves*.037;
          vec2 grid = abs(fract(b * 1.4) - .5);
          float tile = fine * smoothstep(.35,.42,grid.x + grid.y) * (1. - smoothstep(.48,.5,max(grid.x,grid.y)));
          float light = mid * pow(max(0., 1. - abs(swell.x + chops.y*.65)), 7.);
          vec2 edge = ${mahe ? "vec2(3.,7.2)" : "vec2(7.4,3.55)"} - abs(p);
          float depth = smoothstep(-.2,1.05,min(edge.x,edge.y));
          vec3 turquoise = mix(vec3(.026,.38,.36),vec3(.009,.15,.166),depth);
          vec3 bed = turquoise * (.89 + .13 * tile + .11 * waves.y + .34 * light);
          if (p.x > 16. && p.x < 39. && abs(p.y) < 3.) {
            bed = vec3(.018,.13,.126) * (.91+.095*waves.y+.23*light);
            fresnel = .26 + .68 * pow(1.-cosV,2.);
          } else if (abs(p.x) > 15. || abs(p.y) > 10.) {
            bed = vec3(.049,.113,.154) * (1.+.12*waves.x);
            fresnel = .39 + .58 * pow(1.-cosV,2.1);
          }
          float sun = max(0.,dot(reflect(-eye,N), normalize(vec3(21.,11.,6.))));
          gl_FragColor = vec4(mix(bed,min(mirror,vec3(2.))*.71,fresnel) + vec3(1.,.83,.58)*pow(sun,290.)*1.45, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.105;
  const material = mesh.material as T.ShaderMaterial;
  const target = mesh.getRenderTarget();
  if (!renderer.extensions.has("EXT_color_buffer_float")) target.texture.type = T.UnsignedByteType;
  // Reuse a stationary reflection. Only the ripple phase needs to change at rest.
  const reflect = mesh.onBeforeRender;
  const view = new T.Matrix4(),
    previous = new T.Matrix4();
  mesh.onBeforeRender = function (...args) {
    const camera = args[2];
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (view.equals(previous) && !this.forceUpdate) return;
    previous.copy(view);
    reflect.apply(this, args);
    this.forceUpdate = false;
  };
  return {
    mesh,
    update(time: number, quality: number, moving: boolean) {
      material.uniforms.time.value = time;
      const size = quality === 0 ? 1152 : quality === 1 ? 896 : 640;
      mesh.forceUpdate = moving || target.width !== size;
      if (target.width !== size) target.setSize(size, size * 0.625);
    },
    dispose() {
      mesh.geometry.dispose();
      mesh.dispose();
    },
  };
}
