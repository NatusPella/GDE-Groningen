using Gde.Saving;
using System.Text.Json.Nodes;
using Gde.Core;
using Gde.Progress;
using Gde.Vehicles;

namespace Gde.Game.Craft;

public sealed record StartLesson(PlayerId Player, string Lesson) : ICommand;

public sealed record QuitLesson(PlayerId Player) : ICommand;

public sealed record LessonSaid(PlayerId Player, TextKey Text, int Value) : IEvent;

/// <summary>Medal 0 is not passed; Earned is the money of medals not held before.</summary>
public sealed record LessonEnded(PlayerId Player, string Lesson, int Medal, int Points, long Earned, int Xp, TextKey Reason) : IEvent;

/// <summary>
/// Flight school De Windwijzer (game/js/vliegschool.js). Every player flies an own lesson in an own school
/// aircraft, with own medals and money. Must tick after <see cref="VehicleSystem"/>.
/// </summary>
public sealed class FlightSchoolSystem(CraftData data, VehicleSystem vehicles, IVehicleWorld world, IWallet? wallet = null) : ISystem, Gde.Saving.IAdoptsPlayer
{
    private const double DeskReach = 8, PlaneSink = 4, HeliSink = 4.5;
    private const int PractiseXp = 6;
    private static readonly int[] Money = [0, 25, 40, 60], Xp = [0, 14, 20, 28];

    private sealed class Active
    {
        public required PlayerId Player;
        public required Lesson Lesson;
        public required EntityId Vehicle;
        public bool WasOnGround;
        public double Sink;
    }

    private readonly List<Active> _active = [];
    private readonly Dictionary<(PlayerId, string), int> _medals = [];
    private readonly List<Feedback> _says = [];

    public string Key => "craft.school";

    /// <summary>The level of a player: an easier one gets wider gates.</summary>
    public Func<PlayerId, Gde.Challenge.DifficultyOptions>? Options { get; set; }

    public Lesson? LessonOf(PlayerId player) => Find(player)?.Lesson;

    public EntityId? VehicleOf(PlayerId player) => Find(player)?.Vehicle;

    public bool Flies(EntityId vehicle)
    {
        foreach (var run in _active)
            if (run.Vehicle == vehicle) return true;
        return false;
    }

    public int Medal(PlayerId player, string lesson) => _medals.GetValueOrDefault((player, lesson));

    public bool AtDesk(WorldPos p) => Math.Abs(p.X - data.Desk.X) <= DeskReach && Math.Abs(p.Y - data.Desk.Y) <= DeskReach;

    private Active? Find(PlayerId player)
    {
        for (var i = 0; i < _active.Count; i++)
            if (_active[i].Player == player) return _active[i];
        return null;
    }

    public void Handle(ICommand command, SimContext context)
    {
        switch (command)
        {
            case StartLesson start: Start(start, context); break;
            case QuitLesson quit when Find(quit.Player) is { } run: Stop(run, context); break;
        }
    }

    private void Start(StartLesson command, SimContext context)
    {
        if (context.Find(command.Player) is not { } player || Find(player.Id) is not null || !AtDesk(player.Position)) return;
        if (vehicles.VehicleOf(player.Id) is not null)
        {
            context.Publish(new LessonSaid(player.Id, new TextKey("craft.school.busy"), 0));
            return;
        }
        if (data.Lesson(command.Lesson) is not { } def || Lesson.Build(def, data, world.GroundHeight, Math.Max(1, Options?.Invoke(command.Player).TargetFactor ?? 1)) is not { } lesson)
        {
            context.Publish(new LessonSaid(player.Id, new TextKey("craft.school.unavailable"), 0));
            return;
        }
        var plane = def.Aircraft == Aircraft.Plane;
        var v = vehicles.Spawn(plane ? "kist" : "wiekenwubbo", lesson.StartX, lesson.StartY, lesson.StartHeading, lent: true);
        v.Z = lesson.StartZ;
        player.Position = v.Position;
        vehicles.Handle(new EnterVehicle(player.Id, v.Id, 0), context);
        // only after getting in: a moving vehicle cannot be entered
        v.OnGround = lesson.StartsOnGround;
        v.Speed = plane ? lesson.StartSpeed : 0;
        if (plane) v.Lever = lesson.StartsOnGround ? 0 : def.Gas > 0 ? def.Gas : 0.6;
        else v.Rotor = 1;
        _active.Add(new Active { Player = player.Id, Lesson = lesson, Vehicle = v.Id, WasOnGround = v.OnGround });
    }

