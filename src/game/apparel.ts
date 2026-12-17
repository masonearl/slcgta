import {faceMaterial} from './expression'
import * as T from 'three'

// Two embroidered insignia share one texture. Draw the mountain silhouette,
// lettering and stitch borders here so the artwork ships with the game.
function insignia() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 768
  const g = canvas.getContext('2d')!
  g.scale(.75, .75)
  const black = '#101823', cream = '#fff0ce', red = '#ed351c', orange = '#ff7924'
  const art = (shape: string, color: string, outline = '', width = 1) => {
    const p = new Path2D(shape)
    if (outline) {
      g.lineWidth = width
      g.strokeStyle = outline
      g.stroke(p)
    }
    g.fillStyle = color
    g.fill(p)
  }
  g.lineJoin = 'round'
  g.save()
  g.translate(514,345)
  g.rotate(-.056)
  g.translate(-514,-345)
  const sun = g.createLinearGradient(0, 15, 0, 295)
  sun.addColorStop(0, '#ffda70')
  sun.addColorStop(.56, orange)
  sun.addColorStop(1, red)
  g.fillStyle = sun
  g.beginPath()
  g.arc(527, 219, 199, 0, Math.PI * 2)
  g.fill()
  for (const y of [89,124,156,182,206,225,242]) g.clearRect(240,y,580,6)
  art('M79 349 305 163 368 207 498 67 626 198 688 142 953 348 922 491 515 676 93 504Z', black, cream, 14)
  art('M140 311 306 172 369 213 305 199 267 245 304 233 254 296 234 257Z', cream)
  art('M264 303 498 77 625 208 685 151 875 301 736 227 695 179 693 212 653 222 649 248 575 190 622 281 523 162 502 151 498 113 448 208 447 174 372 264 400 204Z', cream)
  art('M376 294 495 191 458 249 511 215 552 281 488 255 422 296Z', red)
  art('M468 669 88 524 64 453 963 379 924 508 560 669Z', black)
  art('M111 543 888 543 553 655 506 664Z', red)
  art('M209 567 793 567 707 596 305 596Z', orange)
  art('M367 611 658 611 514 653Z', cream)
  // Custom forward-leaning S, L and C.
  g.transform(1, 0, -.258, 1, 94, 0)
  for (const path of [
    'M81 342 134 290H380V354H177V380H327L374 421V473L318 524H79V461H279V434H127L81 398Z',
    'M405 290H507V451H674V524H405Z',
    'M690 338 746 290H981V363H793V451H981V524H739L690 477Z',
  ]) {
    art(path, cream, black, 29)
    g.save()
    g.setLineDash([5,5])
    g.lineWidth = 2.8
    g.strokeStyle = '#dbab75'
    g.stroke(new Path2D(path))
    g.restore()
  }
  g.restore()

  g.save()
  g.translate(0,700)
  g.transform(1, 0, -.159, 1, 53, 0)
  art('M63 9H938L955 26V280L936 301H54L34 281V35Z', black, cream, 8)
  for (const x of [62,99,136]) {
    g.fillStyle = x === 62 ? red : x === 99 ? orange : cream
    g.fillRect(x,40,24,228)
  }
  art('M201 68 236 34H419L452 67V135L432 152 452 171V236L417 269H234L201 238V171L223 151 201 134Z', cream)
  art('M280 90H373V126H280ZM280 181H373V216H280Z', black)
  art('M480 72 519 34H693L733 73V231L694 269H518L480 230Z', cream)
  art('M562 96H653V209H562Z', black)
  art('M751 79 810 34H912V270H830V105L751 141Z', cream)
  g.restore()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  map.flipY = false
  return map
}

