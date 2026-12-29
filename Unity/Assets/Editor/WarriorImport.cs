using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Security.Cryptography;
using UnityEditor;
using UnityEngine;
using Ashen;

public static class WarriorImport {
    const string MotionRoot="Assets/WarriorSources";
    const string LibraryPath="Assets/Resources/Hero/Warrior.asset";
    [Serializable] class Spec { public string file,role,sha256; public long bytes; }
    [Serializable] class ListSpec { public Spec[] files; }
    static string Digest(string path){
        using(var stream=File.OpenRead(path))
        using(var sha=SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-","").ToLowerInvariant();
    }
    static string Require(string source,Spec item){
        var matches=Directory.GetFiles(source,item.file,SearchOption.AllDirectories);
        var path=matches.FirstOrDefault(p=>new FileInfo(p).Length==item.bytes && Digest(p)==item.sha256);
        if(path==null) throw new IOException("Missing or modified Drive FBX: "+item.file);
        return path;
    }

    [MenuItem("Ashen Vow/Build Windows game and record Lost Warrior")]
    public static void BuildAndRecord(){
        if(EditorApplication.isPlayingOrWillChangePlaymode) throw new InvalidOperationException("Exit Play mode before building.");
        if(EditorUserBuildSettings.activeBuildTarget!=BuildTarget.StandaloneWindows64)
            throw new InvalidOperationException("Select Windows x86_64 as the active build target.");
        Import();
        if(!VowTools.BuildVerifiedPlayer()) return;
        // Start on a fresh editor update after the player build restores the scene.
        EditorApplication.delayCall+=BeginReview;
    }

    [MenuItem("Ashen Vow/Import and record Lost Warrior")]
    public static void Record(){
        if(EditorApplication.isPlayingOrWillChangePlaymode) throw new InvalidOperationException("Stop Play mode before importing.");
        Import();
        BeginReview();
    }
    static void BeginReview(){
        EditorApplication.ExecuteMenuItem("Window/General/Game");
        SessionState.SetBool("Vow.Record",true);
        EditorApplication.isPlaying=true;
    }

    [MenuItem("Ashen Vow/Import Lost Warrior and 24 FBXs")]
    public static void Import(){
        var manifest=JsonUtility.FromJson<ListSpec>(File.ReadAllText("LostWarrior.json")).files;
        if(manifest.Length!=25 || manifest.Select(s=>s.sha256).Distinct().Count()!=25)
            throw new InvalidDataException("Incomplete Drive manifest");
        var model=manifest.Single(s=>s.role=="Hero");
        var motions=manifest.Where(s=>s.role!="Hero").ToArray();
        Require("Local/Hero",model);
        var input=motions.Select(s=>Require("Local/Motions",s)).ToArray();
        if(!File.Exists("Assets/Resources/Keep/keep.bytes")) throw new IOException("Bake the Keep first");
        if(!File.Exists("Assets/Resources/Hero/Player.prefab")) VowTools.ImportHero();
        var hero=AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Resources/Hero/Player.prefab");
        var actor=hero?hero.GetComponentInChildren<Animator>():null;
        if(!actor || !actor.isHuman || !actor.avatar || !actor.avatar.isValid ||
           !hero.GetComponentsInChildren<SkinnedMeshRenderer>(true).Any(s=>s.bones.Length>0))
            throw new InvalidDataException("LostWarrior.fbx requires a bound skeleton and valid Humanoid Avatar. Check Rig > Configure.");
        Require("Assets/Resources/Hero/Source",model);
        string original=AssetDatabase.GetAssetPath(actor.avatar);
        if(!File.Exists(original)||Digest(original)!=model.sha256)
            throw new InvalidDataException("Player avatar does not come from LostWarrior.fbx");
        Directory.CreateDirectory(MotionRoot);
        for(int i=0;i<input.Length;i++){
            string dest=MotionRoot+"/"+motions[i].file;
            if(!File.Exists(dest)) File.Copy(input[i],dest);
            else if(Digest(dest)!=motions[i].sha256) throw new IOException("Conflicting "+dest);
        }
        AssetDatabase.Refresh(ImportAssetOptions.ForceSynchronousImport);
        var entries=new List<WarriorLibrary.Entry>();
        var failures=new List<string>();
        foreach(var spec in motions){
            string path=MotionRoot+"/"+spec.file;
            var modelImporter=(ModelImporter)AssetImporter.GetAtPath(path);
            if(modelImporter.animationType!=ModelImporterAnimationType.Human || !modelImporter.importAnimation ||
                modelImporter.animationCompression!=ModelImporterAnimationCompression.Off){
                modelImporter.importAnimation=true;
                modelImporter.animationType=ModelImporterAnimationType.Human;
                modelImporter.avatarSetup=ModelImporterAvatarSetup.CreateFromThisModel;
                modelImporter.animationCompression=ModelImporterAnimationCompression.Off;
                modelImporter.optimizeGameObjects=false;
                modelImporter.SaveAndReimport();
            }
            var clips=AssetDatabase.LoadAllAssetsAtPath(path).OfType<AnimationClip>()
                .Where(c=>!c.name.StartsWith("__preview__",StringComparison.OrdinalIgnoreCase))
                .OrderBy(c=>c.name).ToArray();
            if(clips.Length==0 || clips.Any(c=>!c.humanMotion || c.length<=0)){
                failures.Add(path);continue;
            }
            foreach(var clip in clips){
                string label=Path.GetFileNameWithoutExtension(spec.file).Replace("_-_"," ").Replace('_',' ');
                if(clips.Length>1) label+=" / "+clip.name;
                var entry=new WarriorLibrary.Entry{label=label,role=spec.role,motion=clip,contact=.43f};
                entries.Add(entry);
            }
        }
        if(failures.Count>0) throw new InvalidDataException("Configure these Humanoid FBXs before recording:\n"+string.Join("\n",failures));
        var library=AssetDatabase.LoadAssetAtPath<WarriorLibrary>(LibraryPath);
        if(!library){
            library=ScriptableObject.CreateInstance<WarriorLibrary>();
            AssetDatabase.CreateAsset(library,LibraryPath);
        }
        library.modelDigest=model.sha256;library.sources=motions.Length;
        library.entries=entries.ToArray();
        EditorUtility.SetDirty(library);AssetDatabase.SaveAssets();
        Debug.Log($"Lost Warrior: {library.sources} verified motion files, {entries.Count} playable takes. Play then F8 to record.");
    }
}
