using Gde.Interiors;
using Godot;

namespace Gde.Game.Interiors;

/// <summary>
/// The light of a room, baked into its vertex colours (no lamps at run time, ADR 0078): warm pools under the lamps,
/// shade in the corners and along the floor, and a soft shadow round whatever stands on the floor. Without it a real
/// room looks flat beside the room shown behind a window from the street.
/// </summary>
internal sealed class RoomLight
{
    /// <summary>The largest piece of a face that gets a light of its own, in metres.</summary>
    public const float Grain = 0.45f;
    private const float Shadow = 0.6f;

    private readonly Rect _hall;
    private readonly float _height;
    private readonly IReadOnlyList<(double U, double V)> _lamps;
    private readonly Dictionary<(int, int), List<Rect>> _standing = [];

    public RoomLight(Layout layout, IEnumerable<DressBox> boxes)
    {
        (_hall, _height, _lamps) = (layout.Hall, (float)layout.Height, layout.Lamps);
        foreach (var box in boxes)
        {
            var r = box.Rect;
            // whatever stands on the floor and is no wall: furniture, counters, shelves
            if (box.Material != BakedBoxes.Solid || box.Y0 > 0.2f || box.Y1 < 0.25f || Math.Min(r.U1 - r.U0, r.V1 - r.V0) < 0.1
                || box.Y1 > _height - 0.3f) continue;
            for (var i = Cell(r.U0 - Shadow); i <= Cell(r.U1 + Shadow); i++)
            for (var k = Cell(r.V0 - Shadow); k <= Cell(r.V1 + Shadow); k++)
            {
                if (!_standing.TryGetValue((i, k), out var list)) _standing[(i, k)] = list = [];
                list.Add(r);
            }
        }
    }

    private static int Cell(double metres) => (int)Math.Floor(metres / 2);

    public Color Shade(Color colour, Vector3 p, Vector3 normal)
    {
        var lamp = 0f;
        foreach (var (u, v) in _lamps)
        {
            var to = new Vector3((float)u - p.X, _height - 0.3f - p.Y, (float)v - p.Z);
            var far = to.LengthSquared();
            if (far < 60) lamp += Math.Max(0.3f, normal.Dot(to.Normalized())) / (1 + 0.3f * far);
        }
        var shade = 1f;
        float left = p.X - (float)_hall.U0, right = (float)_hall.U1 - p.X, front = p.Z - (float)_hall.V0, back = (float)_hall.V1 - p.Z;
        if (Math.Abs(normal.Y) > 0.5f)
        {
            shade -= 0.3f * Near(Math.Min(Math.Min(left, right), Math.Min(front, back)), 0.45f);
            if (normal.Y > 0 && p.Y < 0.1f && _standing.TryGetValue((Cell(p.X), Cell(p.Z)), out var near))
            {
                var closest = double.MaxValue;
                foreach (var r in near) closest = Math.Min(closest, r.Distance(p.X, p.Z));
                shade -= 0.3f * Near((float)closest, 0.25f);
            }
        }
        else
        {
            shade -= 0.2f * Near(p.Y, 0.4f) + 0.12f * Near(_height - p.Y, 0.35f);
            shade -= 0.2f * Near(Math.Abs(normal.X) > 0.5f ? Math.Min(front, back) : Math.Min(left, right), 0.4f);
        }
        var warm = Math.Min(1, lamp);
        var light = Math.Max(0.4f, shade) * (0.72f + 0.42f * warm);
        // the lamps are warm, the shade is a little cool
        return new Color(Math.Min(1, colour.R * light * (1 + 0.04f * warm)), Math.Min(1, colour.G * light),
            Math.Min(1, colour.B * light * (1 - 0.07f * warm)), colour.A);
    }

    private static float Near(float distance, float reach) => MathF.Exp(-Math.Max(0, distance) / reach);
}