    public void Tick(SimContext context)
    {
        for (var i = _active.Count - 1; i >= 0; i--)
        {
            var run = _active[i];
            var v = vehicles.Find(run.Vehicle);
            if (v is null || context.Find(run.Player) is not { Connected: true } || v.Driver != run.Player)
            {
                Stop(run, context);
                continue;
            }
            var def = run.Lesson.Def;
            if (def.Gas > 0) v.Lever = Math.Min(v.Lever, def.Gas);
            var plane = def.Aircraft == Aircraft.Plane;
            var crashed = v.Disabled || v.Wrecked;
            var down = v.OnGround && !run.WasOnGround;
            var touchdown = !down ? Touchdown.None : run.Sink > (plane ? PlaneSink : HeliSink) ? Touchdown.Hard : Touchdown.Soft;
            run.WasOnGround = v.OnGround;
            // the vertical speed is gone once the vehicle stands, so remember it from the air
            run.Sink = v.OnGround ? 0 : -v.VerticalSpeed;
            var speed = plane ? v.Speed : Math.Sqrt(v.DriftX * v.DriftX + v.DriftY * v.DriftY);
            var sample = new Sample(v.X, v.Y, v.Z, v.Z - world.GroundHeight(v.X, v.Y), speed, v.Heading, v.OnGround, touchdown, crashed,
                world.SurfaceAt(v.X, v.Y) == Surface.Runway, v.Roll);
            _says.Clear();
            run.Lesson.Step(sample, context.Delta, _says);
            foreach (var said in _says) context.Publish(new LessonSaid(run.Player, said.Text, said.Value));
            if (run.Lesson.Phase != LessonPhase.Flying) End(run, context);
        }
    }

    private void End(Active run, SimContext context)
    {
        var id = run.Lesson.Def.Id;
        var result = run.Lesson.Verdict();
        var before = Medal(run.Player, id);
        long earned = 0;
        for (var m = before + 1; m <= result.Medal; m++) earned += Money[m];
        var xp = result.Medal == 0 ? 0 : result.Medal > before ? Xp[result.Medal] : PractiseXp;
        if (result.Medal > before) _medals[(run.Player, id)] = result.Medal;
        if (earned > 0) wallet?.Earn(run.Player, earned, new TextKey("craft.school.title"), context);
        context.Publish(new LessonEnded(run.Player, id, result.Medal, result.Points, earned, xp, run.Lesson.Reason));
        if (result.Medal > 0)
        {
            context.Publish(new AchievementEarned(run.Player, "vlieg_geslaagd"));
            if (result.Medal >= 3) context.Publish(new AchievementEarned(run.Player, "vlieg_goud"));
            if (Array.TrueForAll(data.Lessons, l => Medal(run.Player, l.Id) > 0)) context.Publish(new AchievementEarned(run.Player, "vlieg_brevet"));
        }
        Remove(run, context);
    }

    private void Stop(Active run, SimContext context)
    {
        context.Publish(new LessonSaid(run.Player, new TextKey("craft.school.quit"), 0));
        Remove(run, context);
    }

    /// <summary>The school aircraft goes away and its pilot is back at the desk.</summary>
    private void Remove(Active run, SimContext context)
    {
        _active.Remove(run);
        if (vehicles.Find(run.Vehicle) is { } v)
            for (var seat = 0; seat < v.Occupants.Length; seat++)
                if (v.Occupants[seat] is { } id && context.Find(id) is { } rider)
                {
                    context.Publish(new VehicleExited(id, v.Id));
                    Home(rider);
                }
        if (context.Find(run.Player) is { } player && vehicles.VehicleOf(run.Player) is var now && (now is null || now.Id == run.Vehicle)) Home(player);
        vehicles.Remove(run.Vehicle);
    }

    private void Home(Player player) => player.Position = new WorldPos(data.Desk.X, data.Desk.Y, world.GroundHeight(data.Desk.X, data.Desk.Y));

    public JsonNode Save()
    {
        var medals = new JsonArray();
        foreach (var ((player, lesson), medal) in _medals)
            medals.Add(new JsonObject { ["player"] = player.Value, ["lesson"] = lesson, ["medal"] = medal });
        var running = new JsonArray();
        // a lesson does not survive a load; its aircraft has to go
        foreach (var run in _active) running.Add(run.Vehicle.Value);
        return new JsonObject { ["medals"] = medals, ["aircraft"] = running };
    }

    // loading the whole section would take away the aircraft of a lesson that is running
    public void Adopt(PlayerId player, JsonObject share)
    {
        foreach (var m in share["medals"].Items()) _medals[(player, m["lesson"].Text())] = m["medal"].Int();
    }

    public void Load(JsonNode node)
    {
        _active.Clear();
        _medals.Clear();
        foreach (var m in node["medals"].Items())
            _medals[(new PlayerId(m["player"].Int()), m["lesson"].Text())] = m["medal"].Int();
        foreach (var id in node["aircraft"].Items()) vehicles.Remove(new EntityId(id.Long()));
    }
}
