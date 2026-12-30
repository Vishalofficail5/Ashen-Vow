using UnrealBuildTool;

public class VowTarget : TargetRules
{
    public VowTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        ExtraModuleNames.Add("Vow");
    }
}
