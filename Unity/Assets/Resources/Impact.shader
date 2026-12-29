Shader "Ashen/Impact" {
 Properties { _Fire("Fire",Float)=0 }
 SubShader {
  Tags {"Queue"="Transparent" "RenderType"="Transparent"}
  Blend SrcAlpha OneMinusSrcAlpha
  ZWrite Off Cull Off
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "UnityCG.cginc"
   half _Fire;
   struct Out { float4 pos:SV_POSITION; fixed4 tint:COLOR; float2 uv:TEXCOORD0; };
   Out vert(appdata_full v){
     Out o;
     o.pos=UnityObjectToClipPos(v.vertex);
     o.tint=v.color;
     o.uv=v.texcoord.xy*2-1;
     return o;
   }
   fixed4 frag(Out i):SV_Target{
     if(_Fire>.5){
       float h=i.uv.y*.5+.5;
       float t=_Time.y*6+_Fire;
       float x=i.uv.x+.11*h*sin(t*1.6-7*h)+.18*h*sin(t-4*h);
       float plume=1-abs(x)*1.35-h+.14*sin(x*17+t*2-h*9)+.06*sin(33*x-t*3);
       half3 flame=lerp(half3(1,.19,.026),half3(1,.86,.39),smoothstep(.08,.76,plume));
       return half4(flame,smoothstep(.03,.31,plume)*smoothstep(0,.11,h));
     }
     return fixed4(i.tint.rgb,saturate(1-dot(i.uv,i.uv))*i.tint.a);
   }
   ENDCG
  }
 }
}
