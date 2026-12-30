#include "VowMode.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Engine/Canvas.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "InputCoreTypes.h"

namespace
{
using namespace Vow;
enum Forms { Box, Ball, Drum };
enum Finish { Slate, Mortar, Edge, Paving, TrailGold, Brass, Iron, Wine, Skin, Bone, Iris, Banner, Flame, Coal, Smoke, Tell, Olive, Leather };
const FLinearColor Palette[]={
    {.115f,.156f,.205f},{.055f,.074f,.108f},{.30f,.34f,.37f},{.205f,.20f,.195f},
    {.69f,.46f,.20f},{.80f,.405f,.075f},{.095f,.105f,.125f},{.51f,.035f,.025f},
    {.21f,.37f,.45f},{.93f,.81f,.57f},{.017f,.009f,.015f},{.025f,.12f,.31f},
    {1.f,.36f,.012f},{1.f,.075f,.008f},{.145f,.15f,.16f},{.97f,.10f,.028f},
    {.36f,.34f,.085f},{.21f,.056f,.02f}
};
FVector world(Point p,double z=0) { return FVector(p.x,p.y,z); }
double sat(double v) { return std::clamp(v,0.,1.); }
double curve(double v) { v=sat(v); return v*v*(3-2*v); }
FRotator yaw(double a) { return FRotator(0,FMath::RadiansToDegrees(a),0); }
}
using namespace Vow;

AVowMode::AVowMode()
{
    DefaultPawnClass=nullptr;
    HUDClass=AVowHUD::StaticClass();
}
AVowHUD::AVowHUD()
{
    PrimaryActorTick.bCanEverTick=true;
    PrimaryActorTick.bStartWithTickEnabled=true;
    for(const TCHAR* Path : {TEXT("/Engine/BasicShapes/Cube.Cube"),TEXT("/Engine/BasicShapes/Sphere.Sphere"),TEXT("/Engine/BasicShapes/Cylinder.Cylinder")})
        Shapes.Add(LoadObject<UStaticMesh>(nullptr,Path));
}

void AVowHUD::BeginPlay()
{
    Super::BeginPlay();
    Stage=GetWorld()->SpawnActor<AActor>();
    auto* Root=NewObject<USceneComponent>(Stage.Get());
    Stage->SetRootComponent(Root);
    Root->RegisterComponent();
    View=GetWorld()->SpawnActor<ACameraActor>();
    View->GetCameraComponent()->SetFieldOfView(78);
    PlayerOwner->bAutoManageActiveCameraTarget=false;
    PlayerOwner->SetViewTarget(View);
    PlayerOwner->SetInputMode(FInputModeGameOnly());
    auto Sun=[&](FRotator Rotation,FLinearColor Colour,float Brightness,bool Shadow)
    {
        auto* Light=NewObject<UDirectionalLightComponent>(Stage.Get());
        Light->SetMobility(EComponentMobility::Movable);
        Light->SetWorldRotation(Rotation);
        Light->SetIntensity(Brightness);
        Light->SetLightColor(Colour);
        Light->SetCastShadows(Shadow);
        Light->RegisterComponent();
    };
    Sun({-46,-42,0},{1,.80f,.57f},4.2f,true);
    Sun({-28,147,0},{.44f,.65f,1},2.4f,false);
    auto* Fog=NewObject<UExponentialHeightFogComponent>(Stage.Get());
    Fog->SetFogDensity(.038f);
    Fog->SetFogHeightFalloff(.095f);
    Fog->SetFogInscatteringColor({.25f,.34f,.47f});
    Fog->SetStartDistance(650);
    Fog->RegisterComponent();
    BuildKeep();
    RenderCast();
    Camera(1.);
}

