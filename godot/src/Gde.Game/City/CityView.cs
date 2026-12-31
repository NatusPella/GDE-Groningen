using Gde.Game.Audio;
using Gde.Core;
using Gde.Game.Activities;
using Gde.Game.Characters;
using Gde.Game.Ui;
using Gde.Pedestrians;
using Gde.Places;
using Gde.Police;
using Gde.Ui;
using Godot;

namespace Gde.Game.City;

/// <summary>
/// What the street shows the local player: speech bubbles over walkers, the pickpocket and the words around a
/// mugging, the wave of a greeting and the arrest screen. Works from events, so a guest sees the same.
/// </summary>
public partial class CityView : Node3D
{
    private const long ThiefId = 1L << 43;
    private const int MaxBubbles = 12, ThiefLook = 4211;
    private const double BubbleReach = 28, BubbleHeight = 2.15, BarkSeconds = 2.4, WaveSeconds = 1.2;
    private const float BalloonGap = 12;

    private readonly PlayerId _me;
    private readonly PlaceCatalog _places;
    private readonly Hud _hud;
    private readonly Func<TextKey, string> _texts;
    private readonly Func<double, double, bool> _canStand;
    private readonly Label3D[] _bubbles = new Label3D[MaxBubbles];
    private readonly ArrestScreen _arrest = new();
    private readonly List<ScreenPanel> _cards = [];
    private readonly Dictionary<string, Vector2> _sizes = [];
    private MeshInstance3D _marker = null!;
    private Label3D _bark = null!;

    /// <summary>What a passer-by says about the clothes of this player here, or null.</summary>
    public Func<WorldPos, string?>? Compliment { get; set; }

    private WorldPos _thief;
    private double _thiefHeading, _thiefSpeed, _thiefAge, _barkLeft, _waveLeft;
    private bool _hasThief, _fleeing;

    /// <summary>The player character should be put somewhere else (the police station).</summary>
    public event Action<WorldPos>? Relocate;

    public CityView(PlayerId me, PlaceCatalog places, Hud hud, Func<TextKey, string> texts, Func<double, double, bool> canStand) =>
        (_me, _places, _hud, _texts, _canStand) = (me, places, hud, texts, canStand);

    public bool Waving => _waveLeft > 0;

    public override void _Ready()
    {
        for (var i = 0; i < MaxBubbles; i++) AddChild(_bubbles[i] = Bubble());
        AddChild(_bark = Bubble());
        _marker = new MeshInstance3D
        {
            Mesh = new CylinderMesh { TopRadius = 0.28f, BottomRadius = 0, Height = 0.5f, RadialSegments = 8 },
            MaterialOverride = new StandardMaterial3D { AlbedoColor = UiTheme.Yellow, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, NoDepthTest = true },
            Visible = false,
        };
        AddChild(_marker);
        AddChild(_arrest);
    }

    private static Label3D Bubble() => new WorldMarker(0.005f)
    {
        Billboard = BaseMaterial3D.BillboardModeEnum.Enabled, PixelSize = 0.005f, FontSize = 52, OutlineSize = 22, Font = UiTheme.BodyBold,
        Modulate = UiTheme.Ink, OutlineModulate = UiTheme.Paper, AutowrapMode = TextServer.AutowrapMode.WordSmart, Width = 520,
        VerticalAlignment = VerticalAlignment.Bottom, Visible = false,
    };

    private string T(string key) => _texts(new TextKey(key));
    private string F(string key, params object[] args) => string.Format(Gde.Core.DutchCulture.Culture, T(key), args);

    /// <summary>Per tick, between Begin and Draw of the renderer: the thief as a person in the street.</summary>
    public void AddActors(CharacterRenderer people, Func<WorldPos, WorldPos> grounded)
    {
        if (!_hasThief) return;
        // the thief is heard from a few times a second; in between they keep walking
        var ahead = _thiefSpeed * Math.Min(_thiefAge, 0.4);
        var at = new WorldPos(_thief.X + Math.Cos(_thiefHeading) * ahead, _thief.Y + Math.Sin(_thiefHeading) * ahead);
        people.Set(ThiefId, grounded(at), _thiefHeading, _thiefSpeed, ThiefLook);
    }

