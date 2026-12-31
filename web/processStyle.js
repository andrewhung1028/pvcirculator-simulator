import {NotEqualStencilFunc,ReplaceStencilOp,DoubleSide} from 'three'

// Functional colours used by the simulator's Process legend, in sRGB.
export const processColor=Object.freeze({
  frame:0x9ca9b3,air:0xe88420,motor:0x247bc3,hydraulic:0xd13d52,
  digital:0x582398,analog:0xc295f6,vision:0x009980
})

// The interior of an extrusion can put dozens of faces behind the same
// pixel. Blend only once so the entire profile stays 75% transparent.
export function extrusionMaterial(material){
  const m=material.clone()
  m.color.setHex(m.vertexColors?0xffffff:processColor.frame)
  Object.assign(m,{side:DoubleSide,metalness:.30,roughness:.58,transparent:true,
    opacity:.25,depthWrite:false,forceSinglePass:true,stencilWrite:true,
    stencilRef:1,stencilFunc:NotEqualStencilFunc,stencilZPass:ReplaceStencilOp})
  m.userData.extrusion=true
  return m
}
