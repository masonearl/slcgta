import {magnaStack} from './magna'
import {washingtonPaving} from './blocks/washington-paving'
import {socialPaving} from './blocks/paving'
import { createGrade, type RoadMap } from './grade'
import { createLand } from './land'
import * as T from 'three'

export type Ortho = {
  texture: T.Texture
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}
export type GroundHeight = (x:number,z:number)=>number

function noiseMap() {
  let seed = 73526
  const pixels = new Uint8Array(256 * 256)
  for (let i = 0; i < pixels.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pixels[i] = seed >>> 24
  }
  const texture = new T.DataTexture(pixels, 256, 256, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

// All color math is in linear space. Preserve Three's lighting, shadow, fog,
// color management and tone mapping paths by replacing only the base paint.
function surface(roadRect:T.Vector4,streets:T.Texture, ranges:T.Texture, valley:T.Texture, shadows:T.Texture, paving:T.Texture|null, ortho?:Ortho) {
  const park=paving?washingtonPaving():null
  const aerial = { value:1 }
  const grain = noiseMap()
  const aggregate = new T.TextureLoader().load('/asphalt.webp')
  aggregate.wrapS=aggregate.wrapT=T.RepeatWrapping
  aggregate.anisotropy=8
  // Load the extra NAIP detail only on the approach. Keep the standard
  // valley shading if the optional tile is still loading or unavailable.
  const detail={value:0}
  const summit=roadRect.x===3200?new T.TextureLoader().load('/geo/holladay/olympus.webp',()=>{
    detail.value=1
  }):null
  if(summit)summit.colorSpace=T.SRGBColorSpace
  const mat = new T.MeshLambertMaterial()
  mat.onBeforeCompile = (shader) => {
    const rect = ortho
      ? new T.Vector4(ortho.minX, ortho.maxZ, ortho.maxX-ortho.minX, ortho.minZ-ortho.maxZ)
      : new T.Vector4(0,0,1,1)
    shader.uniforms.cityMap = {value: ortho?.texture ?? null}
    shader.uniforms.cityRect = {value: rect}
    shader.uniforms.roadRect = {value:roadRect}
    shader.uniforms.streetField = {value: streets}
    shader.uniforms.ranges = {value: ranges}
    shader.uniforms.valley = {value:valley}
    shader.uniforms.summit = {value:summit}
    shader.uniforms.highlands = detail
    shader.uniforms.aerial = aerial
    shader.uniforms.shadeMap = {value:shadows}
    shader.uniforms.aggregate = {value:aggregate}
    shader.uniforms.parkGround = {value:park}
    shader.uniforms.socialGround = {value:paving}
    shader.uniforms.grain = {value:grain}
    shader.vertexShader = 'varying vec3 vGround;\nvarying vec3 vSlope;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position; vSlope = normal;')
    const groundShader = /* glsl */`
      uniform sampler2D cityMap, streetField, grain, aggregate, ranges, valley, shadeMap, socialGround, parkGround;
      uniform sampler2D summit;
      uniform float aerial, highlands;
      uniform vec4 cityRect, roadRect;
      varying vec3 vGround, vSlope;

      float noiseAt(vec2 uv) { return texture2D(grain, uv).r - .5; }
      float paint(float d, float w, float aa) {
        return (1. - smoothstep(w-aa,w+aa,abs(d))) * min(1., w / aa);
      }
      vec3 landscape() {
        vec2 p = vGround.xz;
        float h = vGround.y;
        float r = length(cameraPosition-vGround);
        // Rock outcrops and banded snow, with more cover on north-facing slopes.
        float n0 = noiseAt(p/4500.);
        float n1 = noiseAt(p/680.);
        float crags = noiseAt(p/58000.) * 2. + n0 * .54 + n1*.25;
        vec3 hillside = mix(vec3(.19,.205,.104), vec3(.131,.195,.106), smoothstep(10.,490.,h));
        hillside = mix(hillside,vec3(.135,.141,.134),smoothstep(340.,1100.,h+crags*205.));
        hillside = mix(hillside,vec3(.38,.345,.308),smoothstep(.12,.42,1.-vSlope.y+crags*.18));
        hillside *= 1. + crags*.4;
        float snow = h - 1150. - vSlope.z*350. + crags*250.;
        hillside = mix(hillside,vec3(.89,.92,.955),smoothstep(-70.,180.,snow));
        vec2 rangeUV = .5+p/vec2(73728.,-73728.);
        vec3 detail = texture2D(ranges,rangeUV).rgb;
        hillside = mix(hillside,detail,.82);
        vec2 valleyUV = .5+p/vec2(49152.,-49152.);
        float fadeRange = (1. - smoothstep(16500.,24200.,max(abs(p.x),abs(p.y)))) *
                          (1.-smoothstep(400.,1450.,h)*.75);
        hillside = mix(hillside,texture2D(valley,valleyUV).rgb*.84,aerial*fadeRange);
        vec2 uv = (p-cityRect.xy)/cityRect.zw;
        vec2 edge = min(uv,1.-uv)*abs(cityRect.zw);
        float photoWeight = smoothstep(0.,100.,min(edge.x,edge.y));
        vec3 photo = texture2D(cityMap,uv).rgb;
        vec2 roadUV = (p-roadRect.xy)/roadRect.zw;
        vec2 border = min(roadUV,1.-roadUV)*abs(roadRect.zw);
        float inMap = smoothstep(0.,20.,min(border.x,border.y));
        // Fine grass fibres, broad patches of dry grass and faint mowing stripes.
        float fleck = noiseAt(p/5.);
        float blade = noiseAt(p/vec2(1.8,5.2)+n0*.027);
        float patches = noiseAt(p/95.);
        float stripe = sin(p.x*1.62+p.y*.15);
        float campus = max(length(vec2(p.x,max(0.,p.y)))-145.,-p.y-156.);
        float land = smoothstep(0.,25.,campus);
        vec3 lawn = vec3(.171,.25,.073) *
            (1. + .42*fleck + .56*blade + .2*patches + .3*n0 + .13*n1 + .028*stripe);
        vec3 city = mix(lawn, mix(lawn, photo*.75, .2+.80*smoothstep(10.,265.,r)), land);
        // On the benches above Wasatch Boulevard the slope is exposed
        // quartzite and scrub. Keep the imagery from turning to lawn up close.
        float bench = smoothstep(6880.,6940.,p.x)*smoothstep(10200.,11800.,p.y)
                     *smoothstep(.015,.14,1.-vSlope.y);
        vec3 ledge = mix(photo,vec3(.27,.218,.168),.54+.26*n0);
        city = mix(city,ledge*(.93+.68*patches+.41*blade+.54*fleck),bench);
        vec3 base = mix(hillside,city,max(photoWeight*aerial,inMap*(1.-land)));
        if(highlands>.5 && p.x>7168. && p.y>11264.){
          vec2 st=(p-vec2(7168.,15360.))/vec2(4096.,-4096.);
          vec2 fade=smoothstep(vec2(0.),vec2(.072),min(st,1.-st));
          vec3 strata=texture2D(summit,st).rgb*(.92+.28*n0+.16*n1);
          base=mix(base,strata,.89*fade.x*fade.y*aerial);
        }
        base = mix(vec3(.236,.299,.209),base,aerial+(1.-aerial)*(1.-inMap));

        // Signed distances from asphalt edge and two-way centerline, plus
        // junction setback in metres. Texture coordinates are north-up.
        vec3 streets = (texture2D(streetField,roadUV).rgb*255.-128.)/16.;
        float e = streets.r;
        float c = abs(streets.g);
        float j = streets.b;
        float aa = clamp(length(fwidth(p))*.42,.012,2.);
        // Separate coarse resurfacing, local aggregate and paint. Follow
        // the surveyed road field for wear, curb pans and the gutter seam.
        float fade = smoothstep(-.1,1.1,j);
        float closeUp = 1.-smoothstep(.05,.31,aa);
        vec2 pavementUV = p*.238+vec2(patches*.005,n1*.05);
        vec3 grit=texture2D(aggregate,pavementUV).rgb;
        float wear=texture2D(aggregate,p.yx/17.3).r;
        float stone=clamp(.97+2.3*(grit.r-.42)+.33*fleck,.54,1.58);
        float polish=paint(e-1.37,.255,aa+.21)+paint(e-2.93,.27,aa+.21);
        vec3 asphalt=vec3(.067,.074,.083)*stone*(.7+.7*wear+.24*patches+.12*n1);
        asphalt*=1.-fade*.19*polish;
        // Light concrete drainage strip, shadow at the curb reveal and
        // scored joints. Fade out sub-pixel seams before the horizon.
        vec2 seamsXY=abs(fract(p/3.67)-.5)*3.67;
        float joint=paint(min(seamsXY.x,seamsXY.y),.012,aa);
        float gutter=1.-smoothstep(.345-aa,.36+aa,e);
        vec3 curb=vec3(.232,.217,.188)*(.83+.17*stone+.135*patches);
        curb*=1.-.45*joint-.48*paint(e-.047,.035,aa);
        asphalt=mix(asphalt,curb,gutter*fade);
        asphalt*=1.-fade*.61*paint(e-.367,.022,aa);
        float loss=closeUp*clamp((.42-grit.r)*2.8+(.42-wear)*1.35,.0,.74);

        float yellow = paint(c-.146,.065,aa) * fade * smoothstep(.5,1.,e);
        float shoulder = paint(e-.67,.067,aa) * fade;
        float dashes = smoothstep(.04,.10,fract((p.x+p.y)*.102)) *
                         (1.-smoothstep(.41,.48,fract((p.x+p.y)*.102)));
        float lane = paint(c-3.38,.074,aa) * smoothstep(2.,2.8,e) * fade * dashes;
        float stopLine = paint(j-2.4,.19,aa) * step(.65,e) * step(1.05,c) * (1.-step(7.6,c));
        float crossing = (1.-smoothstep(1.16-aa,1.16+aa,abs(j-.36))) *
                         (1.-smoothstep(.21-aa,.21+aa,abs(fract(c*.95)-.5))) *
                         step(.98,e) * (1.-smoothstep(.14,.32,aa)) * (1.-step(7.6,c));
        float chalk=(1.-loss)*(.83+.17*stone);
        asphalt=mix(asphalt,vec3(.83,.51,.065)*chalk,yellow);
        asphalt=mix(asphalt,vec3(.715,.708,.663)*chalk,min(1.,shoulder+lane+stopLine+crossing));
        vec3 walk = vec3(.302,.277,.245)*(1.+.29*fleck+.15*patches);
        float seams = .75 * min(1.,paint(e+2.25,.02,aa)+paint(e+.27,.025,aa));
        walk *= 1.-seams-.46*paint(e-.014,.028,aa)-.29*joint*closeUp;
        walk += .055*paint(e+.085,.05,aa);
        // Salt Lake Temple. The paving belongs to the same sloping
        // surface as the lower treads. Keep the broad stair approaches
        // clear of the planting and frame the apron with a darker edge.
        if(p.x> -365. && p.x< -259. && p.y>744. && p.y<810.){
          vec2 q=abs(p-vec2(-312.,777.17));
          vec2 outer=q-vec2(37.2,22.9);
          float radius=length(max(outer,0.))+min(max(outer.x,outer.y),0.)-3.44;
          float court=min(radius,abs(q.y-6.966)-2.74);
          vec2 lines=abs(fract(p/vec2(1.24,.777))-.5);
          float grout=1.-smoothstep(.003,.017+aa*.54,min(lines.x,lines.y));
          float trim=1.-smoothstep(.145,.167+aa,min(abs(radius+1.21),abs(radius+2.13)));
          vec3 paving=walk*vec3(1.21,1.16,1.08)*(1.-.32*trim-.29*grout*(1.-smoothstep(.05,.24,aa)));
          base=mix(base,paving,1.-smoothstep(-aa,aa,court));
        }
        // Paved setbacks on the four surveyed Social Hall frontages.
        // Keep the inner lots and the NE garden on the NAIP layer.
        if(p.x>7. && p.x<240. && p.y>900. && p.y<1134.){
          bool court=p.x<35. || (p.y<925. && p.x<118.) || p.x>212.
                     || p.y>1110. || (p.y>1006. && p.y<1043.);
          if(court){
            vec2 slab=abs(fract(p/vec2(1.76,2.12))-.5);
            float joint=1.-smoothstep(.002,.009+aa*.42,min(slab.x,slab.y));
            base=walk*(1.-.34*joint*(1.-smoothstep(.07,.32,aa)));
          }
        }
        // Limestone pavers around the east mall, including the wide
        // setbacks on South Temple and the opening between the restaurants.
        if(p.x> -236. && p.x< -9. && p.y>904. && p.y<1132.){
          vec2 tile=p/vec2(1.5,.76);
          tile.x+=.5*mod(floor(tile.y),2.);
          vec2 edge=abs(fract(tile)-.5);
          float line=1.-smoothstep(.001,.012+aa,min(edge.x,edge.y));
          float trim=1.-smoothstep(.07,.09+aa,min(abs(p.x+227.),abs(p.y-1122.)));
          base=walk*vec3(1.14,1.1,1.06)*(1.-.29*line*(1.-smoothstep(.07,.28,aa))-.38*trim);
        }
        vec3 street = mix(walk,asphalt,smoothstep(-aa,aa,e));
        float contact = texture2D(shadeMap,roadUV).r;
        base *= mix(1.,contact,inMap*aerial);
        vec3 result=mix(base, street, inMap*smoothstep(-2.4-aa,-2.4+aa,e));
        if(p.y>13802. && p.y<13910. && p.x>6903. && p.x<6913. && aerial>.5){
          float aisle=6911.1+.089*max(0.,13869.-p.y)-.016*max(0.,p.y-13869.);
          float offset=aisle-p.x;
          float bays=smoothstep(2.25,2.4,offset)*(1.-smoothstep(6.8,7.1,offset));
          float line=paint((fract((p.y+.21*offset)/2.94)-.5)*2.94,.055,aa);
          result=mix(result,mix(asphalt,vec3(.68,.66,.59),line),bays);
        }
        if(p.x> -236. && p.x<240. && p.y>900. && p.y<1853. && aerial>.5){
          vec3 detail=texture2D(socialGround,(p-vec2(-256.,890.))/vec2(512.,976.)).rgb;
          vec3 drive=vec3(.086,.083,.076)*(.64+grit*1.38)*contact;
          float access=1.-smoothstep(-aa,aa,e);
          result=mix(result,drive,detail.r*access);
          result=mix(result,vec3(.61,.59,.53),detail.g*access);
          result=mix(result,vec3(.107,.072,.039)*(.79+.33*fleck)*contact,detail.b*access);
          // Project concrete panels between the road edge and shop thresholds.
          vec2 joint=abs(fract(p/1.82)-.5)*1.82;
          float seam=1.-smoothstep(.005,.024+aa,min(joint.x,joint.y));
          vec3 slab=vec3(.43,.41,.37)*(.92+.32*fleck-.24*seam)*contact;
          result=mix(result,slab,clamp(2.*min(detail.g,detail.b),0.,1.)*access);
          if((p.x< -8. && p.y>1380.) || (p.x>6. && p.y>1630.)){
            // Gallivan's lawn (magenta) and winter ice (white) share the
            // downtown mask. Access rejects any overlap with asphalt.
            float lawn=max(0.,min(detail.r,detail.b)-detail.g);
            result=mix(result,vec3(.12,.21,.068)*(.87+.34*fleck)*contact,lawn*access);
            float rink=min(detail.r,min(detail.g,detail.b));
            result=mix(result,vec3(.64,.77,.83)*(.91+.15*fleck)*contact,rink*access);
            if(p.x> -151. && p.x< -15. && abs(p.y-1529.6)<4.7){
              vec2 brick=p*vec2(2.6,4.8);
              brick.x+=.5*mod(floor(brick.y),2.);
              float edge=min(abs(fract(brick.x)-.5),abs(fract(brick.y)-.5));
              float mortar=(1.-smoothstep(.015,.09,edge))*(1.-smoothstep(.04,.21,aa));
              asphalt=mix(asphalt,vec3(.25,.124,.087)*(1.-mortar*.54)*(.71+.45*fleck),.82);
              result=mix(result,asphalt,1.-access);
            }
          }
        }
        if(p.x>6. && p.x<241. && p.y>1874. && p.y<2106. && aerial>.5){
          vec4 mask=texture2D(parkGround,(p-vec2(0.,1864.))/256.);
          vec2 joints=abs(fract(p/1.96)-.5)*1.96;
          float seam=1.-smoothstep(.008,.024+aa,min(joints.x,joints.y));
          vec3 lawn=vec3(.112,.202,.057)*(.8+.35*fleck+.19*n1);
          vec3 paths=vec3(.455,.417,.353)*(.94+.31*fleck-.24*seam);
          vec3 drive=vec3(.278,.266,.245)*(.8+.53*grit-.15*seam);
          vec3 bed=vec3(.121,.074,.033)*(.76+.49*fleck);
          vec3 park=mix(lawn,paths,mask.g);
          park=mix(park,drive,mask.r);
          park=mix(park,bed,mask.b);
          park=mix(park,vec3(.03,.16,.42),min(mask.g,mask.b));
          park=mix(park,vec3(.74,.71,.63),min(mask.r,mask.b));
          result=mix(result,park*contact,mask.a*(1.-smoothstep(-aa,aa,e)));
        }
        // Regent runs on concrete with brick borders and flush pavers
        // across McCarthey Plaza. Preserve the crossing at Orpheum.
        if(p.x> -144. && p.x< -121. && p.y>1155. && p.y<1363. && aerial>.5){
          float side=abs(p.x+130.47+.0235*(p.y-1155.));
          float plaza=step(1247.,p.y)*(1.-step(1281.,p.y));
          float border=mix(3.51,5.12,plaza);
          vec2 slab=abs(fract(p/vec2(2.3,2.96))-.5);
          float joint=1.-smoothstep(.0,.014+aa*.29,min(slab.x,slab.y));
          float strip=1.-smoothstep(.13,.17+aa,abs(side-border));
          vec3 concrete=mix(vec3(.23,.22,.204),vec3(.36,.329,.29),plaza);
          concrete*=contact*(1.+.35*fleck+.08*patches-.23*joint*(1.-smoothstep(.08,.4,aa)));
          float edge=1.-smoothstep(border+.65,border+.85,side);
          float gate=smoothstep(2.26,3.55,abs(p.y-1218.4));
          result=mix(result,mix(concrete,vec3(.154,.069,.048),strip),edge*gate);
        }
        // The mapped concrete passage is 18 feet 4 inches wide. The
        // tapered end joins the full State Street carriageway.
        if(p.x> -131. && p.x< -16. && abs(p.y-1218.6)<5.3 && aerial>.5){
          float center=1218.4+.00335*(p.x+125.);
          float edge=abs(p.y-center);
          float blend=smoothstep(-131.,-124.,p.x)*(1.-smoothstep(-22.,-16.,p.x));
          vec3 slab=vec3(.21,.207,.20)*contact*(1.+.27*fleck-.25*paint(fract(p.x/3.)-.5,.009,aa*.22));
          vec3 surface=mix(slab,walk*contact,smoothstep(2.79-aa,2.79+aa,edge));
          result=mix(result,surface,blend*(1.-smoothstep(4.56,5.18,edge)));
        }
        if(aerial<.5){
          // Survey view uses the actual street field, with 256 m development tiles.
          vec2 coord=p/256.;
          vec2 dist=abs(fract(coord-.5)-.5)/max(fwidth(coord),vec2(.00001));
          float grid=1.-smoothstep(.45,1.45,min(dist.x,dist.y));
          result=mix(result,vec3(.87,.97,1.),grid*inMap*.65);
        }
        return result;
      }
    `
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + groundShader)
      .replace('#include <map_fragment>', 'diffuseColor.rgb = landscape();')
  }
  return {mat, setAerial:(enabled:boolean) => { aerial.value=enabled ? 1 : 0 }}
}

export function createTerrain(data:ArrayBuffer, roads:RoadMap & {trees:number[]}, streets:T.Texture, ranges:T.Texture,
                              valley:T.Texture, shadows:T.Texture, ortho?:Ortho) {
  const grade=createGrade(data,roads)
  const {gridX,gridZ}=grade
  const roadRect=new T.Vector4(gridX.min,gridZ.max,gridX.max-gridX.min,gridZ.min-gridZ.max)
  const paving=gridZ.min<900?socialPaving(roads.trees):null
  const {mat,setAerial}=surface(roadRect,streets,ranges,valley,shadows,paving,ortho)
  const land=createLand(grade,mat)
  land.add(magnaStack())
  return {land,heightAt:grade.heightAt,setAerial}
}
