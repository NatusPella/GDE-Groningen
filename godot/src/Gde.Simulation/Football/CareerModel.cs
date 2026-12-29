using Gde.Core;

namespace Gde.Football;

/// <summary>Start a career as "tessa" or "tammo" at a club of the lower division.</summary>
public sealed record BeginFootballCareer(PlayerId Player, string Character, string Club) : ICommand;
/// <summary>Let the fixture be played without you on the pitch.</summary>
public sealed record SimulateFixture(PlayerId Player) : ICommand;

public sealed record SimulateSeason(PlayerId Player) : ICommand;
/// <summary>One training a day; Score 0.5 to 1.5 from the drill, 0.8 without one.</summary>
public sealed record TrainFootball(PlayerId Player, int Attribute, double Score = 0.8) : ICommand;
public sealed record AcceptClubOffer(PlayerId Player, string Club) : ICommand;
/// <summary>Stay where you are; the offer goes (game/js/voetbalbod.js). Staying never costs anything.</summary>
public sealed record DeclineClubOffer(PlayerId Player, string Club) : ICommand;
/// <summary>Buy the club you play for; after that the transfers are yours to decide.</summary>
public sealed record BuyFootballClub(PlayerId Player) : ICommand;
public sealed record SignFootballer(PlayerId Player, string Id) : ICommand;
public sealed record SellFootballer(PlayerId Player, string Id) : ICommand;
public sealed record QuitFootballCareer(PlayerId Player) : ICommand;
public sealed record SetFootballOffside(PlayerId Player, bool On) : ICommand;

public sealed record FootballRefused(PlayerId Player, TextKey Reason) : IEvent;
public sealed record FootballCareerChanged(PlayerId Player) : IEvent;
/// <summary>A new career: who it is for, the first opponent and where that match is; an empty place is the stadium.</summary>
public sealed record FootballCareerStarted(PlayerId Player, string Club, string Opponent, string Place, double X, double Y) : IEvent;
public sealed record FootballRoundPlayed(PlayerId Player, int Round, int For, int Against, int Rank) : IEvent;
public sealed record FootballSeasonEnded(PlayerId Player, int Season, int Rank, string Division, bool Champion) : IEvent;
public sealed record FootballInjury(PlayerId Player, int Days) : IEvent;

public enum Attribute { Pace, Shot, Pass, Stamina, Defend }

/// <summary>One member of a squad; five abilities from 1 to 100. Names are invented.</summary>
public sealed record SquadPlayer(string Id, string Name, Role Role, int Pace, int Shot, int Pass, int Stamina, int Defend)
{
    public int Rating => Role switch
    {
        Role.Aanvaller => (int)Math.Round(0.35 * Shot + 0.25 * Pace + 0.2 * Pass + 0.1 * Stamina + 0.1 * Defend),
        Role.Middenvelder => (int)Math.Round(0.35 * Pass + 0.25 * Stamina + 0.15 * Pace + 0.1 * Shot + 0.15 * Defend),
        Role.Verdediger => (int)Math.Round(0.4 * Defend + 0.2 * Pace + 0.2 * Stamina + 0.2 * Pass),
        // a keeper's reflexes are kept in Defend
        _ => (int)Math.Round(0.6 * Defend + 0.2 * Pass + 0.2 * Stamina),
    };

    private static double Factor(int v) => 0.88 + 0.0037 * Math.Clamp(v, 1, 100);

    public Factors Factors(double form = 1) => new(
        Math.Min(1.3, Factor(Pace) * form), Math.Min(1.3, Factor(Shot) * form), Math.Min(1.3, Factor(Pass) * form),
        Math.Min(1.3, Factor(Defend) * form), Math.Min(1.3, Factor(Stamina) * form));

    public long Price => (long)(Math.Pow(Rating / 10.0, 3) * 40 / 10) * 10;
}

public sealed class TableRow
{
    public required string Club { get; init; }
    public int Played, Won, Drawn, Lost, For, Against;
    public int Points => Won * 3 + Drawn;
    public int Difference => For - Against;

    internal void Book(int scored, int conceded)
    {
        Played++;
        For += scored;
        Against += conceded;
        if (scored > conceded) Won++;
        else if (scored < conceded) Lost++;
        else Drawn++;
    }
}

public sealed class FootballCareer
{
    public required string Character { get; init; }
    public required string Club { get; set; }
    public required string Division { get; set; }
    public required ulong Seed { get; init; }
    /// <summary>Matches of this season the player played, not simulated: title money asks for half of them.</summary>
    public int PlayedByHand;
    public int Season = 1, Round, Matches, Goals, Assists, Titles, Fatigue, InjuredDays;
    public bool TrainedToday;
    public readonly double[] Attributes = new double[5];
    public int Potential;
    public List<TableRow> Table { get; } = [];
    public List<string> Offers { get; } = [];
    /// <summary>Set when the player owns a club: its own purse, apart from the player's money.</summary>
    public string? Owned;
    /// <summary>Whether this player's matches are played with the offside rule.</summary>
    public bool Offside;
    public SortedDictionary<string, ClubShare> Shares { get; } = new(StringComparer.Ordinal);
    public long ClubCash;
    public List<SquadPlayer> Signed { get; } = [];
    public HashSet<string> Sold { get; } = [];
    public List<Sponsor> Sponsors { get; } = [];
    public HashSet<string> Scouted { get; } = [];
    public Knockout? Cup, Europe;
    public bool EuropeNext;
    public int SeasonGoals, Unbeaten, Cups, TipSeason;
    public bool Captain, Trainer, Bid, Moved, Trained;
    public int Promotions, RankSeen, Beats, SportsSeason;
    /// <summary>Seasons left on the contract of a signed player.</summary>
    public Dictionary<string, int> Contracts { get; } = [];
    /// <summary>The transfers of the other clubs.</summary>
    public Dictionary<string, List<SquadPlayer>> Imports { get; } = [];
    public HashSet<string> Gone { get; } = [];
    /// <summary>A player another club offers this one; kept in the save, so a guest sees it too.</summary>
    public ClubOffer? Incoming;
}
