using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Environment;

namespace Gde.Services;

public sealed record StreetSceneStarted(int Scene, string Kind) : IEvent;

/// <summary>Gone is true when everyone drove away, false when its time was up (the extras walk on).</summary>
public sealed record StreetSceneEnded(int Scene, string Kind, bool Gone) : IEvent;

/// <summary>A speech balloon over one of the extras.</summary>
public sealed record StreetSceneLine(int Scene, int Figure, TextKey Text) : IEvent;

/// <summary>A player stood long enough at a rare scene.</summary>
public sealed record StreetSceneWitnessed(PlayerId Player, string Kind) : IEvent;

public readonly record struct SceneView(int Scene, SceneKind Kind, WorldPos Where, double Angle, int Figures);

public readonly record struct FigureView(string Role, WorldPos Where, double Angle, string? Pose);

/// <summary>
/// Small scenes that pop up and vanish again (game/js/streetevents.js). Each player has their own chance of one;
/// a scene is part of the world and everyone near it sees it.
/// </summary>
public sealed partial class StreetSceneSystem(ServiceCatalog catalog, IServiceSurroundings surroundings) : ISystem
{
    public const int MaxScenes = 16, MaxFigures = 8;
    public const double CheckSeconds = 20, MinGapSeconds = 150, Chance = 0.06, FirstAfterSeconds = 90,
        DespawnMetres = 110, MaxPlayerSpeed = 22, LineGapSeconds = 7, HearMetres = 26, WitnessMetres = 22, WitnessSeconds = 15;
    private const double AreaBoost = 3, RareBelow = 1.5;

    private struct Scene
    {
        public int Id, Kind, Figures, Turn;
        public PlayerId Owner;
        public WorldPos Where;
        public double Angle, Until, LineAt;
    }

    private struct PlayerState
    {
        public double CheckAt, LastEnd, Near;
        public int NearScene;
        public bool Counted;
    }

    private readonly Scene[] _scenes = new Scene[MaxScenes];
    private readonly FigureView[] _figures = new FigureView[MaxScenes * MaxFigures];
    private readonly int[] _figureRole = new int[MaxScenes * MaxFigures];
    private readonly SceneView[] _views = new SceneView[MaxScenes];
    private readonly Dictionary<PlayerId, PlayerState> _players = [];
    private int _viewCount, _nextId = 1;
    private long _firstTick = -1;

    public string Key => "services.streetscenes";

    public ReadOnlySpan<SceneView> Scenes => _views.AsSpan(0, _viewCount);

    public ReadOnlySpan<FigureView> Figures(int scene)
    {
        for (var i = 0; i < MaxScenes; i++)
            if (_scenes[i].Id == scene && scene != 0) return _figures.AsSpan(i * MaxFigures, _scenes[i].Figures);
        return [];
    }

    public void Reset()
    {
        Array.Clear(_scenes);
        _players.Clear();
        _deeds.Clear();
        _helped.Clear();
        (_nextId, _firstTick) = (1, -1);
        BuildViews();
    }

    /// <summary>A guest shows the scenes of the host: clear, then add them one by one.</summary>
    public void MirrorClear()
    {
        Array.Clear(_scenes);
        _viewCount = 0;
    }

    public void MirrorScene(int scene, int kind, WorldPos where, double angle, ReadOnlySpan<FigureView> figures)
    {
        var slot = _viewCount;
        if (slot >= MaxScenes || kind < 0 || kind >= catalog.Scenes.Count) return;
        var count = Math.Min(figures.Length, MaxFigures);
        figures[..count].CopyTo(_figures.AsSpan(slot * MaxFigures));
        _scenes[slot] = new Scene { Id = scene, Kind = kind, Where = where, Angle = angle, Figures = count };
        _views[_viewCount++] = new(scene, catalog.Scenes[kind], where, angle, count);
    }

