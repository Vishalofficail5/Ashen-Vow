using System;
using System.IO;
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
        if(!enemy){skin=HeroSkin.TryBind(root,bones);Shield.Fit(bones[15]);}
    }
    Key Sample(int clip,float t,int joint){
        var data=clips[clip]; int n=bones.Length;
        float f=Clamp01(t)*(data.Length/n-1);
        return Key.Mix(data[FloorToInt(f)*n+joint],data[CeilToInt(f)*n+joint],f-Floor(f));
    }
    public void Reset(){last=-1; held[0]=held[1]=false;}
    public Edge Pose(Fighter a,float dt,float clock){
        root.position=a.pos;
        bool first=last<0;
        if(last!=a.serial){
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
            case Act.Roll:clip=clips.Length>13?13+(a.rollTake-1)%(clips.Length-13):12;break;
            default:t=Repeat(clock/2.5f,1);break;
        }
        float blend=first?1:SmoothStep(0,1,a.age/(a.state==Act.Roll?.065f:.109f));
        float step=Vector3.SignedAngle(a.facing,a.velocity,Vector3.up);
        bool reverse=Abs(step)>100;
        if(reverse) step-=Sign(step)*180;
        for(int i=0;i<bones.Length;i++){
            var k=Sample(clip,t,i);
            if(a.Ready && (clip==0 || (i>=4 && i<=7))){
                var gait=Key.Mix(Sample(1,reverse?1-a.phase:a.phase,i),Sample(2,reverse?1-a.phase:a.phase,i),Clamp01((a.pace-4)*.5f));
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
        skin?.Follow();
        if(!a.enemy){
            bones[15].position=skin!=null?skin.Palm:bones[10].position;
            // Source shield faces local -Z after the coordinate conversion.
            bones[15].localRotation*=Quaternion.Euler(0,180,0);
        }
        var blade=bones[14];
        if(a.state==Act.Strike && a.move==Move.Bash){
            var shield=bones[15];
            return new Edge(shield.TransformPoint(0,-.42f,.13f),shield.TransformPoint(0,.41f,.13f));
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
