#pragma once
#include <cmath>
#include <algorithm>

namespace Vow
{
struct Point
{
    double x=0, y=0;
    Point operator+(Point b) const { return {x+b.x,y+b.y}; }
    Point operator-(Point b) const { return {x-b.x,y-b.y}; }
    Point operator*(double k) const { return {x*k,y*k}; }
    double length() const { return std::hypot(x,y); }
    Point unit() const { return length()>1e-6 ? *this*(1/length()) : Point{}; }
    double dot(Point b) const { return x*b.x+y*b.y; }
};
inline Point axis(double a) { return {std::cos(a), std::sin(a)}; }
inline double angle(Point p) { return std::atan2(p.y,p.x); }
inline double wrap(double a) { return std::remainder(a,6.28318530718); }

// Metres, radians and seconds. Height includes the armoured helmet.
constexpr double HeroHeight=1.97105, GuardScale=1.5, GribScale=2.25;
constexpr double Speed=3.96, Radius=.42, Wall=4, Gap=2, Gate=257, Vault=271;
constexpr double Step=1./60., Column=.85, GribRadius=1.65;
constexpr int HeroHP=110, GuardHP=60, GribHP=800;
constexpr int LightDamage=24, HeavyDamage=44, GuardDamage=16;
constexpr Point Trail[]={{0,0},{42,0},{77,20},{117,20},{155,-5},{193,-5},{229,10},{Gate,10}};
constexpr Point Posts[]={{265,5},{265,15},{277,5},{277,15}};
constexpr Point Chests[]={{271,2},{271,18}};
constexpr Point Start[]={{0,0},{83,20},{186,-5},{276,10}};
constexpr int Sections=7;
enum Move { Sweep, Drag, Spit, Bounce, Grab, Flood };
struct Beat { const char* name; double wind, active, rest, reach; int damage; bool guard; };
constexpr Beat Moves[]={
    {"Hook Sweep",.80,.133,.75,4.6,22,true},
    {"Hook Drag",.90,.183,.85,4.,18,true},
    {"Coin Spit",.70,.083,.70,18.,14,true},
    {"Belly Bounce",1.20,.20,1.15,2.5,30,false},
    {"Snack Grab",.90,.15,1.05,3.1,35,false},
    {"Treasure Flood",2.,.20,1.50,40.,40,false}
};
constexpr Beat Sentry={"Cut",.70,.15,.85,2.8,GuardDamage,true};
}
