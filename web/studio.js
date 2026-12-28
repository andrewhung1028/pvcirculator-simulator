import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'

// The floor is a matte studio sweep with a broad, low-contrast reflection.
export function studioFloor(){
  const shader={...Reflector.ReflectorShader,
    fragmentShader:`
      uniform sampler2D tDiffuse;
      varying vec4 vUv;
      void main(){
        vec2 uv=vUv.xy/vUv.w;
        vec4 value=vec4(0.);
        for(int i=0;i<20;i++){
          float a=float(i)*2.39996;
          vec2 p=vec2(cos(a)*.006,sin(a)*.023)*sqrt((float(i)+.5)/20.);
          value+=texture2D(tDiffuse,uv+p);
        }
        value/=20.;
        vec3 rgb=clamp(value.rgb/max(value.a,.001),0.,1.);
        gl_FragColor=vec4(rgb*.66,value.a*.16);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}
  const plane=new Reflector(new T.PlaneGeometry(60,60),{shader,textureWidth:768,textureHeight:384,multisample:0})
  plane.rotation.x=-Math.PI/2;plane.position.y=-.135
  plane.material.transparent=true;plane.material.depthWrite=false
  plane.renderOrder=-20
  return plane
}

// Sample the actual view-space depth in a short radius, so pockets, seams,
// feet and the moving panel cast a local contact shade without baked photos.
export function contactPass(renderer,stage,camera){
  const geometry=new T.PlaneGeometry(2,2)
  const depth=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
  const shade=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const normals=new T.MeshNormalMaterial({side:T.DoubleSide,flatShading:true})
  const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const vertexShader='varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
  const inverse={value:camera.projectionMatrixInverse}
  const pixel={value:new T.Vector2()}
  const compute=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{depthMap:{value:depth.depthTexture},normals:{value:depth.texture},inverseP:inverse,pixel},
    depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D depthMap,normals;
      uniform mat4 inverseP;
      uniform vec2 pixel;
      vec3 point(vec2 p){
        vec4 value=inverseP*vec4(vec3(p,texture2D(depthMap,p).r)*2.-1.,1.);
        return value.xyz/value.w;
      }
      void main(){
        if(texture2D(depthMap,coord).r>=1.){gl_FragColor=vec4(0.);return;}
        vec3 p=point(coord);
        vec3 n=normalize(texture2D(normals,coord).xyz*2.-1.);
        float phi=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        float radius=clamp(.37/(-p.z*inverseP[1][1]*2.*pixel.y),6.,110.);
        float sum=0.;
        for(int i=0;i<28;i++){
          float t=(float(i)+.5)/28.;
          float a=phi+float(i)*2.39996;
          vec3 v=point(coord+vec2(cos(a),sin(a))*pixel*(1.5+t*t*radius))-p;
          float d=max(.0005,length(v));
          sum+=max(0.,(dot(n,v)-.002)/d-.035)*(1.-smoothstep(.04,.42,d));
        }
        gl_FragColor=vec4(vec3(min(.56,sum*.068)),1.);
      }`
  }))
  const overlay=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{mask:{value:shade.texture},pixel},transparent:true,depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D mask;
      uniform vec2 pixel;
      void main(){
        float a=texture2D(mask,coord).r*4.;
        for(int j=0;j<8;j++){
          float angle=float(j)*.785398;
          a+=texture2D(mask,coord+vec2(cos(angle),sin(angle))*pixel*1.5).r;
        }
        gl_FragColor=vec4(.035,.055,.08,a/12.);
      }`
  }))
  return (w,h)=>{
    const ratio=Math.min(1.7,Math.sqrt(2400000/(w*h)))
    const width=Math.round(w*ratio),height=Math.round(h*ratio)
    depth.setSize(width,height);shade.setSize(width,height)
    pixel.value.set(1/width,1/height)
    const hidden=[]
    stage.traverseVisible(mesh=>{
      if(mesh.material?.transparent&&mesh.material.type!=='ShadowMaterial'){
        hidden.push(mesh)
        mesh.visible=false
      }
    })
    const auto=renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate=false
    stage.overrideMaterial=normals
    renderer.setRenderTarget(depth)
    renderer.render(stage,camera)
    stage.overrideMaterial=null
    renderer.shadowMap.autoUpdate=auto
    hidden.forEach(mesh=>mesh.visible=true)
    renderer.setRenderTarget(shade)
    renderer.render(compute,screen)
    renderer.setRenderTarget(null)
    renderer.autoClear=false
    renderer.render(overlay,screen)
    renderer.autoClear=true
  }
}
