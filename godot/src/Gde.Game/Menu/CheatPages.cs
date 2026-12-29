using Gde.Core;
using Gde.Economy;
using Gde.Net;
using Gde.Game.Business;

namespace Gde.Game.Menu;

/// <summary>Systeem, Cheats: only there once the story (or --cheats) has handed them over.</summary>
public sealed class CheatPages(CheatSystem cheats, EconomyCatalog catalog, GarageSystem garage, Func<TextKey, string> texts) : Pages(texts)
{
    public override string Icon => "dice-five";
    public override string Title => T("ui.part.cheats");

    public override IReadOnlyList<string> Tabs => [];

    /// <summary>How many are in the game: with others a world streek is a group vote.</summary>
    public Func<int> Players { get; init; } = () => 1;

    public override Sheet Build(int tab)
    {
        var sheet = new Sheet();
        sheet.Line(T("cheats.intro"));
        if (Players() > 1) sheet.Line(T("cheats.vote_intro"));
        var showroom = cheats.IsOn(Me, Cheats.Showroom);
        foreach (var cheat in CheatList.All)
        {
            if (cheat.Action || !cheats.Unlocked(Me, cheat)) continue;
            var vote = cheat.Scope == CheatScope.World && Players() > 1;
            ICommand command = vote ? new ProposeGroupVoteCommand(Me, CheatList.VoteTopic(cheat.Id)) : new CheatCommand(Me, cheat.Id);
            sheet.Line(F("cheats.switch", T($"cheats.{cheat.Id}.desc"), T(cheats.IsOn(Me, cheat.Id) ? "ui.on" : "ui.off")),
                new Choice(vote ? F("cheats.propose", T($"cheats.{cheat.Id}.name")) : T($"cheats.{cheat.Id}.name"), command));
        }
        sheet.Line(T("cheats.teleport.desc"), new Choice(T("cheats.teleport.name"), new CheatCommand(Me, Cheats.Teleport)));
        // the own vehicles, the Mug for who has none, and with the showroom everything
        var choices = new List<Choice>();
        foreach (var def in catalog.Vehicles.Values)
            if (showroom || garage.Find(Me, def.Id) is not null || def.Id == "mug")
                choices.Add(new Choice(T(def.Name), new CheatCommand(Me, Cheats.Vehicle, def.Id)));
        sheet.Line(T("cheats.vehicle.desc"), [.. choices]);
        return sheet;
    }
}
