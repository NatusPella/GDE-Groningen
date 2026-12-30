using Gde.Game.Audio;
using Gde.Core;
using Gde.Folk;
using Gde.Game.Characters;
using Gde.Pedestrians;
using Godot;

namespace Gde.Game.Folk;

/// <summary>
/// The people of the squares and platforms on this screen: the stag parties, the street characters with their things,
/// the ticket machines, what drivers shout and the cheering at an entry. Where everybody is follows from the shared
/// clock, so it needs no messages.
/// </summary>
public sealed partial class FolkView(GameSession session, PlayerId me, Func<TextKey, string> texts, Func<WorldPos, WorldPos> ground, Action<TicketPages> open, Action<ICommand> send) : Node3D
{
    private const double Reach = 140;

    private static readonly Color[][] Themes =
    [
        [new("ff7a3c"), new("f2c400"), new("e8458b"), new("2fb5a8")],
        [new("f4efe6"), new("f7c6d9"), new("f4efe6"), new("d9e6f4")],
        [new("f7a8cf"), new("c99ae6"), new("f7a8cf"), new("9fd4f2")],
    ];

    private readonly CharacterRenderer _people = CharacterRenderer.CreateStreet(Characters.StreetChannel.Folk);
    private readonly TicketPages _tickets = new(session, texts) { Me = me };
    private readonly Dictionary<int, Node3D> _machines = [];
    private readonly Node3D[] _props = new Node3D[StreetFolk.Count];
    private readonly Label3D[] _calls = new Label3D[StreetFolk.Count];
    private readonly Node3D[] _partyMarks = new Node3D[StagParties.Most * 5];
    private readonly Label3D[] _partyLines = new Label3D[StagParties.Most];
    private readonly List<(Label3D Label, long Car, double Until)> _shouts = [];
    private double _clock;

    /// <summary>While above zero, people wave around the spot.</summary>
    public double Cheering { get; set; }

    public override void _Ready()
    {
        AddChild(_people);
        for (var i = 0; i < _props.Length; i++)
        {
            AddChild(_props[i] = new Node3D { Visible = false });
            _calls[i] = Shapes.Words(_props[i], 2.4f);
        }
        for (var i = 0; i < _partyMarks.Length; i++) AddChild(_partyMarks[i] = new Node3D { Visible = false });
        for (var i = 0; i < _partyLines.Length; i++) _partyLines[i] = Shapes.Words(this, 0);
    }

    private string T(string key) => texts(new TextKey(key));
    private string F(string key, params object[] args) => string.Format(Gde.Core.DutchCulture.Culture, T(key), args);

    private int Folks(Span<Gde.Folk.Folk> into) => StreetFolk.At(session.Clock.Day, session.Clock.Hour, session.Clock.DaySeconds, into);

    /// <summary>What E does with somebody or something here.</summary>
    public (string Prompt, Action Do, WorldPos At)? Action(WorldPos at)
    {
        if (session.Tickets is { } tickets && tickets.Near(at) is >= 0 and var station)
            return (F("folk.ticket.prompt", session.Trains!.Plan.Stations[station].Name), () =>
            {
                _tickets.Station = station;
                open(_tickets);
            }, at);
        Span<Gde.Folk.Folk> found = stackalloc Gde.Folk.Folk[StreetFolk.Count];
        var count = Folks(found);
        for (var i = 0; i < count; i++)
        {
            if (Math.Abs(found[i].X - at.X) > StreetFolk.Reach || Math.Abs(found[i].Y - at.Y) > StreetFolk.Reach) continue;
            switch (found[i].Kind)
            {
                case FolkKind.Seller: return (T("folk.paper.buy"), () => send(new BuyPaperCommand(me)), new WorldPos(found[i].X, found[i].Y));
                case FolkKind.Asker: return (T("folk.coin.give"), () => send(new GiveCoinCommand(me)), new WorldPos(found[i].X, found[i].Y));
                case FolkKind.Bernhard: return (T("folk.bernhard.talk"), () => send(new TalkBernhardCommand(me)), new WorldPos(found[i].X, found[i].Y));
            }
        }
        return null;
    }

