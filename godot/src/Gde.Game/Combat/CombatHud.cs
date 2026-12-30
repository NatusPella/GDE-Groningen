using Gde.Combat;
using Gde.Core;
using Gde.Game.Ui;
using Gde.Ui;
using Godot;

namespace Gde.Game.Combat;

/// <summary>Health, armour and hunger, the weapon, crosshair and scope, the red edge, the hospital screen and the combat settings.</summary>
public partial class CombatHud : CanvasLayer
{
    private readonly Texts _texts;
    private Label _hunger = null!, _passive = null!, _notice = null!, _pickup = null!;
    private Control _bars = null!, _passiveCard = null!;
    private TextureRect _passiveSign = null!;
    private LoadingScreen? _down;
    private Overlay _overlay = null!;
    private double _noticeTime, _downTime, _downSeconds;
    private bool _downFree;
    private readonly LowHealthPulse _pulse = new();
    private ColorRect _drain = null!;
    private ShaderMaterial _drainMaterial = null!;

    // badly hurt the colours drain out of the picture
    private const string DrainShader = """
        shader_type canvas_item;
        uniform sampler2D screen : hint_screen_texture, filter_nearest;
        uniform float amount;
        void fragment() {
            vec3 c = texture(screen, SCREEN_UV).rgb;
            COLOR = vec4(mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))), amount), 1.0);
        }
        """;

    /// <summary>A sound of this player's own body, by its key in Synth, and how loud.</summary>
    public event Action<string, double>? Cue;

    /// <summary>No throbbing edge and no flash after a blow; the steady red edge stays.</summary>
    public bool NoFlashes { get; set; }

    private Difficulty _chosen = Difficulty.Standaard;

    /// <summary>More than one player is in the world.</summary>
    public bool InSession { get; set; }

    public event Action<Difficulty>? DifficultyChosen;

    public CombatHud() : this(Texts.Load()) { }

    public CombatHud(Texts texts)
    {
        _texts = texts;
        Layer = 2;
    }

    private string T(string key) => _texts[new TextKey(key)];

    /// <summary>The combat choices, for the settings page of the menu; a new control each time.</summary>
    public Control Settings()
    {
        var rows = new VBoxContainer();
        rows.AddChild(new Label { Text = T("combatui.settings.difficulty") });
        var difficulty = new OptionButton();
        foreach (var d in Enum.GetValues<Difficulty>()) difficulty.AddItem(T("combatui.difficulty." + d.ToString().ToLowerInvariant()), (int)d);
        difficulty.Selected = difficulty.GetItemIndex((int)_chosen);
        difficulty.ItemSelected += i => { _chosen = (Difficulty)difficulty.GetItemId((int)i); DifficultyChosen?.Invoke(_chosen); };
        rows.AddChild(difficulty);
        return rows;
    }

    public override void _Ready()
    {
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        _drainMaterial = new ShaderMaterial { Shader = new Shader { Code = DrainShader } };
        _drain = new ColorRect { MouseFilter = Control.MouseFilterEnum.Ignore, Material = _drainMaterial, Visible = false };
        _drain.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        root.AddChild(_drain);
        _overlay = new Overlay { MouseFilter = Control.MouseFilterEnum.Ignore };
        _overlay.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        root.AddChild(_overlay);
        var safe = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.AddChild(safe);
        SafeArea.Keep(safe, Inset.Edge);

        var beside = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.AddChild(beside);
        SafeArea.Keep(beside, Inset.Hud);
        var box = new VBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        beside.AddChild(_bars = box);
        // only hunger and, with others, passive mode: right of the minimap, above the health blocks of the HUD
        box.SetAnchorsPreset(Control.LayoutPreset.BottomLeft);
        (box.OffsetLeft, box.OffsetRight, box.OffsetTop, box.OffsetBottom) = (HudView.BlocksLeft, HudView.BlocksLeft + 260, -180, -180);
        box.GrowVertical = Control.GrowDirection.Begin;
        _hunger = Outlined(box, 20);
        // passive mode is a state: a paper chip with its sign, stacked with your health beside the minimap
        var state = UiTheme.Row(9);
        state.AddChild(_passiveSign = UiKit.Picture("shield", 30, UiTheme.Ink));
        state.AddChild(_passive = UiTheme.Label("", UiTheme.HelpSize, true));
        _passiveCard = HudStyle.Plate(state, 14, 6);
        _passiveCard.Theme = UiTheme.Theme;
        _passiveCard.SizeFlagsHorizontal = Control.SizeFlags.ShrinkBegin;
        if (!UiZones.Adopt(_passiveCard, UiZone.Beside, () => _bars.Visible && _passive.Text.Length > 0)) box.AddChild(_passiveCard);

        _notice = Outlined(safe, 26);
        _notice.HorizontalAlignment = HorizontalAlignment.Center;
        _notice.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        Place(safe, _notice, 0.25f, 0.14f, 0.75f, 0.3f);
        _pickup = Outlined(safe, 26);
        _pickup.HorizontalAlignment = HorizontalAlignment.Center;
        Place(safe, _pickup, 0.25f, 0.82f, 0.75f, 0.86f);
        UiZones.Adopt(_notice, UiZone.Top, UiTheme.ButtonSize);
        UiZones.Adopt(_pickup, UiZone.Bottom);
    }

