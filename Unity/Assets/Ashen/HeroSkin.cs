using System.Collections.Generic;
using UnityEngine;
using H=UnityEngine.HumanBodyBones;

namespace Ashen {
// Drive the original skinned hierarchy in place. No remeshing or texture baking.
public sealed class HeroSkin {
    struct Link {
        public Transform bone;
        public Quaternion bind;
        public int source;
    }
    readonly List<Link> links=new List<Link>();
    readonly Transform[] proxy;
    readonly Transform root,hips,right,left;
    readonly Vector3 rest;
    public readonly WarriorPlayer native;
    HeroSkin(Animator animator, Transform mount, Transform root,Transform[] source){
        this.root=root;proxy=source;
        Transform Get(H h)=>animator.GetBoneTransform(h);
        hips=Get(H.Hips);right=Get(H.RightHand);left=Get(H.LeftHand);
        var axis=(Get(H.RightUpperLeg).position-Get(H.LeftUpperLeg).position).normalized;
        var up=(Get(H.Head).position-hips.position).normalized;
        mount.rotation=Quaternion.Inverse(Quaternion.LookRotation(Vector3.Cross(axis,up),up));
        rest=hips.position-root.position;
        void Bind(int i,H joint,H end){
            var bone=Get(joint);
            var child=Get(end);
            var align=Quaternion.FromToRotation((child.position-bone.position).normalized,i<4?Vector3.up:Vector3.down);
            links.Add(new Link{bone=bone,source=i,bind=align*bone.rotation});
        }
        Bind(1,H.Hips,H.Spine);
        Bind(2,H.Spine,H.Head);
        Bind(4,H.LeftUpperLeg,H.LeftLowerLeg);Bind(5,H.LeftLowerLeg,H.LeftFoot);
        Bind(6,H.RightUpperLeg,H.RightLowerLeg);Bind(7,H.RightLowerLeg,H.RightFoot);
        Bind(8,H.LeftUpperArm,H.LeftLowerArm);Bind(9,H.LeftLowerArm,H.LeftHand);
        Bind(11,H.RightUpperArm,H.RightLowerArm);Bind(12,H.RightLowerArm,H.RightHand);
        links.Add(new Link{bone=Get(H.Head),source=3,bind=Get(H.Head).rotation});
        var library=Resources.Load<WarriorLibrary>("Hero/Warrior");
        if(library && library.sources==24 && library.entries!=null && library.entries.Length>=24)
            native=new WarriorPlayer(animator,proxy,library);
        else animator.enabled=false;
    }
    public static HeroSkin TryBind(Transform root,Transform[] source){
        var prefab=Resources.Load<GameObject>("Hero/Player");
        if(!prefab) return null;
        var mount=Pack.Child(root,"Hero mount");
        var model=Object.Instantiate(prefab,mount,false);
        var anim=model.GetComponentInChildren<Animator>();
        if(!anim || !anim.isHuman || !anim.avatar || !anim.avatar.isValid){
            Debug.LogError("Hero/Player needs a valid Humanoid avatar. Original model retained.");
            Object.Destroy(mount.gameObject); return null;
        }
        var skin=new HeroSkin(anim,mount,root,source);
        foreach(var renderer in source[0].GetComponentsInChildren<Renderer>())
            renderer.enabled=renderer.transform.IsChildOf(source[14]) || renderer.transform.IsChildOf(source[15]);
        return skin;
    }
    public Vector3 Palm=>left.position;
    public void Follow(){
        native?.Release();
        hips.position=root.TransformPoint(rest+proxy[1].localPosition-Vector3.up*.93f);
        foreach(var link in links) link.bone.rotation=proxy[link.source].rotation*link.bind;
        proxy[14].position=right.position;
    }
}
}
