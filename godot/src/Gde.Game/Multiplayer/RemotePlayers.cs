using Gde.Core;
using Gde.Game.Combat;
using Gde.Game.Characters;
using Gde.Game.Ui;
using Gde.Net;
using Gde.Wardrobe;
using Godot;
using Texts = Gde.Game.Ui.Texts;

namespace Gde.Game.Multiplayer;

/// <summary>The other players on foot, dressed, with their names. Works the same on the host and on a guest.</summary>
public partial class RemotePlayers : Node3D
{
    private readonly Dictionary<PlayerId, (Label3D Name, Vector3 At, double Speed, WorldPos Where)> _shown = [];
    private readonly List<PlayerView> _players = [];
    private readonly HashSet<PlayerId> _present = [];
    private readonly List<PlayerId> _gone = [];
    private readonly Texts _texts;
    private CharacterRenderer? _people;

    /// <summary>Who is getting in or out, for the renderer that draws the people in the vehicles.</summary>
    public HashSet<int>? AtTheDoor { get; set; }
    private readonly Dictionary<PlayerId, (Node3D Hand, string Weapon)> _hands = [];

    public RemotePlayers() : this(Texts.Load()) { }

    public RemotePlayers(Texts texts) => _texts = texts;

    /// <summary>The wardrobe of this simulation; a guest has the host's with the shared save.</summary>
    public WardrobeSystem? Wardrobe { get; set; }

    public Func<WorldPos, (double Ground, bool Water)>? Surface { get; set; }

    /// <summary>Who is getting in or out (#1533), and their doors.</summary>
    public Gde.Game.VehicleModels.VehicleDoorView? Boarding { get; set; }

    /// <summary>The vehicle somebody sits in as this screen knows it, and the seat.</summary>
    public Func<PlayerId, (Gde.Vehicles.BoardVehicle Vehicle, int Seat)?>? Seated { get; set; }

    /// <summary>The colour each player chose for their name.</summary>
    public Gde.Moves.ColourSystem? Colours { get; set; }

    /// <summary>The weapon another player has out, so everybody sees it; null when downed.</summary>
    public Func<PlayerId, string?>? Held { get; set; }

    /// <summary>Blows, falls and postures of the others, from the events of the session.</summary>
    public void Hear(Gde.Core.IEvent happened) => Figures.Hear(happened);

    private CharacterRenderer Figures
    {
        get
        {
            if (_people is null) AddChild(_people = CharacterRenderer.Create());
            _people.Surface = Surface;
            return _people;
        }
    }

    public void Show(LanGame lan, double originX, double originY)
    {
        if (!lan.Online && _shown.Count == 0) return;
        var people = Figures;
        var delta = Math.Max(GetProcessDeltaTime(), 1e-3);
        lan.CopyPlayers(_players);
        _present.Clear();
        foreach (var p in _players)
        {
            // at home, or on another floor or in another apartment: the same spot in the street, but not the same room
            if (p.Id == lan.Me || !p.Connected || p.Position == default || lan.TryGetHome(p.Id, out _) || !lan.Session.SameSpace(lan.Me, p.Id)) continue;
            var now = Time.GetTicksMsec() / 1000.0;
            if (Boarding is { } boarding)
            {
                var seat = Seated?.Invoke(p.Id);
                boarding.Watch.Observe(p.Id.Value, seat?.Vehicle, seat?.Seat ?? 0, p.Position, now);
                if (boarding.Watch.TryPose(p.Id.Value, now, out var pose) && _shown.TryGetValue(p.Id, out var half))
                {
                    _present.Add(p.Id);
                    AtTheDoor?.Add(p.Id.Value);
                    half.Name.Visible = false;
                    var (action, pace) = Gde.Game.VehicleModels.VehicleDoorView.ActionOf(pose);
                    Show(people, p.Id, pose.At, pose.Heading, pace, action);
                    people.Limbs(p.Id, pose.Body);
                    boarding.Draw(p.Id.Value, pose, Gde.Game.VehicleModels.Models.DefaultPaint(pose.Vehicle.Spec), originX, originY);
                    continue;
                }
                AtTheDoor?.Remove(p.Id.Value);
                boarding.Draw(p.Id.Value, null, default, originX, originY);
            }
            if (lan.InVehicle(p.Id))
            {
                // they get in where they stood; the vehicle shows them from then on
                if (!_shown.TryGetValue(p.Id, out var seated)) continue;
                _present.Add(p.Id);
                seated.Name.Visible = false;
                if (_hands.TryGetValue(p.Id, out var stowed)) stowed.Hand.Visible = false;
                people.Hide(p.Id);
                continue;
            }
            _present.Add(p.Id);
            var at = new Vector3((float)(p.Position.X - originX), (float)p.Position.Height, (float)(p.Position.Y - originY));
            if (!_shown.TryGetValue(p.Id, out var shown))
            {
                shown = (new WorldSign { Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.006f, OutlineSize = 10 }, at, 0, p.Position);
                AddChild(shown.Name);
            }
            // the walking speed follows from how far they came; a rebase or a jump is no walk
            var step = new Vector2(at.X - shown.At.X, at.Z - shown.At.Z).Length();
            var speed = step > 10 ? 0 : Mathf.Lerp(shown.Speed, step / delta, Math.Min(1, delta * 8));
            shown.Name.Position = at + new Vector3(0, 2.15f, 0);
            var name = lan.NameOf(p.Id);
            var text = name.Length > 0 ? Gde.Ui.LabelScale.Short(name) : _texts[new TextKey("multiplayer.anonymous")];
            // what they are busy with stands under the name
            var busy = lan.BusyWith(p.Id);
            if (busy is not null) text += "\n" + _texts[new TextKey("activities." + busy + ".title")];
            if (shown.Name.Text != text) shown.Name.Text = text;
            // readable far off and not enormous close by; 32 px of font at 6 mm
            if (GetViewport().GetCamera3D() is { } eye)
            {
                // the pixel size and not the scale: a billboard ignores that; only when it differs, the letters are remade
                var size = (float)(0.006 * Gde.Ui.LabelScale.Factor(eye.GlobalPosition.DistanceTo(shown.Name.GlobalPosition),
                    eye.Fov, GetViewport().GetVisibleRect().Size.Y, 32 * 0.006));
                if (Math.Abs(shown.Name.PixelSize - size) > size * 0.05f) shown.Name.PixelSize = size;
            }
            shown.Name.Visible = true;
            if (Colours is { } colours) shown.Name.Modulate = PlayerShapes.Colour(colours, p.Id);
            _shown[p.Id] = (shown.Name, at, speed, p.Position);
            Show(people, p.Id, p.Position, p.Heading, speed, CharacterAction.Move);
            Hand(p.Id, at, p.Heading, busy);
        }
        _gone.Clear();
        foreach (var id in _shown.Keys)
            if (!_present.Contains(id)) _gone.Add(id);
        foreach (var id in _gone)
        {
            _shown[id].Name.QueueFree();
            _shown.Remove(id);
            people.Hide(id);
            if (_hands.Remove(id, out var dropped)) dropped.Hand.QueueFree();
        }
        if (GetViewport().GetCamera3D() is { } camera) people.Draw(1, originX, originY, camera, delta);
    }