    /// <summary>A driver shouts: the words hang over his car for a moment.</summary>
    public void Shout(long car, string line, double seconds)
    {
        var label = Shapes.Words(this, 0);
        label.Text = line;
        label.Visible = true;
        _shouts.Add((label, car, _clock + seconds));
    }

    public void Update(Camera3D camera, WorldPos focus, double originX, double originY, double delta)
    {
        _clock += delta;
        _people.Begin();
        var clock = session.Clock;
        Street(focus, originX, originY);
        Parties(focus, originX, originY);
        Machines(focus, originX, originY);
        Crowd(focus, delta);
        Shouts(originX, originY);
        _people.Hour = clock.Hour;
        _people.Draw(1, originX, originY, camera, delta);
    }

    private static Vector3 Scene(WorldPos at, double originX, double originY, double up = 0) =>
        new((float)(at.X - originX), (float)(at.Height + up), (float)(at.Y - originY));

    private void Street(WorldPos focus, double originX, double originY)
    {
        foreach (var prop in _props) prop.Visible = false;
        Span<Gde.Folk.Folk> found = stackalloc Gde.Folk.Folk[StreetFolk.Count];
        var count = Folks(found);
        for (var i = 0; i < count; i++)
        {
            var who = found[i];
            if (Math.Abs(who.X - focus.X) > Reach || Math.Abs(who.Y - focus.Y) > Reach) continue;
            var at = ground(new WorldPos(who.X, who.Y));
            var walking = who.Kind == FolkKind.Carrier;
            _people.Set(i, at, who.Heading, walking ? 0.9 : 0, who.Seed, walking ? AgeGroup.Student : who.Kind == FolkKind.Bernhard ? AgeGroup.Elderly : AgeGroup.Adult,
                who.Kind == FolkKind.Seller ? CharacterAction.Read : who.Kind == FolkKind.Asker ? CharacterAction.Sit : CharacterAction.Move);
            var prop = _props[i];
            // one set of things per slot; the kind in a slot changes with the hour
            var name = $"{who.Kind}-{who.Carried}";
            if (prop.GetMeta("kind", "").AsString() != name) Furnish(prop, who, name);
            prop.Visible = true;
            prop.Position = Scene(at, originX, originY);
            prop.Rotation = new Vector3(0, (float)-who.Heading, 0);
            var call = _calls[i];
            var slot = (int)(_clock / 6);
            call.Visible = slot % 2 == 0 && Math.Abs(who.X - focus.X) < 25 && Math.Abs(who.Y - focus.Y) < 25 && who.Kind != FolkKind.Bernhard;
            if (call.Visible)
                call.Text = T(who.Kind switch
                {
                    FolkKind.Seller => $"folk.paper.call.{slot / 2 % 4}",
                    FolkKind.Asker => $"folk.coin.ask.{slot / 2 % 3}",
                    _ => $"folk.carrier.{who.Carried}",
                });
            if (call.Visible) ShownText.Overheard("folk", i, call.Text, new WorldPos(who.X, who.Y));
        }
    }

