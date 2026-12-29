using UnityEngine;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using System.IO;
using System;
using System.Linq;

public static class VowTools {
    const string Hero="Assets/Resources/Hero";
    const string ScenePath="Assets/Cinderfall.unity";

    [MenuItem("Ashen Vow/Import humanoid from D drive")]
    public static void ImportHero(){
        string root=Path.GetFullPath("Local/Hero");
        if(!Directory.Exists(root)) root=@"D:\Hero";
        if(!Directory.Exists(root)) root=EditorUtility.OpenFolderPanel("Hero source folder","","");
        if(string.IsNullOrEmpty(root)) return;
        var fbx=Directory.GetFiles(root,"*",SearchOption.AllDirectories)
            .Where(s=>s.EndsWith(".fbx",StringComparison.OrdinalIgnoreCase)).ToArray();
        string selected=fbx.FirstOrDefault(p=>Path.GetFileName(p).Equals("LostWarrior.fbx",StringComparison.OrdinalIgnoreCase))
            ??(fbx.Length==1?fbx[0]:EditorUtility.OpenFilePanel("Select the rigged player FBX",root,"fbx"));
        if(string.IsNullOrEmpty(selected)) return;
        if(!fbx.Contains(selected.Replace('/','\\'),StringComparer.OrdinalIgnoreCase) &&
           !fbx.Contains(selected,StringComparer.OrdinalIgnoreCase))
            throw new IOException("Select the player from the chosen Hero folder");
        if(Directory.Exists(Hero)) throw new IOException("Existing Hero retained. Move it aside before importing another.");
        var extensions=new[]{".png",".tga",".psd",".jpg",".jpeg",".tif",".tiff",".exr",".bmp",".hdr",".dds"};
        string Dest(string source)=>Hero+"/Source/"+Path.GetRelativePath(root,source).Replace('\\','/');
        string path=Dest(selected);
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        File.Copy(selected,path);
        foreach(string file in Directory.GetFiles(root,"*",SearchOption.AllDirectories)){
            var folders=Path.GetRelativePath(root,file).Split(Path.DirectorySeparatorChar);
            if(folders.Any(part=>part.Equals("Renders",StringComparison.OrdinalIgnoreCase)||part.Equals("Animation",StringComparison.OrdinalIgnoreCase))) continue;
            if(!extensions.Contains(Path.GetExtension(file).ToLowerInvariant())) continue;
            string dest=Dest(file);
            Directory.CreateDirectory(Path.GetDirectoryName(dest));
            File.Copy(file,dest);
        }
        AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
        foreach(string guid in AssetDatabase.FindAssets("t:Texture2D",new[]{Hero})){
            var tex=AssetImporter.GetAtPath(AssetDatabase.GUIDToAssetPath(guid)) as TextureImporter;
            if(!tex) continue;
            tex.GetSourceTextureWidthAndHeight(out int width,out int height);
            if(Math.Max(width,height)>16384) throw new InvalidOperationException("Texture exceeds Unity's import limit: "+tex.assetPath);
            string map=Path.GetFileNameWithoutExtension(tex.assetPath).ToLowerInvariant();
            if(map.Contains("normal")) tex.textureType=TextureImporterType.NormalMap;
            if(new[]{"roughness","metallic","normal","opacity","displacement","ao"}.Any(term=>map.EndsWith(term))) tex.sRGBTexture=false;
            tex.maxTextureSize=16384;
            tex.npotScale=TextureImporterNPOTScale.None;
            tex.textureCompression=TextureImporterCompression.Uncompressed;
            tex.SaveAndReimport();
        }
        var importer=(ModelImporter)AssetImporter.GetAtPath(path);
        importer.meshCompression=ModelImporterMeshCompression.Off;
        importer.optimizeGameObjects=false;
        importer.importBlendShapes=true;
        importer.weldVertices=false;
        importer.skinWeights=ModelImporterSkinWeights.Custom;
        importer.maxBonesPerVertex=255; importer.minBoneWeight=0;
        importer.animationType=ModelImporterAnimationType.Human;
        importer.avatarSetup=ModelImporterAvatarSetup.CreateFromThisModel;
        importer.SaveAndReimport();
        var player=AssetDatabase.LoadAssetAtPath<GameObject>(path);
        var animator=player.GetComponentInChildren<Animator>();
        if(!animator || !animator.avatar || !animator.avatar.isValid || !animator.avatar.isHuman)
            throw new InvalidOperationException("Map the imported FBX as Humanoid in Rig > Configure and save it as "+Hero+"/Player.prefab");
        var instance=(GameObject)PrefabUtility.InstantiatePrefab(player);
        try {
            WarriorMaterials.Restore(instance);
            PrefabUtility.SaveAsPrefabAsset(instance,Hero+"/Player.prefab");
        }
        finally { UnityEngine.Object.DestroyImmediate(instance); }
        Debug.Log("Hero imported. Verify material assignments, armour, handedness and scale before release.");
    }

    [MenuItem("Ashen Vow/Build Windows player")]
    public static void Build(){BuildVerifiedPlayer();}
    public static bool BuildVerifiedPlayer(){
        var bank=AssetDatabase.LoadAssetAtPath<Ashen.WarriorLibrary>(Hero+"/Warrior.asset");
        var player=AssetDatabase.LoadAssetAtPath<GameObject>(Hero+"/Player.prefab");
        if(!bank || bank.sources!=24 || bank.entries==null || bank.entries.Length<24 ||
           bank.entries.Any(e=>e==null || !e.motion || !e.motion.humanMotion) ||
           !player || !player.GetComponentInChildren<Animator>() ||
           !AssetDatabase.LoadAssetAtPath<Texture2D>("Assets/Resources/VowShield.png"))
            throw new InvalidOperationException("Build requires Lost Warrior, shield and all 24 humanoid motion sources.");
        if(!File.Exists("Assets/Resources/Keep/keep.bytes")) throw new FileNotFoundException("Bake the Keep first");
        if(!File.Exists(ScenePath)){
            if(!EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo()) return false;
            var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Single);
            if(!EditorSceneManager.SaveScene(scene,ScenePath)) return false;
        }
        Directory.CreateDirectory("Build");
        PlayerSettings.enableFrameTimingStats=true;
        PlayerSettings.productName="Ashen Vow";
        var result=BuildPipeline.BuildPlayer(new[]{ScenePath},"Build/AshenVow.exe",BuildTarget.StandaloneWindows64,BuildOptions.None);
        if(result.summary.result!=BuildResult.Succeeded) throw new Exception("Windows build failed. Check the Unity console.");
        if(!File.Exists("Build/AshenVow.exe") || !Directory.Exists("Build/AshenVow_Data"))
            throw new IOException("Incomplete Windows player output.");
        Debug.Log("Windows player: "+Path.GetFullPath("Build/AshenVow.exe"));
        return true;
    }
}