    public void Tick(SimContext context)
    {
        if (_firstTick < 0) _firstTick = context.Tick;
        var now = context.Tick * Simulation.TickSeconds;
        EndAndTalk(context, now);
        var players = context.Players;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            if (!player.Connected) continue;
            if (!_players.TryGetValue(player.Id, out var state)) state = new PlayerState { LastEnd = double.NegativeInfinity };
            Witness(player, ref state, context);
            if (now >= state.CheckAt)
            {
                state.CheckAt = now + CheckSeconds;
                CallBack(player, context);
                if (MayStart(player, state, context, now) && context.Random.NextDouble() < Chance) TryStart(player, context, now);
            }
            _players[player.Id] = state;
        }
        BuildViews();
    }

    public void On(IEvent happened, SimContext context)
    {
        if (happened is PlayerLeft left && context.Find(left.Player) is not { Connected: true }) _players.Remove(left.Player);
    }

    private bool MayStart(Player player, in PlayerState state, SimContext context, double now)
    {
        if ((context.Tick - _firstTick) * Simulation.TickSeconds < FirstAfterSeconds || now - state.LastEnd < MinGapSeconds) return false;
        if (surroundings.Busy(player.Id) || surroundings.Indoors(player.Id) || surroundings.Speed(player.Id) > MaxPlayerSpeed) return false;
        for (var i = 0; i < MaxScenes; i++)
            if (_scenes[i].Id != 0 && _scenes[i].Where.DistanceTo(player.Position) <= DespawnMetres) return false;
        return true;
    }

    /// <summary>Weighted choice of a scene that fits the hour, the weather and the place; -1 if none.</summary>
    public int PickKind(WorldPos near, double roll)
    {
        var day = surroundings.Day;
        var hour = surroundings.Hour;
        var wet = surroundings.Wetness(near) > 0.25;
        var weekend = Calendar.WeekdayOf(day) is 0 or 6;
        var inCity = Places.InCity(near);
        var area = inCity ? "stad" : surroundings.Area(near);
        var total = 0.0;
        var kinds = catalog.Scenes;
        for (var i = 0; i < kinds.Count; i++)
            if (Fits(kinds[i], hour, wet, weekend, inCity, area)) total += Weight(kinds[i]);
        if (total <= 0) return -1;
        var r = Math.Clamp(roll, 0, 0.999999) * total;
        var last = -1;
        for (var i = 0; i < kinds.Count; i++)
        {
            if (!Fits(kinds[i], hour, wet, weekend, inCity, area)) continue;
            last = i;
            r -= Weight(kinds[i]);
            if (r < 0) break;
        }
        return last;
    }

    private static double Weight(SceneKind kind) => kind.Weight * (kind.Area is null ? 1 : AreaBoost);

    private static bool Fits(SceneKind k, double hour, bool wet, bool weekend, bool inCity, string? area) =>
        (k.Start <= k.End ? hour >= k.Start && hour < k.End : hour >= k.Start || hour < k.End)
        && !(k.Dry && wet) && !(k.Rain && !wet) && !(k.Weekend && !weekend) && !(k.Centre && !inCity)
        && (k.Area is null || k.Area == area);

    private void TryStart(Player player, SimContext context, double now)
    {
        var random = context.Random;
        var kind = PickKind(player.Position, random.NextDouble());
        if (kind < 0 || !surroundings.TryFindSpot(catalog.Scenes[kind].Spot, player.Position, random, out var spot, out var angle)) return;
        Start(kind, spot, angle, player.Id, context, now);
    }

    /// <summary>Puts a scene down; returns its id or 0 when there is no room.</summary>
    public int Start(int kind, WorldPos where, double angle, PlayerId owner, SimContext context, double now)
    {
        var slot = 0;
        while (slot < MaxScenes && _scenes[slot].Id != 0) slot++;
        if (slot == MaxScenes) return 0;
        var k = catalog.Scenes[kind];
        var (c, s) = (Math.Cos(angle), Math.Sin(angle));
        var figures = 0;
        for (var i = 0; i < k.Roles.Length && figures < MaxFigures; i++)
        {
            var role = k.Roles[i];
            if (role.Chance < 1 && context.Random.NextDouble() >= role.Chance) continue;
            var at = where with { X = where.X + c * role.Dx - s * role.Dy, Y = where.Y + s * role.Dx + c * role.Dy };
            _figures[slot * MaxFigures + figures] = new(role.Role, at, angle + role.Angle, role.Pose);
            _figureRole[slot * MaxFigures + figures++] = i;
        }
        var duration = k.MinSeconds + (k.MaxSeconds - k.MinSeconds) * context.Random.NextDouble();
        _scenes[slot] = new Scene
        {
            Id = _nextId++, Kind = kind, Owner = owner, Where = where, Angle = angle, Figures = figures,
            Until = now + duration, LineAt = double.NegativeInfinity,
        };
        context.Publish(new StreetSceneStarted(_scenes[slot].Id, k.Id));
        BuildViews();
        return _scenes[slot].Id;
    }

    private void EndAndTalk(SimContext context, double now)
    {
        for (var i = 0; i < MaxScenes; i++)
        {
            ref var scene = ref _scenes[i];
            if (scene.Id == 0) continue;
            var distance = Places.NearestPlayer(context, scene.Where, out _);
            var kind = catalog.Scenes[scene.Kind];
            if (distance > DespawnMetres || now >= scene.Until)
            {
                context.Publish(new StreetSceneEnded(scene.Id, kind.Id, distance > DespawnMetres));
                if (_players.TryGetValue(scene.Owner, out var state))
                {
                    state.LastEnd = now;
                    _players[scene.Owner] = state;
                }
                _helped.Remove(scene.Id);
                scene = default;
                continue;
            }
            if (distance > HearMetres || now - scene.LineAt < LineGapSeconds) continue;
            // the extras speak in turn
            for (var k = 0; k < scene.Figures; k++)
            {
                var figure = (scene.Turn + k) % scene.Figures;
                var lines = kind.Roles[_figureRole[i * MaxFigures + figure]].Lines;
                if (lines.Length == 0) continue;
                context.Publish(new StreetSceneLine(scene.Id, figure, lines[context.Random.Below(lines.Length)]));
                (scene.Turn, scene.LineAt) = (figure + 1, now);
                break;
            }
        }
    }

    private void Witness(Player player, ref PlayerState state, SimContext context)
    {
        for (var i = 0; i < MaxScenes; i++)
        {
            ref var scene = ref _scenes[i];
            if (scene.Id == 0 || catalog.Scenes[scene.Kind].Weight >= RareBelow || scene.Where.DistanceTo(player.Position) > WitnessMetres) continue;
            if (state.NearScene != scene.Id) (state.NearScene, state.Near, state.Counted) = (scene.Id, 0, false);
            state.Near += context.Delta;
            if (state.Counted || state.Near < WitnessSeconds) return;
            state.Counted = true;
            context.Publish(new StreetSceneWitnessed(player.Id, catalog.Scenes[scene.Kind].Id));
            return;
        }
    }

    private void BuildViews()
    {
        _viewCount = 0;
        for (var i = 0; i < MaxScenes; i++)
        {
            ref var s = ref _scenes[i];
            if (s.Id != 0) _views[_viewCount++] = new(s.Id, catalog.Scenes[s.Kind], s.Where, s.Angle, s.Figures);
        }
    }
}