    // local x is forwards
    private void Furnish(Node3D prop, in Gde.Folk.Folk who, string name)
    {
        foreach (var child in prop.GetChildren())
            if (child is MeshInstance3D) child.QueueFree();
        prop.SetMeta("kind", name);
        switch (who.Kind)
        {
            case FolkKind.Seller:
                Shapes.Box(prop, new Color("e8e4d8"), 0.3, 0.02, 0.22, 0.3, 1.15, 0.1);
                Shapes.Box(prop, new Color("8a6a3a"), 0.4, 0.6, 0.3, 0.1, 0.3, 0.65);
                Shapes.Box(prop, new Color("e8e4d8"), 0.34, 0.2, 0.26, 0.1, 0.7, 0.65);
                break;
            case FolkKind.Asker:
                Shapes.Cylinder(prop, new Color("8a8a8a"), 0.07, 0.09, 0.1, 0.55, 0.05, 0);
                break;
            case FolkKind.Bernhard:
                Shapes.Box(prop, new Color("5a6a46"), 1.1, 0.45, 0.7, 1.1, 0.65, 0);
                Shapes.Box(prop, new Color("3a2a1a"), 0.6, 0.05, 0.06, 0.4, 0.85, 0.3);
                Shapes.Box(prop, new Color("b23b30"), 0.04, 0.7, 0.04, 1.6, 1.2, -0.3);
                Shapes.Box(prop, new Color("b23b30"), 0.3, 0.18, 0.02, 1.45, 1.45, -0.3);
                foreach (var z in (ReadOnlySpan<double>)[-0.4, 0.4])
                    Shapes.Cylinder(prop, new Color("22242a"), 0.28, 0.28, 0.08, 1.1, 0.28, z, 12).Rotation = new Vector3(Mathf.Pi / 2, 0, 0);
                break;
            case FolkKind.Carrier when who.Carried == 0:
                Shapes.Box(prop, new Color("7a4a6a"), 0.8, 0.4, 1.9, 0, 2.1, 0);
                Shapes.Box(prop, new Color("6a3a5a"), 0.2, 0.45, 1.9, -0.35, 2.45, 0);
                break;
            case FolkKind.Carrier when who.Carried == 1:
                Shapes.Box(prop, new Color("d8d4c8"), 0.95, 0.22, 2, 0, 2.05, 0, 0.08);
                break;
            default:
                Shapes.Cylinder(prop, new Color("a85a3a"), 0.18, 0.24, 0.35, 0.35, 1.05, 0);
                Shapes.Cylinder(prop, new Color("3f7a3a"), 0.4, 0, 0.8, 0.35, 1.65, 0);
                break;
        }
    }

    private void Parties(WorldPos focus, double originX, double originY)
    {
        foreach (var mark in _partyMarks) mark.Visible = false;
        foreach (var line in _partyLines) line.Visible = false;
        var clock = session.Clock;
        var parties = StagParties.Count(clock.Day, Gde.Environment.Calendar.WeekdayOf(clock.Day), clock.Hour);
        Span<PartyMember> members = stackalloc PartyMember[5];
        for (var p = 0; p < parties; p++)
        {
            var size = StagParties.Members(clock.Day, clock.DaySeconds, p, members);
            if (Math.Abs(members[0].X - focus.X) > Reach || Math.Abs(members[0].Y - focus.Y) > Reach) continue;
            var cheering = StagParties.Cheering(clock.DaySeconds, p);
            for (var i = 0; i < size; i++)
            {
                var m = members[i];
                var id = 100 + p * 5 + i;
                var at = ground(new WorldPos(m.X, m.Y));
                _people.Set(id, at, m.Heading, cheering ? 0 : 0.9, m.Seed, i % 2 == 0 ? AgeGroup.Adult : AgeGroup.Student,
                    cheering ? CharacterAction.Wave : CharacterAction.Move);
                var shirt = m.Bride ? new Color("f6f3ec") : Themes[m.Theme][(i - 1) % 4];
                _people.Dress(id, shirt, m.Bride ? shirt : new Color("3a4a6a"));
                var mark = _partyMarks[p * 5 + i];
                var name = m.Bride ? "veil" : "hat" + m.Theme;
                if (mark.GetMeta("kind", "").AsString() != name) Hat(mark, m.Bride ? -1 : m.Theme, name);
                mark.Visible = true;
                mark.Position = Scene(at, originX, originY, 1.78);
                mark.Rotation = new Vector3(0, (float)-m.Heading, 0);
            }
            var slot = (int)((_clock + p * 4) / 5);
            var label = _partyLines[p];
            label.Visible = cheering || slot % 2 == 0;
            label.Position = Scene(ground(new WorldPos(members[0].X, members[0].Y)), originX, originY, 2.5);
            label.Text = T(cheering ? "folk.party.cheer" : slot % 4 == 0 ? $"folk.party.bride.{slot / 4 % 4}" : $"folk.party.guest.{slot / 4 % 4}");
            if (label.Visible) ShownText.Overheard("party", p, label.Text, new WorldPos(members[0].X, members[0].Y));
        }
    }

