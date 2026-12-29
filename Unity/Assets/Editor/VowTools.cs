using UnityEngine;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEditor.Build.Reporting;
using System.IO;
using System;
using System.Linq;

public static class VowTools {
    const string Hero="Assets/Resources/Hero";
    public const string Source="Assets/WarriorSources/Hero";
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
        if(File.Exists(Hero+"/Player.prefab")) throw new IOException("Existing Hero retained. Move it aside before importing another.");
        var extensions=new[]{".png",".tga",".psd",".jpg",".jpeg",".tif",".tiff",".exr",".bmp",".hdr",".dds"};
        string Dest(string source)=>Source+"/"+Path.GetRelativePath(root,source).Replace('\\','/');
        string path=Dest(selected);
        Directory.CreateDirectory(Hero);
        Directory.CreateDirectory(Path.GetDirectoryName(path));
        if(!File.Exists(path)) File.Copy(selected,path);
        else if(WarriorImport.Digest(path)!=WarriorImport.Digest(selected))
            throw new IOException("Different local hero already present.");
        foreach(string file in Directory.GetFiles(root,"*",SearchOption.AllDirectories)){
            var folders=Path.GetRelativePath(root,file).Split(Path.DirectorySeparatorChar);
            if(folders.Any(part=>part.Equals("Renders",StringComparison.OrdinalIgnoreCase)||part.Equals("Animation",StringComparison.OrdinalIgnoreCase))) continue;
            if(!extensions.Contains(Path.GetExtension(file).ToLowerInvariant())) continue;
            string dest=Dest(file);
            Directory.CreateDirectory(Path.GetDirectoryName(dest));
            if(!File.Exists(dest)) File.Copy(file,dest);
        }
        AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
        var importer=(ModelImporter)AssetImporter.GetAtPath(path);
        importer.meshCompression=ModelImporterMeshCompression.Off;
        importer.optimizeGameObjects=false;
        importer.importBlendShapes=true;
        importer.importAnimation=false;
        importer.weldVertices=false;
        importer.skinWeights=ModelImporterSkinWeights.Custom;
        importer.maxBonesPerVertex=255; importer.minBoneWeight=0;
        bool warrior=Path.GetFileName(path).Equals("LostWarrior.fbx",StringComparison.OrdinalIgnoreCase);
        importer.animationType=warrior?ModelImporterAnimationType.Generic:ModelImporterAnimationType.Human;
        importer.avatarSetup=warrior?ModelImporterAvatarSetup.NoAvatar:ModelImporterAvatarSetup.CreateFromThisModel;
        if(AssetDatabase.WriteImportSettingsIfDirty(path))
            AssetDatabase.ImportAsset(path,ImportAssetOptions.ForceSynchronousImport);
        SaveHero(path,warrior);
    }
    public static void RefreshLostWarrior(){
        string path=Directory.GetFiles(Source,"LostWarrior.fbx",SearchOption.AllDirectories).Single().Replace('\\','/');
        var prefab=AssetDatabase.LoadAssetAtPath<GameObject>(Hero+"/Player.prefab");
        if(!prefab || AssetDatabase.GetAssetPath(prefab.GetComponent<Animator>().avatar)!=Hero+"/LostWarrior.asset")
            throw new IOException("Only the generated Lost Warrior prefab can be refreshed");
        SaveHero(path,true);
        WarriorImport.Import();
    }
    static void SaveHero(string path,bool warrior){
        var player=AssetDatabase.LoadAssetAtPath<GameObject>(path);
        var instance=UnityEngine.Object.Instantiate(player);
        instance.name=player.name;
        try {
            if(warrior) CreateAvatar(instance);
            var animator=instance.GetComponentInChildren<Animator>();
            if(!animator || !animator.avatar || !animator.avatar.isValid || !animator.avatar.isHuman)
                throw new InvalidOperationException("Invalid avatar for "+path);
            // The original display sword is attached to the root, independent of the hand.
            foreach(var part in instance.GetComponentsInChildren<Transform>(true))
                if(part.name.StartsWith("Sword.003") && part.parent.name=="Bones") part.gameObject.SetActive(false);
            WarriorMaterials.Restore(instance);
            PrefabUtility.SaveAsPrefabAsset(instance,Hero+"/Player.prefab");
        }
        finally { UnityEngine.Object.DestroyImmediate(instance); }
        Debug.Log("Hero imported. Verify material assignments, armour, handedness and scale before release.");
    }

    static void CreateAvatar(GameObject instance){
        var parts=instance.GetComponentsInChildren<Transform>(true);
        // fixed: several armour meshes share names with the joints that carry them.
        foreach(var part in parts)
            if(part.GetComponent<Renderer>()) part.name+=" mesh";
        var map=LostWarriorBones();
        Transform Joint(string name)=>parts.SingleOrDefault(t=>t.name==name)
            ??throw new InvalidOperationException("Missing joint "+name);
        foreach(string side in new[]{"L.","R."}){
            var knee=Joint(side+"Foot").parent;
            knee.name=side+"Leg.001";
            knee.parent.name=side+"Leg";
        }
        foreach(var bone in map) Joint(bone.boneName);
        var hips=Joint("Bones.001");
        foreach(var t in parts){
            if(t.name=="TassetFront mesh" || t.name=="TassetBack mesh") t.SetParent(hips,true);
            if(t.name!="L.Gauntlet.001 mesh" && t.name!="Waist mesh") continue;
            // fixed: the FBX leaves these rigid parts unweighted, so Unity binds them to the scene root.
            var renderer=t.GetComponent<SkinnedMeshRenderer>();
            var bones=renderer.bones;
            var anchor=Ashen.Pack.Child(t.parent,t.name+" anchor");
            anchor.SetPositionAndRotation(bones[0].position,bones[0].rotation);
            anchor.localScale=Vector3.one*(bones[0].lossyScale.x/t.parent.lossyScale.x);
            bones[0]=anchor;
            renderer.bones=bones;
            renderer.rootBone=anchor;
            renderer.updateWhenOffscreen=true;
        }
        var right=(Joint("R.Leg").position-Joint("L.Leg").position).normalized;
        var up=(Joint("Head.002").position-hips.position).normalized;
        var armature=Joint("Armature");
        armature.rotation=Quaternion.Inverse(Quaternion.LookRotation(Vector3.Cross(right,up),up))*armature.rotation;
        void Aim(string start,string end,Vector3 axis){
            var t=Joint(start);
            t.rotation=Quaternion.FromToRotation(Joint(end).position-t.position,axis)*t.rotation;
        }
        foreach(string side in new[]{"L.","R."}){
            var axis=side=="L."?Vector3.left:Vector3.right;
            Aim(side+"Arm",side+"Arm.001",axis);
            Aim(side+"Arm.001",side+"Hand",axis);
            Aim(side+"Hand",side+"Finger.003",axis);
            Aim(side+"Leg",side+"Leg.001",Vector3.down);
            Aim(side+"Leg.001",side+"Foot",Vector3.down);
            Aim(side+"Foot",side+"Foot.001",new Vector3(0,-.38f,1));
        }
        var description=new HumanDescription{
            human=map,
            skeleton=instance.GetComponentsInChildren<Transform>(true).Select(t=>new SkeletonBone{name=t.name,position=t.localPosition,
                rotation=t.localRotation,scale=t.localScale}).ToArray(),
            upperArmTwist=.5f,lowerArmTwist=.5f,upperLegTwist=.5f,lowerLegTwist=.5f,
            armStretch=.05f,legStretch=.05f
        };
        var avatar=AvatarBuilder.BuildHumanAvatar(instance,description);
        if(!avatar || !avatar.isValid || !avatar.isHuman)
            throw new InvalidOperationException("Unity could not map Lost Warrior's joints");
        avatar.name="Lost Warrior";
        AssetDatabase.CreateAsset(avatar,Hero+"/LostWarrior.asset");
        var animator=instance.GetComponent<Animator>();
        if(!animator) animator=instance.AddComponent<Animator>();
        animator.avatar=avatar;
        Debug.Log($"Mapped Lost Warrior, scale {animator.humanScale}, hips {hips.position}, feet {Joint("R.Foot").position}");
    }

    static HumanBone[] LostWarriorBones(){
        var bones=new System.Collections.Generic.List<HumanBone>();
        void Bind(string human,string source){
            int index=(int)Enum.Parse(typeof(HumanBodyBones),human);
            bones.Add(new HumanBone{humanName=HumanTrait.BoneName[index],boneName=source,
                limit=new HumanLimit{useDefaultValues=true}});
        }
        Bind("Hips","Bones.001"); Bind("Spine","Spine"); Bind("Chest","Spine.001");
        Bind("UpperChest","Spine.002"); Bind("Neck","Head"); Bind("Head","Head.002");
        foreach(string side in new[]{"Left","Right"}){
            string prefix=side[0]+".";
            Bind(side+"Shoulder",prefix+"Shoulder");
            Bind(side+"UpperArm",prefix+"Arm"); Bind(side+"LowerArm",prefix+"Arm.001");
            Bind(side+"Hand",prefix+"Hand");
            Bind(side+"UpperLeg",prefix+"Leg"); Bind(side+"LowerLeg",prefix+"Leg.001");
            Bind(side+"Foot",prefix+"Foot"); Bind(side+"Toes",prefix+"Foot.001");
            string[] fingers={"Ring","Middle","Thumb","Index","Little"};
            string[] joints={"Proximal","Intermediate","Distal"};
            for(int i=0;i<15;i++)
                Bind(side+fingers[i/3]+joints[i%3],prefix+"Finger"+(i==0?"":"."+i.ToString("000")));
        }
        return bones.ToArray();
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
        var result=BuildPipeline.BuildPlayer(new[]{ScenePath},"Build/AshenVow.exe",BuildTarget.StandaloneWindows64,BuildOptions.CompressWithLz4);
        if(result.summary.result!=BuildResult.Succeeded) throw new Exception("Windows build failed. Check the Unity console.");
        if(!File.Exists("Build/AshenVow.exe") || !Directory.Exists("Build/AshenVow_Data"))
            throw new IOException("Incomplete Windows player output.");
        Debug.Log("Windows player: "+Path.GetFullPath("Build/AshenVow.exe"));
        return true;
    }
}

class WarriorTextureImport : AssetPostprocessor {
    void OnPreprocessTexture(){
        if(!assetPath.StartsWith(VowTools.Source+"/",StringComparison.Ordinal)) return;
        var tex=(TextureImporter)assetImporter;
        string map=Path.GetFileNameWithoutExtension(assetPath).ToLowerInvariant();
        if(map.Contains("normal")) tex.textureType=TextureImporterType.NormalMap;
        if(new[]{"roughness","metallic","normal","opacity","displacement","ao"}.Any(term=>map.Contains(term)))
            tex.sRGBTexture=false;
        tex.maxTextureSize=16384;
        tex.npotScale=TextureImporterNPOTScale.None;
        tex.textureCompression=TextureImporterCompression.Uncompressed;
    }
}
