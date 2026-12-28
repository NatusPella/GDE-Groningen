using System.Numerics;

namespace Gde.Game.Driving;

/// <summary>
/// Eases from one camera stand to the next (getting in or out, another view): what differed at the moment of the
/// change fades away over half a second, on top of the new stand as it moves. A jump far off stays a cut.
/// </summary>
public sealed class CameraBlend
{
    public const double Seconds = 0.5;
    private const float Cut = 30;

    private long _stand;
    private bool _known;
    private double _left;
    private Vector3 _at, _offset;
    private Quaternion _turn = Quaternion.Identity, _spin = Quaternion.Identity;
    private float _fov, _lens;

    public bool Running => _left > 0;

    public void Reset() => (_known, _left) = (false, 0);

    /// <param name="stand">What kind of view this is; a change starts a blend.</param>
    /// <returns>The camera to show for the stand's own camera of this frame.</returns>
    public (Vector3 At, Quaternion Turn, float Fov) Step(long stand, Vector3 at, Quaternion turn, float fov, double delta, bool smooth = true)
    {
        if (_known && stand != _stand)
        {
            if (smooth && Vector3.Distance(_at, at) < Cut)
            {
                (_offset, _spin, _lens, _left) = (_at - at, Quaternion.Normalize(_turn * Quaternion.Conjugate(turn)), _fov - fov, Seconds);
            }
            else _left = 0;
        }
        (_stand, _known) = (stand, true);
        if (_left > 0)
        {
            _left = Math.Max(0, _left - delta);
            var t = (float)(_left / Seconds);
            var w = t * t * (3 - 2 * t);
            at += _offset * w;
            turn = Quaternion.Normalize(Quaternion.Slerp(Quaternion.Identity, _spin, w) * turn);
            fov += _lens * w;
        }
        (_at, _turn, _fov) = (at, turn, fov);
        return (at, turn, fov);
    }

    /// <summary>The world moved under the camera (a new render origin).</summary>
    public void Shift(Vector3 by) => _at += by;
}
