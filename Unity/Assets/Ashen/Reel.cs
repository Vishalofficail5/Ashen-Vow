using System.Collections;
using System.IO;
using UnityEngine;
#if UNITY_EDITOR
using UnityEditor.Media;
#endif

namespace Ashen {
public sealed partial class Keep {
    bool reviewing,cancelReview;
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
        var title=new GUIStyle(GUI.skin.label){alignment=TextAnchor.MiddleCenter,fontSize=Mathf.Max(13,h/42)};
        title.normal.textColor=gold; title.wordWrap=true;
        Fill(new Rect(0,h*.839f,w,h*.161f),new Color(.025f,.018f,.027f,.89f));
        GUI.Label(new Rect(0,h*.84f,w,h*.06f),reviewIndex,title);
        title.normal.textColor=Color.white;title.fontSize=Mathf.Max(12,h/48);
        GUI.Label(new Rect(.02f*w,.895f*h,.96f*w,.085f*h),reviewName,title);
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
        bool complete=false;
        string output=null;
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
                reviewName=clip.name;
                reviewIndex=$"ASHEN VOW     /     {i+1:00} of {list.Length:00}     /     {clip.duration:0.00} s";
                int frames=Mathf.Max(2,Mathf.CeilToInt(clip.duration*fps));
                float timer=0;
                while(timer<frames+fps*.45f){
                    if(cancelReview) yield break;
                    reviewRatio=Mathf.Clamp01(timer/(frames-1));
                    playerRig.Review(i,reviewRatio,stage);
                    var bearing=Quaternion.Euler(0,25+16*reviewRatio,0)*Vector3.forward;
                    var pivot=stage+Vector3.up*.97f;
                    lens.transform.position=pivot+bearing*5.6f+Vector3.up*.52f;
                    lens.transform.LookAt(pivot);
                    yield return end;
#if UNITY_EDITOR
                    if(record){
                        if((Screen.width&~1)!=width||(Screen.height&~1)!=height)
                            throw new IOException("Game view resized during recording");
                        pixels.ReadPixels(new Rect(0,0,width,height),0,0,false);
                        pixels.Apply(false);
                        if(!encoder.AddFrame(pixels)) throw new IOException("Failed to encode "+reviewName);
                    }
#endif
                    timer+=record?1:Time.unscaledDeltaTime*fps;
                }
                if(record&&!playerRig.ReviewMoved(i)) throw new IOException("No bone rotation in "+reviewName);
            }
            complete=true;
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
