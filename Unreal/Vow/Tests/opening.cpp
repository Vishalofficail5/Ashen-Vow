#include "../Source/Vow/Opening.h"
#include <cassert>
#include <iostream>
using namespace Vow;
int main()
{
    Game g;
    Input f;
    f.dir={1,0};
    for(int j=-45;j<=45;++j)
    {
        g.b[0].p={Gate-1,10+j*.1};
        for(int t=0;t<100;t++) g.tick(f);
        assert(g.b[0].p.x<=Gate-.5-Radius && !g.inside);
    }
    g=Game{};
    g.b[0].p={Gate-1,10};
    f.use=true;
    g.tick(f);
    assert(!g.opening);
    g=Game{};
    g.b[1].hp=g.b[2].hp=0;
    int segment=1;
    for(int t=0;t<6000 && !g.inside;t++)
    {
        if(segment<Sections && g.b[0].p.x>=Trail[segment].x-.05) ++segment;
        f.dir=segment==Sections?Point{1,0}:(Trail[segment]-g.b[0].p).unit();
        g.tick(f);
        assert((g.b[0].p-g.b[0].old).length()<=Speed*Step+.001);
    }
    assert(g.inside && g.time>=60 && g.time<=90);
    std::cout<<"Walk including gate, no combat: "<<g.time<<"s\n";
    f.dir={-1,0};
    for(int t=0;t<80;t++) g.tick(f);
    assert(g.b[0].p.x>=Gate+.5+Radius && g.gateLift==0);
    for(Point p:Posts)
    {
        Point start={Vault,10};
        assert(cover(start,p+(p-start).unit()*2));
    }
    assert(!cover({Vault,10},{262,10}));
    for(int m=0;m<6;m++)
    {
        g=Game{};
        g.inside=true;
        g.b[0].p={268.8,10};
        auto& boss=g.b[3];
        boss.p=boss.launch={Vault,10};
        boss.landing=g.b[0].p;
        boss.attacking=true;
        boss.move=Move(m);
        for(int t=0;t<static_cast<int>(Moves[m].wind*60)-1;t++) g.tick({});
        assert(g.b[0].hp==HeroHP);
        for(int t=0;t<15;t++) g.tick({});
        assert(g.b[0].hp==HeroHP-Moves[m].damage);
    }
    g=Game{};
    g.inside=true;
    g.b[0].p={262,2.5};
    g.b[3].p={271,10};
    g.ultimate=0;
    for(int t=0;t<135;t++) g.tick({});
    assert(g.b[3].dealt && g.b[0].hp==HeroHP);
    std::cout<<"Gate edges, wall collision, cover and all six wind-ups passed\n";

    Game play;
    int mark=1;
    double reached=0;
    for(int tick=0;tick<60*160 && play.b[0].hp && play.b[3].hp;tick++)
    {
        Point player=play.b[0].p;
        Input cmd{};
        int id=play.b[1].hp?1:play.b[2].hp?2:3;
        Point target=play.b[id].p-player;
        if((id<3 && target.length()<8) || play.inside)
        {
            cmd.dir=target.unit();
            if(target.length()<(id==3?3.6:2.6) && play.entry<=0 && play.phase<=0)
                cmd.heavy=true;
            if(play.b[0].hp<=64) cmd.heal=true;
        }
        else
        {
            while(mark<Sections && player.x>=Trail[mark].x-.08) ++mark;
            cmd.dir=mark==Sections?Point{1,0}:(Trail[mark]-player).unit();
            cmd.use=play.nearGate();
        }
        play.tick(cmd);
        if(play.inside && reached==0) reached=play.time;
    }
    std::cerr<<"Live input simulation, gate "<<reached<<", total "<<play.time
        <<", HP "<<play.b[0].hp<<", Grib "<<play.b[3].hp<<", X "<<play.b[0].p.x<<"\n";
    assert(play.clear() && reached>=60 && reached<=90 && play.second);
    assert(play.b[0].hp>0 && play.b[3].hp==0);
}
