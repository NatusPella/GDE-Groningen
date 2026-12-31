namespace Gde.Rooms;

/// <summary>A spot in the flat (flat metres).</summary>
public readonly record struct FlatPoint(double X, double Z);

/// <summary>
/// One beat of the talk in the flat, started by one spoken line: where Tammo and Tessa walk on to, what each looks at
/// once there and where the camera stands.
/// </summary>
public sealed record FlatBeat(FlatPoint[] Tammo, FlatPoint[] Tessa, FlatPoint TammoLooks, FlatPoint TessaLooks,
    (double X, double Y, double Z) Eye, (double X, double Y, double Z) Look, float Fov = 55);

/// <summary>A walker of the staged talk: follows its spots one after the other, never cutting a corner.</summary>
public sealed class FlatActor(FlatPoint start)
{
    private readonly Queue<FlatPoint> _path = new();
    public FlatPoint At { get; private set; } = start;
    public FlatPoint Looks { get; set; }
    public double Heading { get; private set; }
    public double Speed { get; private set; }

    public void Walk(IEnumerable<FlatPoint> spots)
    {
        foreach (var spot in spots) _path.Enqueue(spot);
    }

    public void Step(double delta, double pace)
    {
        var left = pace * delta;
        Speed = 0;
        while (left > 0 && _path.TryPeek(out var next))
        {
            double dx = next.X - At.X, dz = next.Z - At.Z, far = Math.Sqrt(dx * dx + dz * dz);
            if (far <= left)
            {
                (At, left) = (next, left - far);
                _path.Dequeue();
            }
            else
            {
                At = new FlatPoint(At.X + dx / far * left, At.Z + dz / far * left);
                left = 0;
            }
            if (far > 1e-4) (Heading, Speed) = (Math.Atan2(dz, dx), pace);
        }
        if (Speed == 0) Face(Looks);
    }

    /// <summary>Skipped: at the end of the whole way at once.</summary>
    public void Arrive()
    {
        while (_path.TryDequeue(out var next)) At = next;
        Speed = 0;
        Face(Looks);
    }

    private void Face(FlatPoint what) => Heading = Math.Atan2(what.Z - At.Z, what.X - At.X);
}

/// <summary>
/// "De flat is nog kaal", played in the flat itself: in through the hall, to the mustard on the counter, the card on
/// the fridge, the corner for the lamp and the window over the city. It ends where play starts.
/// </summary>
public static class FlatStaging
{
    public const string Scene = "h1x-flat";
    public const double Pace = 1.45;

    public static readonly FlatPoint TammoStart = new(1.7, 7.9), TessaStart = new(1.7, 6.7);

    /// <summary>The things talked about: the mustard on the counter, the fridge with the card, the window.</summary>
    public static readonly (double X, double Y, double Z) Mustard = (7.7, 0.93, 0.62), Card = (10.08, 1.45, 1.55);

    private static readonly FlatPoint Door = new(1.7, 5.6), Inside = new(1.7, 4.7), Window = new(5.4, -3);

    public static readonly FlatBeat[] Beats =
    [
        // "Een matras, drie dozen en een pot mosterd": she walks in and looks round
        new([Door], [Door, Inside, new(1.7, 1.9)], new(1.7, 2), new(7.7, 0.6), (6.4, 2.35, 4.9), (3.0, 0.7, 3.5), 62),
        new([Inside, new(1.7, 3.2)], [], new(1.7, 1.9), new(1.7, 3.2), (2.9, 1.65, 1.0), (1.7, 1.35, 3.2), 40),
        // she takes the mustard along to the counter
        new([new(1.8, 2.4)], [new(2.2, 1.55), new(5.6, 1.22), new(7.7, 1.22)], new(7.7, 0.6), new(7.7, 0.6), (6.2, 2.0, 3.2), (7.4, 1.0, 0.9), 55),
        new([new(2.2, 1.55), new(5.6, 1.22), new(7.6, 1.22), new(8.3, 2.05)], [new(9.45, 1.95)], new(10.1, 1.55), new(10.1, 1.55), (7.6, 1.85, 2.9), (9.8, 1.35, 1.6), 50),
        new([], [], new(9.45, 1.55), new(10.1, 1.55), (8.5, 1.75, 0.9), (10.0, 1.35, 1.75), 46),
        new([new(7.6, 1.22), new(6.0, 1.4), new(6.0, 1.7)], [new(7.6, 1.7)], new(6.3, 0.5), new(6.0, 1.7), (8.3, 2.0, 3.0), (5.6, 1.1, 1.0), 55),
        new([], [new(7.5, 1.22), new(6.5, 1.22), new(6.6, 2.4)], new(6.6, 2.4), new(6.3, 0.5), (8.4, 1.9, 3.9), (6.3, 1.15, 2.0), 45),
        // the two of them at the glass, the city beyond
        new([new(5.0, 1.45)], [new(5.9, 1.45)], Window, Window, (5.6, 1.85, 4.1), (5.4, 1.35, -1), 62),
        new([], [], new(5.9, 1.45), new(5.0, 1.45), (5.45, 1.6, 0.35), (5.45, 1.35, 1.45), 55),
    ];

    /// <summary>Where each stands when play begins, and the way the player looks then (into the room).</summary>
    public static readonly FlatPoint TammoEnd = new(5.0, 1.45), TessaEnd = new(5.9, 1.45);

    public const double PlayYaw = 0, PlayHeading = Math.PI / 2;
}