    // the same place beside the body as the own weapon in CombatView
    private void Hand(PlayerId player, Vector3 at, double heading, string? busy)
    {
        // a rod or a pan where somebody fishes or bakes, else the weapon they have out
        var weapon = busy switch { "hengelen" or "hengelen-vrij" => "rod", "pannenkoek" => "pan", _ => Held?.Invoke(player) };
        if (!_hands.TryGetValue(player, out var held))
        {
            if (weapon is null) return;
            held = (new Node3D(), "");
            AddChild(held.Hand);
        }
        held.Hand.Visible = weapon is not null;
        if (weapon is not null && weapon != held.Weapon)
        {
            foreach (var old in held.Hand.GetChildren()) old.QueueFree();
            var model = weapon switch { "rod" => Rod(), "pan" => Pan(), _ => WeaponModels.Build(weapon) };
            model.Position = new Vector3(-0.36f, 1.0f, 0.1f);
            held.Hand.AddChild(model);
            held.Weapon = weapon;
        }
        held.Hand.Position = at;
        held.Hand.Rotation = new Vector3(0, (float)(Math.PI / 2 - heading), 0);
        _hands[player] = held;
    }

    private static Node3D Rod()
    {
        var root = new Node3D();
        root.AddChild(Part(new BoxMesh { Size = new Vector3(0.03f, 0.03f, 1.9f) }, new Vector3(0, 0.15f, 0.8f), new Color(0.36f, 0.24f, 0.13f), new Vector3(-0.35f, 0, 0)));
        return root;
    }

    private static Node3D Pan()
    {
        var root = new Node3D();
        root.AddChild(Part(new CylinderMesh { TopRadius = 0.17f, BottomRadius = 0.15f, Height = 0.04f, RadialSegments = 12, Rings = 0 }, new Vector3(0, 0, 0.35f), new Color(0.12f, 0.12f, 0.13f), default));
        root.AddChild(Part(new BoxMesh { Size = new Vector3(0.03f, 0.03f, 0.22f) }, new Vector3(0, 0, 0.12f), new Color(0.36f, 0.24f, 0.13f), default));
        return root;
    }

    private static MeshInstance3D Part(Mesh mesh, Vector3 at, Color color, Vector3 turn) =>
        new() { Mesh = mesh, Position = at, Rotation = turn, MaterialOverride = new StandardMaterial3D { AlbedoColor = color } };

    private void Show(CharacterRenderer people, PlayerId player, WorldPos at, double heading, double speed, CharacterAction action)
    {
        if (Wardrobe is { } wardrobe) people.Show(player, at, heading, speed, PersonStyle.Of(wardrobe, player), action);
        else people.Show(player, at, heading, speed, player.Value * 7919, action);
    }
}
