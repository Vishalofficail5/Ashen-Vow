using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Animations;
using UnityEngine.Playables;
using H=UnityEngine.HumanBodyBones;

namespace Ashen {
// The manual clock is shared by blade collision and review. No Mecanim
// controller or Game-view frame can advance a clip outside the simulation.
public sealed class WarriorPlayer : IDisposable {
    readonly Animator animator;
    readonly Transform[] sockets;
    readonly Transform left,right,index,pinky,elbow,leftFinger,leftElbow;
    readonly PlayableGraph graph;
    readonly AnimationPlayableOutput output;
    AnimationClipPlayable node;
    readonly Dictionary<string,List<int>> roles=new Dictionary<string,List<int>>();
    readonly Dictionary<string,int> cursors=new Dictionary<string,int>();
    readonly List<Transform> joints=new List<Transform>();
    readonly List<Quaternion> previous=new List<Quaternion>();
    readonly Transform hips;
    readonly Transform leftKnee,rightKnee;
    readonly Vector3 clothDown;
    readonly List<(Transform part,Vector3 position,Quaternion rotation)> panels=new List<(Transform,Vector3,Quaternion)>();
    readonly Vector3 origin;
    readonly Quaternion baseRotation;
    Vector3 previousHip;
    readonly List<Quaternion> rest=new List<Quaternion>();
    bool sampling;
    void ResetPanels(){
        foreach(var panel in panels)
            panel.part.SetLocalPositionAndRotation(panel.position,panel.rotation);
    }
    public void Release(){
        if(!sampling) return;
        ResetPanels();
        for(int i=0;i<joints.Count;i++) joints[i].localRotation=rest[i];
        sampling=false;playing=-1;
    }
    readonly List<Quaternion> firstPose=new List<Quaternion>();
    public bool Moved {get;private set;}
    public void CheckMotion(bool first){
        if(first){firstPose.Clear();Moved=false;}
        for(int i=0;i<joints.Count;i++){
            var q=joints[i].localRotation;
            if(first) firstPose.Add(q);
            else if(Quaternion.Angle(firstPose[i],q)>.5f) Moved=true;
        }
    }
    int playing=-1;
    public readonly WarriorLibrary.Entry[] entries;
    public WarriorPlayer(Animator target,Transform[] proxy,WarriorLibrary library){
        animator=target;sockets=proxy;entries=library.entries;
        left=target.GetBoneTransform(H.LeftHand);right=target.GetBoneTransform(H.RightHand);
        index=target.GetBoneTransform(H.RightIndexProximal);
        pinky=target.GetBoneTransform(H.RightLittleProximal);
        elbow=target.GetBoneTransform(H.RightLowerArm);
        leftFinger=target.GetBoneTransform(H.LeftMiddleProximal);
        leftElbow=target.GetBoneTransform(H.LeftLowerArm);
        hips=target.GetBoneTransform(H.Hips);
        leftKnee=target.GetBoneTransform(H.LeftLowerLeg);
        rightKnee=target.GetBoneTransform(H.RightLowerLeg);
        clothDown=hips.InverseTransformDirection(Vector3.down);
        foreach(Transform child in hips)
            if(child.name=="TassetFront mesh" || child.name=="TassetBack mesh")
                panels.Add((child,child.localPosition,child.localRotation));
        origin=target.transform.localPosition;baseRotation=target.transform.localRotation;
        for(int i=0;i<(int)H.LastBone;i++){
            var t=target.GetBoneTransform((H)i);
            if(t){joints.Add(t);previous.Add(t.localRotation);rest.Add(t.localRotation);}
        }
        for(int i=0;i<entries.Length;i++){
            string role=entries[i].role;
            if(!roles.ContainsKey(role)){roles.Add(role,new List<int>());cursors[role]=0;}
            roles[role].Add(i);
        }
        target.applyRootMotion=false;
        target.cullingMode=AnimatorCullingMode.AlwaysAnimate;
        target.enabled=true;
        graph=PlayableGraph.Create("Lost Warrior");
        graph.SetTimeUpdateMode(DirectorUpdateMode.Manual);
        output=AnimationPlayableOutput.Create(graph,"Humanoid",target);
        graph.Play();
    }
    public int Pick(string role){
        if(!roles.TryGetValue(role,out var list)) return -1;
        return list[cursors[role]++%list.Count];
    }
    public void Dispose(){if(graph.IsValid()) graph.Destroy();}
    public float CameraClearance(Camera camera){
        float extra=0;
        void Include(Vector3 point){
            var p=camera.WorldToViewportPoint(point);
            float ratio=Mathf.Max(Mathf.Abs(p.x-.5f)/.46f,(p.y-.5f)/(p.y>.5f?.45f:-.29f));
            extra=Mathf.Max(extra,p.z*(ratio-1));
        }
        foreach(var joint in joints) Include(joint.position);
        Include(animator.GetBoneTransform(H.Head).position+Vector3.up*.29f);
        Include(sockets[14].TransformPoint(Vector3.forward*1.54f));
        Include(sockets[15].TransformPoint(0,.59f,.13f));
        Include(sockets[15].TransformPoint(0,-.64f,.13f));
        return extra;
    }
    public void Reset(){
        foreach(var k in roles.Keys) cursors[k]=0;
        playing=-1;
    }
    public void Sample(int id,float phase,float blend,float strikeWeight=0){
        sampling=true;
        var take=entries[id];
        if(id!=playing){
            for(int i=0;i<joints.Count;i++) previous[i]=joints[i].localRotation;
            previousHip=hips.localPosition;
            if(node.IsValid()) graph.DestroyPlayable(node);
            node=AnimationClipPlayable.Create(graph,take.motion);
            node.SetApplyFootIK(false);node.SetSpeed(0);
            output.SetSourcePlayable(node);
            playing=id;
        }
        node.SetTime(Mathf.Clamp01(phase)*Mathf.Max(0,take.motion.length-.0001f));
        graph.Evaluate(0);
        animator.transform.SetLocalPositionAndRotation(origin,baseRotation);
        if(blend<1){
            hips.localPosition=Vector3.Lerp(previousHip,hips.localPosition,blend);
            for(int i=0;i<joints.Count;i++)
                joints[i].localRotation=Quaternion.Slerp(previous[i],joints[i].localRotation,blend);
        }
        var basis=sockets[0];
        var dir=index && pinky?index.position-pinky.position:right.position-elbow.position;
        if(dir.sqrMagnitude<.000001f) dir=basis.forward;
        dir.Normalize();
        if(strikeWeight>0 && take.role!="Bash"){
            var target=basis.TransformPoint(0,1.17f,1.72f);
            var toTarget=Quaternion.FromToRotation(dir,target-right.position);
            var adjustment=Quaternion.Slerp(Quaternion.identity,toTarget,.84f*strikeWeight);
            right.rotation=adjustment*right.rotation;
            dir=adjustment*dir;
        }
        ResetPanels();
        float fall=take.role=="Dead"?Mathf.SmoothStep(0,1,Mathf.InverseLerp(.35f,.76f,phase)):0;
        if(fall>0){
            var legs=(leftKnee.position+rightKnee.position)*.5f-hips.position;
            var delta=Quaternion.FromToRotation(hips.TransformDirection(clothDown),legs);
            var turn=Quaternion.Slerp(Quaternion.identity,delta,fall);
            foreach(var panel in panels){
                var t=panel.part;
                t.SetPositionAndRotation(hips.position+turn*(t.position-hips.position),turn*t.rotation);
            }
            dir=Vector3.Slerp(dir,Vector3.ProjectOnPlane(dir,basis.up).normalized,fall);
        }
        var up=Vector3.ProjectOnPlane(basis.up,dir);
        if(up.sqrMagnitude<.001f) up=Vector3.ProjectOnPlane(basis.forward,dir);
        var grip=index && pinky?Vector3.Lerp(right.position,(index.position+pinky.position)*.5f,.74f):right.position;
        sockets[14].SetPositionAndRotation(grip,Quaternion.LookRotation(dir,up));
        bool forward=take.role=="Block"||take.role=="Bash";
        var arm=(left.position-leftElbow.position).normalized;
        var shield=forward?basis.forward:-basis.right;
        var palm=leftFinger?Vector3.Lerp(left.position,leftFinger.position,.56f):left.position;
        if(take.role=="Bash" && strikeWeight>0){
            hips.position+=basis.forward*(strikeWeight*.21f);
            sockets[14].position+=basis.forward*(strikeWeight*.21f);
            palm+=basis.forward*(strikeWeight*.21f);
        }
        shield=Vector3.Slerp(shield,arm,forward?.21f:.28f);
        var orientation=Quaternion.LookRotation(shield,basis.up);
        if(fall>0) orientation=Quaternion.Slerp(orientation,Quaternion.LookRotation(basis.up,-basis.forward),fall);
        sockets[15].SetPositionAndRotation(palm,orientation);
    }
}
}
