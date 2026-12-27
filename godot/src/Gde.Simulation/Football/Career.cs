using Gde.Core;

namespace Gde.Football;

/// <summary>Who plays whom in a career match, and with what abilities.</summary>
public sealed record MatchPlan(string HomeClub, string AwayClub, MatchSide Home, MatchSide Away);

public interface IFootballFixtures
{
    /// <summary>The player's next fixture, or null without a career or with an injury.</summary>
    MatchPlan? PlanFor(PlayerId player);
    bool CanCoach(PlayerId player) => false;
}

/// <summary>What a finished match meant for one player.</summary>
public sealed record FootballMatchFinished(
    PlayerId Player, bool Career, string HomeClub, string AwayClub, int For, int Against,
    int Goals, int Shots, int Passes, int Assists, int Tackles, double Minutes) : IEvent;
