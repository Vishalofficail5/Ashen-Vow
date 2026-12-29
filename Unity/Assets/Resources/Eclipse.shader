Shader "Ashen/Eclipse" {
 SubShader {
 Tags {"Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox"}
 Cull Off ZWrite Off
 Pass {
 CGPROGRAM
 #pragma vertex vert
 #pragma fragment frag
 #include "UnityCG.cginc"
 struct V { float4 pos:SV_POSITION;float3 ray:TEXCOORD0; };
 V vert(float4 v:POSITION){ V o;o.pos=UnityObjectToClipPos(v);o.ray=v.xyz;return o; }
 float4 frag(V i):SV_Target{
    float3 d=normalize(i.ray);
    float3 sun=normalize(float3(-.21,.153,1));
    float r=length(d-sun)*12;
    float a=atan2(d.y-sun.y,d.x-sun.x);
    float plume=.85+.14*sin(a*23+sin(a*6))+.06*cos(71*a+_Time.y*.16);
    float3 sky=lerp(float3(.57,.37,.28),float3(.075,.087,.16),smoothstep(-.15,.54,d.y));
    sky+=float3(1,.42,.105)*plume*(.68*exp(-abs(r-1)*6)+.18*exp(-r*.68)+.49*exp(-abs(r-1)*64));
    return float4(lerp(float3(.032,.025,.036),sky,smoothstep(.966,1,r)),1);
 }
 ENDCG
 }
 }
}
