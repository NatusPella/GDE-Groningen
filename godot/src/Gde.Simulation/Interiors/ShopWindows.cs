using Gde.Combat;
using Gde.Core;
using Gde.Vehicles;

namespace Gde.Interiors;

/// <summary>A shop window on a facade: from A to B between two heights, facing (Nx, Ny) out into the street.</summary>
public readonly record struct ShopPane(long Key, double Ax, double Ay, double Bx, double By, double Sill, double Top, double Nx, double Ny);

public sealed record ShopWindowBroken(WorldPos Where) : IEvent;

/// <summary>
/// Shop windows break when hit by a car, a weapon or a shot, and are whole again after a while
/// (game/js/etalage.js). World state: every player sees the same broken windows; a guest gets them in the snapshot.
/// </summary>
public sealed class ShopWindowSystem(Func<double, double, ShopPane?> paneAt) : ISystem
{
    public const double BrokenFor = 180, CarStrength = 0.36;
    private const int Most = 64;

    private readonly List<(ShopPane Pane, double Left)> _broken = [];

    public string Key => "interiors.windows";

    public int Count => _broken.Count;
    public ShopPane this[int i] => _broken[i].Pane;

    public void Handle(ICommand command, SimContext context) { }

    public void Tick(SimContext context)
    {
        for (var i = _broken.Count - 1; i >= 0; i--)
        {
            var left = _broken[i].Left - context.Delta;
            if (left <= 0) _broken.RemoveAt(i);
            else _broken[i] = (_broken[i].Pane, left);
        }
    }

    public void On(IEvent happened, SimContext context)
    {
        switch (happened)
        {
            case VehicleImpact hit when hit.Strength >= CarStrength: Break(hit.Where, context); break;
            case WeaponHit { Surface: HitSurface.Wall or HitSurface.Block } hit: Break(hit.Where, context); break;
        }
    }

    private void Break(WorldPos at, SimContext context)
    {
        if (paneAt(at.X, at.Y) is not { } pane) return;
        foreach (var (p, _) in _broken)
            if (p.Key == pane.Key) return;
        if (_broken.Count >= Most) _broken.RemoveAt(0);
        _broken.Add((pane, BrokenFor));
        context.Publish(new ShopWindowBroken(new WorldPos((pane.Ax + pane.Bx) / 2, (pane.Ay + pane.By) / 2)));
    }

    /// <summary>The window of a facade a hit at (x, y) lands on, if it is large enough to be a shop window.</summary>
    public static ShopPane? Find(long building, BakedInterior interior, double x, double y)
    {
        var (u, v) = interior.Frame.ToLocal(x, y);
        if (Math.Abs(v) > 1.2) return null;
        var best = -1;
        var bestOff = 0.8;
        for (var i = 0; i < interior.Windows.Count; i++)
        {
            var w = interior.Windows[i];
            if (!w.Shop || w.U1 - w.U0 < 0.8 || w.Top - w.Sill < 0.8) continue;
            var off = Math.Max(0, Math.Max(w.U0 - u, u - w.U1));
            if (off <= bestOff) (best, bestOff) = (i, off);
        }
        if (best < 0) return null;
        var pane = interior.Windows[best];
        var (a, b) = (interior.Frame.ToWorld(pane.U0, 0), interior.Frame.ToWorld(pane.U1, 0));
        return new ShopPane(building * 64 + best, a.X, a.Y, b.X, b.Y, pane.Sill, pane.Top, interior.Frame.Nx, interior.Frame.Ny);
    }
}