void AVowHUD::Part(int Shape,int Paint,FVector At,FVector Size,FRotator R)
{
    int Key=(Dynamic?1000:0)+Shape*100+Paint;
    auto& Batch=Batches.FindOrAdd(Key);
    if(!Batch)
    {
        Batch=NewObject<UInstancedStaticMeshComponent>(Stage.Get());
        Batch->SetMobility(EComponentMobility::Movable);
        Batch->SetStaticMesh(Shapes[Shape]);
        Batch->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Batch->SetCanEverAffectNavigation(false);
        Batch->SetCastShadow(Paint!=Smoke && Paint!=Flame && Paint!=Coal);
        auto* Mat=Batch->CreateDynamicMaterialInstance(0);
        if(Mat) Mat->SetVectorParameterValue(TEXT("Color"),Palette[Paint]);
        Batch->RegisterComponent();
    }
    FTransform T(R,At*100,Size);
    if(!Dynamic) { Batch->AddInstance(T); return; }
    int Id=Counts.FindOrAdd(Key)++;
    if(Id<Batch->GetInstanceCount()) Batch->UpdateInstanceTransform(Id,T,false,false,true);
    else Batch->AddInstance(T);
}
void AVowHUD::Rod(int Paint,FVector A,FVector B,double Diameter)
{
    FVector D=B-A;
    Part(Drum,Paint,(A+B)*.5,{Diameter,Diameter,D.Size()},FRotationMatrix::MakeFromZ(D).Rotator());
}

void AVowHUD::BuildKeep()
{
    FRandomStream Rng(1703);
    Part(Box,Mortar,{-5.5,0,2},{1,11,4});
    for(int i=-1;i<Sections;i++)
    {
        Point A=i<0?Point{-5,0}:Trail[i], B=Trail[i+1], D=B-A;
        FRotator R=yaw(angle(D));
        Part(Box,Mortar,world(A+D*.5,-.25),{D.length()+2,10,.48},R);
        int N=FMath::CeilToInt(D.length()/1.55);
        for(int j=0;j<N;j++)
        {
            Point P=A+D*((j+.5)/N);
            double L=D.length()/N;
            for(int k=-2;k<=2;k++)
                Part(Box,k==0?Paving:Slate,world(P+Point{0,1.79*k},-.082),{L-.024,1.78,.16},R);
            for(int s:{-1,1})
            {
                Part(Box,TrailGold,world(P+Point{0,s*.835},.005),{L-.07,.055,.018},R);
                double H=2.15+Rng.FRandRange(0,.28);
                FVector Q=world(P+Point{0,s*4.55});
                Part(Box,Slate,Q+FVector(0,0,H*.5),{L+.35,1.28,H},R);
                Part(Box,Edge,Q+FVector(0,0,H),{L+.26,1.37,.18},R);
                if(j%2==0) Part(Box,Mortar,Q+FVector(0,0,H+.4),{.78,1.1,.8},R);
                if(j%8==2)
                {
                    Part(Box,Mortar,Q+FVector(0,0,2.2),{1.08,1.58,4.4},R);
                    Part(Box,Edge,Q+FVector(0,0,4.48),{1.4,1.96,.26},R);
                    Part(Box,Banner,Q+FVector(0,-s*.97,3),{.74,.12,2.5},R);
                    if(s==1 || j%16==2) Brazier(world(P+Point{0,s*3.55},1.25));
                }
                if(j%5==0)
                {
                    double Ht=Rng.FRandRange(7,29);
                    FVector Peak=world(P+Point{0,s*Rng.FRandRange(19,42)},Ht*.5-7);
                    Part(Drum,Mortar,Peak,{10,10,Ht});
                    Part(Drum,Slate,Peak+FVector(0,0,Ht*.5),{10.8,10.8,.9});
                }
            }
        }
    }
    for(int s:{-1,1})
    {
        Part(Box,Mortar,{Gate,10+s*7.5,4},{1,11,8});
        Part(Box,Edge,{Gate,10+s*2.55,3.4},{1.65,1.1,6.8});
        Part(Box,Brass,{Gate-.89,10+s*2.55,3.4},{.15,.23,6.8});
        Brazier({Gate-1.45,10+s*2.96,1.55});
        Part(Box,Slate,{271,10+s*12.5,4},{30,1,8});
        for(int j=0;j<5;j++) Brazier({259.+j*5.8,10+s*11.4,1.6});
    }
    Part(Box,Mortar,{Gate,10,7},{1.75,6.4,2});
    Part(Box,Mortar,{285.5,10,4},{1,25,8});
    Part(Box,Mortar,{271,10,8.3},{30,26,.6});
    Part(Box,Mortar,{271,10,-.19},{29,25,.32});
    for(int x=258;x<286;x+=2)
        for(int y=-1;y<22;y+=2)
            Part(Box,((x+y)%4==1)?Paving:Slate,{double(x),double(y),-.08},{1.98,1.98,.16});
    for(Point P:Posts)
    {
        Part(Drum,Slate,world(P,4),{Column*2,Column*2,8});
        for(double Z:{.22,1.15,6.85,7.78}) Part(Drum,Brass,world(P,Z),{1.83,1.83,.22});
        Brazier(world(P+Point{0,P.y<10?.9:-.9},2.5));
    }
    for(Point P:{Chests[0],Chests[1],Point{278,10}})
    {
        Part(Box,Leather,world(P,.34),{1.3,2,.68});
        Part(Box,Brass,world(P,.68),{1.34,2.1,.08});
        Part(Box,Leather,world(P+Point{.72,0},1.15),{.16,2,1.05},{-12,0,0});
        for(int j=0;j<60;j++)
        {
            double X=Rng.FRandRange(-1.95,-.5),Y=Rng.FRandRange(-1.5,1.5);
            Part(Drum,Brass,world(P+Point{X,Y},.035+Rng.FRandRange(0,.08)),{.19,.19,.09});
        }
    }
}

