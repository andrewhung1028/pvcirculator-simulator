import * as T from 'three'

// The sweep stays white in the camera. The steel reflects tall softboxes,
// dark flags and a diffuse floor through a prefiltered radiance map.
export function studioReflection(pmrem){
  const room=new T.Scene()
  room.background=new T.Color(.084,.09,.097)

  function card(x,y,z,w,h,power,warm=0,falloff=0){
    const color=new T.Color(power*(.93+warm),power,power*(1.05-warm))
    const plane=new T.PlaneGeometry(1,1,20,6)
    const pos=plane.attributes.position
    const brightness=[]
    for(let i=0;i<pos.count;i++){
      const t=pos.getX(i)+.5
      const f=(1-falloff*t*t)*(1+falloff*pos.getY(i))
      brightness.push(f,f,f)
    }
    plane.setAttribute('color',new T.Float32BufferAttribute(brightness,3))
    const panel=new T.Mesh(plane,new T.MeshBasicMaterial({color,toneMapped:false,vertexColors:true}))
    panel.position.set(x,y,z)
    panel.lookAt(0,0,0)
    panel.scale.set(w,h,1)
    room.add(panel)
  }
  card(0,-16,0,60,60,.42,.06)
  card(0,10,0,24,28,1.75)
  for(const [angle,width,power,falloff] of [
    [-2.93,2.5,.31,.3],[-2.53,1.15,2.7,.42],[-1.89,6.5,.51,.82],
    [-1.21,.74,3.25,.15],[-.61,3.9,1.27,.92],[.23,1.13,4.45,.45],
    [.77,4.65,.38,.64],[1.64,1.37,2.6,.82],[2.27,5.4,1.1,.89]
  ])card(Math.sin(angle)*8,0,Math.cos(angle)*8,width,28,power,.04,falloff)
  const result=pmrem.fromScene(room,.014,.1,60)
  for(const child of room.children){child.material.dispose();child.geometry.dispose()}
  return result.texture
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
        // Limit the halo in physical and screen space. Shallow sheet-metal
        // seams already have a real grey reveal and need no extra shadow.
        float radius=clamp(.135/(-p.z*inverseP[1][1]*2.*pixel.y),5.,42.);
        float sum=0.;
        for(int i=0;i<28;i++){
          float t=(float(i)+.5)/28.;
          float a=phi+float(i)*2.39996;
          vec3 v=point(coord+vec2(cos(a),sin(a))*pixel*(1.5+t*t*radius))-p;
          float d=max(.0005,length(v));
          float rise=dot(n,v);
          float weight=smoothstep(.006,.015,rise)*(1.-smoothstep(.025,.15,d));
          sum+=max(0.,rise/d-.07)*weight;
        }
        gl_FragColor=vec4(vec3(min(.21,sum*.026)),1.);
      }`
  }))
  const overlay=new T.Mesh(geometry,new T.ShaderMaterial({
    uniforms:{mask:{value:shade.texture},pixel},transparent:true,depthTest:false,depthWrite:false,vertexShader,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D mask;
      uniform vec2 pixel;
      void main(){
        // A compact tent filter blends neighbouring samples without
        // leaving a row of discrete dark dots along thin horizontal edges.
        float a=0.;
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
          vec2 offset=vec2(i,j);
          vec2 weight=2.-abs(offset);
          a+=weight.x*weight.y*texture2D(mask,coord+offset*pixel*1.33).r;
        }
        gl_FragColor=vec4(.08,.09,.10,a/16.);
      }`
  }))
  return (w,h)=>{
    const ratio=Math.min(1.7,Math.sqrt(2000000/(w*h)))
    const width=Math.round(w*ratio),height=Math.round(h*ratio)
    depth.setSize(width,height);shade.setSize(width,height)
    pixel.value.set(1/width,1/height)
    const hidden=[]
    stage.traverseVisible(mesh=>{
      if(mesh.material?.transparent){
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
