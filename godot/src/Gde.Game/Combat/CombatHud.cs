using Gde.Combat;
using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Combat;

/// <summary>Health, armour and hunger, the weapon, crosshair and scope, the red edge, the hospital screen and the combat settings.</summary>
public partial class CombatHud : CanvasLayer
{
    private readonly Texts _texts;
    private ProgressBar _health = null!, _armor = null!;
    private Label _weapon = null!, _hunger = null!, _passive = null!, _notice = null!, _pickup = null!, _downTitle = null!, _downLine = null!, _bill = null!;
    private Control _down = null!, _bars = null!;
    private Overlay _overlay = null!;
    private double _noticeTime, _downTime;

    private bool _goreOn = true;
    private Difficulty _chosen = Difficulty.Standaard;

    /// <summary>More than one player is in the world.</summary>
    public bool InSession { get; set; }

    public event Action<bool>? GoreChosen;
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
        var gore = new CheckBox { Text = T("combatui.settings.gore"), ButtonPressed = _goreOn };
        gore.Toggled += on => { _goreOn = on; GoreChosen?.Invoke(on); };
        rows.AddChild(gore);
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
        var theme = new Theme { DefaultFont = GD.Load<FontFile>("res://fonts/AtkinsonHyperlegible-Bold.ttf"), DefaultFontSize = 22 };
        var root = new Control { Theme = theme, MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        _overlay = new Overlay { MouseFilter = Control.MouseFilterEnum.Ignore };
        _overlay.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        root.AddChild(_overlay);

        var box = new VBoxContainer { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.AddChild(_bars = box);
        // right of the minimap, above the help line
        box.SetAnchorsPreset(Control.LayoutPreset.BottomLeft);
        (box.OffsetLeft, box.OffsetRight, box.OffsetTop, box.OffsetBottom) = (300, 560, -90, -90);
        box.GrowVertical = Control.GrowDirection.Begin;
        _weapon = Outlined(box, 26);
        _health = Bar(box, "combatui.health", new Color("c8322b"));
        _armor = Bar(box, "combatui.armor", new Color("3e7cc4"));
        _hunger = Outlined(box, 20);
        _passive = Outlined(box, 20);

        _notice = Outlined(root, 26);
        _notice.HorizontalAlignment = HorizontalAlignment.Center;
        _notice.AutowrapMode = TextServer.AutowrapMode.WordSmart;
        Place(root, _notice, 0.25f, 0.14f, 0.75f, 0.3f);
        _pickup = Outlined(root, 26);
        _pickup.HorizontalAlignment = HorizontalAlignment.Center;
        Place(root, _pickup, 0.25f, 0.82f, 0.75f, 0.86f);
        UiZones.Adopt(_notice, UiZone.Top, UiTheme.ButtonSize);
        UiZones.Adopt(_pickup, UiZone.Bottom);

        var down = new ColorRect { Color = new Color(0.02f, 0.03f, 0.05f, 0.94f), Visible = false };
        down.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        var center = new CenterContainer();
        center.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        var lines = new VBoxContainer();
        lines.AddThemeConstantOverride("separation", 16);
        _downTitle = Centered(lines, 72);
        _downLine = Centered(lines, 28);
        _bill = Centered(lines, 28);
        center.AddChild(lines);
        down.AddChild(center);
        root.AddChild(_down = down);

    }

    private static void Place(Control root, Control control, float left, float top, float right, float bottom)
    {
        if (control.GetParent() is null) root.AddChild(control);
        (control.AnchorLeft, control.AnchorTop, control.AnchorRight, control.AnchorBottom) = (left, top, right, bottom);
    }

    private static Label Outlined(Control parent, int size)
    {
        var label = new Label();
        label.AddThemeFontSizeOverride("font_size", size);
        label.AddThemeConstantOverride("outline_size", 6);
        label.AddThemeColorOverride("font_outline_color", Colors.Black);
        parent.AddChild(label);
        return label;
    }

    private static Label Centered(Control parent, int size)
    {
        var label = Outlined(parent, size);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        return label;
    }

    private ProgressBar Bar(Container box, string key, Color color)
    {
        var bar = new ProgressBar { ShowPercentage = false, CustomMinimumSize = new Vector2(260, 22), MaxValue = 100 };
        bar.AddThemeStyleboxOverride("fill", new StyleBoxFlat { BgColor = color });
        bar.AddThemeStyleboxOverride("background", new StyleBoxFlat { BgColor = new Color(0, 0, 0, 0.55f) });
        var name = Outlined(bar, 16);
        name.Text = T(key);
        name.Position = new Vector2(8, -1);
        box.AddChild(bar);
        return bar;
    }

    public void Show(in FighterView view, double maxHealth, double maxArmor, WeaponDef weapon, bool crosshair, bool scoped, bool visible, double delta)
    {
        _bars.Visible = visible;
        _health.Value = 100 * view.Health / maxHealth;
        _armor.Value = 100 * view.Armor / maxArmor;
        _armor.Visible = view.Armor > 0.5;
        _weapon.Text = weapon.Kind == WeaponKind.Melee ? _texts[weapon.Name] : $"{_texts[weapon.Name]}  {view.Rounds}";
        _hunger.Text = view.Hunger switch
        {
            HungerLevel.Full => T("combat.hunger.full"),
            HungerLevel.Peckish => T("combat.hunger.peckish"),
            HungerLevel.Starving => T("combat.hunger.starving"),
            _ => "",
        };
        // passive mode says something only when there are others to fight
        _passive.Text = InSession ? T(view.Passive ? "combatui.passive" : "combatui.pvp") : "";
        _overlay.Crosshair = visible && crosshair;
        _overlay.Scoped = visible && scoped;
        _overlay.Step(view.Health, delta);
        if (_noticeTime > 0 && (_noticeTime -= delta) <= 0) _notice.Text = "";
        if (_downTime > 0 && (_downTime -= delta) <= 0) _down.Visible = false;
    }

    public void Notice(string text) => (_notice.Text, _noticeTime) = (text, 3.5);

    public void Pickup(string? text) => _pickup.Text = text ?? "";

    public void HitMark() => _overlay.HitMark();

    public void Down(double seconds, bool free)
    {
        _downTitle.Text = T("combatui.down.title");
        _downLine.Text = T("combatui.down.hospital");
        _bill.Text = free ? T("combatui.down.free") : "";
        _down.Visible = true;
        // a safety net: normally the revive takes the screen away
        _downTime = seconds + 2;
    }

    public void Bill(long amount) => _bill.Text = string.Format(T("combatui.down.bill"), amount);

    public bool HospitalVisible => _down.Visible;

    public void Revived()
    {
        if (_down.Visible) _downTime = 1.2;
    }

    /// <summary>The choices as they were loaded, so the settings page shows them.</summary>
    public void Chosen(CombatOptions options) => (_goreOn, _chosen) = (options.ShowGore, options.Difficulty);

    /// <summary>Everything that is drawn: red edge after a blow or at low health, crosshair, hit marker, scope.</summary>
    private partial class Overlay : Control
    {
        private const double HitSeconds = 0.22;
        private double _low, _flash, _health = -1, _mark;
        public bool Crosshair, Scoped;

        public void HitMark() => _mark = HitSeconds;

        public void Step(double health, double delta)
        {
            if (_health >= 0 && _health - health > 8) _flash = Math.Max(_flash, Math.Min(1, (_health - health) / 40));
            _health = health;
            _low = health >= 25 ? 0 : Math.Min(1, 1 - health / 25);
            _flash = Math.Max(0, _flash - delta * 2.2);
            _mark = Math.Max(0, _mark - delta);
            QueueRedraw();
        }

        public override void _Draw()
        {
            var size = Size;
            var middle = size / 2;
            var red = (float)Math.Max(_low > 0 ? 0.35 + 0.4 * _low : 0, _flash * 0.6);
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
            var color = new Color(1, 1, 1, (float)Math.Min(1, _mark / (HitSeconds - 0.07)));
            foreach (var dir in (ReadOnlySpan<Vector2>)[new(1, 1), new(-1, 1), new(1, -1), new(-1, -1)])
                DrawLine(middle + dir * 8, middle + dir * 17, color, 3);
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
