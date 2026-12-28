using Gde.Combat;
using Godot;

namespace Gde.Game.Combat;

/// <summary>This player's own choices, kept on this computer: blood on the screen (ADR 0057) and difficulty.</summary>
public sealed class CombatOptions
{
    private const string Path = "user://combat.cfg", Section = "combat";

    public bool ShowGore { get; set; } = true;
    public Difficulty Difficulty { get; set; } = Difficulty.Standaard;

    private static CombatOptions? _shared;

    /// <summary>The one copy of this run, so that a choice made elsewhere is seen by the screen.</summary>
    public static CombatOptions Shared => _shared ??= Load();

    private static CombatOptions Load()
    {
        var options = new CombatOptions();
        var file = new ConfigFile();
        if (file.Load(Path) != Error.Ok) return options;
        options.ShowGore = file.GetValue(Section, "gore", true).AsBool();
        var difficulty = (Difficulty)file.GetValue(Section, "difficulty", (int)Difficulty.Standaard).AsInt32();
        if (Enum.IsDefined(difficulty)) options.Difficulty = difficulty;
        return options;
    }

    public void Save()
    {
        var file = new ConfigFile();
        file.SetValue(Section, "gore", ShowGore);
        file.SetValue(Section, "difficulty", (int)Difficulty);
        file.Save(Path);
    }
}
