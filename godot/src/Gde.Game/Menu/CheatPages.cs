using Gde.Core;
using Gde.Economy;
using Gde.Environment;
using Gde.Game.Business;

namespace Gde.Game.Menu;

/// <summary>Systeem, Cheats: only there once the story (or --cheats) has handed them over.</summary>
public sealed class CheatPages(CheatSystem cheats, EconomyCatalog catalog, GarageSystem garage, Func<TextKey, string> texts) : Pages(texts)
{
    private const double Evening = 20.5, Night = 0.5;

    public override string Icon => "dice-five";
    public override string Title => T("ui.part.cheats");

    public override IReadOnlyList<string> Tabs => [];

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Line(T("cheats.intro"));
        Switch(sheet, Cheats.NoPolice);
        Switch(sheet, Cheats.Unbreakable);
        sheet.Line(T("cheats.teleport.desc"), new Choice(T("cheats.teleport.name"), new CheatCommand(Me, Cheats.Teleport)));
        sheet.Line(T("cheats.time.desc"),
            new Choice(T("cheats.time.evening"), new ProposeTimeSkipCommand(Me, SkipKind.Wait, Evening)),
            new Choice(T("cheats.time.night"), new ProposeTimeSkipCommand(Me, SkipKind.Wait, Night)));
        // the own vehicles, and the Mug for who has none
        var choices = new List<Choice>();
        foreach (var def in catalog.Vehicles.Values)
            if (garage.Find(Me, def.Id) is not null || def.Id == "mug") choices.Add(new Choice(T(def.Name), new CheatCommand(Me, Cheats.Vehicle, def.Id)));
        sheet.Line(T("cheats.vehicle.desc"), [.. choices]);
        return sheet;
    }

    private void Switch(Sheet sheet, string cheat) => sheet.Line(F("cheats.switch", T($"cheats.{cheat}.desc"), T(cheats.IsOn(Me, cheat) ? "ui.on" : "ui.off")),
        new Choice(T($"cheats.{cheat}.name"), new CheatCommand(Me, cheat)));
}
