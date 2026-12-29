using Gde.Combat;
using Gde.Core;
using Gde.Game.Activities;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;
using Texts = Gde.Game.Ui.Texts;

namespace Gde.Game.Combat;

/// <summary>
/// The PvP arena on screen: the three zones on the field, the scoreboard and the J/N question. It only reads the
/// round, which a guest gets with the shared save, so host and guest see the same.
/// </summary>
public sealed partial class ArenaView : Node3D
{
    private const double Sight = 120, ToastSeconds = 4;
    private static readonly Color[] Teams = [new("c068ff"), new("ff9a3c")];
    private static readonly Color Unowned = new("f0ede4");

    private readonly ArenaSystem _arena;
    private readonly Gde.Core.Simulation _simulation;
    private readonly Texts _texts;
    private readonly Func<PlayerId> _me;
    private readonly GameInput _input;
    private readonly Action<ICommand> _send;
    private readonly ActivityPanel _panel = new() { Layer = 2 };
    private readonly CardModel _card = new();
    private readonly StandardMaterial3D[] _zones = new StandardMaterial3D[ArenaSystem.ZoneCount];
    private readonly Node3D _field = new() { Visible = false };
    private string _toast = "";
    private double _toastLeft;
    private bool _near;

    public ArenaView(ArenaSystem arena, Gde.Core.Simulation simulation, Texts texts, Func<PlayerId> me, GameInput input, Action<ICommand> send)
    {
        (_arena, _simulation, _texts, _me, _input, _send) = (arena, simulation, texts, me, input, send);
        AddChild(_field);
        AddChild(_panel);
        for (var i = 0; i < ArenaSystem.ZoneCount; i++)
        {
            var (x, y, radius) = ArenaSystem.Zone(i);
            _zones[i] = new StandardMaterial3D
            {
                ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded,
                Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
            };
            _field.AddChild(new MeshInstance3D
            {
                Mesh = new TorusMesh { InnerRadius = (float)radius - 0.35f, OuterRadius = (float)radius, Rings = 40, RingSegments = 4, Material = _zones[i] },
                Position = new Vector3((float)(x - ArenaSystem.Field.X), 0, (float)(y - ArenaSystem.Field.Y)),
            });
        }
    }

    /// <summary>The words at the field, for the prompt in the world.</summary>
    public string Offer { get; private set; } = "";

    /// <summary>E at the field starts a round; J and N answer the question.</summary>
    public bool Press(InputEvent happened, bool onFoot)
    {
        if (_arena.IsAsked(_me()))
        {
            var yes = _input.Pressed(happened, "activity_yes");
            if (!yes && !_input.Pressed(happened, "activity_no")) return false;
            _send(new ArenaAnswerCommand(_me(), yes));
            return true;
        }
        if (!_near || !onFoot || _arena.Round is not null || !_input.Pressed(happened, "foot_interact")) return false;
        _send(new ArenaStartCommand(_me()));
        return true;
    }

    public void Handle(IEvent happened)
    {
        if (happened is not ArenaNotice notice || notice.Player != _me()) return;
        var args = notice.Args.Select(a => a.StartsWith("arena.", StringComparison.Ordinal) ? T(a) : a).ToArray<object>();
        (_toast, _toastLeft) = (string.Format(T(notice.Text.Id), args), ToastSeconds);
    }

    public void UpdateFrame(double delta, double originX, double originY, double focusX, double focusY, Func<double, double, double> ground, bool online)
    {
        _toastLeft -= delta;
        var away = new Vector2((float)(focusX - ArenaSystem.Field.X), (float)(focusY - ArenaSystem.Field.Y)).Length();
        _near = online && away <= ArenaSystem.Near;
        var round = _arena.Round;
        _field.Visible = online && away < Sight;
        if (_field.Visible)
        {
            _field.Position = new Vector3((float)(ArenaSystem.Field.X - originX), (float)ground(ArenaSystem.Field.X, ArenaSystem.Field.Y) + 0.15f,
                (float)(ArenaSystem.Field.Y - originY));
            for (var i = 0; i < ArenaSystem.ZoneCount; i++)
                _zones[i].AlbedoColor = (round is { } r && r.Zones[i] >= 0 ? Teams[r.Zones[i]] : Unowned) with { A = 0.75f };
        }
        var mine = round?.Members.FirstOrDefault(m => m.Player == _me().Value);
        var prompt = _arena.IsAsked(_me()) ? string.Format(T("arena.invite"), (int)Math.Ceiling(round!.Left))
            : _near && round is null ? T("arena.prompt") : "";
        Offer = !_arena.IsAsked(_me()) && prompt.Length > 0 ? prompt : "";
        // the invitation is a question and stays on the screen
        if (Offer.Length > 0 && Gde.Game.Interaction.PromptStyle.InWorld) prompt = "";
        _card.Title = _card.Clock = "";
        _card.Rows.Clear();
        // the board is for who plays, and for who stands by
        if (round is { Phase: ArenaPhase.Playing or ArenaPhase.Over } && (mine is not null || away <= ArenaSystem.Radius))
        {
            _card.Title = T("arena.title");
            if (round.Phase == ArenaPhase.Playing) _card.Clock = CardModel.Time(round.Left);
            _card.Rows.Add(new CardRow(string.Format(T("arena.score"), round.Score[0], round.Score[1])));
            if (mine is not null) _card.Rows.Add(new CardRow(string.Format(T("arena.you"), T("arena.team." + mine.Team), mine.Points)));
            foreach (var m in round.Members.OrderByDescending(m => m.Points))
                _card.Rows.Add(new CardRow($"{_simulation.Find(new PlayerId(m.Player))?.Name} {(m.Team == 0 ? "▲" : "■")} {m.Points}"));
        }
        _panel.Show(prompt, _card, _toastLeft > 0 ? _toast : "");
        _panel.Visible = prompt.Length > 0 || !_card.Empty || _toastLeft > 0;
    }

    private string T(string key) => _texts[new TextKey(key)];
}
