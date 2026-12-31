namespace Gde.Ui;

/// <summary>
/// What comes first when more than one thing is at hand. A higher tier always wins: what is about yourself (getting off)
/// over a module that already takes the key at its spot, over the story, over what stands in the world.
/// </summary>
public enum Tier { World, Story, Module, Self }

/// <summary>One thing that can be done. <see cref="Run"/> null: a module of its own reads the key; this only shows it.</summary>
/// <param name="Key">The action behind the key without its context: "interact", "use", "talk"; "" is wheel only.</param>
/// <param name="Reason">Why it cannot be done now, or null.</param>
/// <param name="Cap">A literal key to show instead of the glyph of <paramref name="Key"/>.</param>
public sealed record Choice(string Verb, Action? Run, string Key = "interact", string? Reason = null, string Icon = "hand", string? Cap = null)
{
    public bool Available => Reason is null;
}

/// <summary>A thing, person or vehicle in the world with what can be done there. Without choices it is only a marker.</summary>
public sealed class Thing
{
    public string Id { get; private set; } = "";
    public string Name { get; set; } = "";
    /// <summary>Lines under the name (a price, what one hears at the door).</summary>
    public string Info { get; set; } = "";
    public double X { get; private set; }
    public double Y { get; private set; }
    /// <summary>The height the prompt hangs at, absolute.</summary>
    public double Z { get; private set; }
    public Tier Tier { get; private set; }
    /// <summary>Added to the distance: passers-by give way to the thing next to them.</summary>
    public double Weight { get; set; }
    public List<Choice> Choices { get; } = [];

    internal void Set(string id, double x, double y, double z, Tier tier)
    {
        (Id, X, Y, Z, Tier, Name, Info, Weight) = (id, x, y, z, tier, "", "", 0);
        Choices.Clear();
    }

    internal void Raise(Tier tier)
    {
        if (tier > Tier) Tier = tier;
    }

    public void Add(Choice choice) => Choices.Add(choice);

    /// <summary>The choice of a key; the main key does the first choice when no choice asks for it.</summary>
    public Choice? For(string key)
    {
        foreach (var choice in Choices)
            if (choice.Key == key) return choice;
        return key == "interact" && Choices.Count > 0 ? Choices[0] : null;
    }
}

/// <summary>All things at hand this moment; rebuilt a few times a second, the objects are used again.</summary>
public sealed class InteractionBoard
{
    private readonly List<Thing> _pool = [];
    private readonly Dictionary<string, Thing> _byId = [];
    private readonly List<Thing> _things = [];

    public IReadOnlyList<Thing> Things => _things;

    public void Clear()
    {
        _byId.Clear();
        _things.Clear();
    }

    /// <summary>The thing with this id; asked twice it is the same one, so that two systems add to one prompt.</summary>
    public Thing At(string id, double x, double y, double z, Tier tier = Tier.World)
    {
        if (_byId.TryGetValue(id, out var known))
        {
            known.Raise(tier);
            return known;
        }
        if (_pool.Count == _things.Count) _pool.Add(new Thing());
        var thing = _pool[_things.Count];
        thing.Set(id, x, y, z, tier);
        _things.Add(thing);
        _byId.Add(id, thing);
        return thing;
    }
}

/// <summary>One focus at a time: near and in front wins, the one in focus holds on, what a wall hides does not count.</summary>
public sealed class FocusPicker
{
    /// <summary>How much better another thing must be, in metres, before the focus moves.</summary>
    public const double Hold = 0.6;
    /// <summary>What looking the other way costs, in metres.</summary>
    public const double Turned = 1.6;
    private const double AtFeet = 0.75;

    private string _current = "";

    /// <param name="faceX">Where the view looks, a unit vector on the ground.</param>
    /// <param name="clear">False when a wall stands between the two spots.</param>
    public Thing? Pick(IReadOnlyList<Thing> things, double x, double y, double faceX, double faceY, Func<double, double, double, double, bool>? clear = null)
    {
        Thing? best = null;
        var bestScore = double.MaxValue;
        for (var i = 0; i < things.Count; i++)
        {
            var thing = things[i];
            if (thing.Choices.Count == 0) continue;
            var score = Score(thing, x, y, faceX, faceY) - (thing.Id == _current ? Hold : 0);
            if (best is not null && (thing.Tier < best.Tier || thing.Tier == best.Tier && score >= bestScore)) continue;
            // only a thing in the world can be behind a wall: the rest is about where one stands
            if (thing.Tier == Tier.World && clear is not null && !clear(x, y, thing.X, thing.Y)) continue;
            (best, bestScore) = (thing, score);
        }
        _current = best?.Id ?? "";
        return best;
    }

    public void Forget() => _current = "";