    private static void Place(Control root, Control control, float left, float top, float right, float bottom)
    {
        if (control.GetParent() is null) root.AddChild(control);
        (control.AnchorLeft, control.AnchorTop, control.AnchorRight, control.AnchorBottom) = (left, top, right, bottom);
    }

    private static Label Outlined(Control parent, int size)
    {
        var label = new Label();
        UiTheme.SetSize(label, size);
        label.ThemeTypeVariation = "WorldLabel";
        parent.AddChild(label);
        return label;
    }

    public void Show(in FighterView view, bool crosshair, bool scoped, bool visible, double delta)
    {
        _bars.Visible = visible;
        _hunger.Text = view.Hunger switch
        {
            HungerLevel.Full => T("combat.hunger.full"),
            HungerLevel.Peckish => T("combat.hunger.peckish"),
            HungerLevel.Starving => T("combat.hunger.starving"),
            _ => "",
        };
        // passive mode says something only when there are others to fight
        _passive.Text = InSession ? T(view.Passive ? "combatui.passive" : "combatui.pvp") : "";
        _passiveSign.Texture = UiKit.Picture(view.Passive ? "shield" : "sword", 30, UiTheme.Ink).Texture;
        _passiveCard.Visible = visible && _passive.Text.Length > 0;
        _overlay.Crosshair = visible && crosshair;
        _overlay.Scoped = visible && scoped;
        // nothing throbs or thumps over a film, a menu or the hospital screen
        var (heart, breath) = _pulse.Step(visible ? view.Health : LowHealthPulse.Threshold, delta);
        _drain.Visible = visible && _pulse.Level > 0;
        if (_drain.Visible) _drainMaterial.SetShaderParameter("amount", (float)(0.55 * _pulse.Level));
        if (heart) Cue?.Invoke("synth_heartbeat", 0.6 + 0.4 * _pulse.Level);
        if (breath) Cue?.Invoke("synth_breath", 0.6 + 0.4 * _pulse.Level);
        _overlay.NoFlashes = NoFlashes;
        _overlay.Throb = NoFlashes ? 0 : _pulse.Throb * _pulse.Level;
        _overlay.Step(view.Health, delta);
        if (_noticeTime > 0 && (_noticeTime -= delta) <= 0) _notice.Text = "";
        if (_downTime > 0 && (_downTime -= delta) <= 0) _down?.Leave();
    }

    public void Notice(string text) => (_notice.Text, _noticeTime) = (text, 3.5);

    public void Pickup(string? text) => _pickup.Text = text ?? "";

    public void HitMark(bool kill = false) => _overlay.HitMark(kill);

    /// <summary>Knocked out: the way to the hospital fills while the patching up takes.</summary>
    public void Down(double seconds, bool free)
    {
        (_downSeconds, _downFree) = (seconds, free);
        Hospital(0, 0);
        // a safety net: normally the revive takes the screen away
        _downTime = seconds + 2;
    }

