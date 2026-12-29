namespace Gde.Game.Driving;

/// <summary>
/// The height the follow camera looks at. The road is a mesh with steps at kerbs, verges and tile seams; looking
/// rigidly at the vehicle turns every step into a jolt of the whole picture. A critically damped spring takes those
/// out, and never lets the vehicle drift further than <see cref="Most"/> from the middle.
/// </summary>
public sealed class HeightEase
{
    public const double Most = 0.6, Stiffness = 9;

    private double _height, _rate;
    private bool _known;

    public void Reset() => _known = false;

    public double Step(double wanted, double delta)
    {
        // further off than this is being put elsewhere
        if (!_known || Math.Abs(wanted - _height) > 3) (_height, _rate, _known) = (wanted, 0, true);
        if (!(delta > 0)) return _height;
        var off = _height - wanted;
        var push = _rate + Stiffness * off;
        var fade = Math.Exp(-Stiffness * delta);
        off = (off + push * delta) * fade;
        _rate = (_rate - Stiffness * push * delta) * fade;
        if (Math.Abs(off) > Most) (off, _rate) = (Math.Sign(off) * Most, 0);
        return _height = wanted + off;
    }
}
