using UnityEngine;
using UnityEngine.Rendering;
using System.IO;
using static UnityEngine.Mathf;

namespace Ashen {
public sealed partial class Keep : MonoBehaviour {
    Fighter hero,guard;
    Tactics mind;
    Rig playerRig,guardRig;
    Vector3[] posts;
    Transform gate;
    Camera lens;
    AudioSource audioOut;
    ParticleSystem sparks;
    readonly float[] samples=new float[300];
    int nextSample;
    float p95;
    AudioClip swing,hit,steel;
    Light key;
    float yaw, pitch, clock, freeze, debt, kick, noteTime, focus;
    bool locked, manual, active, upper, paused, finished, diagnostics;
    int level=1;
    string note;
    Command command;
    const float Step=1f/120;
    static readonly Color gold=new Color(.93f,.79f,.53f);
    readonly FrameTiming[] timings=new FrameTiming[1];
    float cpu,gpu,frame;
    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    static void Launch(){
        if(!FindObjectOfType<Keep>()) new GameObject("Cinderfall Keep").AddComponent<Keep>();
    }
    Material Surface(int kind){
        var mat=new Material(Resources.Load<Shader>("Stone"));
        mat.SetFloat("_Kind",kind);
        mat.SetTexture("_Brick",Resources.Load<Texture2D>("Keep/brick"));
        mat.SetTexture("_Paving",Resources.Load<Texture2D>("Keep/paving"));
        mat.SetTexture("_Wear",Resources.Load<Texture2D>("Keep/weather"));
        return mat;
    }
    void OnDestroy(){playerRig?.Dispose();guardRig?.Dispose();}
    void Awake(){
        var data=Resources.Load<TextAsset>("Keep/keep");
        if(!data){enabled=false;Debug.LogError("Export the Keep with node Unity/bake.mjs before playing.");return;}
        Application.targetFrameRate=60;
        QualitySettings.vSyncCount=0;
        lens=Camera.main;
        if(!lens) lens=Pack.Child(transform,"Lens").gameObject.AddComponent<Camera>();
        if(!FindObjectOfType<AudioListener>()) lens.gameObject.AddComponent<AudioListener>();
        lens.nearClipPlane=.065f; lens.farClipPlane=220; lens.fieldOfView=59;
        lens.clearFlags=CameraClearFlags.Skybox;
        audioOut=gameObject.AddComponent<AudioSource>();
        sparks=Pack.Child(transform,"Blade impacts").gameObject.AddComponent<ParticleSystem>();
        sparks.Stop(true,ParticleSystemStopBehavior.StopEmittingAndClear);
        var emission=sparks.emission; emission.enabled=false;
        var fx=sparks.main;
        fx.playOnAwake=false; fx.loop=false; fx.maxParticles=36;
        fx.simulationSpace=ParticleSystemSimulationSpace.World; fx.gravityModifier=1.4f;
        var sr=sparks.GetComponent<ParticleSystemRenderer>();
        sr.renderMode=ParticleSystemRenderMode.Stretch; sr.velocityScale=.035f;
        sr.sharedMaterial=new Material(Resources.Load<Shader>("Impact"));
        swing=Resources.Load<AudioClip>("Keep/daviddumaisaudio");
        hit=Resources.Load<AudioClip>("Keep/olivia");
        steel=Resources.Load<AudioClip>("Keep/freesound");
        RenderSettings.skybox=new Material(Resources.Load<Shader>("Eclipse"));
        RenderSettings.ambientMode=AmbientMode.Trilight;
        RenderSettings.ambientSkyColor=new Color(.59f,.66f,.8f);
        RenderSettings.ambientEquatorColor=new Color(.44f,.4f,.4f);
        RenderSettings.ambientGroundColor=new Color(.26f,.2f,.19f);
        var reflection=new Cubemap(32,TextureFormat.RGBA32,true);
        for(int face=0;face<6;face++){
            var pixels=new Color[32*32];
            for(int y=0;y<32;y++){
                float h=face==2?1:face==3?-1:1-2*y/31f;
                var shade=Color.Lerp(new Color(.19f,.13f,.105f),new Color(.64f,.73f,.85f),.5f+.5f*h);
                shade+=new Color(.41f,.34f,.23f)*Exp(-90*(h-.18f)*(h-.18f));
                for(int x=0;x<32;x++) pixels[y*32+x]=shade;
            }
            reflection.SetPixels(pixels,(CubemapFace)face);
        }
        reflection.Apply(true,true);
        RenderSettings.defaultReflectionMode=DefaultReflectionMode.Custom;
        RenderSettings.customReflectionTexture=reflection;
        RenderSettings.fog=true;RenderSettings.fogMode=FogMode.ExponentialSquared;
        RenderSettings.fogDensity=.024f;RenderSettings.fogColor=new Color(.44f,.365f,.37f);
        key=RenderSettings.sun;
        if(!key) key=Pack.Child(transform,"Corona").gameObject.AddComponent<Light>();
        key.type=LightType.Directional;key.transform.rotation=Quaternion.Euler(37,154,0);
        key.color=new Color(1,.76f,.52f); key.intensity=1.07f; key.shadowStrength=.71f;
        RenderSettings.sun=key;
        GraphicsPreset();
        var stone=Surface(0); var armour=Surface(1); var cape=Surface(2);
        using(var r=new BinaryReader(new MemoryStream(data.bytes))){
            if(r.ReadInt32()!=103) throw new InvalidDataException("Wrong Keep format");
            int count=r.ReadInt32();
            for(int i=0;i<count;i++){
                var m=Pack.Surface(r,transform,stone);
                if(i==0) m.shadowCastingMode=ShadowCastingMode.Off;
            }
            posts=new Vector3[r.ReadInt32()];
            for(int i=0;i<posts.Length;i++) posts[i]=Pack.V(r);
            int torches=r.ReadInt32();
            for(int i=0;i<torches;i++){
                var fire=Pack.Child(transform,"Ember").gameObject.AddComponent<Light>();
                fire.transform.position=Pack.V(r);fire.range=4;fire.intensity=1.85f;
                fire.color=new Color(1,.30f,.07f);
                fire.renderMode=LightRenderMode.ForceVertex;
                var flame=new Material(sr.sharedMaterial);
                flame.SetFloat("_Fire",1+i*3.7f);
                for(int side=0;side<2;side++){
                    var glow=GameObject.CreatePrimitive(PrimitiveType.Quad);
                    Destroy(glow.GetComponent<Collider>());
                    glow.transform.SetParent(fire.transform,false);
                    glow.transform.localPosition=Vector3.up*.34f;
                    glow.transform.localRotation=Quaternion.Euler(0,90*side,0);
                    glow.transform.localScale=new Vector3(1.16f,1.42f,1);
                    glow.GetComponent<Renderer>().sharedMaterial=flame;
                }
            }
            playerRig=new Rig(r,transform,false,armour,cape);
            guardRig=new Rig(r,transform,true,armour,cape);
            if(r.BaseStream.Position!=r.BaseStream.Length) throw new InvalidDataException("Trailing data");
        }
        gate=Pack.Child(transform,"Portcullis");
        for(int i=-8;i<=8;i++){
            var bar=GameObject.CreatePrimitive(PrimitiveType.Cube);
            bar.transform.SetParent(gate,false);bar.transform.localPosition=new Vector3(i*.42f,3,0);
            bar.transform.localScale=new Vector3(.105f,6,.15f);
            bar.GetComponent<Renderer>().material.color=new Color(.12f,.10f,.09f);
        }
        Restart();
    }
    void GraphicsPreset(){
        key.shadows=level==0?LightShadows.None:level==1?LightShadows.Hard:LightShadows.Soft;
        QualitySettings.shadowDistance=level==2?48:28;
        QualitySettings.antiAliasing=level==0?0:level==1?2:4;
        QualitySettings.pixelLightCount=level==0?1:level==1?3:5;
    }
    void Restart(){
        hero=new Fighter(false,new Vector3(0,0,-15));guard=new Fighter(true,Vector3.zero);
        playerRig.Reset();guardRig.Reset();mind=new Tactics();
        paused=finished=locked=manual=active=upper=false;
        debt=freeze=kick=clock=yaw=pitch=noteTime=focus=0;
        gate.position=new Vector3(0,.64f,12);
        hero.edge=playerRig.Pose(hero,Step,0);guard.edge=guardRig.Pose(guard,Step,0);
        FrameCamera(1);
    }
    public static float Floor(float z)=>Clamp((z-10.45f)*.34906f,0,1.48f);
    void Limit(Fighter a){
        var p=a.pos;
        if(p.z< -9.69f){p.x=Clamp(p.x,-4.36f,4.36f);p.z=Max(-19,p.z);}
        else if(p.z<=9.69f){
            p=Vector3.ClampMagnitude(new Vector3(p.x,0,p.z),10.62f);
        } else if(p.z<21.6f){
            p.x=Clamp(p.x,-3.08f,3.08f);
            if(gate.position.y<2.5f) p.z=Min(10.3f,p.z);

        } else {
            var centre=new Vector3(0,0,29); p.y=0;
            p=centre+Vector3.ClampMagnitude(p-centre,8.26f);
        }
        foreach(var post in posts){
            var v=new Vector2(p.x-post.x,p.z-post.y);
            if(v.magnitude<post.z+.22f){
                v=v.normalized*(post.z+.22f);p.x=post.x+v.x;p.z=post.y+v.y;
            }
        }
        p.y=Floor(p.z); a.pos=p;
    }
    void Note(string s,float seconds=1){note=s;noteTime=seconds;}
    void Update(){
        if(reviewing){if(Input.GetKeyDown(KeyCode.Escape)) cancelReview=true;return;}
        if(captureActive){
            if(captureCombat && !finished) {
                Demonstrate();
                AdvanceFrame(1f/CaptureRate);
            }
            return;
        }
        if(Input.GetKeyDown(KeyCode.F7)||Input.GetKeyDown(KeyCode.F8)){
            StartCoroutine(ShowTakes(Input.GetKeyDown(KeyCode.F8)));return;
        }
        float dt=Min(.1f,Time.unscaledDeltaTime);
        if(Input.GetKeyDown(KeyCode.F10)) Application.Quit();
        if(Input.GetKeyDown(KeyCode.M)) audioOut.mute=!audioOut.mute;
        if(Input.GetKeyDown(KeyCode.F2)){level=(level+1)%3; GraphicsPreset();Note("Quality   "+new[]{"Low","Medium","High"}[level]);}
        if(Input.GetKeyDown(KeyCode.F3)) diagnostics=!diagnostics;
        if(Input.GetKeyDown(KeyCode.Escape)) paused=!paused;
        if((paused || finished) && (Input.GetKeyDown(KeyCode.N)||Input.GetKeyDown(KeyCode.Return)&&finished)){Restart();return;}
        if(paused && Input.GetKeyDown(KeyCode.Return)) paused=false;
        if(paused||finished) return;
        if(diagnostics){
            FrameTimingManager.CaptureFrameTimings();
            if(FrameTimingManager.GetLatestTimings(1,timings)>0){cpu=(float)timings[0].cpuFrameTime; gpu=(float)timings[0].gpuFrameTime;}
            frame=Lerp(frame,Time.unscaledDeltaTime*1000,.1f);
            samples[nextSample++]=Time.unscaledDeltaTime*1000;
            if(nextSample==samples.Length){
                System.Array.Sort(samples);
                p95=samples[284];nextSample=0;
            }
        }
        if((Input.GetKeyDown(KeyCode.Q)||Input.GetMouseButtonDown(2))&&guard.hp>0){manual=true;locked=!locked;}
        int Key(KeyCode k)=>Input.GetKey(k)?1:0;
        float turn=Key(KeyCode.RightArrow)-Key(KeyCode.LeftArrow);
        if(turn!=0){locked=false;manual=true;}
        yaw+=turn*134*dt; pitch=Clamp(pitch+(Key(KeyCode.DownArrow)-Key(KeyCode.UpArrow))*dt*3,-.82f,2.3f);
        var input=new Vector3(Key(KeyCode.D)-Key(KeyCode.A),0,Key(KeyCode.W)-Key(KeyCode.S)).normalized;
        command.direction=Quaternion.Euler(0,yaw,0)*input;
        command.block=Input.GetKey(KeyCode.K)||Input.GetMouseButton(1);
        command.sprint=Input.GetKey(KeyCode.LeftShift)||Input.GetKey(KeyCode.RightShift);
        if(Input.GetKeyDown(KeyCode.J)||Input.GetMouseButtonDown(0))
            hero.Queue(command.block?Intent.Bash:command.sprint&&input.sqrMagnitude>0?Intent.Dash:Intent.Cut,command.direction);
        if(Input.GetKeyDown(KeyCode.R)) hero.Queue(Intent.Drink,command.direction);
        if(Input.GetKeyDown(KeyCode.Space)) hero.Queue(Intent.Roll,command.direction);
        AdvanceFrame(dt);
    }
    void AdvanceFrame(float dt){
        float stopped=Min(dt,freeze);freeze-=stopped;debt+=dt-stopped;
        while(debt>=Step && freeze<=0 && !finished){
            debt-=Step;Simulate();
            if(freeze>0){float used=Min(debt,freeze);debt-=used;freeze-=used;}
        }
        FrameCamera(dt);
    }
    void OnApplicationFocus(bool has){if(!has&&!captureActive) paused=true;}
    void Simulate(){
        float dt=Step;clock+=dt;noteTime-=dt;
        hero.Advance(dt);guard.Advance(dt);
        var delta=guard.pos-hero.pos;delta.y=0;
        float d=delta.magnitude;var dir=d>.0001f?delta/d:hero.facing;
        bool alive=guard.hp>0 && hero.hp>0;
        if(alive&&!active&&d<10.4f){active=true;if(!manual) locked=true;}
        command.locked=locked;
        hero.Control(command,locked||command.block?dir:Vector3.zero,dt);
        hero.MoveBody(locked||alive&&d<3.55f&&Vector3.Dot(dir,hero.facing)>.2f?dir:Vector3.zero,d,dt);
        if(alive&&active){mind.Step(guard,-dir,d,dt);guard.MoveBody(-dir,d,dt);}
        if(alive){
            float gap=hero.state==Act.Roll?.64f:hero.state==Act.Strike&&hero.move==Move.Bash?.93f:1.37f;
            if(d<gap){hero.pos-=dir*((gap-d)*.64f);guard.pos+=dir*((gap-d)*.36f);}
        }
        Limit(hero);Limit(guard);
        var h=playerRig.Pose(hero,dt,clock);var g=guardRig.Pose(guard,dt,clock);
        if(alive){
            Resolve(hero,guard,h);
            if(guard.hp>0) Resolve(guard,hero,g);
        } else if(hero.hp<=0 || upper) finished=hero.hp<=0?hero.age>=playerRig.FallTime:guard.age>=1.13f;
        else{
            gate.position=Vector3.MoveTowards(gate.position,new Vector3(0,7,12),dt*3);
            if(hero.pos.z>16){
                upper=true; mind=new Tactics(); active=manual=locked=false;
                guard=new Fighter(true,new Vector3(0,1.48f,29));
                guardRig.Reset();guard.edge=guardRig.Pose(guard,dt,clock);
                Note("The Ash Court",2);
            }
        }
        Shader.SetGlobalVector("_HeroPos",hero.pos);Shader.SetGlobalVector("_GuardPos",guard.pos);
    }
    void Resolve(Fighter a,Fighter b,Edge e){
        if(a.state==Act.Strike&&!a.sound&&a.age>=a.Stroke.meet-.135f){
            a.sound=true;audioOut.PlayOneShot(swing,.33f);
        }
        var result=Contact.Test(a,b,e,Step,mind,out var point);
        if(captureCombat && result!=Impact.None && result!=Impact.Evade)
            Debug.Log($"Duel {clock:F2} {(a.enemy?"guard":"warrior")} {a.move} {result} | HP {hero.hp}/{guard.hp}");
        if(result==Impact.None||result==Impact.Evade) return;
        bool clang=result==Impact.Block||result==Impact.Parry||result==Impact.Break;
        audioOut.PlayOneShot(clang?steel:hit,.67f);
        freeze=result==Impact.Block?.026f:result==Impact.Parry||result==Impact.Kill?.085f:a.Stroke.shock>=40?.067f:.042f;
        kick=freeze;
        for(int i=0;i<(clang?9:4);i++){
            float angle=i*2.39996f;
            var pulse=new ParticleSystem.EmitParams{
                position=point,
                velocity=new Vector3(Cos(angle)*1.7f,.65f+.4f*i,Sin(angle)*1.7f),
                startSize=.031f,startLifetime=.11f+i*.009f,
                startColor=clang?new Color(1,.76f,.29f):new Color(.64f,.09f,.035f)
            };
            sparks.Emit(pulse,1);
        }
        if(result==Impact.Parry) Note("Parry",.61f);
        if(result==Impact.Break) Note(b.enemy?"Guard broken":"Defence broken",.75f);
        if(result==Impact.Kill){
            active=locked=false;
            if(b.enemy&&!upper) playerRig.Salute();
            if(b.enemy&&!upper) Note("Keep Guard defeated   ·   Cross the far bridge",5);
        }
    }
    void FrameCamera(float dt){
        var offset=guard.pos-hero.pos;
        float dist=offset.magnitude;
        if(locked) yaw=LerpAngle(yaw,Atan2(offset.x,offset.z)*Rad2Deg,1-Exp(-dt*9));
        focus=Lerp(focus,locked?1-SmoothStep(0,1,InverseLerp(1.45f,8,dist)):0,1-Exp(-dt*5));
        var rot=Quaternion.Euler(0,yaw,0);
        var anchor=hero.pos+Vector3.up*1.26f;
        var aim=anchor+rot*Vector3.forward*(locked?Min(2.55f,dist*.52f):2);
        var cam=rot*new Vector3(.46f+focus*.83f,1.35f+focus*1.69f+pitch,-5.14f-focus*.58f);
        float fraction=1;
        void Avoid(float x,float z,float radius){
            var v=new Vector2(cam.x,cam.z); var c=new Vector2(x-anchor.x,z-anchor.z);
            float u=Vector2.Dot(v,c)/Max(.001f,v.sqrMagnitude);
            float inside=radius*radius-(c-v*u).sqrMagnitude;
            if(inside>0 && u>0) fraction=Min(fraction,Max(.17f,u-Sqrt(inside/v.sqrMagnitude)));
        }
        foreach(var p in posts) Avoid(p.x,p.y,p.z+.18f);
        for(int s=-1;s<=1;s+=2){
            Avoid(s*5.6f,-11.48f,1.37f);Avoid(s*5.6f,-19.94f,1.2f);
            Avoid(s*7.88f,-8.84f,1.13f);Avoid(s*11.86f,-3.17f,1.37f);
            Avoid(s*11.57f,4.2f,1.55f);Avoid(s*8.21f,9.54f,1.5f);
            Avoid(s*4.98f,12,1.38f);Avoid(s*6.4f,13,2.1f);
            for(int i=0;i<9;i++){
                float a=.48f+i*.315f;
                Avoid(s*9.2f*Sin(a),29-9.2f*Cos(a),1.13f);
            }
        }
        if(gate.position.y<2.5f && cam.z>0) fraction=Min(fraction,(11.6f-anchor.z)/cam.z);
        kick=MoveTowards(kick,0,dt*.45f);
        var pos=anchor+cam*fraction+Vector3.up*(kick*Sin(Time.unscaledTime*91));
        pos.y=Max(pos.y,Floor(pos.z)+.58f);
        lens.transform.SetPositionAndRotation(pos,Quaternion.LookRotation(aim-pos));
    }
    static void Fill(Rect r,Color c){
        GUI.color=c;GUI.DrawTexture(r,Texture2D.whiteTexture);GUI.color=Color.white;
    }
    static void Bar(float x,float y,float width,float h,float value,Color c){
        Fill(new Rect(x,y,width,h),gold);
        Fill(new Rect(x+1,y+1,width-2,h-2),new Color(.075f,.05f,.06f));
        Fill(new Rect(x+2,y+2,(width-4)*Clamp01(value),h-4),c);
    }
    GUIStyle style;
    void OnGUI(){
        if(hero==null||Event.current.type!=EventType.Repaint) return;
        if(reviewing){ReviewLabel();return;}
        float scale=Min(Screen.width/960f,Screen.height/540f);
        GUI.matrix=Matrix4x4.Scale(new Vector3(scale,scale,1));
        float w=Screen.width/scale,h=Screen.height/scale;
        if(style==null) style=new GUIStyle(GUI.skin.label){alignment=TextAnchor.MiddleCenter};
        void Label(string msg,float x,float y,int size=16){
            var r=new Rect(x-320,y-18,640,36);
            style.fontSize=size;style.normal.textColor=Color.black;
            GUI.Label(r,msg,style);r.y-=1;style.normal.textColor=gold;GUI.Label(r,msg,style);
        }
        var red=new Color(.77f,.136f,.088f);
        Bar(39,26,218,16,hero.hp/hero.maxHP,red);
        Bar(39,45,169,12,hero.stamina/100,new Color(.47f,.69f,.33f));
        Bar(39,60,107,7,hero.poise/hero.Capacity,gold);
        Label("R   Ember Flask   × "+hero.flasks,110,h-29);
        Label("WASD  Move     J  Strike     K  Guard     Space  Roll     Q  Lock",w-267,h-29,14);
        Label(audioOut.mute?"M  Muted":"M  Sound on",w-86,36,14);
        if(!active) Label(upper?"A S H   C O U R T":"C I N D E R F A L L   K E E P",w/2,42,17);
        if(active){
            var p=lens.WorldToScreenPoint(guard.pos+Vector3.up*2.42f);
            if(p.z>0){
                float x=p.x/scale,y=Max(58,h-p.y/scale);
                string tell=guard.state==Act.Strike&&guard.age<guard.Stroke.meet?
                    guard.move==Move.Heavy?"Overhead":guard.move==Move.Thrust?"Thrust":
                    guard.move==Move.Pair?"Double cut":guard.move==Move.Counter?"Counter":"Slash":
                    guard.state==Act.Block?"Guarding":upper?"Court Watch":"Keep Guard";
                Label(tell,x,y-14,14);
                Bar(x-57,y,114,10,guard.hp/guard.maxHP,red);
                Bar(x-54,y+12,108,6,guard.poise/guard.Capacity,gold);
                if(locked) Label("◇",x,y+42,19);
            }
        }
        if(noteTime>0) Label(note,w/2,h-91,18);
        if(diagnostics) Label($"Frame {frame:F1} ms   p95 {p95:F1}   CPU {cpu:F1}   GPU {(gpu>0?gpu.ToString("F1"):"n/a")}",w/2,81,13);
        if(paused||finished){
            Fill(new Rect(0,0,w,h),new Color(.02f,.02f,.043f,.84f));
            Label("A S H E N   V O W",w/2,h*.31f);
            Label(finished?hero.hp>0?"Victory":"Fallen":"Paused",w/2,h*.44f,40);
            Label(finished?"Enter   Play again":"Enter   Resume      N   Restart      F2   Quality      F3   Timings",w/2,h*.61f);
        }
    }
}
}
