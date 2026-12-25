import * as T from './three.module.js';
// Software WebGL only. Keep the colour AND depth of a still table during a spell.
// That lets the back of a ribbon disappear behind a stone or a seated character.
export function frozenView(renderer,track){
  const target=track(new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)}));
  target.texture.colorSpace=T.SRGBColorSpace;
  const copy=track(new T.ShaderMaterial({
    uniforms:{view:{value:target.texture},z:{value:target.depthTexture}},
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position,1.);}',
    fragmentShader:`uniform sampler2D view;uniform sampler2D z;varying vec2 st;
      void main(){gl_FragDepth=texture2D(z,st).r;gl_FragColor=texture2D(view,st);
        #include <colorspace_fragment>
      }`
  }));
  const quad=new T.Mesh(track(new T.PlaneGeometry(2,2)),copy);
  quad.frustumCulled=false;
  const scene=new T.Scene();scene.add(quad);
  let tag=null;
  return (world,cam,id)=>{
    const {width,height}=renderer.domElement;
    if(tag!==id||width!==target.width||height!==target.height){
      target.setSize(width,height);
      renderer.setRenderTarget(target);renderer.render(world,cam);renderer.setRenderTarget(null);tag=id;
    }
    renderer.render(scene,cam);
  };
}
