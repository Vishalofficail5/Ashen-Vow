Shader "Ashen/Gilt" {
 Properties {
  _MainTex("Gilt relief",2D)="white"{}
  _Reverse("Reverse",Float)=0
 }
 SubShader {
  Tags { "RenderType"="Opaque" }
  CGPROGRAM
  #pragma surface surf Standard fullforwardshadows
  #pragma target 3.0
  sampler2D _MainTex;
  float _Reverse;
  struct Input {float2 uv_MainTex;};
  void surf(Input i,inout SurfaceOutputStandard o){
   half3 rgb=tex2D(_MainTex,i.uv_MainTex).rgb;
   half gilt=smoothstep(.015,.16,rgb.r-rgb.b);
   o.Albedo=lerp(rgb,half3(.23,.127,.052),_Reverse);
   o.Metallic=lerp(.08,.68,max(gilt,_Reverse));
   o.Smoothness=lerp(.24,.59,gilt)-_Reverse*.12;
   o.Alpha=1;
  }
  ENDCG
 }
 Fallback "Diffuse"
}
