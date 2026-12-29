using UnityEngine;
using static UnityEngine.Mathf;
namespace Ashen {
public enum Impact { None, Evade, Block, Parry, Break, Cut, Stagger, Kill }
public static class Contact {
    public static Impact Test(Fighter a,Fighter b,Edge next,float dt,Tactics mind,out Vector3 point){
        point=Vector3.zero;
        var old=a.edge; a.edge=next;
        if(a.state!=Act.Strike || a.hit || b.state==Act.Dead || dt<=0) return Impact.None;
        var s=a.Stroke;
        float delta=a.age-s.meet;
        float width=a.move==Move.Thrust?.115f:.086f;
        if(delta < -width || delta-dt > width) return Impact.None;
        float start=Clamp01(1+(-width-delta)/dt), end=Clamp01(1+(width-delta)/dt);
        if(!Edge.Sweep(old,next,b.previous,b.pos,start,end,out point)) return Impact.None;
        if(b.Invulnerable) return Impact.Evade;
        a.hit=true;
        var dir=(b.pos-a.pos).normalized;
        bool block=b.state==Act.Block && Vector3.Dot(b.facing,-dir)>.18f;
        if(b.enemy) mind.Contact(block);
        if(block && !b.enemy && b.parry && b.age<.165f && a.move!=Move.Heavy){
            b.stamina=Min(100,b.stamina+17);
            a.Enter(Act.Broken,1.10f); a.poise=a.Capacity;
            return Impact.Parry;
        }
        if(block){
            b.Pay(s.shock);
            if(b.stamina>0){
                b.pos+=dir*.09f;
                return Impact.Block;
            }
            b.Enter(Act.Broken,1.16f);
            b.poise=b.Capacity;
            return Impact.Break;
        }
        bool punish=b.state==Act.Broken;
        float damage=s.damage*(punish?1.35f:1);
        b.hp=Max(0,b.hp-damage);
        b.flinch=.19f;
        b.hurtSide=Vector3.Dot(Vector3.Cross(Vector3.up,b.facing),point-b.pos)>0?1:-1;
        b.poise-=s.shock; b.balance=1.18f;
        if(b.hp<=0){b.Enter(Act.Dead,1.02f);return Impact.Kill;}
        if(!punish && (b.poise<=0 || b.state==Act.Drink)){
            b.poise=b.Capacity; b.pos+=dir*.18f;
            b.Enter(Act.Recoil,s.shock>40?.59f:.40f);
            return Impact.Stagger;
        }
        return Impact.Cut;
    }
}
}
