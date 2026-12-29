using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;
using static UnityEngine.Mathf;
namespace Ashen {
public static class Pack {
    public static Vector3 V(BinaryReader r)=>new Vector3(r.ReadSingle(),r.ReadSingle(),r.ReadSingle());
    public static Transform Child(Transform parent,string name){
        var t=new GameObject(name).transform; t.SetParent(parent,false); return t;
    }
    public static MeshRenderer Surface(BinaryReader r,Transform parent,Material material){
        int n=r.ReadInt32(),m=r.ReadInt32();
        var v=new Vector3[n];var c=new Color[n];var indices=new int[m];
        for(int i=0;i<n;i++){
            v[i]=V(r); var rgb=V(r);
            c[i]=new Color(rgb.x,rgb.y,rgb.z,r.ReadSingle());
        }
        for(int i=0;i<m;i++) indices[i]=r.ReadInt32();
        var mesh=new Mesh{indexFormat=IndexFormat.UInt32,vertices=v,colors=c,triangles=indices};
        mesh.RecalculateNormals();mesh.RecalculateBounds();mesh.UploadMeshData(true);
        var o=Child(parent,"Surface").gameObject;
        o.AddComponent<MeshFilter>().sharedMesh=mesh;
        var mr=o.AddComponent<MeshRenderer>();mr.sharedMaterial=material;
        return mr;
    }
}
public sealed class Rig {
    struct Key {
        public Vector3 p;
        public Quaternion q;
        public Key(Transform t){p=t.localPosition;q=t.localRotation;}
        public Key(BinaryReader r){
            p=Pack.V(r);var v=Pack.V(r);q=new Quaternion(v.x,v.y,v.z,r.ReadSingle());
        }
        public static Key Mix(Key a,Key b,float t)=>new Key{
            p=Vector3.Lerp(a.p,b.p,t),q=Quaternion.Slerp(a.q,b.q,t)};
    }
    [Serializable] public class Take { public string name; public int slot; public float duration,contact; }
    [Serializable] class Index { public Take[] takes; }
    public Take[] Takes {get;private set;}=Array.Empty<Take>();
    public bool HasHero=>skin!=null;
    WarriorPlayer Native=>skin?.native;
    public bool Verified=>Native!=null;
    public float CameraClearance(Camera camera)=>Native?.CameraClearance(camera)??0;
    public bool ReviewMoved(int index)=>index<nativeStart || (Verified && Native.Moved);
    int nativeStart,perform=-1;
    float saluteTime=-1;
    public void Salute(){if(Verified) saluteTime=0;}
    public void Dispose()=>Native?.Dispose();
    public float FallTime {get;private set;}=1.13f;
    public void Visible(bool visible)=>root.gameObject.SetActive(visible);
    readonly int[] current=new int[13], counter=new int[13];
    readonly System.Collections.Generic.List<int>[] choices=new System.Collections.Generic.List<int>[13];
    void Choose(int slot){
        if(choices[slot].Count>0) current[slot]=choices[slot][counter[slot]++%choices[slot].Count];
    }
    void FitEquipment(){
        skin?.Follow();
        if(bones.Length>15){
            bones[15].position=skin!=null?skin.Palm:bones[10].position;
            bones[15].localRotation*=Quaternion.Euler(0,180,0);
        }
    }
    public void Review(int index,float t,Vector3 position){
        root.SetPositionAndRotation(position,Quaternion.identity);
        if(Verified && index>=nativeStart){
            Native.Sample(index-nativeStart,t,1);
            Native.CheckMotion(t==0);
            return;
        }
        for(int i=0;i<bones.Length;i++){
            var k=Sample(index+13,t,i);
            bones[i].SetLocalPositionAndRotation(k.p,k.q);
        }
        cloth.SetFloat("_Motion",Takes[index].slot==12?Sin(t*PI):.1f);
        FitEquipment();
    }
    readonly Transform[] bones;
    readonly Key[] start;
    readonly Key[][] clips;
    readonly Transform root;
    readonly Vector3[] planted=new Vector3[2];
    readonly bool[] held=new bool[2];
    readonly HeroSkin skin;
    readonly Material cloth;
    int last=-1;
    float sway;
    Quaternion entry;
    public Rig(BinaryReader r,Transform arena,bool enemy,Material metal,Material cape){
        root=Pack.Child(arena,enemy?"Keep Guard":"Vow");
        cloth=new Material(cape);
        bones=new Transform[r.ReadInt32()];start=new Key[bones.Length];
        for(int i=0;i<bones.Length;i++){
            int parent=r.ReadInt32(),count=r.ReadInt32();
            bones[i]=Pack.Child(parent<0?root:bones[parent],"Joint "+i);
            for(int j=0;j<count;j++) Pack.Surface(r,bones[i],r.ReadInt32()==1?cloth:metal);
        }
        bones[0].localScale=Vector3.one*(enemy?1.08f:1);
        clips=new Key[r.ReadInt32()][];
        for(int i=0;i<clips.Length;i++){
            var keys=clips[i]=new Key[r.ReadInt32()*bones.Length];
            for(int j=0;j<keys.Length;j++) keys[j]=new Key(r);
        }
        for(int j=0;j<13;j++){choices[j]=new System.Collections.Generic.List<int>();current[j]=j;}
        if(!enemy){
            var manifest=Resources.Load<TextAsset>("Keep/takes");
            if(manifest) Takes=JsonUtility.FromJson<Index>(manifest.text).takes;
            if(Takes.Length!=clips.Length-13) throw new InvalidDataException("Rebake motions and keep.bytes together");
            for(int i=0;i<Takes.Length;i++){
                int slot=Takes[i].slot;
                if(slot>=0) choices[slot].Add(i+13);
            }
            skin=HeroSkin.TryBind(root,bones);Shield.Fit(bones[15]);
            if(Verified){
                nativeStart=Takes.Length;
                var all=new List<Take>(Takes);
                foreach(var e in Native.entries){
                    all.Add(new Take{name=e.label+"  /  "+e.role,duration=e.motion.length,slot=-1});
                    if(e.role=="Dead") FallTime=Max(FallTime,e.motion.length);
                }
                Takes=all.ToArray();
            }
        }
    }
    Key Sample(int clip,float t,int joint){
        var data=clips[clip]; int n=bones.Length;
        float f=Clamp01(t)*(data.Length/n-1);
        return Key.Mix(data[FloorToInt(f)*n+joint],data[CeilToInt(f)*n+joint],f-Floor(f));
    }
    public void Reset(){last=-1;Native?.Reset();perform=-1;saluteTime=-1;Array.Clear(counter,0,counter.Length); held[0]=held[1]=false;}
    public Edge Pose(Fighter a,float dt,float clock){
        root.position=a.pos;
        bool first=last<0;
        bool changed=last!=a.serial;
        if(changed){
            entry=root.rotation;
            for(int i=0;i<bones.Length;i++) start[i]=new Key(bones[i]);
            last=a.serial;
        }
        root.rotation=Quaternion.Slerp(entry,Quaternion.LookRotation(a.facing),first?1:SmoothStep(0,1,a.age/.082f));
        float speed=(a.pos-a.previous).magnitude/Max(.0001f,dt);
        a.pace=Lerp(a.pace,a.Ready?speed:0,1-Exp(-16*dt));
        a.phase=Repeat(a.phase+dt*a.pace/2.75f,1);
        float t=a.Progress;
        int clip=0;
        switch(a.state){
            case Act.Strike:
                clip=a.Stroke.clip;
                float impact=a.Stroke.meet;
                t=a.age<impact?.43f*a.age/impact:.43f+.57f*(a.age-impact)/(a.duration-impact);
                break;
            case Act.Block:clip=3;t=Min(.55f,a.age*2);break;
            case Act.Drink:clip=4;break;
            case Act.Recoil:case Act.Broken:clip=5;break;
            case Act.Dead:clip=6;break;
            case Act.Roll:clip=12;break;
            default:t=Repeat(clock/2.5f,1);break;
        }
        if(changed){
            Choose(clip);
            if(a.Ready){Choose(1);Choose(2);}
        }
        int take=current[clip];
        if(take>=13){
            var info=Takes[take-13];
            if(clip==0) t=Repeat(a.age/info.duration,1);
            if(a.state==Act.Strike){
                float contact=info.contact;
                t=t<.43f?contact*t/.43f:contact+(1-contact)*(t-.43f)/.57f;
            }
        }
        float blend=first?1:SmoothStep(0,1,a.age/(a.state==Act.Roll?.065f:.109f));
        if(Verified){
            if(changed){
                string role=a.state==Act.Strike?a.move.ToString():
                    a.state==Act.Roll && a.rightStep?"Right":a.state.ToString();
                perform=Native.Pick(role);
            }
            if(saluteTime>=0 && a.state==Act.Free){
                if(speed>.2f){saluteTime=-1;perform=-1;}
                else {
                    if(saluteTime==0) perform=Native.Pick("Exit");
                    saluteTime+=dt;
                    if(perform<0 || saluteTime>=Native.entries[perform].motion.length){
                        saluteTime=-1;perform=-1;
                    }
                }
            }
            if(perform>=0){
                var entry=Native.entries[perform];
                float u=a.Progress;
                float weight=0;
                if(a.state==Act.Strike){
                    float meet=a.Stroke.meet;
                    float clipRate=Min(1.55f/entry.motion.length,1/a.duration);
                    float before=Min(entry.contact,meet*clipRate);
                    float after=Min(1-entry.contact,(a.duration-meet)*clipRate);
                    u=a.age<meet?entry.contact-before*(1-a.age/meet):
                        entry.contact+after*(a.age-meet)/(a.duration-meet);
                    weight=SmoothStep(1,0,Abs(a.age-meet)/.15f);
                }
                if(a.state==Act.Dead) u=a.age/entry.motion.length;
                if(a.state==Act.Block) u=Min(.52f,a.age/entry.motion.length);
                if(entry.role=="Exit") u=saluteTime/entry.motion.length;
                if(entry.role=="Right") root.rotation=Quaternion.LookRotation(Vector3.Cross(a.facing,Vector3.up));
                Native.Sample(perform,u,blend,weight);
                held[0]=held[1]=false;
                return Weapon(a);
            }
        }
        float step=Vector3.SignedAngle(a.facing,a.velocity,Vector3.up);
        bool reverse=Abs(step)>100;
        if(reverse) step-=Sign(step)*180;
        for(int i=0;i<bones.Length;i++){
            var k=Sample(take,t,i);
            if(a.Ready && (clip==0 || (i>=4 && i<=7))){
                var gait=Key.Mix(Sample(current[1],reverse?1-a.phase:a.phase,i),Sample(current[2],reverse?1-a.phase:a.phase,i),Clamp01((a.pace-4)*.5f));
                if(i==4||i==6) gait.q=Quaternion.AngleAxis(step,Vector3.up)*gait.q;
                k=Key.Mix(k,gait,Clamp01(a.pace/2));
            }
            k=Key.Mix(start[i],k,blend);
            bones[i].SetLocalPositionAndRotation(k.p,k.q);
        }
        float recoil=Sin(PI*a.flinch/.19f);
        bones[2].Rotate(-9*recoil,6*recoil*a.hurtSide,10*recoil*a.hurtSide);
        if(a.state==Act.Strike){
            float power=Sin(PI*t);
            float twist=(a.move==Move.Return||a.move==Move.Follow||a.move==Move.Counter?-1:1)*power*(SmoothStep(0,1,InverseLerp(.19f,.58f,t))*33-16);
            bones[1].Rotate(0,twist,0);bones[2].Rotate(0,-twist*.57f,0);
            if(a.move==Move.Thrust){
                float u=SmoothStep(0,1,InverseLerp(.15f,.42f,t))*SmoothStep(1,0,InverseLerp(.54f,.87f,t));
                var aim=Quaternion.LookRotation(a.facing);
                for(int j=11;j<=12;j++) bones[j].rotation=Quaternion.Slerp(bones[j].rotation,aim*Quaternion.Euler(-90,0,0),u);
                bones[14].rotation=Quaternion.Slerp(bones[14].rotation,aim,u);
            }
        }
        for(int i=0;i<2;i++) Plant(a,i);
        sway=Lerp(sway,a.pace*.15f+(a.state==Act.Roll?1:0),1-Exp(-8*dt));
        cloth.SetFloat("_Motion",sway);
        FitEquipment();
        return Weapon(a);
    }
    Edge Weapon(Fighter a){
        var blade=bones[14];
        if(a.state==Act.Strike && a.move==Move.Bash){
            return Shield.StrikeEdge(bones[15]);
        }
        return new Edge(blade.TransformPoint(Vector3.forward*.13f),blade.TransformPoint(Vector3.forward*1.54f));
    }
    // Analytic two-link leg. Release a planted foot when its reach is exhausted.
    void Plant(Fighter a,int i){
        if(!a.Ready && a.state!=Act.Strike){held[i]=false;return;}
        var thigh=bones[4+i*2]; var knee=bones[5+i*2];
        var ankle=knee.TransformPoint(Vector3.down*.428f);
        float ground=Keep.Floor(ankle.z)+.09f;
        if(ankle.y>ground+.105f||Vector3.Distance(planted[i],ankle)>.23f) held[i]=false;
        if(!held[i] && ankle.y<ground+.034f){
            held[i]=true; planted[i]=new Vector3(ankle.x,ground,ankle.z);
        }
        if(!held[i]) return;
        Vector3 goal=planted[i]-thigh.position;
        float l=(knee.position-thigh.position).magnitude,r=(ankle-knee.position).magnitude;
        float d=Clamp(goal.magnitude,.15f,l+r-.0001f);
        var axis=goal.normalized;
        var pole=Vector3.ProjectOnPlane(root.forward,axis).normalized;
        float x=(l*l-r*r+d*d)/(2*d);
        var target=axis*x+pole*Sqrt(Max(0,l*l-x*x));
        thigh.rotation=Quaternion.FromToRotation(knee.position-thigh.position,target)*thigh.rotation;
        knee.rotation=Quaternion.FromToRotation(-knee.up,thigh.position+axis*d-knee.position)*knee.rotation;
    }
}
}
