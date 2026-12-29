namespace Gde.Cutscenes;

/// <summary>
/// A street film without a fixed place plays where the player stands. In a narrow street its cameras would be in
/// the houses: turn and shift it until the cameras see their subject and nobody stands in a wall
/// (game/js/cutscript.js fitAnchor).
/// </summary>
public static class CutsceneFit
{
    private const double Step = 0.5, Eaves = 14;

    public static CutsceneSpot Fit(CutsceneDef def, CutsceneSpot around, Func<double, double, bool> inside,
        Func<double, double, double, double, bool> clear)
    {
        var film = new Choreography(def);
        var best = around;
        var bestScore = int.MaxValue;
        foreach (var radius in (ReadOnlySpan<double>)[0, 5, 10, 18, 28, 40, 55])
            for (var direction = 0; direction < (radius == 0 ? 1 : 12); direction++)
                for (var turn = 0; turn < 12; turn++)
                {
                    var spot = new CutsceneSpot(around.X + Math.Cos(direction * Math.PI / 6) * radius,
                        around.Y + Math.Sin(direction * Math.PI / 6) * radius, around.Facing + turn * Math.PI / 6);
                    var score = Score(def, film, spot, inside, clear, bestScore);
                    if (score >= bestScore) continue;
                    (best, bestScore) = (spot, score);
                    if (score == 0) return best;
                }
        return best;
    }

    // how often a camera or an actor is in the way; stops as soon as it cannot beat the best so far
    private static int Score(CutsceneDef def, Choreography film, CutsceneSpot spot, Func<double, double, bool> inside,
        Func<double, double, double, double, bool> clear, int limit)
    {
        var (sin, cos) = Math.SinCos(spot.Facing);
        (double X, double Y) World(Point p) => (spot.X + p.F * cos - p.S * sin, spot.Y + p.F * sin + p.S * cos);
        var score = 0;
        for (var t = 0.0; t < def.Duration && score < limit; t += Step)
        {
            var camera = film.Camera(t);
            if (camera.At.H < Eaves)
            {
                var (cx, cy) = World(camera.At);
                var (lx, ly) = World(camera.Look);
                if (inside(cx, cy)) score += 3;
                else if (!clear(lx, ly, cx, cy)) score++;
            }
            // vehicles of a film without a place of its own stay out of the houses too
            for (var i = 0; i < def.Props.Length; i++)
            {
                if (FilmVehicles.Size(def.Props[i].Kind) is not { } size) continue;
                var prop = film.Prop(i, t);
                if (!prop.Visible) continue;
                var (px, py) = World(prop.At);
                var (uy, ux) = Math.SinCos(spot.Facing + prop.Facing);
                foreach (var end in (ReadOnlySpan<double>)[-0.5, 0, 0.5])
                    if (inside(px + ux * size.Long * end, py + uy * size.Long * end)) score++;
            }
            for (var i = 0; i < def.Actors.Length; i++)
            {
                var actor = film.Actor(i, t);
                if (!actor.Visible) continue;
                var (ax, ay) = World(actor.At);
                if (inside(ax, ay)) score++;
            }
        }
        return score;
    }
}
