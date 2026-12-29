using NUnit.Framework;
using UnityEngine;
using Ashen;

public class DuelChecks {
    const float dt=1f/120;
    Fighter h,g;
    Tactics mind;
    [SetUp] public void SetUp(){
        h=new Fighter(false,Vector3.zero);g=new Fighter(true,Vector3.forward*1.6f);
        mind=new Tactics();
    }
    void Step(int count){
        for(int i=0;i<count;i++){h.Advance(dt);h.Control(default,Vector3.forward,dt);}
    }
    Impact Strike(Fighter a,Fighter b,Move move){
        a.StartMove(move);a.age=a.Stroke.meet;
        var p=b.pos+Vector3.up;
        a.edge=new Edge(p-Vector3.forward,p+Vector3.forward);
        return Contact.Test(a,b,a.edge,dt,mind,out _);
    }
    [Test] public void NoAutoRepeatOrEarlyCancel(){
        h.Queue(Intent.Cut,default);Step(1);
        h.Queue(Intent.Roll,Vector3.left);Step(40);
        Assert.AreEqual(Act.Strike,h.state);
        Step(80);Assert.AreEqual(Act.Free,h.state);
        Assert.AreEqual(2,h.serial);
    }
    [Test] public void LinkAndFinisherConsumeMostOfOneBar(){
        h.Queue(Intent.Cut,default);Step(53);h.Queue(Intent.Cut,default);Step(9);
        Assert.AreEqual(Move.Return,h.move);
        Step(49);h.Queue(Intent.Cut,default);Step(16);
        Assert.AreEqual(Move.Finish,h.move);Assert.AreEqual(26,h.stamina,.1f);
        h.Queue(Intent.Cut,default);Step(24);Assert.AreEqual(Move.Finish,h.move);
    }
    [Test] public void RollHasVulnerableStartAndEnd(){
        h.Queue(Intent.Roll,Vector3.right);Step(1);
        Assert.AreEqual(Vector3.right,h.facing);
        Assert.False(h.Invulnerable);Step(10);Assert.True(h.Invulnerable);
        Assert.AreEqual(Impact.Evade,Strike(g,h,Move.Quick));
        Step(34);Assert.False(h.Invulnerable);Assert.AreEqual(Act.Roll,h.state);
    }
    [Test] public void GuardParryAndBreak(){
        h.Enter(Act.Block);h.age=.09f;
        Assert.AreEqual(Impact.Parry,Strike(g,h,Move.Quick));
        Assert.AreEqual(Act.Broken,g.state);
        h.age=.38f;Assert.AreEqual(Impact.Block,Strike(g,h,Move.Quick));
        h.stamina=12;
        Assert.AreEqual(Impact.Break,Strike(g,h,Move.Heavy));
        Assert.AreEqual(Act.Broken,h.state);Assert.AreEqual(0,h.stamina);
    }
    [Test] public void PoiseAndOneHitPerStroke(){
        Assert.AreEqual(Impact.Cut,Strike(h,g,Move.Cut));
        Assert.AreEqual(Act.Free,g.state);
        Assert.AreEqual(Impact.None,Contact.Test(h,g,h.edge,dt,mind,out _));
        Assert.AreEqual(161,g.hp);
        Strike(h,g,Move.Return);
        Assert.AreEqual(Impact.Stagger,Strike(h,g,Move.Finish));
    }
    [Test] public void PressureProducesVisibleDefenceThenCounter(){
        mind.Contact(false);mind.Contact(false);
        mind.Step(g,Vector3.back,1.6f,dt);Assert.AreEqual(Act.Block,g.state);
        for(int n=0;n<46;n++){g.Advance(dt);mind.Step(g,Vector3.back,1.6f,dt);}
        Assert.AreEqual(Act.Strike,g.state);Assert.AreEqual(Move.Counter,g.move);
    }
    [Test] public void HealingCommitsAtSip(){
        h.hp=31; h.Queue(Intent.Drink,default);Step(60);
        Assert.AreEqual(3,h.flasks);Step(33);Assert.AreEqual(92,h.hp);
        Step(80);Assert.AreEqual(2,h.flasks);
    }
    [Test] public void InterruptedDrinkKeepsTheFlask(){
        h.hp=70; h.Queue(Intent.Drink,default);Step(60);
        Assert.AreEqual(Impact.Stagger,Strike(g,h,Move.Quick));
        Step(100);
        Assert.AreEqual(47,h.hp);
        Assert.AreEqual(3,h.flasks);
        Assert.AreEqual(Act.Free,h.state);
    }
    [Test] public void GuardFacesOpponentDuringUnlockedStrafe(){
        var command=new Command{direction=Vector3.right,block=true};
        for(int i=0;i<40;i++){
            h.Advance(dt);h.Control(command,Vector3.forward,dt);
        }
        Assert.Greater(h.pos.x,0);
        Assert.AreEqual(Vector3.forward,h.facing);
        Assert.AreEqual(Impact.Block,Strike(g,h,Move.Quick));
    }
    [Test] public void SweepIncludesMidFrameAndExcludesLateWindow(){
        var p=Vector3.up;
        var a=new Edge(p+Vector3.left,p+Vector3.left+Vector3.forward);
        var b=new Edge(p+Vector3.right,p+Vector3.right+Vector3.forward);
        Assert.True(Edge.Sweep(a,b,default,default,0,1,out _));
        Assert.False(Edge.Sweep(a,b,default,default,.82f,1,out _));
        Assert.False(Edge.Sweep(a,b,p*4,p*4,0,1,out _));
    }
    [Test] public void GuardDiesAndStepsReachCourtFloor(){
        g.hp=1;Assert.AreEqual(Impact.Kill,Strike(h,g,Move.Cut));
        Assert.AreEqual(Act.Dead,g.state);
        Assert.AreEqual(0,Keep.Floor(10));
        Assert.AreEqual(1.48f,Keep.Floor(16),.001f);
    }
    [Test] public void ImportedWarriorMovesAndReachesAtContact(){
        var library=Resources.Load<WarriorLibrary>("Hero/Warrior");
        if(!library) Assert.Ignore("Requires the local Lost Warrior import.");
        Assert.AreEqual(24,library.sources);
        Assert.AreEqual(24,library.entries.Length);
        var model=Object.Instantiate(Resources.Load<GameObject>("Hero/Player"));
        try {
            var actor=model.GetComponentInChildren<Animator>();
            actor.Rebind();
            var sockets=new Transform[16];
            sockets[0]=model.transform;
            sockets[14]=Pack.Child(sockets[0],"Sword");
            sockets[15]=Pack.Child(sockets[0],"Shield");
            var misses=new System.Collections.Generic.List<string>();
            using(var player=new WarriorPlayer(actor,sockets,library)){
                for(int i=0;i<library.entries.Length;i++){
                    var clip=library.entries[i];
                    Assert.IsTrue(clip.motion.humanMotion,clip.label);
                    for(int frame=0;frame<=8;frame++){
                        player.Sample(i,frame/8f,1);
                        player.CheckMotion(frame==0);
                    }
                    Assert.IsTrue(player.Moved,clip.label);
                    if(!System.Enum.TryParse<Move>(clip.role,out var move)) continue;
                    Assert.That(clip.contact,Is.InRange(.1f,.9f),clip.label);
                    player.Sample(i,clip.contact,1,1);
                    bool bash=move==Move.Bash;
                    var p=Vector3.forward*(bash?.93f:1.37f);
                    var blade=sockets[14];
                    var shield=sockets[15];
                    var edge=bash?Shield.StrikeEdge(shield):
                        new Edge(blade.TransformPoint(Vector3.forward*.13f),blade.TransformPoint(Vector3.forward*1.54f));
                    if(!Edge.Sweep(edge,edge,p,p,0,1,out _)) misses.Add(clip.label+" "+edge.a+" to "+edge.b);
                    var far=Vector3.forward*4;
                    Assert.False(Edge.Sweep(edge,edge,far,far,0,1,out _),clip.label);
                }
            }
            Assert.IsEmpty(misses,string.Join("\n",misses));
        } finally { Object.DestroyImmediate(model); }
    }
}
