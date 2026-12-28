using Gde.Core;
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
            if (p.Id == lan.Me || !p.Connected || p.Position == default) continue;
            var now = Time.GetTicksMsec() / 1000.0;
            if (Boarding is { } boarding)
            {
                var seat = Seated?.Invoke(p.Id);
                boarding.Watch.Observe(p.Id.Value, seat?.Vehicle, seat?.Seat ?? 0, p.Position, now);
                if (boarding.Watch.TryPose(p.Id.Value, now, out var pose) && _shown.TryGetValue(p.Id, out var half))
                {
                    _present.Add(p.Id);
                    half.Name.Visible = false;
                    var (action, pace) = Gde.Game.VehicleModels.VehicleDoorView.ActionOf(pose);
                    Show(people, p.Id, pose.At, pose.Heading, pace, action);
                    boarding.Draw(p.Id.Value, pose, Gde.Game.VehicleModels.Models.DefaultPaint(pose.Vehicle.Spec), originX, originY);
                    continue;
                }
                boarding.Draw(p.Id.Value, null, default, originX, originY);
            }
            if (lan.InVehicle(p.Id))
            {
                // they get in where they stood; the vehicle shows them from then on
                if (!_shown.TryGetValue(p.Id, out var seated)) continue;
                _present.Add(p.Id);
                seated.Name.Visible = false;
                Show(people, p.Id, seated.Where, p.Heading, 0, CharacterAction.Drive);
                continue;
            }
            _present.Add(p.Id);
            var at = new Vector3((float)(p.Position.X - originX), (float)p.Position.Height, (float)(p.Position.Y - originY));
            if (!_shown.TryGetValue(p.Id, out var shown))
            {
                shown = (new Label3D { Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.006f, OutlineSize = 10 }, at, 0, p.Position);
                AddChild(shown.Name);
            }
            // the walking speed follows from how far they came; a rebase or a jump is no walk
            var step = new Vector2(at.X - shown.At.X, at.Z - shown.At.Z).Length();
            var speed = step > 10 ? 0 : Mathf.Lerp(shown.Speed, step / delta, Math.Min(1, delta * 8));
            shown.Name.Position = at + new Vector3(0, 2.15f, 0);
            var name = lan.NameOf(p.Id);
            shown.Name.Text = name.Length > 0 ? name : _texts[new TextKey("multiplayer.anonymous")];

            shown.Name.Visible = true;
            if (Colours is { } colours) shown.Name.Modulate = new Color((uint)(colours.Of(p.Id) << 8 | 0xff));
            _shown[p.Id] = (shown.Name, at, speed, p.Position);
            Show(people, p.Id, p.Position, p.Heading, speed, CharacterAction.Move);
        }
        _gone.Clear();
        foreach (var id in _shown.Keys)
            if (!_present.Contains(id)) _gone.Add(id);
        foreach (var id in _gone)
        {
            _shown[id].Name.QueueFree();
            _shown.Remove(id);
            people.Hide(id);
        }
        if (GetViewport().GetCamera3D() is { } camera) people.Draw(1, originX, originY, camera, delta);
    }

    private void Show(CharacterRenderer people, PlayerId player, WorldPos at, double heading, double speed, CharacterAction action)
    {
        if (Wardrobe is { } wardrobe) people.Show(player, at, heading, speed, PersonStyle.Of(wardrobe, player), action);
        else people.Show(player, at, heading, speed, player.Value * 7919, action);
    }
}
