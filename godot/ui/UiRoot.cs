using System.Collections.Generic;
using Godot;

// Autoload: the HUD and the pause menu, independent of the scene. It follows the first node in the group "player",
// or the camera when there is none, so gameplay code does not have to know about the UI.
public partial class UiRoot : CanvasLayer
{
    private const float NoticeSeconds = 6;

    private Control _hud;
    private MapView _map;
    private Label _money, _clock, _speed, _objective, _prompt, _notice, _stars;
    private ProgressBar _health;
    private Control _objectiveCard, _promptCard, _noticeCard, _starsCard, _speedCard;
    private PauseMenu _menu;
    private TitleScreen _title;
    private readonly Queue<string> _notices = new();
    private double _noticeLeft;
    private Vector3 _last;
    private float _speedKmh;
    private string _menuShot; // --menushot=<png>: the scene is paused under the menu, so Main cannot take it
    private int _shotFrames;

    public override void _Ready()
    {
        ProcessMode = ProcessModeEnum.Always;
        var hud = _hud = new Control { MouseFilter = Control.MouseFilterEnum.Ignore, ProcessMode = ProcessModeEnum.Pausable };
        hud.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(hud);
        // every element shares one margin box and picks its corner with size flags, so it grows inwards
        var screen = new MarginContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        screen.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        foreach (var side in new[] { "margin_left", "margin_right", "margin_top", "margin_bottom" }) screen.AddThemeConstantOverride(side, 18);
        hud.AddChild(screen);

        // bottom left: minimap
        _map = new MapView { Zoom = 1.1f, CustomMinimumSize = new Vector2(220, 180) };
        Place(screen, _map, Begin, End);

        // top right: clock, money, health, wanted
        var right = new VBoxContainer();
        right.AddThemeConstantOverride("separation", 8);
        _clock = UiTheme.Text("", UiTheme.NumberSize, true);
        _money = UiTheme.Text("", UiTheme.NumberSize, true, UiTheme.Green);
        _health = new ProgressBar { ShowPercentage = false, CustomMinimumSize = new Vector2(160, 14) };
        _health.AddThemeStyleboxOverride("background", UiTheme.Sheet(shadow: 0));
        _health.AddThemeStyleboxOverride("fill", new StyleBoxFlat { BgColor = UiTheme.Green, BorderColor = UiTheme.Ink, BorderWidthLeft = 2, BorderWidthTop = 2, BorderWidthBottom = 2 });
        _stars = UiTheme.Text("", UiTheme.NumberSize, true, UiTheme.Pink);
        right.AddChild(UiTheme.Card(_clock));
        right.AddChild(UiTheme.Card(_money));
        right.AddChild(_health);
        right.AddChild(_starsCard = UiTheme.Card(_stars));
        Place(screen, right, End, Begin);

        // top left: objective
        _objective = UiTheme.Text("", UiTheme.TitleSize, true);
        Place(screen, _objectiveCard = UiTheme.Card(_objective), Begin, Begin);

        // bottom right: speed
        _speed = UiTheme.Text("", UiTheme.NumberSize, true);
        _speedCard = UiTheme.Card(_speed);
        Place(screen, _speedCard, End, End);

        // bottom middle: prompt; top middle: notice
        _prompt = UiTheme.Text("", UiTheme.TextSize);
        _promptCard = UiTheme.Card(_prompt);
        Place(screen, _promptCard, Middle, End);
        _notice = UiTheme.Text("", UiTheme.TitleSize, true);
        _noticeCard = UiTheme.Card(_notice);
        Place(screen, _noticeCard, Middle, Begin);
        _noticeCard.Visible = false;

        _menu = new PauseMenu { ProcessMode = ProcessModeEnum.Always, PlayerPose = Pose, Player = () => GetTree().GetFirstNodeInGroup("player") as Node3D };
        _menu.Closed = () => { if (_title != null) _title.Visible = true; };
        AddChild(_menu);
        Settings.Apply();
        // screenshot and test runs start in the game at once
        if (OS.GetCmdlineUserArgs().Length == 0 || System.Array.IndexOf(OS.GetCmdlineUserArgs(), "--title") >= 0) CallDeferred(MethodName.ShowTitle);

        GameState.Changed += Refresh;
        GameState.Notice += _notices.Enqueue;
        GameState.SetObjective("Verken de binnenstad");
        GameState.Say("Welkom in Grunn");
        Refresh();

        foreach (var arg in OS.GetCmdlineUserArgs())
            if (arg.StartsWith("--menu=")) _menu.CallDeferred(PauseMenu.MethodName.Open, arg.Substring(7).ToInt()); // for screenshots
        foreach (var arg in OS.GetCmdlineUserArgs())
            if (arg.StartsWith("--menushot=")) _menuShot = arg.Substring(11);
        if (System.Array.IndexOf(OS.GetCmdlineUserArgs(), "--route") >= 0) CallDeferred(MethodName.TestRoute); // for screenshots
    }

