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
    readonly Transform left,right,index,pinky,elbow;
    readonly PlayableGraph graph;
    readonly AnimationPlayableOutput output;
    AnimationClipPlayable node;
    readonly Dictionary<string,List<int>> roles=new Dictionary<string,List<int>>();
    readonly Dictionary<string,int> cursors=new Dictionary<string,int>();
    readonly List<Transform> joints=new List<Transform>();
    readonly List<Quaternion> previous=new List<Quaternion>();
    readonly Transform hips;
    readonly Vector3 origin;
    readonly Quaternion baseRotation;
    Vector3 previousHip;
    readonly List<Quaternion> rest=new List<Quaternion>();
    bool sampling;
    public void Release(){
        if(!sampling) return;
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
        hips=target.GetBoneTransform(H.Hips);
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
    public void Reset(){
        foreach(var k in roles.Keys) cursors[k]=0;
        playing=-1;
    }
    public void Sample(int id,float phase,float blend){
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
        var up=Vector3.ProjectOnPlane(basis.up,dir);
        if(up.sqrMagnitude<.001f) up=Vector3.ProjectOnPlane(basis.forward,dir);
        sockets[14].SetPositionAndRotation(right.position,Quaternion.LookRotation(dir,up));
        var shield=take.role=="Block"||take.role=="Bash"?basis.forward:-basis.right;
        sockets[15].SetPositionAndRotation(left.position,Quaternion.LookRotation(shield,basis.up));
    }
}
}