// The source outfit contains a vest, shirt, sleeves and pants in one atlas.
// Use their UV islands to separate panels and paint in the rig's undeformed
// coordinates. The new artwork stays attached through every animation.
const jacket = /* glsl */ `
uniform sampler2D insignia;
const vec3 leather = vec3(.015,.020,.028);
const vec3 lining = vec3(.043,.054,.068);
const vec3 ivory = vec3(.845,.756,.569);
const vec3 vermilion = vec3(.617,.021,.006);
const vec3 orange = vec3(.979,.178,.009);
float welt(float d, float radius) {
  float edge = max(.0003, .65 * fwidth(d));
  return 1. - smoothstep(radius - edge, radius + edge, abs(d));
}
vec3 patchColor(vec3 base, vec2 p, bool number) {
  vec2 uv = clamp(p + .5, .0, 1.);
  uv.y = number ? .6836 + uv.y * .314 : uv.y * .678;
  vec4 ink = texture2D(insignia, uv);
  float inside = 1. - smoothstep(.48,.5,max(abs(p.x),abs(p.y)));
  return mix(base, ink.rgb, ink.a * inside);
}
vec3 fabric(vec3 p, vec2 uv, vec3 source) {
  float x = abs(p.x), y = p.y, z = p.z;
  float value = dot(source, vec3(.30,.52,.18));
  if (uv.y > .55 && uv.x < .603) {
    // Charcoal denim. Keep the original pocket seams and worn knees.
    return vec3(.053,.070,.093) * (.160 + min(1.56, 3.34 * value));
  }

  vec3 color = leather;
  if (uv.x > .305 && uv.x < .834 && uv.y > .292 && uv.y < .548) {
    // Distances along and around the bent sleeve in the bind pose.
    vec3 bicep = vec3(x - .223, .597 - y, z + .117);
    vec3 fore = vec3(x - .412, .38 - y, z + .116);
    float b = dot(bicep, vec3(.658,.753,.004));
    float a = mix(b, .287 + dot(fore,vec3(.503,.481,.718)), smoothstep(.205,.338,b));
    float lateral = mix(bicep.z, .699 * fore.z - .517 * fore.x - .471 * fore.y, smoothstep(.17,.34,b));
    float outer = .753 * bicep.x - .658 * bicep.y;
    color = a < .215 ? vermilion : leather;
    color = mix(color, ivory, welt(a - .169, .031));
    color = mix(color, orange, welt(a - .226, .005));
    color = mix(color, lining, welt(a - .281, .032));
    if (outer > 0.) {
      float edge = abs(lateral);
      if (a > .228 && a < .47) {
        color = mix(color, vermilion, welt(edge, .033));
        color = mix(color, ivory, welt(edge - .028, .004));
      }
      vec2 id = vec2(-sign(p.x) * lateral / .141, (a - .075) / .064);
      color = patchColor(color, id, true);
    }
    if (a > .485) color = leather * (.68 + .24 * sin(748. * lateral));
    color = mix(color, orange, welt(a - .484, .005));
  } else if (uv.x < .234 && uv.y > .23) {
    float side = x + .037 * sin(6.3 * y);
    float yoke = y - .574 - .274 * x;
    color = mix(leather, lining, smoothstep(.157,.173,side));
    color = mix(color, vermilion, smoothstep(-.008,.0,yoke));
    color = mix(color, ivory, welt(yoke + .027,.011));
    color = mix(color, orange, welt(yoke + .05,.003));
    color = mix(color, orange, welt(side - .19,.003));
    color = patchColor(color, vec2(-p.x / .312,(.363-y)/.283), false);
  } else if ((uv.x > .58 && uv.x < .69 && uv.y < .3) ||
      (uv.x > .84 && uv.y > .248 && uv.y < .548) ||
      (uv.x < .22 && uv.y < .221 && uv.y > .177) ||
      (uv.x > .6 && uv.x < .81 && uv.y > .557 && uv.y < .64)) {
    // Open neck and tee under the jacket.
    return vec3(.018,.021,.026) + .049 * value;
  } else {
    float chest = y - .569 - .185 * x;
    color = chest > .0 ? vermilion : leather;
    color = mix(color, ivory, welt(chest+.023,.012));
    color = mix(color, orange, welt(chest+.047,.004));
    if (y > .435 && z > -.19 && x < .055 + .30 * (y - .415)) color = leather;
    float zip = x - .031 - .14 * max(y - .442, .0);
    color = mix(color, vermilion, welt(zip, .01));
    color = mix(color, ivory * (.75 + .22 * sin(y * 902.)), welt(zip, .0022));
    if (z > -.04 && x > .046) {
      vec2 badge = p.x > 0. ? vec2((p.x - .125)/.133, (.455-y)/.052)
        : vec2((p.x + .127)/.111, (.466-y)/.084);
      color = patchColor(color, badge, p.x > .0);
    }
  }
  if (y < .094) {
    color = leather * (.827 + .19 * sin(x * 732.));
    color = mix(color, vermilion, welt(y - .066,.009));
    color = mix(color, ivory, welt(y - .044,.004));
  }
  return color * clamp(.243 + 14.8 * value, .26, 1.14);
}
`

const shoe = /* glsl */ `
vec3 fabric(vec3 p, vec2 uv, vec3 source) {
  float height = p.y + 1.;
  float side = abs(abs(p.x) - .222);
  vec3 graphite = vec3(.022,.028,.038);
  vec3 red = vec3(.573,.043,.007);
  vec3 leather = vec3(.803,.719,.583);
  float textureLight = .37 + .81 * source.g;
  vec3 color = leather * textureLight;
  float seam = p.z + .65 * height;
  if(height < .013) color = graphite;
  else if (height < .033) color = leather;
  else if (p.z < -.144 && height < .124) color = height < .092 ? graphite : red;
  else if (height > .119) color = graphite;
  else if (side > .04 && seam > -.061 && seam < -.018) color = graphite;
  else if (side > .04 && seam > -.008 && seam < .016) color = red;
  else if (p.z + side * .428 > .091 && height < .059) color *= .581;
  return color;
}
`

