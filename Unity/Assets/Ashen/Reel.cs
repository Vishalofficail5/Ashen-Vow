using System.Collections;
using System.IO;
using UnityEngine;
#if UNITY_EDITOR
using UnityEditor.Media;
#endif

namespace Ashen {
public sealed partial class Keep {
    bool reviewing,cancelReview;
    bool captureActive,captureCombat;
    int frameNumber;
    string frameFolder;
    const int CaptureRate=30;
    void SaveFrame(){
        var image=ScreenCapture.CaptureScreenshotAsTexture();
        if(!image) throw new IOException("Missing game frame");
        try {
            File.WriteAllBytes(Path.Combine(frameFolder,frameNumber.ToString("D6")+".jpg"),image.EncodeToJPG(96));
            frameNumber++;
        } finally { Destroy(image); }
    }

#if !UNITY_EDITOR
    IEnumerator Start(){
        var args=System.Environment.GetCommandLineArgs();
        int index=System.Array.IndexOf(args,"-vowCapture");
        if(index<0 || args.Length<=index+2) yield break;
        string mode=args[index+1];
        frameFolder=Path.GetFullPath(args[index+2]);
        if(!playerRig.Verified || Directory.Exists(frameFolder) || (mode!="review" && mode!="combat")){
            Debug.LogError("Capture requires a verified player, a new directory and review or combat.");
            Application.Quit(1); yield break;
        }
        Directory.CreateDirectory(frameFolder);
        captureActive=true;
        Application.runInBackground=true;
        Time.captureFramerate=CaptureRate;
        for(int i=0;i<6;i++) yield return null;
        Restart();
        if(mode=="review") yield return ShowTakes(false);
        else {
            captureCombat=true;
            var end=new WaitForEndOfFrame();
            int tail=0;
            int channels=(int)AudioSettings.speakerMode;
            if(channels<1 || channels>2) channels=2;
            Debug.Log($"Capture audio: {AudioSettings.outputSampleRate} Hz {channels} channels");
            bool audio=AudioRenderer.Start();
            try {
                using(var writer=audio?new BinaryWriter(File.Create(Path.Combine(frameFolder,"game.f32"))):null){
                    while(frameNumber<90*CaptureRate && tail<CaptureRate){
                        yield return end;
                        SaveFrame();
                        if(audio){
                            int samples=AudioRenderer.GetSampleCountForCaptureFrame()*channels;
                            using(var buffer=new Unity.Collections.NativeArray<float>(samples,Unity.Collections.Allocator.Temp)){
                                if(samples>0 && AudioRenderer.Render(buffer))
                                    for(int i=0;i<samples;i++) writer.Write(buffer[i]);
                            }
                        }
                        if(finished) tail++;
                    }
                }
            } finally { if(audio) AudioRenderer.Stop(); }
            Debug.Log($"Duel ended: upper={upper}, finished={finished}, health={hero.hp}/{guard.hp}");
        }
        Debug.Log($"Capture complete: {mode}, {frameNumber} frames at {CaptureRate} fps");
        Application.Quit();
    }
#endif

