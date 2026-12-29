using Gde.Core;

namespace Gde.Football;

/// <summary>Who plays whom in a career match, and with what abilities.</summary>
public sealed record MatchPlan(string HomeClub, string AwayClub, MatchSide Home, MatchSide Away)
{
    /// <summary>The village pitch it is played on; null is the stadium.</summary>
    public Park? Park { get; init; }
}

/// <summary>Where a fixture is played. Travel: an away match so far off that you have to go there yourself.</summary>
public sealed record MatchVenue(string HomeClub, Park Park, bool Travel)
{
    /// <summary>This close to the park counts as being there (game/js/voetbalreis.js ARRIVED_M).</summary>
    public const double Arrived = 400;
    /// <summary>Further than this from your own park is a journey (game/js/voetbalparken.js NEAR_TRIP_M).</summary>
    public const double NearTrip = 15000;
}

public interface IFootballFixtures
{
    /// <summary>The player's next fixture, or null without a career or with an injury.</summary>
    MatchPlan? PlanFor(PlayerId player);
    bool CanCoach(PlayerId player) => false;
    bool Offside(PlayerId player) => false;
    /// <summary>The park of the next fixture, or null when it is in the stadium.</summary>
    MatchVenue? VenueFor(PlayerId player) => null;
}

/// <summary>What a finished match meant for one player.</summary>
public sealed record FootballMatchFinished(
    PlayerId Player, bool Career, string HomeClub, string AwayClub, int For, int Against,
    int Goals, int Shots, int Passes, int Assists, int Tackles, double Minutes) : IEvent;