    public static double Score(Thing thing, double x, double y, double faceX, double faceY)
    {
        double dx = thing.X - x, dy = thing.Y - y;
        var distance = Math.Sqrt(dx * dx + dy * dy);
        var facing = distance < AtFeet ? 1 : (dx * faceX + dy * faceY) / distance;
        return distance + (1 - facing) / 2 * Turned * 2 + thing.Weight;
    }

    /// <summary>True when the line from a to b crosses the wall from w to v, more than <paramref name="spare"/> metres before b.</summary>
    public static bool Crosses(double ax, double ay, double bx, double by, double wx, double wy, double vx, double vy, double spare = 0.8)
    {
        double rx = bx - ax, ry = by - ay, sx = vx - wx, sy = vy - wy;
        var cross = rx * sy - ry * sx;
        if (Math.Abs(cross) < 1e-9) return false;
        var t = ((wx - ax) * sy - (wy - ay) * sx) / cross;
        var u = ((wx - ax) * ry - (wy - ay) * rx) / cross;
        if (t <= 0 || u < 0 || u > 1) return false;
        // a door or a car stands against its own wall
        return (1 - t) * Math.Sqrt(rx * rx + ry * ry) > spare;
    }
}

/// <summary>Where the card hangs: above its thing, inside the screen, and without trembling.</summary>
public sealed class PromptPlacement
{
    public const double Margin = 16, Rest = 2, Rate = 18, Jump = 240;
    private (double X, double Y) _at;
    private string _id = "";

    /// <param name="anchor">The thing on screen; null when it is behind the camera.</param>
    /// <returns>The top left corner of the card.</returns>
    public (double X, double Y) Step(string id, (double X, double Y)? anchor, double width, double height, double screenWidth, double screenHeight, double delta)
    {
        // behind the camera: low in the middle, still readable
        var wanted = anchor is { } a ? (X: a.X - width / 2, Y: a.Y - height) : (X: (screenWidth - width) / 2, Y: screenHeight * 0.62);
        wanted = (Math.Clamp(wanted.X, Margin, Math.Max(Margin, screenWidth - width - Margin)),
            Math.Clamp(wanted.Y, Margin, Math.Max(Margin, screenHeight - height - Margin)));
        var far = Math.Abs(wanted.X - _at.X) + Math.Abs(wanted.Y - _at.Y);
        if (id != _id || far > Jump) (_id, _at) = (id, wanted);
        else if (far > Rest)
        {
            var share = 1 - Math.Exp(-Rate * delta);
            _at = (_at.X + (wanted.X - _at.X) * share, _at.Y + (wanted.Y - _at.Y) * share);
        }
        return (Math.Round(_at.X), Math.Round(_at.Y));
    }
}

/// <summary>A tap does the first thing, holding the key opens the wheel.</summary>
public sealed class HoldToChoose
{
    public const double Seconds = 0.3;
    private double _held = -1;

    public bool Waiting => _held >= 0;
    public double Share => _held < 0 ? 0 : Math.Min(1, _held / Seconds);

    public void Press() => _held = 0;
    public void Cancel() => _held = -1;

    /// <summary>Call every frame: Tap when the key went up in time, Wheel once when it stayed down long enough.</summary>
    public (bool Tap, bool Wheel) Step(bool down, double delta)
    {
        if (_held < 0) return default;
        if (!down)
        {
            _held = -1;
            return (true, false);
        }
        if ((_held += delta) < Seconds) return default;
        _held = -1;
        return (false, true);
    }
}

/// <summary>
/// The prompt texts of the game ("E: instappen", "Lift · E: omhoog · F: omlaag", "E - Ballon") taken apart into what is
/// told and what can be pressed.
/// </summary>
public static class PromptParts
{
    public static (List<string> Told, List<KeyHint> Keys) Parse(string prompt)
    {
        var (told, keys) = (new List<string>(), new List<KeyHint>());
        foreach (var line in prompt.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        foreach (var part in line.Split(["   ", " · "], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (Split(part, ": ", 6) is { } colon) keys.Add(colon);
            else if (Split(part, " - ", 3) is { } dash) keys.Add(dash);
            else told.Add(part);
        }
        return (told, keys);
    }

    /// <summary>The words without the key in front.</summary>
    public static string Verb(string prompt)
    {
        var (told, keys) = Parse(prompt);
        return keys.Count > 0 ? keys[0].Word : told.Count > 0 ? told[0] : prompt;
    }

    private static KeyHint? Split(string part, string mark, int longest)
    {
        var at = part.IndexOf(mark, StringComparison.Ordinal);
        // the cross of a controller has a name of two words ("D-pad rechts") and is a key all the same
        return at > 0 && (at <= longest && !part.AsSpan(0, at).Contains(' ') || part.StartsWith("D-pad ", StringComparison.Ordinal))
            ? new KeyHint(part[..at], part[(at + mark.Length)..].Trim()) : null;
    }
}
