using UnityEngine;
using UnityEditor;
using System;
using System.IO;
using System.Collections.Generic;

public static class WarriorMaterials {
    const string Root="Assets/Resources/Hero";
    // Preserve the imported material. Fill empty slots using the supplied FBM
    // directory and texture folders, without modifying the source FBX.
    public static void Restore(GameObject instance){
        var maps=new Dictionary<string,Texture2D>(StringComparer.OrdinalIgnoreCase);
        foreach(var guid in AssetDatabase.FindAssets("t:Texture2D",new[]{VowTools.Source})){
            var path=AssetDatabase.GUIDToAssetPath(guid);
            if(AssetImporter.GetAtPath(path) is TextureImporter)
                maps[Path.GetFileNameWithoutExtension(path)]=AssetDatabase.LoadAssetAtPath<Texture2D>(path);
        }
        var names=new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase){
            {"Body","Body"},{"Legs","Legs"},{"Head","Head"},{"Arms","Arms"},{"Nails","Nails"},
            {"Blade","Blade"},{"Steel1","Steel"},{"Steel2","Steel"},{"Gold","Gold"},
            {"Strip2","Strip"},{"Tasset","Tasset"},{"TassetWaist","Tasset"},{"Pauldron","Pauldron"},
            {"WoodSword","Wood"},{"Boots","Boots"},{"Greave1","Boots"},{"Strip1","Strip1"},
            {"Metal5","Metal"},{"Leather01","Strip"},{"GauntletInside","Strip"},
            {"Red Cloth","Tasset"},{"Yellow Cloth","Tasset"},{"Trouser.001","Strip"}
        };
        var made=new Dictionary<Material,Material>();
        foreach(var renderer in instance.GetComponentsInChildren<Renderer>(true)){
            var materials=renderer.sharedMaterials;
            for(int i=0;i<materials.Length;i++){
                var original=materials[i];
                if(!original || !names.TryGetValue(original.name,out var key)) continue;
                if(made.TryGetValue(original,out var prior)){materials[i]=prior;continue;}
                var copy=new Material(original);
                void Assign(string slot,string map,string keyword=null){
                    if(copy.HasProperty(slot) && !copy.GetTexture(slot) && maps.TryGetValue(map,out var tex)){
                        copy.SetTexture(slot,tex);
                        if(keyword!=null) copy.EnableKeyword(keyword);
                    }
                }
                Assign("_MainTex",key=="Head"?"HeadDiffuseBlack":key=="Blade"?"Albedo":key+"Diffuse");
                Assign("_BumpMap",key+"Normal","_NORMALMAP");
                Assign("_MetallicGlossMap",key=="Blade"?"Metallic":key+"Metallic","_METALLICGLOSSMAP");
                Assign("_OcclusionMap",key+"AO");
                if(copy.HasProperty("_Glossiness")) copy.SetFloat("_Glossiness",key switch {
                    "Gold"=>.58f,"Steel"=>.51f,"Metal"=>.43f,"Boots"=>.39f,_=>.23f
                });
                if(key=="Gold" || key=="Steel" || key=="Metal" || key=="Boots"){
                    copy.color=Color.white;
                    copy.SetFloat("_GlossMapScale",key=="Gold"?.64f:.49f);
                }
                if(original.name=="Red Cloth") copy.color=new Color(.87f,.14f,.19f);
                if(original.name=="Yellow Cloth") copy.color=new Color(1,.72f,.23f);
                var file=Root+"/"+original.name+".mat";
                AssetDatabase.CreateAsset(copy,file);
                materials[i]=made[original]=copy;
            }
            renderer.sharedMaterials=materials;
        }
    }
}
