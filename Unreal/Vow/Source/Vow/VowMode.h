#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "Opening.h"
#include "VowMode.generated.h"

class ACameraActor;
class UInstancedStaticMeshComponent;
class UPointLightComponent;

UCLASS()
class AVowMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AVowMode();
};

UCLASS()
class AVowHUD : public AHUD
{
    GENERATED_BODY()
public:
    AVowHUD();
    virtual void BeginPlay() override;
    virtual void Tick(float Dt) override;
    virtual void DrawHUD() override;
private:
    Vow::Game Game;
    Vow::Input Pending;
    double Debt=0, Orbit=0;
    bool Locked=false, Dynamic=false;
    UPROPERTY() TObjectPtr<ACameraActor> View;
    UPROPERTY() TObjectPtr<AActor> Stage;
    UPROPERTY() TArray<TObjectPtr<UStaticMesh>> Shapes;
    UPROPERTY() TMap<int32,TObjectPtr<UInstancedStaticMeshComponent>> Batches;
    UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> Fires;
    TMap<int32,int32> Counts;
    FVector Feet[4][2]{};
    bool Planted[4]{};

    void Part(int Shape,int Paint,FVector At,FVector Size,FRotator R=FRotator::ZeroRotator);
    void Rod(int Paint,FVector A,FVector B,double Diameter);
    void BuildKeep();
    void RenderCast();
    void Knight(int Index);
    void Glutton();
    void Brazier(FVector P);
    void Particles();
    void Camera(double Dt);
};
