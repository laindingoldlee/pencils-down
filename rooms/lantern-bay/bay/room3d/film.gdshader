shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_test_disabled, depth_draw_never, shadows_disabled;
uniform sampler2D frame : hint_screen_texture, repeat_disable, filter_linear_mipmap;
uniform sampler2D zbuf : hint_depth_texture, repeat_disable, filter_nearest;
uniform bool close_shot=false;
uniform float frame_time=0.;
void vertex(){POSITION=vec4(VERTEX.xy,1.,1.);}
void fragment(){
 vec2 uv=SCREEN_UV;
 vec2 pc=uv-.5;
 float z=textureLod(zbuf,uv,0.).r;
 vec4 p=INV_PROJECTION_MATRIX*vec4(uv*2.-1.,z*2.-1.,1.);
 float dist=-p.z/p.w;
 float blur=close_shot?0.:smoothstep(173.,314.,dist);
 float lod=blur*1.55;
 vec3 c=textureLod(frame,uv,lod).rgb;
 vec3 highlight=vec3(0.);
 vec2 a=vec2(.996,.089);
 for(int i=0;i<12;i++){
  float k=(float(i)+.4)/12.;
  vec2 duv=a*vec2(VIEWPORT_SIZE.y/VIEWPORT_SIZE.x,1.)*k*.022;
  vec3 s=textureLod(frame,uv+duv,1.5+k*2.5).rgb;
  highlight+=s*smoothstep(.62,.93,dot(s,vec3(.299,.587,.114)));
  a=mat2(vec2(-.737369,.67549),vec2(-.67549,-.737369))*a;
 }
 c+=highlight*vec3(.017,.011,.006);
 float lum=dot(c,vec3(.213,.715,.072));
 c=mix(vec3(lum),c,.947);
 c+=vec3(.004,.009,.018)*(1.-smoothstep(.05,.46,lum));
 c+=vec3(.026,.009,-.006)*smoothstep(.42,.94,lum);
 c*=1.-.34*dot(pc,pc);
 float noise=fract(52.982*fract(dot(floor(FRAGCOORD.xy)+mod(frame_time,64.),vec2(.06711056,.00583715))));
 ALBEDO=c+(noise-.5)*.013;
}