void AVowHUD::Brazier(FVector P)
{
    Part(Drum,Iron,{P.X,P.Y,P.Z*.5},{.18,.18,P.Z});
    Part(Drum,Brass,P,{.66,.66,.22});
    Part(Drum,Iron,P+FVector(0,0,.1),{.72,.72,.09});
    auto* Light=NewObject<UPointLightComponent>(Stage.Get());
    Light->SetMobility(EComponentMobility::Movable);
    Light->SetWorldLocation((P+FVector(0,0,.48))*100);
    Light->SetLightColor({1,.28f,.045f});
    Light->SetAttenuationRadius(540);
    Light->SetCastShadows(false);
    Light->RegisterComponent();
    Fires.Add(Light);
}

void AVowHUD::Particles()
{
    // Recycle a fixed set of particles per brazier. Age is independent of render rate.
    for(int i=0;i<Fires.Num();i++)
    {
        auto* Light=Fires[i].Get();
        FVector P=Light->GetComponentLocation()/100-FVector(0,0,.32);
        bool Near=FVector::DistSquared(P,world(Game.b[0].p))<45*45;
        Light->SetVisibility(Near);
        if(!Near) continue;
        double T=Game.time+i*7.63;
        Light->SetIntensity(2600+450*std::sin(13*T)+240*std::sin(31*T));
        for(int j=0;j<34;j++)
        {
            bool Puff=j>=29, Spark=j>=20 && !Puff;
            double Life=Puff?2.1:(Spark?1.24:.53)+.04*(j%4);
            double U=std::fmod(T/Life+j*.618,1.);
            double A=j*2.4+i+U*.8;
            double Width=Puff?.13+U*.26:Spark?.029:.24*(1-U)+.026;
            double Spread=Puff?U*.35:Spark?.14+.34*U:.22*(1-U)*(j%5)/4.;
            double Height=Puff?.76+1.9*U:Spark?2.8*U-1.16*U*U:U*(.6+.13*(j%4));
            FVector Pos=P+FVector(Spread*std::cos(A)+.12*U*U,Spread*std::sin(A),Height);
            Part(Ball,Puff?Smoke:Spark||j%3?Flame:Coal,Pos,{Width,Width,Width*(Puff?1.:2.)});
        }
    }
}

