namespace Gde.Cutscenes;

/// <summary>What a film does to the game around it, without Godot so the tests can ask.</summary>
public static class FilmRules
{
    /// <summary>
    /// Does this player's film stand still? A film is the player's own, so the own menu or screen holds it in
    /// multiplayer too: nothing of it plays behind a menu (#714).
    /// </summary>
    public static bool Holds(bool ready, bool lobby, bool menu, bool screen) => !ready || lobby || menu || screen;

    /// <summary>How long a film stands still for ground that is not in, and from when a picture says it is loading.</summary>
    public const double GroundMost = 20, PictureAfter = 2;

    /// <summary>A film waits for its ground, but never for ever: a slow phone would sit in black (a skip jumps far).</summary>
    public static bool WaitsForGround(bool unloaded, double waited) => unloaded && waited < GroundMost;

    /// <summary>
    /// Does the world of this game go on? Online always: it belongs to everybody. Alone it waits for the menu,
    /// the photo mode and a film, so nobody drives, chases or runs out of time behind the pictures (#729).
    /// </summary>
    public static bool WorldRuns(bool online, bool menu, bool photo, bool filming) => online || !menu && !photo && !filming;

    /// <summary>The height the staging stands on: the floor of a set, else the ground at its anchor (#730).</summary>
    public static double Base(bool set, double floor, double ground) => set ? floor : ground;

    /// <summary>
    /// Is a set played inside a real building near where it happens? Not the churchyard of Oudwoude: it is outdoors
    /// and stands as a closed set above the town, else its grass and church lie over the streets.
    /// </summary>
    public static bool InRealBuilding(string? set) => set is not null and not "oudwoude";

    /// <summary>Frames per second to allow, 0 is no limit. A minimised window does not run flat out (#656).</summary>
    public static int FrameCap(bool saver, bool minimised) => minimised ? 20 : saver ? 30 : 0;
}
