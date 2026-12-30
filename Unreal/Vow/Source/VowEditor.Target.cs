using UnrealBuildTool;

public class VowEditorTarget : TargetRules
{
    public VowEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        ExtraModuleNames.Add("Vow");
    }
}
