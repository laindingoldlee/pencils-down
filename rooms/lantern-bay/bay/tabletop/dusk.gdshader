shader_type sky;
void sky(){
    float h=max(EYEDIR.y,0.);
    vec3 haze=vec3(.91,.52,.32);
    vec3 c=mix(haze,vec3(.25,.39,.59),smoothstep(.0,.135,h));
    c=mix(c,vec3(.052,.106,.224),smoothstep(.08,.49,h));
    float moon=length(EYEDIR-normalize(vec3(-.209,.136,-1.)));
    c+=vec3(.94,.94,.8)*(1.-smoothstep(.027,.029,moon))+.22*exp(-moon*12.);
    COLOR=c;
}