    public void Handle(IEvent happened, WorldPos focus)
    {
        switch (happened)
        {
            case ThiefSeen e when e.Player == _me:
                (_thief, _thiefHeading, _thiefSpeed, _fleeing, _hasThief, _thiefAge) = (e.Where, e.Heading, e.Speed, e.Fleeing, true, 0);
                break;
            case ThiefLeft e when e.Player == _me:
                (_hasThief, _barkLeft) = (false, 0);
                break;
            case MuggingWarned e when e.Player == _me && _places.Area(e.Area) is { } area && MuggingRules.TryRisk(e.Area, out var risk):
                _hud.SayText(F("city.mugging.warn", _texts(area.Name), _texts(risk.Why)));
                break;
            case WalletSnatched e when e.Player == _me:
                _hud.SayText(F("city.mugging.snatched", e.Amount));
                _bark.Text = T($"city.mugging.bark.{e.Amount % 3}");
                _barkLeft = BarkSeconds;
                break;
            case WalletReturned e when e.Player == _me:
                _hud.SayText(F("city.mugging.returned", e.Amount));
                break;
            case WalletGone e when e.Player == _me:
                _hud.SayText(F("city.mugging.gone", e.Amount));
                break;
            case PlayerGreeted e when e.Player == _me:
                _waveLeft = WaveSeconds;
                if (!e.Answered) _hud.Say("city.greet.nobody");
                else if (Compliment?.Invoke(focus) is { } praise) _hud.SayText(praise);
                break;
            case GreetingIgnored e when e.Player == _me:
                _hud.Say("city.greet.ignored");
                break;
            case WalkerHelped e when e.Player == _me:
                _hud.Say("city.greet.helped");
                break;
            case PlayerArrested e when e.Player == _me:
                Arrested(e, focus);
                break;
        }
    }

    private void Arrested(PlayerArrested e, WorldPos focus)
    {
        var where = e.Where == default ? focus : e.Where;
        var station = _places.Sites.Nearest(SiteSet.Of(SiteKind.Police), where.X, where.Y);
        var receipt = new List<string>
        {
            e.Fine > 0 ? F("city.arrest.fine", e.Fine) : T("city.arrest.no_fine"),
            T("city.arrest.wanted"),
            T("city.arrest.gear"),
        };
        if (station >= 0)
        {
            var site = _places.Sites[station];
            if (site.Name is { } name) receipt.Add(F("city.arrest.station", _texts(name)));
            Relocate?.Invoke(Outside(site.X, site.Y));
        }
        _arrest.Show(T("city.arrest.small"), T("city.arrest.title"), T("city.arrest.line"), receipt);
    }

    // the point of a station lies in the building itself
    private WorldPos Outside(double x, double y)
    {
        for (var reach = 0.0; reach <= 60; reach += 3)
        for (var turn = 0; turn < 12; turn++)
        {
            var (px, py) = (x + reach * Math.Cos(turn * Math.Tau / 12), y + reach * Math.Sin(turn * Math.Tau / 12));
            if (_canStand(px, py)) return new WorldPos(px, py);
        }
        return new WorldPos(x, y);
    }

