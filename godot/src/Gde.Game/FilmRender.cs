namespace Gde.Game;

/// <summary>
/// Offline film quality for recording only (--film with --trailer, or --film-quality for a cutscene): frame time does not matter, so everything near and far
/// is drawn in full. Never a setting of the player; without the switch every factor is 1.
/// </summary>
public static class FilmRender
{
    public static bool On { get; private set; }
    /// <summary>Factor on every distance at which something gets simpler or goes.</summary>
    public static float Far { get; private set; } = 1;
    /// <summary>The 3D picture is drawn this many times larger per side and scaled down.</summary>
    public static float Supersampling { get; private set; } = 1;

    public static void Start() => (On, Far, Supersampling) = (true, 2.5f, 2);
}
