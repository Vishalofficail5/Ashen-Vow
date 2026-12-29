using System;
using UnityEngine;
using static UnityEngine.Mathf;

namespace Ashen {
public enum Act { Free, Block, Strike, Roll, Drink, Recoil, Broken, Dead }
public enum Intent { None, Cut, Bash, Dash, Roll, Drink }
public enum Move { Cut, Return, Finish, Dash, Bash, Quick, Heavy, Thrust, Pair, Follow, Counter }
public struct Stroke {
    public int clip, damage, cost, shock;
    public float meet, end, reach;
    public Stroke(int clip,float meet,float end,int cost,int damage,int shock,float reach) {
        this.clip=clip; this.meet=meet; this.end=end; this.cost=cost;
        this.damage=damage; this.shock=shock; this.reach=reach;
    }
    public static readonly Stroke[] Moves={
        new Stroke(7,.245f,.60f,19,24,19,.39f),
        new Stroke(8,.252f,.63f,22,28,24,.42f),
        new Stroke(9,.445f,.99f,33,44,48,.60f),
        new Stroke(10,.338f,.86f,30,34,30,1.66f),
        new Stroke(11,.265f,.68f,23,12,65,.48f),
        new Stroke(7,.47f,1.12f,13,23,29,.49f),
        new Stroke(9,1.02f,2.04f,26,38,62,.82f),
        new Stroke(10,.68f,1.48f,19,28,32,1.59f),
        new Stroke(7,.58f,.86f,15,18,22,.50f),
        new Stroke(8,.38f,1.26f,13,22,29,.44f),
        new Stroke(8,.44f,1.16f,16,25,31,.55f)
    };
}
public struct Command {
    public Vector3 direction;
    public bool block, sprint, locked;
}
public struct Edge {
    public Vector3 a,b;
    public Edge(Vector3 a,Vector3 b){ this.a=a; this.b=b; }
    // Motion relative to the target. Sample the ruled surface at <= 4 cm
    // intervals and project the edge onto the vertical torso capsule.
    public static bool Sweep(Edge old,Edge next,Vector3 from,Vector3 to,float t0,float t1,out Vector3 point){
        point=Vector3.zero;
        if(t1<t0) return false;
        var a=old.a-from; var b=old.b-from;
        var c=next.a-to; var d=next.b-to;
        int steps=Max(1,CeilToInt(Max((a-c).magnitude,(b-d).magnitude)*(t1-t0)/.04f));
        for(int i=0;i<=steps;i++){
            float t=Lerp(t0,t1,(float)i/steps);
            var p=Vector3.Lerp(a,c,t); var v=Vector3.Lerp(b,d,t)-p;
            float u=Clamp01(-(p.x*v.x+p.z*v.z)/Max(.000001f,v.x*v.x+v.z*v.z));
            for(int j=0;j<3;j++){
                if(j>0) u=Clamp01(Vector3.Dot(Vector3.up*(j==1?.42f:1.58f)-p,v)/Max(.000001f,v.sqrMagnitude));
                var q=p+v*u;
                var delta=q-Vector3.up*Clamp(q.y,.42f,1.58f);
                if(delta.sqrMagnitude<=.45f*.45f){point=q+Vector3.Lerp(from,to,t);return true;}
            }
        }
        return false;
    }
}
public sealed class Fighter {
    public readonly bool enemy;
    public readonly float maxHP;
    public float hp, stamina=100, poise, age, duration, regen, balance, chain, phase, pace, parryCD, hurtSide, flinch;
    public int flasks=3, serial, rollTake;
    public Act state;
    public Move move;
    public Vector3 pos, previous, facing, velocity;
    public Edge edge;
    public bool hit, parry, sound,rightStep;
    public Stroke Stroke => Ashen.Stroke.Moves[(int)move];
    public float Progress => Clamp01(age/Max(.001f,duration));
    public bool Ready => state==Act.Free || state==Act.Block;
    public bool Invulnerable => state==Act.Roll && age>=.055f && age<.325f;
    public float Capacity => enemy?78:49;
    public Fighter(bool guard,Vector3 start){
        enemy=guard; hp=maxHP=guard?185:110; pos=previous=start;
        facing=guard?Vector3.back:Vector3.forward; poise=Capacity;
    }
    Intent pending;
    float buffer;
    Vector3 dodge;
    public void Queue(Intent action,Vector3 dir){
        if(state==Act.Dead||action==Intent.None) return;
        if(pending==Intent.Roll && buffer>0 && action!=Intent.Roll) return;
        pending=action; buffer=action==Intent.Roll?.265f:.20f;
        dodge=dir.sqrMagnitude>.01f?dir.normalized:-facing;
    }
    public void Enter(Act next,float seconds=0){
        state=next; duration=seconds; age=0; serial++; hit=sound=false;
        parry=next==Act.Block && parryCD<=0;
        if(next==Act.Block) parryCD=.50f;
        if(next==Act.Broken||next==Act.Recoil||next==Act.Roll) chain=0;
        if(next==Act.Broken){pending=Intent.None;regen=.7f;}
    }
    public void Pay(float amount){
        stamina=Max(0,stamina-amount); regen=.64f;
    }
    public void StartMove(Move m){
        move=m; Enter(Act.Strike,Stroke.end); Pay(Stroke.cost);
        chain=(m==Move.Cut||m==Move.Return)?duration+.28f:0;
    }
    public void Advance(float dt){
        previous=pos; age+=dt; chain-=dt; buffer-=dt; regen-=dt;
        balance-=dt; parryCD-=dt; flinch=Max(0,flinch-dt);
        if(buffer<0) pending=Intent.None;
        if(state==Act.Dead) return;
        if(state==Act.Drink && age>=.66f && !hit){ flasks--; hp=Min(maxHP,hp+61); hit=true; }
        if(duration>0 && age>=duration){
            if(state==Act.Strike && move==Move.Pair && stamina>=13) StartMove(Move.Follow);
            else Enter(Act.Free);
        }
        if(Ready && regen<=0) stamina=Min(100,stamina+dt*(state==Act.Block?10:32));
        if(balance<=0) poise=Min(Capacity,poise+dt*26);
    }
    public void Control(Command c,Vector3 aim,float dt){
        bool link=state==Act.Strike && chain>0 && age>=duration-.115f && pending==Intent.Cut;
        if(!Ready&&!link) return;
        if(state==Act.Block&&!c.block) Enter(Act.Free);
        var a=pending;
        if(a==Intent.Roll && stamina>=24){
            rightStep=Vector3.Dot(dodge,Vector3.Cross(Vector3.up,facing))>.72f;
            Pay(24); Enter(Act.Roll,.56f); facing=dodge; rollTake++;
        } else if(a==Intent.Drink && flasks>0 && hp<maxHP) Enter(Act.Drink,1.10f);
        else if(a==Intent.Cut||a==Intent.Bash||a==Intent.Dash){
            Move m=a==Intent.Bash?Move.Bash:a==Intent.Dash?Move.Dash:
                chain>0 && move==Move.Cut?Move.Return:chain>0 && move==Move.Return?Move.Finish:Move.Cut;
            if(stamina>=Ashen.Stroke.Moves[(int)m].cost) StartMove(m);
            else if(link) return;
        }
        pending=Intent.None;
        if(!Ready) return;
        if(c.block && state!=Act.Block) Enter(Act.Block);
        bool sprint=c.sprint&&!c.block&&c.direction.sqrMagnitude>.1f&&stamina>2;
        if(sprint) Pay(11*dt);
        var target=c.locked||c.block?aim:c.direction;
        if(target.sqrMagnitude>.01f) Turn(target,dt*12);
        velocity=Vector3.MoveTowards(velocity,c.direction*(c.block?1.86f:sprint?6.12f:3.96f),dt*27);
        pos+=velocity*dt;
    }
    public void Turn(Vector3 dir,float angle){
        if(dir.sqrMagnitude>.001f) facing=Vector3.RotateTowards(facing,dir.normalized,angle,0);
    }
    public void MoveBody(Vector3 aim,float distance,float dt){
        if(Ready) return;
        velocity*=Exp(-dt*10);
        if(state==Act.Roll) pos+=facing*(dt*9.6f*Pow(Sin(PI*Progress),2));
        if(state==Act.Strike){
            var s=Stroke;
            if(age<s.meet-(enemy?.235f:.115f)) Turn(aim,dt*(enemy?5:8));
            float span=Min(.315f,s.meet+.04f);
            float k=Clamp01(1+(age-s.meet-.04f)/span);
            float travel=6*k*(1-k)*s.reach/span;
            if(distance>(move==Move.Bash?.88f:1.24f)) pos+=(facing*travel+velocity*.48f)*dt;
        }
    }
}
public sealed class Tactics {
    readonly float[] timers=new float[Stroke.Moves.Length];
    int flank=1, choices;
    Move last=Move.Follow;
    bool armed;
    float pressure,wait=.52f,retreat,defend;
    public void Contact(bool blocked){
        pressure+=blocked?1.1f:1;
        if(pressure>=1.48f && defend<=0){
            defend=.66f;
            armed=true;
        }
    }
    public void Step(Fighter g,Vector3 aim,float d,float dt){
        wait-=dt; retreat-=dt;
        pressure=Max(0,pressure-dt*.47f);
        for(int i=0;i<timers.Length;i++) timers[i]-=dt;
        if(!g.Ready) return;
        g.Turn(aim,dt*7);
        bool counter=g.state==Act.Block && armed && defend<.36f && d<2.49f && timers[(int)Move.Counter]<=0;
        bool back=g.stamina<20 || retreat>0;
        if(defend>0 && !back){
            defend-=dt;
            if(g.state!=Act.Block) g.Enter(Act.Block);
            if(!counter){ Walk(g,aim,d<1.7f?-.7f:.12f,.53f,dt); return; }
        }
        if(g.state==Act.Block) {g.Enter(Act.Free); armed=false;}
        if((wait<=0||counter)&&!back&&Vector3.Dot(g.facing,aim)>.90f){
            Move choice=Move.Quick; float best=-100;
            for(int i=(int)Move.Quick;i<timers.Length;i++){
                var m=(Move)i;
                if(m==Move.Follow || timers[i]>0 || g.stamina<(m==Move.Pair?28:Stroke.Moves[i].cost)) continue;
                if(d>(m==Move.Thrust?3.68f:2.48f)||(m==Move.Counter&&!counter)) continue;
                float score=m==Move.Counter?9:m==Move.Thrust?(d>2.35f?4:.4f):
                    m==Move.Heavy?1+pressure:m==Move.Pair?(g.hp<100?2.6f:1.3f):1.6f;
                score+=.45f*Sin(choices*3.71f+i*7.4f)-(last==m?3:0);
                if(score>best){best=score;choice=m;}
            }
            if(best>-100){
                g.StartMove(choice); choices++; last=choice; flank=-flank;
                timers[(int)choice]=choice==Move.Quick?2:3.65f;
                wait=g.duration+(choice==Move.Pair?1.55f:.35f);
                retreat=wait-.09f; armed=false; pressure=defend=0; return;
            }
        }
        Walk(g,aim,back||d<1.59f?-1.75f:d>4?3.42f:d>2.28f?1.68f:0,d>4?0:1.26f,dt);
    }
    void Walk(Fighter g,Vector3 aim,float speed,float side,float dt){
        var desired=aim*speed+Vector3.Cross(Vector3.up,aim)*(side*flank);
        g.velocity=Vector3.MoveTowards(g.velocity,desired,dt*18);
        g.pos+=g.velocity*dt;
    }
}
}