void AVowHUD::RenderCast()
{
    Dynamic=true;
    Counts.Reset();
    double H=6.1*Game.gateLift;
    for(int j=-4;j<=4;j++)
        Part(Box,Iron,{Gate,j*.46+10,H+3},{.38,.37,6});
    for(double z:{.45,3.,5.55}) Part(Box,Brass,{Gate,10,H+z},{.45,4.28,.19});
    for(int i=0;i<3;i++) Knight(i);
    Glutton();
    Particles();
    for(auto& Pair:Batches) if(Pair.Key>=1000)
    {
        auto* Batch=Pair.Value.Get();
        int Used=Counts.FindRef(Pair.Key);
        while(Batch->GetInstanceCount()>Used) Batch->RemoveInstance(Batch->GetInstanceCount()-1);
        Batch->MarkRenderStateDirty();
    }
    Dynamic=false;
}

void AVowHUD::Knight(int Index)
{
    const auto& B=Game.b[Index];
    double S=Index?GuardScale:1.;
    double Fall=curve(B.dead/1.1), Bend=curve(B.stun/.26)*(1-Fall);
    double Dodge=Index?0.:sat(Game.roll/.45);
    double Stroke=Index?(B.attacking?B.timer:0.):std::max(0.,(Game.heavy?.99:.6)-Game.swing);
    double Hit=Index?Sentry.wind:(Game.heavy?.445:.245);
    bool Cut=Index?B.attacking:Game.swing>0;
    double Load=Cut?curve(Stroke/(Hit*.75)):0;
    double Release=Cut?curve((Stroke-Hit*.75)/(.25*Hit+.07)):0;
    double Follow=Cut?curve((Stroke-Hit-.1)/.24):0;
    double Wind=Load-Release, Arc=Release-Follow;
    FRotator R=yaw(B.yaw);
    FVector Origin=world(B.p);
    auto Local=[&](double x,double y,double z)
    {
        return Origin+R.RotateVector(FVector(x,y,z)*S);
    };
    FVector Hips=Local(0,0,.91-.62*Fall-.21*Bend-.44*std::sin(Dodge*3.14159));
    FRotator Torso(-6-32*Bend+85*Fall+68*B.hit-60*std::sin(Dodge*3.14159),0,0);
    auto Upper=[&](double x,double y,double z)
    {
        return Hips+R.RotateVector(Torso.RotateVector(FVector(x,y,z)*S));
    };
    FRotator Frame=(R.Quaternion()*Torso.Quaternion()).Rotator();
    int Cloth=Index?Banner:Wine;
    Part(Ball,Iron,Upper(0,0,.31),FVector(.49,.64,.78)*S,Frame);
    Part(Drum,Brass,Upper(0,0,.07),FVector(.53,.53,.095)*S,Frame);
    Part(Box,Cloth,Upper(-.235,0,.08),FVector(.09,.66,1.01)*S,Frame);
    Part(Drum,Edge,Upper(0,0,.823),FVector(.39,.39,.435)*S,Frame);
    Part(Box,Iris,Upper(.187,0,.855),FVector(.045,.28,.06)*S,Frame);
    Part(Box,Brass,Upper(.203,0,.803),FVector(.025,.04,.275)*S,Frame);
    for(int j=0;j<2;j++)
    {
        double Side=j?1.:-1.;
        FVector Hip=Hips+R.RotateVector(FVector(0,Side*.14,0)*S);
        double StepPhase=std::sin(B.stride+3.14159265*j);
        FVector Rest=Local(0,Side*.165,.087);
        auto& Foot=Feet[Index][j];
        bool Swing=StepPhase>0;
        if(!Planted[Index]) Foot=Rest;
        if((B.p-B.old).length()>.0001 || std::abs(B.turn)>.001)
        {
            if(Swing || FVector::Dist(Foot,Rest)>.59*S)
            {
                FVector Dir=world((B.p-B.old).unit());
                double Ahead=-std::cos(B.stride+3.14159265*j)*.32;
                Foot=Rest+Dir*(Ahead*S)+FVector(0,0,.17*S*std::max(0.,StepPhase));
            }
        }
        else if(!B.hp) Foot=Local(.47,Side*.23,.09);
        else Foot.Z=Rest.Z;
        FVector Knee=(Hip+Foot)*.5+R.RotateVector(FVector(.14+.14*Bend,0,.025)*S);
        Rod(Iron,Hip,Knee,.215*S);
        Rod(Edge,Knee,Foot,.176*S);
        Part(Box,Iron,Foot+R.RotateVector(FVector(.055,0,0)*S),FVector(.34,.2,.174)*S,R);
        FVector Shoulder=Upper(0,Side*.34,.53);
        FVector Elbow=Upper(.19,Side*.48,.24+.42*Wind);
        FVector Hand=Upper(.43+.34*Arc-.42*Wind,Side*(.32+.35*Wind-.43*Arc),.29+.5*Wind-.18*Bend);
        Part(Ball,Edge,Shoulder,FVector(.39,.39,.38)*S);
        Rod(Iron,Shoulder,Elbow,.17*S);
        Rod(Brass,Elbow,Hand,.14*S);
        if(j)
        {
            FRotator Blade(41+34*Wind-46*Arc,R.Yaw+23+74*Wind-50*Arc,0);
            Rod(Edge,Hand,Hand+Blade.Vector()*1.36*S,.068*S);
            FVector Cross=Blade.RotateVector(FVector(0,.185,0)*S);
            Rod(Brass,Hand-Cross,Hand+Cross,.068*S);
        }
        else
        {
            FRotator Shield(0,R.Yaw-((Index==0 && Game.block)?5:51),0);
            Part(Ball,Brass,Hand,FVector(.14,.84,.84)*S,Shield);
            Part(Ball,Cloth,Hand+Shield.Vector()*.046*S,FVector(.12,.73,.73)*S,Shield);
        }
    }
    Planted[Index]=true;
}