const jaw = /* glsl */ `
vec3 fabric(vec3 p, vec2 uv, vec3 source) {
  float x = abs(p.x);
  float top = .783 + .056 * smoothstep(.023,.093,x);
  float jaw = smoothstep(.717,.744,p.y) * (1. - smoothstep(top-.021,top,p.y));
  float cheek = smoothstep(-.083,-.046,p.z) * (1. - smoothstep(.09,.106,x));
  vec2 underLip = vec2(x/.036,(p.y-.785)/.016);
  float beard = jaw * cheek * smoothstep(.79,1.2,length(underLip));
  float fade = 1. - smoothstep(.0004,.0021, length(fwidth(p)));
  vec3 cell = fract(floor(p*898.) * vec3(.1331,.1511,.1137));
  cell += dot(cell, cell.yzx + 24.91);
  float hair = fract((cell.x + cell.y) * cell.z) - .5;
  return source * (1. - beard * (.43 + .437 * fade * hair));
}
`

export function dressPlayer(model: T.Group) {
  model.traverse(o => {
    if (!(o instanceof T.SkinnedMesh)) return
    // SkeletonUtils clones share materials with their source. Insulate the
    // player's wardrobe before touching any properties used by pedestrians.
    const mat = o.material = o.material.clone() as T.MeshStandardMaterial
    faceMaterial(mat)
    if (mat.name !== 'Outfit' && mat.name !== 'Shoes' && mat.name !== 'Skin') return
    const badge = mat.name === 'Outfit' ? insignia() : undefined
    const surface = badge ? jacket : mat.name === 'Shoes' ? shoe : jaw
    mat.roughness = badge ? .62 : mat.name === 'Shoes' ? .49 : .592
    mat.customProgramCacheKey = () => 'slc-driver-' + mat.name
    mat.onBeforeCompile = shader => {
      const varying = 'varying vec3 vCloth;\n'
      if (badge) shader.uniforms.insignia = { value: badge }
      shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vCloth = position;')
      shader.fragmentShader = varying + surface + shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n diffuseColor.rgb = fabric(vCloth, vMapUv, diffuseColor.rgb);')
    }
  })
}

// Keep the print in the undeformed shirt coordinates so it follows every
// fold. The texture's blue channel retains diffuse shading under the print.
export function streetwear(mat:T.MeshStandardMaterial, name:string) {
  if(mat.name==='Techwear jacket'){
    mat.onBeforeCompile=shader=>{
      const varying='varying vec3 vShell;\n'
      shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vShell=position;')
      shader.fragmentShader=varying+shader.fragmentShader.replace('#include <map_fragment>',`
        #include <map_fragment>
        float x=abs(vShell.x), y=vShell.y;
        float panel=y-.505-.16*x;
        vec3 ink=vec3(.016,.037,.049);
        if(panel>.0 || y<.16)diffuseColor.rgb=ink;
        if(abs(panel)<.009)diffuseColor.rgb=vec3(.87,.75,.53);
        if(vShell.z>-.105){
          if(x<.012)diffuseColor.rgb=ink;
          if(x<.002)diffuseColor.rgb=vec3(.26);
          if(abs(y-.505)<.029 && x<.006)diffuseColor.rgb=vec3(.84,.68,.43);
          if(abs(y-.367-.5*x)<.005 && x>.067 && x<.143)diffuseColor.rgb=ink;
        }
      `)
    }
    return
  }
  if(mat.name!=='Outfit'||!['Rowan','Nico','Avery'].includes(name))return
  const hiking=name==='Rowan'
  const color=new T.Color(hiking?0x204744:name==='Nico'?0x8d4235:0x654d94)
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cotton={value:color}
    shader.uniforms.sunset={value:hiking}
    const varying='varying vec3 vTee;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vTee=position;')
    shader.fragmentShader=varying+'uniform vec3 cotton; uniform bool sunset;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      if(vTee.y>.11){
        vec3 ink=cotton;
        vec2 p=vTee.xy-vec2(0.,.443);
        if(sunset && vTee.z>-.08 && length(p)<.101){
          float ridge=max(.051-abs(p.x+.022),.033-abs(p.x-.047));
          float snow=ridge-.013-.006*sin(p.x*140.);
          vec3 sky=mix(vec3(.91,.21,.07),vec3(.99,.71,.28),smoothstep(-.03,.099,p.y));
          if(p.y>ridge)ink=sky;
          else if(p.y>snow)ink=vec3(.89,.8,.62);
          else if(p.y<-.065 && p.y>-.08)ink=sky;
        }
        diffuseColor.rgb=ink*clamp(.69+.55*diffuseColor.b,.72,1.19);
      }
    `)
  }
}
