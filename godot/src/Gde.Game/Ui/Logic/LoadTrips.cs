using Gde.Atlas;
using Gde.Combat;
using Gde.Core;
using Gde.Environment;
using Gde.Story;
using Gde.Transit;

namespace Gde.Ui;

/// <summary>Why the game is loading: each has a screen of its own (uitbreiding.js "LAAD").</summary>
public enum LoadKind { Game, Bus, Train, Taxi, Boat, Bike, Mission, Door, Sleep, Hospital, Police, Slow }

/// <summary>Picture (game/img/laad), sign, and the three signs on the way; the names are Phosphor's.</summary>
public sealed record LoadLook(string Photo, string Icon, string From, string Traveller, string To, string? Heading = null);

/// <summary>One wait: what it is for, and what it took or costs where that counts.</summary>
public sealed record LoadTrip(LoadKind Kind, double Seconds = 0, long Cost = 0, bool Free = false, double Hour = 0)
{
    private const string Flag = "flag-checkered", Pin = "map-pin";

    public LoadLook Look => Kind switch
    {
        LoadKind.Bus => new("ringrace", "bus", Pin, "bus", Flag),
        LoadKind.Train => new("luchtfoto", "train", Pin, "train", Flag),
        LoadKind.Taxi => new("achtervolging", "taxi", Pin, "taxi", Flag),
        LoadKind.Boat => new("rondvaart", "boat", Pin, "boat", Flag),
        LoadKind.Bike => new("vismarkt", "bicycle", Pin, "bicycle", Flag),
        LoadKind.Mission => new("vismarkt", "book-open", "book-open", "person-simple-walk", Flag),
        LoadKind.Door => new("kermis", Pin, Pin, "person-simple-walk", Flag),
        LoadKind.Sleep => new("rondvaart", "sun", "moon", "cloud", "sun", Hour < 12 ? "ui.load.morning" : "ui.load.rested"),
        LoadKind.Hospital => new("luchtfoto", "hospital", "first-aid-kit", "ambulance", "hospital", "ui.load.hospital"),
        LoadKind.Police => new("achtervolging", "siren", "hand", "police-car", "siren", "ui.load.police"),
        LoadKind.Slow => new("duif", "hourglass", Pin, "person-simple-walk", Flag, "title.load.slow"),
        _ => new("vismarkt", "folder-open", "floppy-disk", "person-simple-walk", Flag),
    };
}

/// <summary>
/// Listens to what happens to one player and says what the next loading screen is for. What it heard goes stale,
/// so a later jump does not get the picture of an earlier one.
/// </summary>
public sealed class TripWatch
{
    /// <summary>Under this distance a jump without a reason is a step through a door.</summary>
    public const double Near = 150;

    private const double Fresh = 10, Retry = 120;

    private LoadTrip? _next;
    private double _until;
    private long _bill;
    private bool _down, _free;
    private LoadTrip? _slept;

    public void Observe(IReadOnlyList<IEvent> events, PlayerId me, double now)
    {
        foreach (var happened in events) Observe(happened, me, now);
    }

    public void Observe(IEvent happened, PlayerId me, double now)
    {
        switch (happened)
        {
            case Travelled t when t.Player == me && Enum.TryParse<RideMode>(t.Mode, out var mode):
                Set(new(Kind(mode), t.Seconds), now);
                break;
            case JourneyEnded j when j.Player == me:
                Set(new(Kind(j.Mode)), now);
                break;
            case PlayerArrested a when a.Player == me:
                Set(new(LoadKind.Police, Cost: a.Fine), now);
                break;
            case PlayerKnockedDown { ByPlayer: null } k when k.Player == me:
                (_down, _bill, _free) = (true, 0, k.Free);
                break;
            case MoneyChanged m when _down && m.Player == me && m.Delta < 0:
                _bill = -m.Delta;
                break;
            case PlayerRevived r when r.Player == me && _down:
                _down = false;
                if (r.Move) Set(new(LoadKind.Hospital, Cost: _bill, Free: _free), now);
                break;
            case StoryCarried c when c.Player == me:
                Set(new(LoadKind.Mission), now);
                break;
            case SceneCued s when s.Player == me:
                Set(new(LoadKind.Mission), now);
                break;
            // the card with "again" may stand there a while
            case MissionFailed f when f.Player == me:
                Set(new(LoadKind.Mission), now, Retry);
                break;
            case TimeSkipped { Kind: SkipKind.Sleep } slept:
                _slept = new(LoadKind.Sleep, Hour: slept.ToHour);
                break;
        }
    }

    /// <summary>A save was loaded: that is a game, however near it is.</summary>
    public void Loaded(double now) => Set(new(LoadKind.Game), now);

    /// <summary>What the screen for a jump of this many metres is for; what was heard is used up.</summary>
    public LoadTrip Take(double metres, double now)
    {
        var heard = now <= _until ? _next : null;
        _next = null;
        return heard ?? new(metres < Near ? LoadKind.Door : LoadKind.Game);
    }

    /// <summary>A night that just passed, once: sleeping loads nothing but still has its picture.</summary>
    public LoadTrip? TakeSleep()
    {
        var slept = _slept;
        _slept = null;
        return slept;
    }

    private void Set(LoadTrip trip, double now, double fresh = Fresh) => (_next, _until) = (trip, now + fresh);

    private static LoadKind Kind(RideMode mode) => mode switch
    {
        RideMode.Bus => LoadKind.Bus,
        RideMode.Train => LoadKind.Train,
        _ => LoadKind.Taxi,
    };
}