void AVowHUD::Glutton()
{
    const Body& B=Game.b[3];
    Move M=B.move;
    Beat A=Moves[M];
    double T=B.attacking?B.timer:-1.;
    double W=curve(T/A.wind), Strike=curve((T-A.wind+.1)/.19);
    double Hold=1-curve((T-A.wind-A.active)/A.rest);
    double Draw=W*(1-Strike), Push=Strike*Hold;
    double Fall=curve(B.dead/1.5);
    double Scale=HeroHeight*GribScale/4.4;
    double Tilt=std::sin(B.stride)*.07;
    double Stun=curve(B.stun/.34)*(1-Fall);
    double Z=-.83*Stun-1.26*Fall+.035*std::sin(Game.time*2.);
    if(Game.entry>0) Z-=1.35*curve(Game.entry/2.);
    if(B.attacking && M==Bounce)
    {
        double P=sat(T/A.wind);
        if(Game.second && P<.45) Z+=.36*std::abs(std::sin(6.28318*P/.45));
        Z+=2.35*std::sin(3.14159265*sat((P-.45)/.55));
        Part(Drum,Tell,world(B.landing,.023),{5,5,.035});
    }
    FRotator R=yaw(B.yaw);
    FVector Base=world(B.p);
    FRotator Lean(26*B.hit+63*Fall-26*Stun,0,0);
    auto P=[&](double x,double y,double z)
    {
        return Base+R.RotateVector((Lean.RotateVector(FVector(x,y,z-1.6))+FVector(0,Tilt,1.6+Z))*Scale);
    };
    auto BallAt=[&](int C,double x,double y,double z,FVector Size)
    {
        Part(Ball,C,P(x,y,z),Size*Scale,(R.Quaternion()*Lean.Quaternion()).Rotator());
    };
    BallAt(Skin,0,0,1.94,{3.34,3.78,2.97});
    BallAt(Leather,0,0,1.34,{3.32,3.81,.52});
    BallAt(Olive,0,0,2.82,{3.02,3.65,.65});
    BallAt(Brass,1.65,0,1.32,{.2,.65,.65});
    BallAt(Brass,.21,0,3.5,{2.73,3.06,1.8});
    BallAt(Iris,1.43,0,3.21,{.48,2.04,.42});
    double Gape=(Game.second?.18:0)+(M==Grab?.72:M==Spit?.43:.13)*Draw;
    BallAt(Brass,1.1,0,2.94-Gape,{1.18,2.2,.52});
    for(int j=-4;j<=4;j++) BallAt(Bone,1.615-.015*j*j,.198*j,3.31,{.154,.18,.235});
    for(int j=0;j<2;j++)
    {
        double S=j?1.:-1.;
        double Gait=B.stride+j*3.14159265;
        FVector Rest=Base+R.RotateVector(FVector(0,.83*S,.24)*Scale);
        FVector& Foot=Feet[3][j];
        if(!Planted[3]) Foot=Rest;
        if(std::abs(B.turn)>.0001 || (B.p-B.old).length()>.0001)
        {
            if(std::sin(Gait)>0 || FVector::Dist(Foot,Rest)>.76)
                Foot=Rest-world((B.p-B.old).unit())*(.57*std::cos(Gait))+FVector(0,0,.31*std::max(0.,std::sin(Gait)));
        }
        else Foot.Z=Rest.Z;
        FVector Sole=Foot+FVector(0,0,std::max(0.,Z-.035));
        Rod(Skin,P(0,S*.81,1.15),Sole,.72);
        Part(Ball,Leather,Sole,{1.33,.92,.48},R);
        BallAt(Olive,1.24,.72*S,3.77,{.61,.66,.65});
        BallAt(Game.second?Coal:Bone,1.52,.72*S,3.77,{.22,.27,.27});
        Rod(Bone,P(1.33,.94*S,2.72-Gape),P(1.82,1.1*S,3.38-Gape),.175);
        Rod(Brass,P(.31,1.19*S,3.86),P(.2,1.5*S,4.31),.23);
        double Reach=M==Grab?1.57*Push:M==Drag?1.62*Push:.72*Push;
        double Lift=M==Flood?1.98:M==Sweep?1.3:M==Drag?.92:.43;
        FVector Arm=P(.0,S*1.48,2.42);
        FVector Wrist=P(1.18+Reach-.57*Draw,S*(1.89+.39*Draw-1.14*Push),1.56+Lift*Draw-.45*Stun);
        FVector Elbow=P(-.27+.5*Push,S*2.14,1.68+Lift*Draw*.65);
        Rod(Skin,Arm,Elbow,.76);
        Rod(Olive,Elbow,Wrist,.53);
        Part(Ball,Brass,Wrist,{.68,.69,.75},R);
        if(j)
        {
            FRotator Swing(-16+33*Draw,R.Yaw+25+72*Draw-(M==Sweep?98.:33.)*Push,0);
            FVector Tip=Wrist+Swing.Vector()*1.8;
            Rod(Iron,Wrist,Tip,.185);
            Rod(Edge,Tip,Tip+Swing.RotateVector({-.23,-.41,.44}),.17);
        }
    }
    Planted[3]=true;
    if(!B.attacking || T>A.wind+A.active) return;
    if(M==Flood)
    {
        double RadiusNow=1.9+W*14;
        for(int j=0;j<48;j++) Part(Drum,Brass,world(B.p+axis(j*.1309)*RadiusNow,.1),{.34,.34,.15});
    }
    if(M==Spit)
    {
        for(int j=-2;j<=2;j++)
        {
            Point D=axis(B.yaw+j*.2618);
            for(int k=1;k<9;k++) Part(Drum,TrailGold,world(B.p+D*(2.*k),.038),{.18,.18,.044});
            Part(Ball,Brass,world(B.p+D*(1.85+16*Strike),2.95-1.95*Strike),{.23,.23,.23});
        }
    }
    if(M==Drag || M==Sweep || M==Grab)
    {
        for(int j=-14;j<=14;j++)
            Part(Ball,Tell,world(B.p+axis(B.yaw+j*(M==Sweep?.093:.087))*A.reach,.055),{.19,.19,.08});
    }
}

