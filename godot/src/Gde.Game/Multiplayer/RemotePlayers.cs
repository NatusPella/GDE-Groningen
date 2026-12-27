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
    private readonly Dictionary<PlayerId, (Label3D Name, Vector3 At, double Speed)> _shown = [];
    private readonly List<PlayerView> _players = [];
    private readonly HashSet<PlayerId> _present = [];
    private readonly List<PlayerId> _gone = [];
    private readonly Texts _texts;
    private CharacterRenderer? _people;

    public RemotePlayers() : this(Texts.Load()) { }

    public RemotePlayers(Texts texts) => _texts = texts;

    /// <summary>The wardrobe of this simulation. Only a host knows what the others wear; a guest sees a person per player.</summary>
    public WardrobeSystem? Wardrobe { get; set; }

    public void Show(LanGame lan, double originX, double originY)
    {
        if (!lan.Online && _shown.Count == 0) return;
        if (_people is null) AddChild(_people = CharacterRenderer.Create());
        var delta = Math.Max(GetProcessDeltaTime(), 1e-3);
        lan.CopyPlayers(_players);
        _present.Clear();
        foreach (var p in _players)
        {
            if (p.Id == lan.Me || !p.Connected || p.Position == default || lan.InVehicle(p.Id)) continue;
            _present.Add(p.Id);
            var at = new Vector3((float)(p.Position.X - originX), (float)p.Position.Height, (float)(p.Position.Y - originY));
            if (!_shown.TryGetValue(p.Id, out var shown))
            {
                shown = (new Label3D { Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.006f, OutlineSize = 10 }, at, 0);
                AddChild(shown.Name);
            }
            // the walking speed follows from how far they came; a rebase or a jump is no walk
            var step = new Vector2(at.X - shown.At.X, at.Z - shown.At.Z).Length();
            var speed = step > 10 ? 0 : Mathf.Lerp(shown.Speed, step / delta, Math.Min(1, delta * 8));
            shown.Name.Position = at + new Vector3(0, 2.15f, 0);
            var name = lan.NameOf(p.Id);
            shown.Name.Text = name.Length > 0 ? name : _texts[new TextKey("multiplayer.anonymous")];
            _shown[p.Id] = (shown.Name, at, speed);

            if (Wardrobe is { } wardrobe && lan.Role == LanRole.Hosting)
                _people.Show(p.Id, p.Position, p.Heading, speed, PersonStyle.Of(wardrobe, p.Id));
            else
                _people.Show(p.Id, p.Position, p.Heading, speed, p.Id.Value * 7919);
        }
        _gone.Clear();
        foreach (var id in _shown.Keys)
            if (!_present.Contains(id)) _gone.Add(id);
        foreach (var id in _gone)
        {
            _shown[id].Name.QueueFree();
            _shown.Remove(id);
            _people.Hide(id);
        }
        if (GetViewport().GetCamera3D() is { } camera) _people.Draw(1, originX, originY, camera, delta);
    }
}
