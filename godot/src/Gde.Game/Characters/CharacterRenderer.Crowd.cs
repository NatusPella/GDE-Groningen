using Gde.Pedestrians;
using Godot;
using Clip = Gde.Anim.Clip;

namespace Gde.Game.Characters;

/// <summary>
/// The extras of a crowd, a basket or a swim: the figures of everybody else, but one clip read straight from the
/// pose texture and no state machine, so hundreds of them cost little more than their instances.
/// </summary>
public partial class CharacterRenderer
{
    private readonly record struct Still(long Id, Vector3 At, float Heading, int Seed, Clip Clip, float Time);
    private readonly List<Still> _crowd = [];
    private readonly Dictionary<long, Person> _extras = [];

    /// <summary>
    /// Somebody this frame, feet at <paramref name="at"/> in the space of this node, heading on the map; drawn by the
    /// next <see cref="Draw"/>. The id shares <see cref="Dress"/> with the walkers of this renderer.
    /// </summary>
    public void Extra(long id, Vector3 at, float heading, int seed, Clip clip, float time) =>
        _crowd.Add(new Still(id, at, heading, seed, clip, time));

    private void Crowd(Vector3 eye, Vector3 forward)
    {
        foreach (var still in _crowd)
        {
            var to = still.At - eye;
            var distance = to.Length();
            if (distance > Far || (distance > Near && to.Dot(forward) < 0)) continue;
            if (!_extras.TryGetValue(still.Id, out var person)) person = _extras[still.Id] = New(still.Id);
            if (Lead(still.Seed) is { } lead) Wear(person, lead, still.Seed);
            else if (person.Seed != still.Seed) Ordinary(person, still.Seed, AgeGroup.Adult);
            if (_dressed.Count > 0) Kit(person);
            var look = person.Look;
            var range = _rigs[look.Rig].Clips[(int)still.Clip];
            // everybody a little out of step
            var phase = still.Time / Math.Max(0.1, range.Duration) + (uint)still.Seed * 0.618 % 1;
            var row = range.First + (int)(Math.Clamp(phase - Math.Floor(phase), 0, 0.9999) * (range.Frames - 1));
            var (sin, cos) = MathF.SinCos((float)(Math.PI / 2) - still.Heading);
            var level = distance < Near ? 0 : distance < Middle ? 1 : 2;
            Emit(person, level, still.At, sin, cos, look.Scale * look.Width, look.Scale, row * 4096f, 0, 0,
                look.Skin * 128 + (int)look.Cover * 32 + look.Hair + 32 * 2048 + (int)look.Face * 2097152);
        }
        _crowd.Clear();
    }
}