void AVowHUD::Camera(double Dt)
{
    Point P=Game.b[0].p;
    double Dist=Game.inside?6.2:4.5;
    if(Locked)
    {
        int Id=Game.inside?3:Game.b[1].hp?1:2;
        Point D=Game.b[Id].p-P;
        if(Game.b[Id].hp && D.length()<19) Orbit+=wrap(angle(D)-Orbit)*sat(Dt*10);
        else Locked=false;
    }
    Point Back=axis(Orbit)*-1;
    double Boom=.2;
    for(double T=.25;T<=Dist;T+=.10)
    {
        Point Q=P+Back*T;
        if((Game.clampWorld(Q,.20)-Q).length()>.01) break;
        Boom=T;
    }
    FVector Eye=world(P+Back*Boom,2.05+(Game.inside?.49:.30)*Boom);
    FVector Look=world(P+axis(Orbit)*2.3,Game.inside?1.74:1.16);
    View->SetActorLocationAndRotation(Eye*100,(Look-Eye).Rotation());
}
void AVowHUD::Tick(float Dt)
{
    Super::Tick(Dt);
    if(!View || !PlayerOwner) return;
    auto Held=[this](FKey K){return PlayerOwner->IsInputKeyDown(K);};
    auto Press=[this](FKey K){return PlayerOwner->WasInputKeyJustPressed(K);};
    if(!Game.b[0].hp && Press(EKeys::Enter))
    {
        bool Retry=Game.inside;
        Game=Vow::Game();
        if(Retry)
        {
            Game.b[1].hp=Game.b[2].hp=0;
            Game.b[0].p={Gate-2,10};
        }
        for(bool& Flag:Planted) Flag=false;
        Orbit=Debt=0;
        Locked=false;
        Pending={};
    }
    if(Press(EKeys::Tab)) Locked=!Locked;
    float MouseX=0,MouseY=0;
    PlayerOwner->GetInputMouseDelta(MouseX,MouseY);
    if(!Locked) Orbit+=MouseX*.004+Dt*(Held(EKeys::Right)-Held(EKeys::Left))*2.3;
    Point Dir=axis(Orbit)*(Held(EKeys::W)-Held(EKeys::S))+axis(Orbit+1.5707963)*(Held(EKeys::D)-Held(EKeys::A));
    Pending.dir=Dir.unit();
    Pending.light|=Press(EKeys::J)||Press(EKeys::LeftMouseButton);
    Pending.heavy|=Press(EKeys::H);
    Pending.roll|=Press(EKeys::SpaceBar);
    Pending.heal|=Press(EKeys::R);
    Pending.use|=Press(EKeys::E);
    Pending.guard=Held(EKeys::K)||Held(EKeys::RightMouseButton);
    Debt+=std::min(.20,double(Dt));
    while(Debt>=Step)
    {
        if(Locked && (Pending.light || Pending.heavy))
        {
            int Id=Game.inside?3:Game.b[1].hp?1:2;
            Game.b[0].yaw=angle(Game.b[Id].p-Game.b[0].p);
        }
        Game.tick(Pending);
        Pending.light=Pending.heavy=Pending.roll=Pending.heal=Pending.use=false;
        Debt-=Step;
    }
    Camera(Dt);
    RenderCast();
}

