using Gde.Core;
using Gde.Game.Characters;
using Gde.Pedestrians;
using Gde.Province;
using Godot;

namespace Gde.Game.Decor;

/// <summary>
/// The life at the village pitches (game/js/voetbalpubliek.js, voetbalworld.js): training teams jogging their rounds
/// with a ball in the middle, and supporters along the line while a match is played there. Pure picture, per player.
/// </summary>
public sealed partial class ParkPeopleView(
    Func<VillageParks?> parks, Func<double, double, double> ground, Func<(double X, double Y)> origin,
    Func<(double X, double Y)> focus, Func<bool> playing, Func<double> hour, Camera3D camera) : Node3D
{
    private const double TrainRadius = 150, Ring = 9, Pace = 2.4;
    private const int MostSquads = 6, MostSupporters = 60;
    private readonly CharacterRenderer _people = CharacterRenderer.CreateStreet(Characters.StreetChannel.ParkPeople);
    private readonly List<VillagePark> _near = [];
    private readonly List<(double X, double Y, int Players, int Seed, long Id)> _squads = [];
    private readonly List<(double X, double Y, double Facing, int Seed, long Id)> _supporters = [];
    private MultiMeshInstance3D _balls = null!;
    private double _wait, _time;

    public override void _Ready()
    {
        AddChild(_people);
        AddChild(_balls = new MultiMeshInstance3D
        {
            Multimesh = new MultiMesh
            {
                TransformFormat = MultiMesh.TransformFormatEnum.Transform3D, InstanceCount = MostSquads, VisibleInstanceCount = 0,
                Mesh = new SphereMesh { Radius = 0.11f, Height = 0.22f, RadialSegments = 8, Rings = 4 },
            },
            CustomAabb = new Aabb(new Vector3(-5000, -50, -5000), new Vector3(10000, 300, 10000)),
        });
    }

    public override void _Process(double delta)
    {
        if (parks() is not { } all) return;
        _time += delta;
        if ((_wait -= delta) <= 0)
        {
            _wait = 1.5;
            Look(all);
        }
        var (ox, oy) = origin();
        _people.Begin();
        for (var s = 0; s < _squads.Count; s++)
        {
            var (x, y, players, seed, id) = _squads[s];
            for (var i = 0; i < players; i++)
            {
                var a = i * Math.Tau / players + _time * Pace / Ring;
                var at = new WorldPos(x + Math.Cos(a) * Ring, y + Math.Sin(a) * Ring, ground(x, y));
                _people.Set(id + i, at, a + Math.PI / 2, Pace, seed + i, AgeGroup.Adult, CharacterAction.Move);
            }
            var kick = Math.Sin(_time * 2.4 + seed) * 2.5;
            _balls.Multimesh.SetInstanceTransform(s, new Transform3D(Basis.Identity, new Vector3((float)(x + kick - ox), (float)ground(x, y) + 0.11f, (float)(y - oy))));
        }
        _balls.Multimesh.VisibleInstanceCount = _squads.Count;
        foreach (var (x, y, facing, seed, id) in _supporters)
            _people.Set(id, new WorldPos(x, y, ground(x, y)), facing, 0, seed, AgeGroup.Adult, CharacterAction.Move);
        _people.Hour = hour();
        _people.Draw(1, ox, oy, camera, delta);
    }

    private void Look(VillageParks all)
    {
        var (fx, fy) = focus();
        all.Near(fx, fy, TrainRadius + 100, _near);
        _squads.Clear();
        _supporters.Clear();
        var match = playing();
        foreach (var park in _near)
        {
            for (var n = 0; n < park.Training.Length; n++)
            {
                var plot = park.Training[n];
                if (_squads.Count >= MostSquads || Math.Abs(plot.X - fx) > TrainRadius || Math.Abs(plot.Y - fy) > TrainRadius) continue;
                var seed = (int)(park.Id % 100_000) * 10 + n;
                _squads.Add((plot.X, plot.Y, 6 + seed % 5, seed, (park.Id % 1_000_000_000) * 1024 + n * 16));
            }
            if (!match || Math.Abs(park.Ground.X - fx) > TrainRadius || Math.Abs(park.Ground.Y - fy) > TrainRadius) continue;
            // two rows along both long sides, facing the middle
            var (length, width) = park.Ground.Size;
            var (cos, sin) = (Math.Cos(park.Ground.Angle), Math.Sin(park.Ground.Angle));
            var random = new Random((int)(park.Id % int.MaxValue));
            for (var i = 0; i < MostSupporters && _supporters.Count < MostSupporters; i++)
            {
                var side = i % 2 == 0 ? 1 : -1;
                var across = side * (width / 2 + 2.2 + random.Next(2) * 0.9);
                var along = (random.NextDouble() - 0.5) * (length - 6);
                _supporters.Add((park.Ground.X + cos * along - sin * across, park.Ground.Y + sin * along + cos * across,
                    park.Ground.Angle - side * Math.PI / 2, i * 37 + 4200, (park.Id % 1_000_000_000) * 1024 + 512 + i));
            }
        }
    }
}