    private void TestRoute() => Route.Set(Pose().Item1, new Vector2(-245, -106)); // Academiegebouw

    private void ShowTitle()
    {
        _menu.TitleMode = true;
        GetTree().Paused = true;
        _title = new TitleScreen { ProcessMode = ProcessModeEnum.Always, NewGame = StartGame };
        _title.Continue = () =>
        {
            StartGame();
            SaveGame.Load(GetTree().GetFirstNodeInGroup("player") as Node3D);
        };
        _title.OpenSettings = () =>
        {
            _title.Visible = false;
            _menu.Open(6);
        };
        AddChild(_title);
        MoveChild(_title, _menu.GetIndex()); // the menu opens above the title screen
    }

    private void StartGame()
    {
        _menu.TitleMode = false;
        _title.QueueFree();
        _title = null;
        GetTree().Paused = false;
    }

    public override void _ExitTree()
    {
        GameState.Changed -= Refresh;
        GameState.Notice -= _notices.Enqueue;
    }

    private const Control.SizeFlags Begin = Control.SizeFlags.ShrinkBegin;
    private const Control.SizeFlags Middle = Control.SizeFlags.ShrinkCenter;
    private const Control.SizeFlags End = Control.SizeFlags.ShrinkEnd;

    private static void Place(Control screen, Control child, Control.SizeFlags horizontal, Control.SizeFlags vertical)
    {
        child.SizeFlagsHorizontal = horizontal;
        child.SizeFlagsVertical = vertical;
        screen.AddChild(child);
    }

    private Node3D Target()
    {
        var player = GetTree().GetFirstNodeInGroup("player") as Node3D;
        return player ?? GetViewport().GetCamera3D();
    }

    private (Vector2, float) Pose()
    {
        var target = Target();
        if (target == null) return (Vector2.Zero, 0);
        var forward = -target.GlobalTransform.Basis.Z;
        return (new Vector2(target.GlobalPosition.X, target.GlobalPosition.Z), Mathf.Atan2(forward.X, -forward.Z));
    }

    private void Refresh()
    {
        _money.Text = $"€ {GameState.Money}";
        _health.Value = GameState.Health;
        _stars.Text = new string('★', GameState.Wanted);
        _starsCard.Visible = GameState.Wanted > 0;
        _objective.Text = GameState.Objective;
        _objectiveCard.Visible = GameState.Objective != "";
        _prompt.Text = GameState.Prompt;
        _promptCard.Visible = GameState.Prompt != "";
    }

    public override void _Process(double delta)
    {
        if (_menuShot != null && ++_shotFrames > 60) { GetViewport().GetTexture().GetImage().SavePng(_menuShot); GetTree().Quit(); }
        _hud.Visible = !_menu.Visible && _title == null;
        _map.Visible = Settings.Minimap;
        if (GetTree().Paused) return;
        GameState.Tick(delta);
        _clock.Text = GameState.Clock;
        var target = Target();
        if (target == null) return;
        var moved = target.GlobalPosition - _last;
        _last = target.GlobalPosition;
        var now = delta > 0 ? new Vector2(moved.X, moved.Z).Length() / (float)delta * 3.6f : 0;
        if (now < 300) _speedKmh = Mathf.Lerp(_speedKmh, now, 1 - Mathf.Exp(-8 * (float)delta)); // a jump is not speed
        _speed.Text = $"{_speedKmh:0} km/u";
        _speedCard.Visible = _speedKmh > 1;
        var (position, heading) = Pose();
        var left = Route.Follow(position);
        _objective.Text = Route.Goal == null ? GameState.Objective : $"{GameState.Objective} · nog {Mathf.Round(left / 10) * 10:0} m";
        _map.Centre = _map.Player = position;
        _map.Heading = heading;
        _map.QueueRedraw();

        if (_noticeLeft > 0) _noticeLeft -= delta;
        if (_noticeLeft <= 0 && _notices.Count > 0) { _notice.Text = _notices.Dequeue(); _noticeLeft = NoticeSeconds; }
        _noticeCard.Visible = _noticeLeft > 0;
    }
}
