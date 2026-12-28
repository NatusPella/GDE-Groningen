using Gde.Core;

namespace Gde.Game.Multiplayer;

/// <summary>The shapes of the design (.vorm): circle, square, diamond, arch.</summary>
public enum PlayerShape { Circle, Square, Diamond, Arch }

/// <summary>
/// Which shape a player is, everywhere the same (cards, waiting room, vote, minimap). The seat decides it, so it
/// is the same on every side without anything on the wire; the colour is the one of the colour system.
/// </summary>
public static class PlayerMark
{
    public static PlayerShape Of(PlayerId player) => (PlayerShape)(((player.Value - 1) % 4 + 4) % 4);

    private static readonly string[] Winds = ["n", "no", "o", "zo", "z", "zw", "w", "nw"];

    /// <summary>The wind direction towards a point that lies this far east and north.</summary>
    public static string Compass(double east, double north) =>
        Winds[(int)Math.Round(Math.Atan2(east, north) / (Math.PI / 4) + 8) % 8];

    /// <summary>Metres under a kilometre in tens, else kilometres with one decimal.</summary>
    public static string Distance(double metres) => metres < 1000
        ? $"{Math.Round(metres / 10) * 10:0} m"
        : (metres / 1000).ToString("0.0", System.Globalization.CultureInfo.GetCultureInfo("nl-NL")) + " km";
}