    /// <summary>Per frame. <paramref name="walkers"/> are those of the last tick.</summary>
    public void Draw(ReadOnlySpan<PedestrianView> walkers, WorldPos focus, double originX, double originY, Func<WorldPos, WorldPos> grounded, double delta)
    {
        _waveLeft -= delta;
        _barkLeft -= delta;
        _thiefAge += delta;
        // not heard from: after a load the thief is gone without a word
        if (_thiefAge > 1) _hasThief = false;
        var shown = 0;
        foreach (ref readonly var w in walkers)
        {
            if (shown == MaxBubbles) break;
            if (w.Line is not { } line || Math.Abs(w.X - focus.X) > BubbleReach || Math.Abs(w.Y - focus.Y) > BubbleReach) continue;
            Place(_bubbles[shown], _texts(line), grounded(new WorldPos(w.X, w.Y)), originX, originY);
            ShownText.Overheard("walker", w.Id.Value, _texts(line), new WorldPos(w.X, w.Y),
                StreetOutfits.Choose(w.LookSeed, w.Age).Female);
            shown++;
        }
        for (var i = shown; i < MaxBubbles; i++) _bubbles[i].Visible = false;

        _marker.Visible = _hasThief && _fleeing;
        _bark.Visible = false;
        if (_hasThief)
        {
            var thief = grounded(_thief);
            _marker.Position = new Vector3((float)(thief.X - originX), (float)thief.Height + 2.6f, (float)(thief.Y - originY));
            if (_barkLeft > 0) Place(_bark, _bark.Text, thief, originX, originY);
        }
        KeepClearOfCards(shown);
    }

    // a balloon is part of the world, so every card lies over it: it steps beside or above the card (#1994)
    private void KeepClearOfCards(int shown)
    {
        if (shown == 0 && !_bark.Visible) return;
        var view = GetViewport();
        // in a headset the cards do not stand in the picture of the camera
        if (view.UseXR || view.GetCamera3D() is not { } camera) return;
        _cards.Clear();
        foreach (var node in GetTree().GetNodesInGroup(UiZones.Panels)) Card(node);
        foreach (var node in GetTree().GetNodesInGroup(ActivityBoard.Group)) Card(node);
        foreach (var node in GetTree().GetNodesInGroup(ExplainCard.Group)) Card(node);
        var screen = view.GetVisibleRect().Size;
        for (var i = 0; i < shown; i++) KeepClear(_bubbles[i], camera, screen);
        if (_bark.Visible) KeepClear(_bark, camera, screen);

        void Card(Node node)
        {
            if (node is not Control part || !part.IsVisibleInTree() || part.Modulate.A <= 0) return;
            var at = part is ActivityBoard board ? board.Sheet : part.GetGlobalRect();
            if (at.HasArea()) _cards.Add(new ScreenPanel(at.Position.X, at.Position.Y, at.Size.X, at.Size.Y));
        }
    }

    private void KeepClear(Label3D label, Camera3D camera, Vector2 screen)
    {
        label.Offset = Vector2.Zero;
        var at = label.GlobalPosition;
        if (_cards.Count == 0 || camera.IsPositionBehind(at)) return;
        // pixels on screen per pixel of the letters
        var scale = camera.UnprojectPosition(at).DistanceTo(camera.UnprojectPosition(at + camera.GlobalBasis.X)) * label.PixelSize;
        if (scale <= 0) return;
        if (!_sizes.TryGetValue(label.Text, out var size))
            _sizes[label.Text] = size = label.Font.GetMultilineStringSize(label.Text, HorizontalAlignment.Center, label.Width, label.FontSize)
                + Vector2.One * label.OutlineSize;
        var foot = camera.UnprojectPosition(at);
        var balloon = new ScreenPanel(foot.X - size.X * scale / 2, foot.Y - size.Y * scale, size.X * scale, size.Y * scale);
        var (x, y) = Overlap.Aside(balloon, screen.X, screen.Y, BalloonGap, _cards);
        // the offset of a label counts upwards
        label.Offset = new Vector2(x, -y) / scale;
    }

    private static void Place(Label3D label, string text, WorldPos at, double originX, double originY)
    {
        if (label.Text != text) label.Text = text;
        label.Position = new Vector3((float)(at.X - originX), (float)(at.Height + BubbleHeight), (float)(at.Y - originY));
        label.Visible = true;
    }
}
