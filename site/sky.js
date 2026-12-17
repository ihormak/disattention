// The page opens under heavy cloud. Waiting clears it slowly, waving clears it
// faster, and the words only appear in the clear sky. One cloud is darker than
// the rest: pressing it plays music, which carries on after the sky has cleared.
// The pixel cloud in the corner plays a second, 8-bit piece.
//
// Without WebGL, or with reduced motion, there are no clouds and the words
// are simply there.
(() => {
  const root = document.documentElement
  const canvas = document.querySelector('canvas')
  const storm = document.querySelector('#storm')
  const chip = document.querySelector('#chip')
  const giveUp = () => { root.className = ''; canvas.remove() }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return giveUp()
  const gl = canvas.getContext('webgl', { antialias: false })
  if (!gl) return giveUp()

  // ---- clouds: a ray marched through a layer of 3D noise ----

  const fragment = `
    precision highp float;
    uniform sampler2D n; // random values, see the texture below
    uniform vec2 r;      // canvas size in pixels
    uniform float t;     // seconds
    uniform float k;     // cloud cover, 1 at the start, 0 when clear
    uniform vec3 m;      // pointer x, y in pixels, and how present it is (0..1)

    const vec3 sun = vec3(-.55, .6, -.58); // behind the left shoulder
    float lift; // per pixel: the storm thickens the cloud, the pointer thins it

    float hash(vec2 p) {
      vec3 q = fract(p.xyx * .1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }

    // 3D noise from one texture read: green holds red shifted by (37, 17),
    // so the two channels are neighbouring layers in z.
    float noise(vec3 x) {
      vec3 i = floor(x), f = fract(x);
      f = f * f * (3. - 2. * f);
      vec2 rg = texture2D(n, (i.xy + vec2(37., 17.) * i.z + f.xy + .5) / 256.).yx;
      return mix(rg.x, rg.y, f.z);
    }

    // Density of the layer, which sits between heights 1 and 4.2.
    float cloud(vec3 p) {
      float h = (p.y - 1.) / 3.2;
      vec3 q = p * .45 + t * vec3(.03, .006, .012);
      float f = .5 * noise(q);
      q = q * 2.02 + 3.1; f += .25 * noise(q);
      q = q * 2.03 + 3.1; f += .13 * noise(q);
      q = q * 2.01 + 3.1; f += .075 * noise(q);
      q = q * 2.02 + 3.1; f += .045 * noise(q);
      float shape = smoothstep(0., .12, h) * smoothstep(1., .35, h); // flat base, rounded top
      return f - mix(.7, .41, k) - .45 * (1. - shape) + lift;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - .5 * r) / r.y;
      vec3 ray = normalize(vec3(uv.x, uv.y + .5, 1.3)); // standing below, looking up and ahead
      float unit = min(r.x, r.y);

      float v = gl_FragCoord.y / r.y;
      vec3 sky = mix(vec3(.87, .91, .94), vec3(.50, .68, .87), pow(v, .9));
      sky = mix(sky, vec3(.95, .90, .85), .6 * pow(1. - v, 4.));

      // The storm: a ragged patch, not a disc.
      float ragged = noise(vec3(uv * 5., t * .03)) + .5 * noise(vec3(uv * 11., t * .05)) - .75;
      float dark = smoothstep(.2, 0., length(gl_FragCoord.xy - r * vec2(.7, .7)) / unit + .15 * ragged);
      float part = m.z * smoothstep(.3, 0., length(gl_FragCoord.xy - m.xy) / unit);
      lift = .05 * dark - .4 * part;

      vec4 sum = vec4(0.);
      if (k > 0.) {
        float up = max(ray.y, .001);
        float near = 1. / up, far = min(4.2 / up, 22.);
        float step = (far - near) / 56.;
        float d = near + step * hash(gl_FragCoord.xy);
        for (int i = 0; i < 56; i++) {
          if (d > far) break;
          vec3 p = ray * d;
          float den = cloud(p);
          if (den > 0.) {
            // Brighter where the cloud thins toward the sun, darker where it is deep.
            float lit = clamp((den - cloud(p + .5 * sun)) * 5., 0., 1.);
            float h = (p.y - 1.) / 3.2;
            vec3 c = mix(vec3(.30, .35, .45), vec3(1., .98, .94), clamp(.1 + .5 * h + lit, 0., 1.));
            c = mix(vec3(1.), c, clamp(den * 8., 0., 1.)); // thin edges stay white
            c = mix(c, c * vec3(.62, .66, .78), dark * clamp(den * 5., 0., 1.));
            c = mix(sky, c, exp(-.0035 * d * d)); // distance fades into the sky
            float a = (1. - exp(-30. * den * step)) * (1. - sum.a);
            sum += vec4(c * a, a);
          }
          if (sum.a > .98) break;
          d += step;
        }
        sum *= smoothstep(0., .08, k);
      }

      vec3 col = sky * (1. - sum.a) + sum.rgb;
      col += .015 * (hash(gl_FragCoord.xy + 7.) - .5); // grain, which also hides banding
      gl_FragColor = vec4(col, 1.);
    }`

  const shader = (type, source) => {
    const s = gl.createShader(type)
    gl.shaderSource(s, source)
    gl.compileShader(s)
    return s
  }
  const program = gl.createProgram()
  gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 a; void main() { gl_Position = vec4(a, 0., 1.); }'))
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment))
  gl.bindAttribLocation(program, 0, 'a')
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return giveUp()
  gl.useProgram(program)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

  // The noise texture is made here, so every visit gets a different sky.
  const N = 256
  const texels = new Uint8Array(N * N * 4)
  for (let i = 0; i < N * N; i++) texels[4 * i] = Math.random() * 256
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    texels[4 * (y * N + x) + 1] = texels[4 * (((y - 17) & 255) * N + ((x - 37) & 255))]
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, texels)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)

  const size = gl.getUniformLocation(program, 'r')
  const time = gl.getUniformLocation(program, 't')
  const cover = gl.getUniformLocation(program, 'k')
  const pointer = gl.getUniformLocation(program, 'm')

  // ---- music: the Aria from Bach's Goldberg Variations, loaded only when asked for ----

  let music
  storm.addEventListener('click', () => {
    stopChip()
    music ??= new Audio('aria.mp3')
    if (music.paused) music.play()
    else music.pause()
    storm.setAttribute('aria-pressed', !music.paused)
  })

  // ---- 8-bit music: Bach's Prelude in C (BWV 846) on a triangle wave, no file ----

  // Each bar of the prelude is five notes, as MIDI numbers, played in one fixed pattern.
  const bars = [
    [60, 64, 67, 72, 76], [60, 62, 69, 74, 77], [59, 62, 67, 74, 77], [60, 64, 67, 72, 76],
    [60, 64, 69, 76, 81], [60, 62, 66, 69, 74], [59, 62, 67, 74, 79], [59, 60, 64, 67, 72],
    [57, 60, 64, 67, 72], [50, 57, 62, 66, 72], [55, 59, 62, 67, 71], [55, 58, 64, 67, 73],
    [53, 57, 62, 69, 74], [53, 56, 62, 65, 71], [52, 55, 60, 67, 72], [52, 53, 57, 60, 65],
    [50, 53, 57, 60, 65], [43, 50, 55, 59, 65], [48, 52, 55, 60, 64], [48, 55, 58, 60, 64],
    [41, 53, 57, 60, 64], [42, 48, 57, 60, 63], [44, 53, 59, 60, 62], [43, 53, 55, 59, 62],
    [43, 52, 55, 60, 64], [43, 50, 55, 60, 65], [43, 50, 55, 59, 65], [43, 51, 57, 60, 66],
    [43, 52, 55, 60, 67], [43, 50, 55, 60, 65], [43, 50, 55, 59, 65], [36, 48, 55, 58, 64],
  ]
  const pattern = [0, 1, 2, 3, 4, 2, 3, 4, 0, 1, 2, 3, 4, 2, 3, 4]
  const notes = [
    ...bars.flatMap(bar => pattern.map(i => bar[i])),
    // The last two bars break the pattern, then a closing chord.
    36, 48, 53, 57, 60, 65, 60, 57, 60, 57, 53, 57, 53, 50, 53, 50,
    36, 47, 67, 71, 74, 77, 74, 71, 74, 71, 67, 71, 62, 65, 64, 62,
  ]
  const chord = [36, 48, 64, 67, 72]
  const beat = .23 // seconds per note

  let chiptune, again

  const pluck = (midi, at, length) => {
    // Sounded an octave above the score, where a triangle wave is clearest.
    const tone = new OscillatorNode(chiptune, { type: 'triangle', frequency: 440 * 2 ** ((midi - 57) / 12) })
    const fade = new GainNode(chiptune, { gain: 0 })
    fade.gain.setValueAtTime(0, at)
    fade.gain.linearRampToValueAtTime(.1, at + .01)
    fade.gain.exponentialRampToValueAtTime(.001, at + length)
    tone.connect(fade).connect(chiptune.destination)
    tone.start(at)
    tone.stop(at + length)
  }

  const playChip = () => {
    const start = chiptune.currentTime + .1
    notes.forEach((midi, i) => pluck(midi, start + i * beat, i % 8 < 2 ? 1.6 : .5)) // bass notes ring longer
    for (const midi of chord) pluck(midi, start + notes.length * beat, 4)
    again = setTimeout(playChip, (notes.length * beat + 6) * 1000)
  }

  function stopChip() {
    if (!chiptune) return
    clearTimeout(again)
    chiptune.close()
    chiptune = null
    chip.setAttribute('aria-pressed', false)
  }

  chip.addEventListener('click', () => {
    if (chiptune) return stopChip()
    if (music) music.pause()
    storm.setAttribute('aria-pressed', false)
    chiptune = new AudioContext()
    chip.setAttribute('aria-pressed', true)
    playChip()
  })

  // ---- the page ----

  let targetX = 0, targetY = 0, x = 0, y = 0, presence = 0
  let touched = -Infinity, last = 0
  let progress = 0 // 0 under full cloud, 1 when the sky is clear

  const draw = now => {
    gl.uniform2f(size, canvas.width, canvas.height)
    gl.uniform1f(time, now / 1000)
    gl.uniform1f(cover, 1 - progress * progress * (3 - 2 * progress))
    gl.uniform3f(pointer, x, y, presence)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const frame = now => {
    if (now - last < 28) return requestAnimationFrame(frame) // 30 frames a second is plenty
    const dt = Math.min((now - last) / 1000, .1)
    last = now

    // Two minutes of waiting clears the sky; so does about ten seconds of waving.
    const waving = now - touched < 200
    progress = Math.min(1, progress + dt * (1 / 120 + (waving ? 1 / 11 : 0)))

    // The clearing around the pointer trails it, and closes once it rests.
    const here = now - touched < 1500
    const follow = 1 - Math.exp(-dt * 5)
    x += (targetX - x) * follow
    y += (targetY - y) * follow
    presence += ((here ? 1 : 0) - presence) * (1 - Math.exp(-dt * (here ? 3 : .8)))

    draw(now)
    if (progress < 1) return requestAnimationFrame(frame)
    root.className = 'clear'
  }

  const point = e => {
    const scale = canvas.width / canvas.clientWidth
    targetX = e.clientX * scale
    targetY = canvas.height - e.clientY * scale
    if (presence < .01) { x = targetX; y = targetY }
    touched = performance.now()
  }

  const resize = () => {
    // Clouds are soft, so render at most 700,000 pixels and let the browser stretch them.
    const w = canvas.clientWidth, h = canvas.clientHeight
    const scale = Math.min(1, Math.sqrt(7e5 / (w * h)))
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    gl.viewport(0, 0, canvas.width, canvas.height)
    draw(performance.now())
  }

  addEventListener('resize', resize)
  addEventListener('pointermove', point)
  addEventListener('pointerdown', point)
  resize()
  requestAnimationFrame(frame)
})()
