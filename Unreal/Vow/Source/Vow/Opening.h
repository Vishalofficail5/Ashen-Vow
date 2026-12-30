#pragma once
#include "OpeningData.h"

namespace Vow
{
inline double lane(double x)
{
    for(int i=0;i<Sections;i++)
    {
        Point a=Trail[i], d=Trail[i+1]-a;
        if(x<=Trail[i+1].x) return a.y+d.y*std::clamp((x-a.x)/d.x,0.,1.);
    }
    return 10;
}
inline bool cover(Point from,Point to)
{
    Point d=to-from;
    for(Point p:Posts)
    {
        double t=std::clamp((p-from).dot(d)/std::max(.001,d.dot(d)),0.,1.);
        if((from+d*t-p).length()<=Column) return true;
    }
    return false;
}
inline Point exclude(Point p,Point centre,double r)
{
    Point d=p-centre;
    return d.length()>=r?p:centre+(d.length()<.0001?Point{1,0}:d.unit())*r;
}
struct Body
{
    Point p,old;
    int hp=0;
    double yaw=0, stride=0, hit=0, stun=0, dead=0, turn=0, posture=0;
    double timer=0, cooldown=0;
    int index=0;
    Move move=Sweep;
    bool attacking=false, dealt=false;
    Point landing, launch;
    void tick()
    {
        old=p;
        turn=0;
        if(hp<=0) dead+=Step;
        hit=std::max(0.,hit-Step);
        stun=std::max(0.,stun-Step);
        cooldown-=Step;
    }
    void face(Point d,double rate)
    {
        if(d.length()<.001) return;
        turn=std::clamp(wrap(angle(d)-yaw),-rate*Step,rate*Step);
        yaw+=turn;
    }
    void damage(int amount,int balance)
    {
        hp=std::max(0,hp-amount);
        hit=.20;
        posture+=balance;
        if(posture>=100 || !hp)
        {
            posture=0;
            stun=1.5;
            attacking=false;
        }
    }
};
struct Input { Point dir; bool light=false,heavy=false,roll=false,guard=false,use=false,heal=false; };
struct Game
{
    Body b[4];
    double time=0, gateLift=0, entry=0, roll=0, swing=0, phase=0, ultimate=28, flask=0;
    bool opening=false, inside=false, heavy=false, block=false, struck=false, second=false;
    int flasks=3;
    Point evade;
    Game()
    {
        for(int i=0;i<4;i++)
        {
            b[i].p=b[i].old=Start[i];
            b[i].hp=i==3?GribHP:(i?GuardHP:HeroHP);
            b[i].yaw=i?3.14159265:0;
        }
    }
    bool clear() const { return !b[1].hp && !b[2].hp; }
    bool nearGate() const { return b[0].p.x>Gate-3 && std::abs(b[0].p.y-10)<Gap; }
    Point clampWorld(Point p,double r) const
    {
        if(!inside)
        {
            p.x=std::max(-5.+r,p.x);
            double w=Wall-r;
            if(p.x>Gate-.5-r)
            {
                if(gateLift<1 || (b[0].p.x<=Gate-.5-Radius && std::abs(p.y-10)>Gap-r)) p.x=Gate-.5-r;
                else w=Gap-r;
            }
            p.y=std::clamp(p.y,lane(p.x)-w,lane(p.x)+w);
        }
        if(inside || p.x>Gate+1)
        {
            p.x=std::clamp(p.x,Gate+.5+r,285.-r);
            p.y=std::clamp(p.y,-2.+r,22.-r);
            for(Point post:Posts) p=exclude(p,post,Column+r);
        }
        return p;
    }
    void walk(int i,Point delta)
    {
        Body& a=b[i];
        double radius=i==3?GribRadius:(i?.58:Radius);
        Point next=clampWorld(a.p+delta,radius);
        for(int j=0;j<4;j++)
        {
            if(j==i || !b[j].hp || (j==3 && !inside)) continue;
            next=exclude(next,b[j].p,radius+(j==3?GribRadius:(j?.58:Radius)));
        }
        a.p=clampWorld(next,radius);
    }
    void hurt(int n,bool canBlock)
    {
        if(roll>.09 || b[0].hp<=0) return;
        b[0].damage(block && canBlock ? (n+4)/5 : n,0);
    }
    void hero(Input in)
    {
        Body& h=b[0];
        block=in.guard && swing<=0 && roll<=0;
        if(in.use && nearGate() && clear()) opening=true;
        if(opening && !inside) gateLift=std::min(1.,gateLift+Step);
        if(inside) gateLift=std::max(0.,gateLift-Step);
        if(in.heal && flasks && h.hp<HeroHP && flask<=0 && swing<=0 && roll<=0)
        {
            --flasks;
            h.hp=std::min(HeroHP,h.hp+45);
            flask=.85;
        }
        flask-=Step;
        if(in.roll && roll<=-.20 && swing<=0)
        {
            evade=in.dir.length()>.1?in.dir.unit():axis(h.yaw);
            roll=.45;
        }
        if(roll>0) walk(0,evade*(Step*7.5));
        else if(swing<=0)
        {
            h.face(in.dir,13);
            walk(0,in.dir*(Step*(block?1.86:Speed)));
            if(in.light || in.heavy)
            {
                heavy=in.heavy;
                swing=heavy?.99:.60;
                struck=false;
            }
        }
        roll-=Step;
        swing-=Step;
        if(swing>0 && !struck && swing<=(heavy?.545:.355))
        {
            struck=true;
            for(int i=1;i<4;i++)
            {
                Body& other=b[i];
                Point d=other.p-h.p;
                if(!other.hp || (i==3 && (!inside || entry>0 || phase>0 || cover(h.p,other.p)))) continue;
                if(d.length()>(i==3?3.95:2.75) || axis(h.yaw).dot(d.unit())<.25) continue;
                other.damage(heavy?HeavyDamage:LightDamage,heavy?25:10);
                if(i==3 && !second && other.hp<=400)
                {
                    other.hp=400;
                    other.attacking=false;
                    second=true;
                    phase=2.5;
                }
            }
        }
        if(!inside && h.p.x>Gate+1.25)
        {
            inside=true;
            entry=2;
        }
    }
    void enemy(int i)
    {
        Body& e=b[i];
        bool boss=i==3;
        if(!e.hp || e.stun>0 || (boss && (!inside || entry>0 || phase>0))) return;
        Point d=b[0].p-e.p;
        double dist=d.length();
        if(!boss && dist>12 && !e.attacking) return;
        if(!e.attacking)
        {
            e.face(d,boss?1.66:3.66);
            if(e.cooldown>0) return;
            constexpr Move pattern[]={Sweep,Drag,Bounce,Grab,Spit,Bounce};
            e.move=ultimate<=0 && boss?Flood:pattern[e.index%6];
            double reach=boss?(e.move==Bounce?6.:Moves[e.move].reach):Sentry.reach;
            if(dist>reach || (boss && e.move!=Flood && cover(e.p,b[0].p)))
            {
                Point dir=d.unit();
                if(boss) for(Point post:Posts)
                {
                    Point v=post-e.p;
                    if(v.length()<3.1 && v.dot(dir)>0)
                    {
                        Point tangent={-v.y,v.x};
                        dir=(dir*.12+tangent.unit()*(tangent.dot(d)>=0?1.:-1.)).unit();
                        break;
                    }
                }
                if(axis(e.yaw).dot(dir)>.1 || boss) walk(i,dir*(Step*(boss?(dist>5?3.4:1.):1.6)));
                return;
            }
            if(axis(e.yaw).dot(d.unit())<.93 && e.move!=Flood) return;
            if(boss && e.move==Flood) ultimate=28;
            e.attacking=true;
            e.timer=0;
            e.launch=e.p;
            e.landing=boss?clampWorld(b[0].p,GribRadius):e.p;
            e.dealt=false;
            ++e.index;
        }
        const Beat& beat=boss?Moves[e.move]:Sentry;
        e.timer+=Step;
        if(e.timer<beat.wind-.15) e.face(d,boss?1.66:3.66);
        if(boss && e.move==Bounce && e.timer<=beat.wind)
        {
            double u=std::clamp((e.timer/beat.wind-.45)/.55,0.,1.);
            e.p=e.launch+(e.landing-e.launch)*u;
        }
        if(!e.dealt && e.timer>=beat.wind)
        {
            e.dealt=true;
            double dot=axis(e.yaw).dot(d.unit());
            bool contact=dist<=beat.reach && dot>.32;
            if(boss)
            {
                if(e.move==Sweep) contact=dist<=beat.reach && dot>.2588;
                if(e.move==Spit) contact=dist<=beat.reach && dot>.866;
                if(e.move==Flood) contact=!cover(e.p,b[0].p);
                if(e.move==Bounce)
                {
                    contact=(e.landing-b[0].p).length()<=beat.reach;
                    for(Point chest:Chests) if((e.landing-chest).length()<=2.5)
                    {
                        e.stun=1.5;
                        e.attacking=false;
                    }
                }
                else if(cover(e.p,b[0].p)) contact=false;
            }
            if(contact)
            {
                hurt(beat.damage,beat.guard);
                if(boss && e.move==Drag && roll<=.09 && !block) walk(0,d.unit()*-1.3);
            }
        }
        if(e.timer>=beat.wind+beat.active+beat.rest)
        {
            e.attacking=false;
            e.cooldown=.28;
        }
    }
    void tick(Input in)
    {
        time+=Step;
        for(Body& a:b) a.tick();
        if(!b[0].hp || !b[3].hp) return;
        entry=std::max(0.,entry-Step);
        phase=std::max(0.,phase-Step);
        if(inside && entry<=0 && phase<=0) ultimate-=Step;
        hero(in);
        for(int i=1;i<4;i++) enemy(i);
        for(int i=0;i<4;i++)
        {
            Body& a=b[i];
            double length=i==3?2.4:(i?1.85:1.45);
            a.stride+=((a.p-a.old).length()+std::abs(a.turn)*length*.22)*6.2831853/length;
        }
    }
};
}