    // a veil, a flower wreath, rabbit ears or a tiara
    private static void Hat(Node3D mark, int theme, string name)
    {
        foreach (var child in mark.GetChildren()) child.QueueFree();
        mark.SetMeta("kind", name);
        switch (theme)
        {
            case -1:
                Shapes.Box(mark, Colors.White, 0.06, 0.55, 0.3, -0.17, -0.2, 0);
                Shapes.Cylinder(mark, Colors.White, 0.14, 0.12, 0.05, 0, 0.04, 0);
                break;
            case 0:
                Shapes.Cylinder(mark, new Color("ff7a9a"), 0.16, 0.16, 0.06, 0, 0.02, 0);
                break;
            case 1:
                foreach (var z in (ReadOnlySpan<double>)[-0.08, 0.08]) Shapes.Box(mark, new Color("f4efe6"), 0.04, 0.3, 0.08, 0, 0.17, z);
                break;
            default:
                Shapes.Cylinder(mark, new Color("f2c400"), 0.12, 0.02, 0.12, 0, 0.08, 0, 5);
                break;
        }
    }

    private void Machines(WorldPos focus, double originX, double originY)
    {
        if (session.Tickets is not { } tickets) return;
        foreach (var (station, spot) in tickets.Spots)
        {
            var near = Math.Abs(spot.X - focus.X) < Reach && Math.Abs(spot.Y - focus.Y) < Reach;
            if (!_machines.TryGetValue(station, out var node))
            {
                if (!near) continue;
                AddChild(node = _machines[station] = new Node3D());
                Shapes.Box(node, new Color("1d4f8a"), 0.7, 1.75, 0.5, 0, 0.875, 0);
                Shapes.Box(node, new Color("f2c400"), 0.72, 0.18, 0.52, 0, 1.65, 0);
                Shapes.Box(node, new Color("9fd4f2"), 0.45, 0.32, 0.02, 0, 1.28, 0.26);
                Shapes.Box(node, new Color("22242a"), 0.3, 0.06, 0.03, 0, 0.9, 0.26);
            }
            node.Visible = near;
            // only nearby: the height of a far machine is read from disk again after each time its tile was dropped
            if (near) node.Position = Scene(ground(spot), originX, originY);
        }
    }

    private void Crowd(WorldPos focus, double delta)
    {
        if (Cheering <= 0) return;
        Cheering -= delta;
        for (var i = 0; i < 16; i++)
        {
            var a = i * Math.Tau / 16;
            var r = 5 + i % 3;
            var at = ground(new WorldPos(focus.X + Math.Cos(a) * r, focus.Y + Math.Sin(a) * r));
            // nobody stands in a house
            if (!session.World.Terrain!.CanStand(at.X, at.Y, at.Height)) continue;
            _people.Set(200 + i, at, a + Math.PI, 0, 70_000 + i, i % 3 == 0 ? AgeGroup.Elderly : AgeGroup.Adult, i % 2 == 0 ? CharacterAction.Wave : CharacterAction.Clap);
        }
    }

    private void Shouts(double originX, double originY)
    {
        for (var i = _shouts.Count - 1; i >= 0; i--)
        {
            var (label, car, until) = _shouts[i];
            var found = false;
            foreach (var v in session.Traffic.Vehicles)
                if (v.Id == car)
                {
                    label.Position = Scene(ground(v.Position), originX, originY, 2.4);
                    found = true;
                }
            if (found && _clock < until) continue;
            label.QueueFree();
            _shouts.RemoveAt(i);
        }
    }
}