void AVowHUD::DrawHUD()
{
    Super::DrawHUD();
    if(!Canvas) return;
    float W=Canvas->SizeX,H=Canvas->SizeY;
    float S=FMath::Clamp(W/1200.f,.69f,1.6f);
    FLinearColor Ink(.012f,.017f,.026f,.88f), Gold(.98f,.72f,.38f), Ivory(.97f,.93f,.83f);
    auto Label=[&](const FString& Text,float X,float Y,float Size,FLinearColor Colour)
    {
        DrawText(Text,Colour,X,Y,nullptr,Size*S);
    };
    auto Center=[&](const FString& Text,float Y,float Size,FLinearColor Colour)
    {
        float A=0,B=0;
        GetTextSize(Text,A,B,nullptr,Size*S);
        Label(Text,(W-A)*.5f,Y,Size,Colour);
    };
    auto Bar=[&](float X,float Y,float Width,float Value)
    {
        DrawRect(Ink,X-2,Y-2,Width+4,12*S+4);
        DrawRect({.61f,.061f,.04f},X,Y,Width*Value,12*S);
    };
    DrawRect(Ink,22*S,22*S,320*S,86*S);
    Label(Game.inside?TEXT("TOLL VAULT"):TEXT("CINDERFALL KEEP"),36*S,31*S,1.25f,Gold);
    Bar(36*S,57*S,290*S,Game.b[0].hp/float(HeroHP));
    Label(FString::Printf(TEXT("%d / %d HP     R   Flask  %d"),Game.b[0].hp,HeroHP,Game.flasks),36*S,78*S,1, Ivory);
    Label(TEXT("VOW   /   UE5 GRAYBOX"),W-206*S,30*S,1,Gold);
    if(!Game.b[0].hp || !Game.b[3].hp)
    {
        DrawRect(Ink,0,H*.41f,W,H*.18f);
        Center(!Game.b[0].hp?TEXT("FALLEN"):TEXT("GRIB DEFEATED"),H*.45f,2.15f,Gold);
        Center(!Game.b[0].hp?TEXT("Enter   /   Retry"):TEXT("Toll Chest Key   /   End of section"),H*.52f,1.2f,Ivory);
        return;
    }
    if(Game.inside)
    {
        auto& B=Game.b[3];
        Center(TEXT("GRIB, THE GILDED GLUTTON"),H-91*S,1.37f,Gold);
        Bar(W*.19f,H-59*S,W*.62f,B.hp/float(GribHP));
        if(Game.phase>0) Center(TEXT("PHASE II"),H*.25f,1.5f,Gold);
        else if(B.stun>0) Center(TEXT("STAGGERED"),H*.25f,1.5f,Ivory);
        else if(B.attacking && B.timer<Moves[B.move].wind)
        {
            FString Warning=UTF8_TO_TCHAR(Moves[B.move].name);
            if(B.move==Flood) Warning+=TEXT("   /   Get behind a pillar");
            Center(Warning,H*.25f,1.6f,Gold);
        }
    }
    else
    {
        if(Game.nearGate())
            Center(!Game.clear()?TEXT("Defeat both guards"):Game.opening?TEXT("Enter the vault"):TEXT("E   /   Raise the gate"),H*.68f,1.3f,Gold);
        for(int i=1;i<3;i++)
        {
            auto& Guard=Game.b[i];
            if(!Guard.hp || (Guard.p-Game.b[0].p).length()>12) continue;
            Center(Guard.attacking && Guard.timer<Sentry.wind?TEXT("KEEP GUARD   /   Cut"):TEXT("KEEP GUARD"),H-117*S,1.3f,Gold);
            Bar(W*.36f,H-88*S,W*.28f,Guard.hp/float(GuardHP));
        }
        Center(TEXT("WASD  Move      Mouse / Arrows  Look      Tab  Lock      J  Cut      H  Heavy      K  Guard      Space  Dodge"),H-46*S,1.02f,Ivory);
    }
}
