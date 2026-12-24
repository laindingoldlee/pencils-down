shader_type spatial;
render_mode unshaded, fog_disabled;
uniform sampler2D inn : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform bool cinematic=false;
uniform float flame=1.;
void fragment(){
    vec3 c=textureLod(inn,UV,1.08).rgb;
    // Soft falloff around the practicals on the back wall.
    vec2 p=(UV-.5)*vec2(2.,1.);
    float m=exp(-dot(p-vec2(-.375,-.054),p-vec2(-.375,-.054))*110.);
    vec2 a=(vec2(abs(p.x),p.y)-vec2(.665,-.079));
    float lamp=exp(-dot(a,a)*64.);
    c=c*vec3(.87,.86,.935);
    c+=vec3(1.,.558,.162)*lamp*(.145+.086*c.r)*flame;
    c+=vec3(.135,.203,.307)*m*.32;
    if(cinematic){
        c*=vec3(.855,.925,1.03);
        c+=vec3(.16,.27,.49)*m*.38+vec3(.24,.115,.036)*lamp*flame;
    }
    ALBEDO=c;
}
