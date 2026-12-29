Shader "Ashen/Impact" {
 SubShader {
  Tags {"Queue"="Transparent" "RenderType"="Transparent"}
  Blend SrcAlpha OneMinusSrcAlpha
  ZWrite Off Cull Off
  Pass {
   CGPROGRAM
   #pragma vertex vert
   #pragma fragment frag
   #include "UnityCG.cginc"
   struct Out { float4 pos:SV_POSITION; fixed4 tint:COLOR; float2 uv:TEXCOORD0; };
   Out vert(appdata_full v){
     Out o;
     o.pos=UnityObjectToClipPos(v.vertex);
     o.tint=v.color;
     o.uv=v.texcoord.xy*2-1;
     return o;
   }
   fixed4 frag(Out i):SV_Target{
     return fixed4(i.tint.rgb,saturate(1-dot(i.uv,i.uv))*i.tint.a);
   }
   ENDCG
  }
 }
}
