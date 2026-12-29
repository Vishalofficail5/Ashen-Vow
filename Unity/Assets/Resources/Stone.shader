Shader "Ashen/Keep" {
 Properties {
 _Paving("Paving",2D)="white"{}
 _Brick("Brick",2D)="white"{}
 _Wear("Patina",2D)="gray"{}
 _Kind("Surface",Float)=0
 _Motion("Cape billow",Float)=0
 }
 SubShader {
 Tags { "RenderType"="Opaque" }
 Cull Off
 CGPROGRAM
 #pragma surface surf Standard fullforwardshadows vertex:deform addshadow
 #pragma target 3.0
 sampler2D _Paving,_Brick,_Wear;
 float _Kind,_Motion;
 float4 _HeroPos,_GuardPos;
 struct Input {float4 color:COLOR; float3 worldPos; float3 worldNormal; float3 viewDir; float facing:VFACE;};
 void deform(inout appdata_full v) {
    if(_Kind>1.5){
       float u=v.vertex.x, s=saturate((.64-v.vertex.y)*.74);
       float wave=.049*sin(14*u+3*s+_Time.y*2.43)+.022*sin(28*u-3*s+_Time.y*1.8);
       v.vertex.x=u*(.56+.64*s)-s*s*(.22+.12*sin(_Time.y*2.7));
       v.vertex.y+=s*s*(.078*sin(6*u+3.5*_Time.y)+.36*_Motion);
       v.vertex.z-=.196-.12*u*u+wave*(.69+.9*s)+s*(.33+.46*_Motion)+s*s*.09*cos(2*_Time.y+4*u);
       v.normal=normalize(float3(-.7*cos(14*u+3*s+_Time.y*2.43),.35,-1));
    }
 }
 void surf(Input IN,inout SurfaceOutputStandard o){
    float3 p=IN.worldPos;
    float3 n=normalize(IN.worldNormal)*sign(IN.facing);
    float3 an=abs(n);
    float2 uv=an.y>.67?p.xz:(an.x>an.z?p.zy:p.xy);
    half3 tint=IN.color.rgb;
    half wear=tex2D(_Wear,uv*.23).r;
    half metal=(_Kind>.5 && _Kind<1.5)?step(.5,IN.color.a):0;
    half rim=pow(1-saturate(abs(dot(n,normalize(IN.viewDir)))),3);
    half occlusion=1;
    if(_Kind<.5){
      half3 tex=an.y>.67?tex2D(_Paving,uv*.18).rgb:tex2D(_Brick,uv*.18).rgb;
      // The red channel stores stone brightness. Green and blue are relief slopes.
      half grain=tex2D(_Wear,uv*.83).g;
      half relief=dot(tex.gb-.5,half2(-.34,.62));
      tint*=saturate(.21+tex.r*1.13+relief+.31*(grain-.5));
      tint*=lerp(half3(.48,.53,.63),half3(.88,.88,.91),smoothstep(.2,.78,wear));
      if(an.y>.96 && abs(p.y)<.01){
         float radius=length(p.xz);
         float band=min(abs(radius-6.45),abs(radius-6.7));
         half inlay=1-smoothstep(.015,.032,band);
         tint=lerp(tint,half3(.58,.39,.19)*(.55+wear),inlay);
         metal=inlay;
      }
      float3 a=p-_HeroPos.xyz,b=p-_GuardPos.xyz;
      occlusion=1-.56*exp(-min(dot(a,a),dot(b,b))*2.8);
      tint*=occlusion;
      tint=lerp(tint,half3(.40,.39,.46),.22*saturate((length(p-_WorldSpaceCameraPos)-14)*.028)*exp(-max(p.y,0)*.12));
    }
    half scratch=smoothstep(.77,.91,tex2D(_Wear,uv*float2(1.5,16)).r)*metal;
    o.Albedo=tint*(.85+.25*wear)+scratch*.1;
    o.Metallic=metal*.76;
    o.Smoothness=lerp(.12,.57,metal)+wear*.13-scratch*.2;
    o.Occlusion=occlusion*(.8+.2*wear);
    o.Emission=_Kind>.5?rim*half3(.16,.106,.071)+step(2.9,IN.color.a)*tint*.54:0;
    o.Alpha=1;
 }
 ENDCG
 }
 Fallback "Diffuse"
}