    // Supply ordinary player commands. Combat, AI, movement and damage run unchanged.
    int lastAttack=-1,defended=-1;
    bool dashed,bashed,dodged;
    void Demonstrate(){
        command=default;
        var delta=guard.pos-hero.pos;
        delta.y=0;
        float distance=delta.magnitude;
        var aim=delta.normalized;
        if(hero.hp<=0) return;
        if(guard.hp<=0){
            if(!upper && guard.age>2.2f){
                command.direction=(new Vector3(0,0,20)-new Vector3(hero.pos.x,0,hero.pos.z)).normalized;
                command.sprint=true;
            }
            return;
        }
        if(!hero.Ready) return;
        float incoming=guard.state==Act.Strike?guard.Stroke.meet-guard.age:10;
        if(incoming>-.15f && incoming<.29f && distance<3.5f){
            if(!dodged && bashed && hero.stamina>=24 && incoming>.13f){
                hero.Queue(Intent.Roll,Vector3.Cross(Vector3.up,aim));
                dodged=true;
            } else if(incoming<.151f || hero.state==Act.Block){
                command.block=true;
                defended=guard.serial;
            }
            return;
        }
        if(distance>1.48f) command.direction=aim;
        if(distance>4) command.sprint=true;
        if(lastAttack==hero.serial || hero.stamina<34) return;
        if(!dashed && distance<3.6f && distance>2.45f){
            command.sprint=true;
            hero.Queue(Intent.Dash,aim); dashed=true;
        } else if(distance<1.77f && (defended>=0 || clock>7)){
            if(!bashed && distance<1.6f){
                command.block=true;
                hero.Queue(Intent.Bash,aim); bashed=true;
            } else hero.Queue(Intent.Cut,aim);
        } else return;
        lastAttack=hero.serial;
    }
#if UNITY_EDITOR
    IEnumerator Start(){
        if(!UnityEditor.SessionState.GetBool("Vow.Record",false)) yield break;
        UnityEditor.SessionState.SetBool("Vow.Record",false);
        yield return null;
        yield return null;
        yield return ShowTakes(true);
    }
#endif
    string reviewName,reviewIndex;
    float reviewRatio;
    void ReviewLabel(){
        var w=Screen.width;var h=Screen.height;
        var title=new GUIStyle(GUI.skin.label){alignment=TextAnchor.MiddleCenter,fontSize=Mathf.Max(13,h/47)};
        title.normal.textColor=gold; title.wordWrap=true;
        Fill(new Rect(0,h*.839f,w,h*.161f),new Color(.038f,.034f,.05f,.96f));
        GUI.Label(new Rect(0,h*.84f,w,h*.06f),reviewIndex,title);
        title.normal.textColor=new Color(1,.96f,.86f);title.fontSize=Mathf.Max(16,h/29);
        title.fontStyle=FontStyle.Bold;
        GUI.Label(new Rect(.02f*w,.886f*h,.96f*w,.085f*h),reviewName,title);
        Fill(new Rect(0,h*.835f,w*reviewRatio,3),gold);
    }
    IEnumerator ShowTakes(bool record){
        var list=playerRig.Takes;
        if(!playerRig.HasHero||list.Length==0||record&&!playerRig.Verified){
            Debug.LogError("Review requires a hero and clips. Recording requires the verified Lost Warrior library.");
            yield break;
        }
        const int fps=30;
        int oldRate=Time.captureFramerate;
#if UNITY_EDITOR
        bool complete=false;
        string output=null;
#endif
        Texture2D pixels=null;
        int width=Screen.width&~1,height=Screen.height&~1;
#if UNITY_EDITOR
        MediaEncoder encoder=null;
#else
        if(record){Debug.LogWarning("Use the Unity Editor for MP4 recording.");yield break;}
#endif
        var end=new WaitForEndOfFrame();
        Vector3 stage=new Vector3(0,0,-3);
        float oldFov=lens.fieldOfView;
        var oldPos=lens.transform.position;var oldRot=lens.transform.rotation;
        reviewing=true;cancelReview=false;guardRig.Visible(false);
        try {
#if UNITY_EDITOR
            if(record){
                Directory.CreateDirectory("Recordings");
                output=Path.GetFullPath("Recordings/Hero-"+System.DateTime.Now.ToString("yyyyMMdd-HHmmss")+"-partial.mp4");
                var options=new VideoTrackAttributes{
                    width=(uint)width,height=(uint)height,frameRate=new MediaRational(fps),includeAlpha=false
                };
                encoder=new MediaEncoder(output,options);
                pixels=new Texture2D(width,height,TextureFormat.RGBA32,false);
                Time.captureFramerate=fps;
            }
#endif
            lens.fieldOfView=39;
            Shader.SetGlobalVector("_HeroPos",stage);
            Shader.SetGlobalVector("_GuardPos",Vector3.down*100);
            for(int i=0;i<list.Length;i++){
                var clip=list[i];
                reviewName=clip.name.Split(new[]{"  /  "},System.StringSplitOptions.None)[0]
                    .Replace(" unity","").Replace(" ue5","");
                if(captureActive) Debug.Log($"Take {i+1} frame {frameNumber}: {reviewName}");
                reviewIndex=$"ASHEN VOW     /     {i+1:00} of {list.Length:00}     /     {clip.duration:0.00} s";
                int frames=Mathf.Max(2,Mathf.CeilToInt(clip.duration*fps));
                void FrameTake(float phase,float distance){
                    var bearing=Quaternion.Euler(0,Mathf.SmoothStep(-15,5,phase),0)*Vector3.forward;
                    var pivot=stage+Vector3.up*.88f;
                    lens.transform.position=pivot+bearing*5.15f+Vector3.up*.66f;
                    lens.transform.LookAt(pivot);
                    lens.transform.position-=lens.transform.forward*distance;
                }
                // Keep the entire strike in view without changing zoom during the take.
                float clearance=0;
                for(int frame=0;frame<frames;frame++){
                    float phase=(float)frame/(frames-1);
                    playerRig.Review(i,phase,stage);
                    FrameTake(phase,0);
                    clearance=Mathf.Max(clearance,playerRig.CameraClearance(lens));
                }
                float timer=0;
                while(timer<frames+fps*.45f){
                    if(cancelReview) yield break;
                    reviewRatio=Mathf.Clamp01(timer/(frames-1));
                    playerRig.Review(i,reviewRatio,stage);
                    FrameTake(reviewRatio,clearance);
                    yield return end;
                    if(captureActive) SaveFrame();
#if UNITY_EDITOR
                    if(record){
                        if((Screen.width&~1)!=width||(Screen.height&~1)!=height)
                            throw new IOException("Game view resized during recording");
                        pixels.ReadPixels(new Rect(0,0,width,height),0,0,false);
                        pixels.Apply(false);
                        if(!encoder.AddFrame(pixels)) throw new IOException("Failed to encode "+reviewName);
                    }
#endif
                    timer+=record||captureActive?1:Time.unscaledDeltaTime*fps;
                }
                if((record||captureActive)&&!playerRig.ReviewMoved(i)) throw new IOException("No bone rotation in "+reviewName);
            }
#if UNITY_EDITOR
            complete=true;
#endif
        } finally {
            reviewing=false;Time.captureFramerate=oldRate;
            guardRig.Visible(true);playerRig.Reset();
            lens.fieldOfView=oldFov;lens.transform.SetPositionAndRotation(oldPos,oldRot);
            playerRig.Pose(hero,Step,clock);
            Shader.SetGlobalVector("_HeroPos",hero.pos);Shader.SetGlobalVector("_GuardPos",guard.pos);
            if(pixels) Destroy(pixels);
#if UNITY_EDITOR
            encoder?.Dispose();
            if(record && complete){
                string ready=output.Replace("-partial.mp4",".mp4");
                File.Move(output,ready);
                UnityEditor.EditorUtility.RevealInFinder(ready);
                Debug.Log("Recorded "+list.Length+" takes to "+ready);
            }
#endif
        }
    }
}
}
