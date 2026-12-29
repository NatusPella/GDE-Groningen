namespace Gde.Cutscenes;

/// <summary>
/// The drive shot of a mission (#955): after the last line the camera travels the road the player is about to drive,
/// so the way out is seen before the wheel is taken. The road points are those of the province's own road network.
/// </summary>
public static class DriveAhead
{
    private const double Seconds = 8, Height = 14;

    // from, to and what is looked at, in world metres
    private static readonly Dictionary<string, (double X, double Y)[]> Roads = new()
    {
        // M09 out of the village, south-west along the road to the first wierde
        ["M09.intro"] = [(-644, -19181), (-699, -19262), (-731.5, -19318.9)],
    };

    // Beppe asks them in: her front door stands behind her
    private static CutsceneDef Home(CutsceneDef film) => film.Id != "N3" ? film
        : film with { Props = [.. film.Props, new PropDef("gevel", "gevel", [8.6, 0.1, 0], 180, false, null, false)] };

    public static CutsceneDef Add(CutsceneDef film)
    {
        film = Home(film);
        if (film.Place is not { } place || !Roads.TryGetValue(film.Id, out var road)) return film;
        var (sin, cos) = Math.SinCos(place.Facing);
        double[] At((double X, double Y) p, double h) =>
            [(p.X - place.X) * cos + (p.Y - place.Y) * sin, (p.Y - place.Y) * cos - (p.X - place.X) * sin, h];
        var drive = new ShotDef
        {
            T = film.Duration, Shot = "dolly", Fov = 55, FromPoint = At(road[0], Height),
            To = At(road[1], Height), Look = new Ref(null, null, At(road[2], 1)),
        };
        return film with { Duration = film.Duration + Seconds, Shots = [.. film.Shots, drive] };
    }
}
