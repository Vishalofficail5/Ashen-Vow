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
    internal static string Digest(string path){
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

    public static void ImportAndBuild(){
        Import();
        VowTools.Build();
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
        Require(Directory.Exists(VowTools.Source)?VowTools.Source:"Assets/Resources/Hero/Source",model);
        string original=AssetDatabase.GetAssetPath(hero.GetComponentsInChildren<SkinnedMeshRenderer>(true)
            .First(s=>s.bones.Length>0).sharedMesh);
        if(!File.Exists(original)||Digest(original)!=model.sha256)
            throw new InvalidDataException("Player mesh does not come from LostWarrior.fbx");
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
            var settings=modelImporter.clipAnimations;
            bool bakeHeight=settings.Length==0 || settings.Any(c=>!c.lockRootHeightY || !c.keepOriginalPositionY);
            if(bakeHeight || modelImporter.animationType!=ModelImporterAnimationType.Human || !modelImporter.importAnimation ||
                modelImporter.animationCompression!=ModelImporterAnimationCompression.Off){
                modelImporter.importAnimation=true;
                modelImporter.animationType=ModelImporterAnimationType.Human;
                modelImporter.avatarSetup=ModelImporterAvatarSetup.CreateFromThisModel;
                modelImporter.animationCompression=ModelImporterAnimationCompression.Off;
                modelImporter.optimizeGameObjects=false;
                if(settings.Length==0) settings=modelImporter.defaultClipAnimations;
                foreach(var take in settings){
                    take.lockRootHeightY=true;
                    take.keepOriginalPositionY=true;
                }
                modelImporter.clipAnimations=settings;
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
                var entry=new WarriorLibrary.Entry{label=label,role=spec.role,motion=clip};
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
        MeasureStrikes(hero,library);
        EditorUtility.SetDirty(library);AssetDatabase.SaveAssets();
        Debug.Log($"Lost Warrior: {library.sources} verified motion files, {entries.Count} playable takes. Play then F8 to record.");
    }
    // Use the actual hand attachments and the same avatar as the player.
    static void MeasureStrikes(GameObject hero,WarriorLibrary library){
        var model=UnityEngine.Object.Instantiate(hero);
        try {
            var actor=model.GetComponentInChildren<Animator>();
            actor.Rebind();
            var sockets=new Transform[16];
            sockets[0]=model.transform;
            sockets[14]=Pack.Child(sockets[0],"Blade");
            sockets[15]=Pack.Child(sockets[0],"Shield");
            using(var player=new WarriorPlayer(actor,sockets,library)){
                for(int i=0;i<library.entries.Length;i++){
                    var clip=library.entries[i];
                    if(!Enum.TryParse<Move>(clip.role,out var move)) continue;
                    bool bash=move==Move.Bash;
                    var socket=sockets[bash?15:14];
                    float best=float.NegativeInfinity,reach=0;
                    int count=Mathf.Max(30,Mathf.CeilToInt(clip.motion.length*60));
                    for(int frame=1;frame<count;frame++){
                        float t=(float)frame/count;
                        player.Sample(i,t,1);
                        var tip=socket.TransformPoint(Vector3.forward*(bash?.13f:1.54f));
                        float lateral=Mathf.Abs(tip.x);
                        float vertical=Mathf.Max(0,Mathf.Abs(tip.y-1)-.58f);
                        float score=tip.z-.44f*lateral-.8f*vertical-.12f*t;
                        if(score<=best || t<.11f || t>.88f) continue;
                        reach=tip.z;
                        best=score;
                        clip.contact=t;
                    }
                    Debug.Log($"Contact {clip.label} at {clip.contact:F3}, reach {reach:F2}m");
                }
            }
        } finally {UnityEngine.Object.DestroyImmediate(model);}
    }
}
