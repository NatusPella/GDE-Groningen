using Gde.Core;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>
/// Calls of the others on screen: a short line, and a beacon in the world for a ping. Three keys (7, 8 and 9 unless rebound) call "come
/// here", "help" and "look there"; 0 shares the own goal, which each other player takes (J) or leaves (N).
/// </summary>
public partial class SocialPanel : CanvasLayer
{
    private const double LineSeconds = 4, BeaconSeconds = 8, LookAhead = 25, ProposalSeconds = 20;
    private static readonly Color[] Colours = [new("2f8f4e"), new("d8231f"), new("1c5fd6"), new("d08a00")];

    private readonly LanGame _lan;
    private readonly Texts _texts;
    private readonly List<(Label Label, double Left)> _lines = [];
    private readonly List<(MeshInstance3D Node, WorldPos At, double Left, string Label)> _beacons = [];
    private readonly Node3D _world = new() { Name = "Pings" };
    private VBoxContainer _column = null!;
    private WorldPos? _proposal;
    private double _proposalLeft;

    /// <summary>The own goal on the map; null when there is none.</summary>
    public Func<WorldPos?>? MyGoal { get; set; }

    /// <summary>A shared goal of somebody else was taken over.</summary>
    public event Action<WorldPos>? Follow;

    /// <summary>A vote is being asked: J and N are for that.</summary>
    public Func<bool>? Asking { get; set; }

    public SocialPanel(LanGame lan, Texts texts) => (_lan, _texts) = (lan, texts);

    public override void _Ready()
    {
        Layer = 6;
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        _column = UiTheme.Column(4);
        (_column.AnchorLeft, _column.AnchorRight, _column.AnchorTop, _column.AnchorBottom) = (0.5f, 0.5f, 0.24f, 0.24f);
        _column.GrowHorizontal = Control.GrowDirection.Both;
        root.AddChild(_column);
        AddChild(_world);
        _lan.Happened += Observe;
    }

    public override void _ExitTree() => _lan.Happened -= Observe;

    private string T(string key) => _texts[new TextKey(key)];

    private string NameOf(PlayerId player) => _lan.NameOf(player) is { Length: > 0 } name ? name : T("multiplayer.anonymous");

    private void Observe(IEvent happened)
    {
        switch (happened)
        {
            case PhraseSaid said when _lan.Inbox.Hears(said.Player, _lan.NameOf(said.Player)):
                var format = said.Phrase >= Phrases.FirstEmote ? "multiplayer.emote.line" : "multiplayer.phrase.line";
                Say(string.Format(T(format), NameOf(said.Player), T("multiplayer.phrase." + said.Phrase)));
                break;
            case CrewJoined crew when crew.Player == _lan.Me:
                Say(crew.Owner == _lan.Me ? T("multiplayer.crew.started." + crew.Kind)
                    : string.Format(T("multiplayer.crew.joined." + crew.Kind), NameOf(crew.Owner), T($"multiplayer.crew.role.{crew.Kind}.{crew.Role}")));
                break;
            case CrewLeft gone when gone.Player == _lan.Me:
                Say(T("multiplayer.crew.ended"));
                break;
            case CrewBonus bonus when bonus.Player == _lan.Me:
                Say(string.Format(T("multiplayer.crew.bonus." + bonus.Kind), bonus.Amount));
                break;
            case Pinged ping when _lan.Inbox.Sees(ping.Player, _lan.NameOf(ping.Player)):
                if (ping.Kind == PingKind.Goal)
                {
                    if (ping.Player == _lan.Me) Say(T("multiplayer.goal.sent"));
                    else
                    {
                        (_proposal, _proposalLeft) = (ping.Where, ProposalSeconds);
                        Say(string.Format(T("multiplayer.goal.offer"), NameOf(ping.Player)));
                    }
                }
                else Say(string.Format(T("multiplayer.phrase.line"), NameOf(ping.Player), T("multiplayer.ping." + (int)ping.Kind)));
                Beacon(ping);
                break;
            case Gde.Story.GroupAnswered answer when answer.Player == _lan.Me:
                Say(string.Format(T(answer.Accepted ? "multiplayer.groups.yes" : "multiplayer.groups.no"), NameOf(answer.By)));
                break;
            case HomeInvited home when home.Player == _lan.Me && _lan.Inbox.Sees(home.From, _lan.NameOf(home.From)):
                Say(string.Format(T("multiplayer.home.invited"), NameOf(home.From)));
                break;
            case MoneyGiven gift when gift.To == _lan.Me:
                Say(string.Format(T("multiplayer.gift.from"), NameOf(gift.Player), gift.Amount));
                break;
        }
    }

