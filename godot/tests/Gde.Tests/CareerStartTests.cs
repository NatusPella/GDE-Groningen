using Gde.Core;
using Gde.Football;
using Gde.Linked.Menu;

namespace Gde.Tests;

/// <summary>Choosing a club in the menu, while the game stands still behind it (PausedChoices).</summary>
public static class CareerStartTests
{
    [Test]
    public static void ChoosingAClubInTheMenuStartsTheCareerAtOnceAndShowsTheWay()
    {
        var bed = new ActivityBed();
        var career = new FootballCareerSystem(FootballTests.Data(), bed.Money);
        var map = new Gde.Atlas.MapSystem();
        bed.Sim.Add(career);
        bed.Sim.Add(map);
        var club = career.Data.Division("talent")[0];
        var choices = new PausedChoices();
        var heard = new List<IEvent>();
        void Step()
        {
            bed.Sim.Step();
            heard.AddRange(bed.Sim.LastEvents);
        }

        // what the tile of the club sends
        bed.Sim.Enqueue(new BeginFootballCareer(ActivityBed.One, "tessa", club.Id));
        choices.Made();
        choices.Run(true, Step);

        Check.That(career.Career(ActivityBed.One) is not null, "nothing happened");
        var started = heard.OfType<FootballCareerStarted>().Single();
        Check.Equal(club.Park!.Place, started.Place);
        Check.That(map.Waypoint(ActivityBed.One) == new WorldPos(club.Park.X, club.Park.Y), "no goal on the map");
        Check.That(started.Opponent == career.NextOpponent(ActivityBed.One), "no opponent");

        var notices = new Gde.Linked.Progress.Notices(null!, key => key.Id == "football.ui.started" ? "{0}|{1}|{2}" : key.Id) { Me = ActivityBed.One };
        notices.Observe(started);
        Check.That(notices.Lines.Single() == $"football.club.{club.Id}|football.club.{started.Opponent}|{club.Park.Place}", "not told where to go");
        var ticks = bed.Sim.TickCount;
        choices.Run(true, Step);
        Check.Equal(ticks, bed.Sim.TickCount, "the game runs on behind the menu");
    }

    [Test]
    public static void EveryMenuCommandTakesEffectBehindTheMenu()
    {
        var game = Path.Combine(ActivityBed.Root(), "src", "Gde.Game");
        var plain = new System.Text.RegularExpressions.Regex(@"(?<![\w.])Send\((?!new StartActivity)|Command \+= Send\b");
        foreach (var file in Directory.GetFiles(Path.Combine(game, "Menu"), "*.cs").Append(Path.Combine(game, "Main.Menu.cs")))
        {
            var lines = File.ReadAllLines(file);
            var wrong = lines.Where(l => plain.IsMatch(l) && l.Trim() != "Send(command);").ToArray();
            Check.That(wrong.Length == 0, Path.GetFileName(file) + " waits for the menu to close: " + string.Join(" / ", wrong));
        }
    }
}
