import * as T from 'three'
import { mobile, clamp, mix, smooth, night, wet, V, rnd, canvas, texture } from './model'

export function makeRenderer(canvasElement) {
  const gl = new T.WebGLRenderer({
    canvas: canvasElement,
    powerPreference: 'high-performance',
    antialias: false,
    preserveDrawingBuffer: false,
  })
  gl.shadowMap.enabled = true
  gl.shadowMap.type = T.PCFSoftShadowMap
  gl.shadowMap.autoUpdate = false
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(33, 1, 1, 13000)
  const sun = new T.DirectionalLight(0xffe0ae, 3),
    sky = new T.HemisphereLight(0xfff9ec, 0xc7a78c, 1.24)
  scene.add(sky, sun, sun.target)
  sun.castShadow = true
  const shadow = sun.shadow
  shadow.mapSize.setScalar(mobile ? 1024 : 4096)
  shadow.normalBias = 0.18
  shadow.bias = -0.00013
  const sc = shadow.camera
  Object.assign(sc, { left: -460, right: 460, bottom: -460, top: 460, near: 50, far: 1900 })
  sc.updateProjectionMatrix()
  const world = new T.Group()
  scene.add(world)
  scene.background = new T.Color(0xe2cbaa)
  scene.fog = new T.Fog(scene.background, 500, 1000)
  let prev = -1,
    lastRadius = 0
  const dayTint = new T.Color('#fff4dc'),
    duskTint = new T.Color('#ffad63')
  function environment(hour, rain, lightning, aim, range, xray) {
    const alt = Math.sin(((hour - 5.7) * Math.PI) / 14.7)
    let day = smooth(-0.12, 0.14, alt),
      noon = smooth(0.02, 0.75, alt)
    night.value = 1 - smooth(-0.04, 0.23, alt)
    wet.value = rain
    const az = mix(2.24, -2.48, clamp((hour - 5.7) / 14.7))
    const angle = 0.14 + 1.06 * Math.max(0, alt)
    const r = clamp(range * (mobile ? 0.63 : 0.83), 243, 698)
    if (
      Math.abs(hour - prev) > (mobile ? 0.085 : 0.028) ||
      sun.target.position.distanceTo(aim) > 64 ||
      (mobile && Math.abs(lastRadius - r) > 100)
    ) {
      lastRadius = r
      Object.assign(sc, { left: -r, right: r, top: r, bottom: -r })
      sc.updateProjectionMatrix()
      sun.target.position.copy(aim)
      sun.position.setFromSphericalCoords(961, Math.PI / 2 - angle, az).add(aim)
      gl.shadowMap.needsUpdate = true
      prev = hour
    }
    sun.color.copy(duskTint).lerp(dayTint, noon).lerp(new T.Color(0xceddff), rain)
    sun.intensity = day * (3.49 + noon * 0.19) * (1 - rain * 0.89) + lightning * 2.5
    sky.color
      .set(0xc6dbff)
      .lerp(new T.Color(0xfff5eb), noon * 0.58)
      .lerp(new T.Color(0xa2b8d4), rain)
    sky.groundColor.set(0xeabfad).lerp(new T.Color(0x938890), rain)
    sky.intensity = (0.264 + day * 0.94) * (1 - 0.22 * rain) + lightning * 2
    if (xray) {
      sky.intensity = mix(sky.intensity, 0.46, xray)
      sky.color.lerp(new T.Color(0x90badb), xray)
      sun.intensity = mix(sun.intensity, 0.28, xray)
    }
    scene.background
      .set(0x111d32)
      .lerp(new T.Color(0xffd6a3).lerp(new T.Color(0xf0efe1), noon), day)
      .lerp(new T.Color(0x425876), rain * (0.63 + day * 0.37))
      .lerp(new T.Color(0xe4efff), lightning)
    if (xray) scene.background.lerp(new T.Color(0x172839), xray)
    scene.fog.color.copy(scene.background)
    scene.fog.near = range * (0.9 - 0.39 * rain)
    scene.fog.far = range + mix(710, 335, rain) + range * 0.46
    if (range > 930) scene.fog.near = range - 190
    if (range > 1350) scene.background.lerp(new T.Color(0x1d2733), smooth(1350, 2050, range))
    if (range > 2150) scene.fog.near = range + 160
  }
  // Depth-aware contact shading and a slight photographic fall-off at the frame edge.
  const frame = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: mobile ? 0 : 4,
  })
  const post = new T.Scene(),
    screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const uniforms = {
    source: { value: frame.texture },
    depth: { value: frame.depthTexture },
    resolution: { value: new T.Vector2() },
    amount: night,
    range: { value: 0 },
    rain: wet,
    metro: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    defines: { TAPS: mobile ? 4 : 12 },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;
      uniform sampler2D source,depth;
      uniform vec2 resolution;
      uniform float range,amount,rain,metro;
      float z(vec2 a){return 13000./(13000.-12999.*texture2D(depth,a).x);}
      void main(){
        float d=z(v);
        float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec2 dir=vec2(cos(seed*6.283),sin(seed*6.283));
        vec3 original=texture2D(source,v).rgb,halo=vec3(0.),blur=vec3(0.);
        float acc=0.,oc=0.;
        float fall=smoothstep(.26,.59,abs(v.y-.5))*clamp(range/200.,0.,1.);
        float rad=clamp(4.8*resolution.y/d,3.,33.);
        for(int i=0;i<TAPS;i++){
          dir=mat2(-.737,.676,-.676,-.737)*dir;
          float stepSize=(float(i)+.45)/float(TAPS);
          vec2 off=dir*stepSize/resolution;
          float diff=d-z(v+off*rad);
          float weight=1.-smoothstep(1.5,7.,abs(diff));
          oc+=(smoothstep(.06,1.,diff/stepSize)-.5)*weight;
          acc+=weight;
          vec3 c=texture2D(source,v+off*8.).rgb;
          halo+=max(vec3(0.),c-.42);
          #if TAPS > 4
          blur+=texture2D(source,v+off*3.*fall).rgb;
          #endif
        }
        #if TAPS > 4
        vec3 c=mix(original,blur/12.,fall*.84);
        #else
        vec3 c=original;
        oc*=3.;
        acc*=3.;
        halo*=3.;
        #endif
        c*=1.-clamp((oc+.29*(12.-acc))*.068,0.,.41)*(1.-metro*.83);
        c+=halo*(.009+amount*.096);
        float vign=1.-.42*dot(v-.5,v-.5);
        c=pow(c*1.086,vec3(1.078))*vign;
        c=mix(c,vec3(dot(c,vec3(.23,.68,.09))),rain*.38);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(seed-.5)*.008;
      }`,
  })
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
  // Bound fill cost on high-DPI phones. Step down only after sustained slow
  // interaction, never for a single expensive frame or the idle frame cap.
  let pixelLimit = 1.7,
    slowFrames = 0
  function trackFrame(ms) {
    if (!mobile || gl.getPixelRatio() <= 1 || pixelLimit <= 1 || ms > 500) return
    slowFrames = Math.max(0, slowFrames + (ms > 36 ? 1 : -1))
    if (slowFrames >= 14) {
      slowFrames = 0
      pixelLimit = Math.max(1, gl.getPixelRatio() - 0.35)
      size()
    }
  }
  function size() {
    const w = innerWidth,
      h = innerHeight,
      p = mobile
        ? Math.min(devicePixelRatio, pixelLimit, Math.sqrt(900000 / (w * h)))
        : Math.min(devicePixelRatio, Math.max(1, Math.min(2, 2250 / w)))
    gl.setPixelRatio(p)
    gl.setSize(w, h, false)
    camera.aspect = w / h
    // Keep the camera target in the usable area above the phone controls.
    if (mobile && !document.body.classList.contains('expanded')) {
      const lift = h <= 560 && w >= 540 ? 24 : Math.min(h * 0.08, 48)
      camera.setViewOffset(w, h, 0, lift, w, h)
    } else camera.clearViewOffset()
    let size = gl.getDrawingBufferSize(uniforms.resolution.value)
    frame.setSize(size.x, size.y)
  }
  size()
  addEventListener('resize', size)
  function draw(range, metro = false) {
    uniforms.range.value = range
    uniforms.metro.value = metro ? 1 : 0
    gl.setRenderTarget(frame)
    gl.render(scene, camera)
    if (metro) {
      gl.autoClear = false
      gl.clearDepth()
      gl.render(metro, camera)
      gl.autoClear = true
    }
    gl.setRenderTarget(null)
    gl.render(post, screen)
  }
  return { camera, gl, scene, world, draw, environment, trackFrame, size }
}

export function glow(parent, p, color, size) {
  const c = canvas(64),
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.15, '#ffffffc0')
  g.addColorStop(0.4, '#ffffff48')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p.flat(), 3))
  const mat = new T.PointsMaterial({
    map: texture(c),
    size,
    transparent: true,
    color,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  let m = new T.Points(geo, mat)
  parent.add(m)
  return m
}