    private void Say(string text)
    {
        if (_lines.Count >= 4) Remove(0);
        var label = UiTheme.Label(text, UiTheme.ButtonSize, true);
        label.HorizontalAlignment = HorizontalAlignment.Center;
        _column.AddChild(label);
        _lines.Add((label, LineSeconds));
    }

    private void Remove(int line)
    {
        _lines[line].Label.QueueFree();
        _lines.RemoveAt(line);
    }

    private void Beacon(Pinged ping)
    {
        var material = new StandardMaterial3D
        {
            ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded, Transparency = BaseMaterial3D.TransparencyEnum.Alpha,
            AlbedoColor = new Color(Colours[(int)ping.Kind], 0.55f),
        };
        var node = new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.35f, BottomRadius = 0.35f, Height = 30 }, MaterialOverride = material, Visible = false };
        _world.AddChild(node);
        _beacons.Add((node, ping.Where, BeaconSeconds, T("multiplayer.ping." + (int)ping.Kind)));
    }

    /// <summary>The pings that are up, for the map and the minimap.</summary>
    public void CopyMarkers(List<(WorldPos Where, string Label)> into)
    {
        foreach (var (_, at, _, label) in _beacons) into.Add((at, label));
    }

    /// <summary>Call every frame with the origin the world is drawn around.</summary>
    public void Show(double originX, double originY, Func<double, double, double> ground)
    {
        foreach (var (node, at, _, _) in _beacons)
        {
            node.Position = new Vector3((float)(at.X - originX), (float)ground(at.X, at.Y) + 15, (float)(at.Y - originY));
            node.Visible = true;
        }
    }

    public override void _Process(double delta)
    {
        if (_proposal is not null && ((_proposalLeft -= delta) <= 0 || !_lan.Online)) _proposal = null;
        for (var i = _lines.Count - 1; i >= 0; i--)
        {
            var (label, left) = _lines[i];
            if (left <= delta) Remove(i);
            else _lines[i] = (label, left - delta);
        }
        for (var i = _beacons.Count - 1; i >= 0; i--)
        {
            var (node, at, left, label) = _beacons[i];
            if (left > delta && _lan.Online)
            {
                _beacons[i] = (node, at, left - delta, label);
                continue;
            }
            node.QueueFree();
            _beacons.RemoveAt(i);
        }
    }

    public override void _UnhandledInput(InputEvent happened)
    {
        if (!_lan.Online || happened is InputEventKey { Echo: true }) return;
        var input = GameInput.Shared;
        if (_proposal is { } goal && Asking?.Invoke() != true)
        {
            var yes = input.Pressed(happened, "activity_yes");
            if (yes || input.Pressed(happened, "activity_no"))
            {
                _proposal = null;
                if (yes) Follow?.Invoke(goal);
                GetViewport().SetInputAsHandled();
                return;
            }
        }
        if (input.Pressed(happened, "share_goal") && _lan.Session.Simulation.Find(_lan.Me) is not null)
        {
            if (MyGoal?.Invoke() is { } mine) _lan.Submit(new PingCommand(_lan.Me, PingKind.Goal, mine));
            else Say(T("multiplayer.goal.none"));
            return;
        }
        // one key for the fixed greeting (multiplayergelijken.js); the last of the emotes is "Moi"
        // on foot only: in a vehicle the same key changes seats
        if (input.Pressed(happened, "say_moi") && _lan.Session.Simulation.Find(_lan.Me) is not null && _lan.Session.Vehicles.VehicleOf(_lan.Me) is null)
        {
            _lan.Submit(new SayCommand(_lan.Me, Phrases.Count - 1));
            return;
        }
        PingKind? kind = input.Pressed(happened, "ping_here") ? PingKind.Here : input.Pressed(happened, "ping_help") ? PingKind.Help
            : input.Pressed(happened, "ping_look") ? PingKind.Look : null;
        if (kind is not { } wanted || _lan.Session.Simulation.Find(_lan.Me) is null) return;
        // not marked handled: the bells of the carillon use these keys too
        Ping(wanted);
    }

    /// <summary>Calls at the own place, or a little ahead for "look there".</summary>
    public void Ping(PingKind kind)
    {
        var players = new List<Gde.Net.PlayerView>();
        _lan.CopyPlayers(players);
        foreach (var me in players)
        {
            if (me.Id != _lan.Me) continue;
            var at = me.Position;
            if (kind == PingKind.Look) at = new WorldPos(at.X + Math.Cos(me.Heading) * LookAhead, at.Y + Math.Sin(me.Heading) * LookAhead, at.Height);
            _lan.Submit(new PingCommand(_lan.Me, kind, at));
        }
    }
}