    private void Hospital(long bill, float from)
    {
        _down?.QueueFree();
        var screen = new LoadingScreen(_texts, () => GetTree().Quit())
        {
            // the world loading behind it fills the rest
            Trip = new(LoadKind.Hospital, Cost: bill, Free: _downFree), Runs = _downSeconds, Upto = 0.7f, From = from,
        };
        screen.TreeExited += () => { if (_down == screen) _down = null; };
        AddChild(_down = screen);
    }

    // the bill comes with the revive: the same screen again, with the amount on it
    public void Bill(long amount) => Hospital(amount, 0.7f);

    public bool HospitalVisible => _down is not null;

    public void Revived()
    {
        if (_down is not null) _downTime = 0.3;
    }

    /// <summary>The choices as they were loaded, so the settings page shows them.</summary>
    public void Chosen(CombatOptions options) => _chosen = options.Difficulty;

    /// <summary>Everything that is drawn: red edge after a blow or at low health, crosshair, hit marker, scope.</summary>
    private partial class Overlay : Control
    {
        private const double HitSeconds = 0.22;
        private double _low, _flash, _health = -1, _mark;
        public bool Crosshair, Scoped, NoFlashes;
        public double Throb;

        private bool _kill;

        // a kill is marked longer and in red, so it reads apart from a hit
        public void HitMark(bool kill)
        {
            _kill = kill || _kill && _mark > 0;
            _mark = _kill ? HitSeconds * 2 : HitSeconds;
        }

        public void Step(double health, double delta)
        {
            if (_health >= 0 && _health - health > 8) _flash = Math.Max(_flash, Math.Min(1, (_health - health) / 40));
            _health = health;
            _low = health >= 25 ? 0 : Math.Min(1, 1 - health / 25);
            _flash = NoFlashes || UiTheme.ReducedMotion ? 0 : Math.Max(0, _flash - delta * 2.2);
            _mark = Math.Max(0, _mark - delta);
            QueueRedraw();
        }

        public override void _Draw()
        {
            var size = Size;
            var middle = size / 2;
            var red = (float)Math.Max(_low > 0 ? 0.35 + 0.4 * _low + 0.25 * Throb : 0, _flash * 0.6);
            if (red > 0.01f) Edge(size, new Color(0.45f, 0, 0, red), size.Y * 0.18f);
            if (Scoped)
            {
                var radius = Math.Min(size.X, size.Y) * 0.42f;
                var reach = size.Length();
                DrawArc(middle, (radius + reach) / 2, 0, Mathf.Tau, 96, Colors.Black, reach - radius);
                DrawLine(middle - new Vector2(radius, 0), middle + new Vector2(radius, 0), Colors.Black, 2);
                DrawLine(middle - new Vector2(0, radius), middle + new Vector2(0, radius), Colors.Black, 2);
            }
            else if (Crosshair)
            {
                foreach (var dir in (ReadOnlySpan<Vector2>)[Vector2.Right, Vector2.Left, Vector2.Up, Vector2.Down])
                {
                    DrawLine(middle + dir * 5, middle + dir * 14, Colors.Black, 4);
                    DrawLine(middle + dir * 6, middle + dir * 13, Colors.White, 2);
                }
            }
            if (_mark <= 0) return;
            var color = (_kill ? new Color(1, 0.3f, 0.22f) : Colors.White) with { A = (float)Math.Min(1, _mark / (HitSeconds - 0.07)) };
            foreach (var dir in (ReadOnlySpan<Vector2>)[new(1, 1), new(-1, 1), new(1, -1), new(-1, -1)])
                DrawLine(middle + dir * 8, middle + dir * (_kill ? 21 : 17), color, _kill ? 4 : 3);
        }

        private void Edge(Vector2 size, Color color, float width)
        {
            var clear = color with { A = 0 };
            Vector2[] outer = [new(0, 0), new(size.X, 0), size, new(0, size.Y)];
            Vector2[] inner = [new(width, width), new(size.X - width, width), size - new Vector2(width, width), new(width, size.Y - width)];
            for (var i = 0; i < 4; i++)
            {
                var j = (i + 1) % 4;
                DrawPolygon([outer[i], outer[j], inner[j], inner[i]], [color, color, clear, clear]);
            }
        }
    }
}
