using Gde.Core;

namespace Gde.Trucking;

/// <summary>One who rides along: the time driven and the time driven close to another member.</summary>
public sealed class ConvoyMember(PlayerId player)
{
    public PlayerId Player { get; } = player;
    public double Driven, Together;
}

/// <summary>
/// A convoy of up to four players (game/js/vrachtkonvooi.js). The first member leads, which only means being first: when
/// they leave the next one leads and it goes on. Nobody joins any more once it has driven off.
/// </summary>
public sealed class Convoy
{
    public const int MaxMembers = 4;
    public const double Range = 70, SpeedTolerance = 5, MinTogether = 30, BonusShare = 0.12, HandOverRange = 15, HandOverSpeed = 1.5;
    public const int MaxLegs = 4;

    public readonly List<ConvoyMember> Members = [];
    public bool Closed;

    public PlayerId Lead => Members[0].Player;
    public ConvoyMember? Member(PlayerId player) => Members.Find(m => m.Player == player);

    public static long Bonus(long price, double together, double driven) =>
        together < MinTogether || driven <= 0 ? 0 : (long)Math.Round(price * BonusShare * Math.Min(1, together / driven));

    /// <summary>The part of what is left of the price for the one who hands the order over: half of the done fraction.</summary>
    public static long GiverShare(long left, double done) => (long)Math.Round(left * Math.Clamp(done, 0, 1) * 0.5);
}
