using Gde.Atlas;
using Gde.Core;
using Gde.Game.Audio;
using Gde.Game.Controls;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Multiplayer;

/// <summary>
/// The screen side of <see cref="TogetherSystem"/>: the offers of others (J or N), the shared station and the
/// overview when the session is over. Add one next to the LanGame; it listens by itself.
/// </summary>
public partial class TogetherPanel : CanvasLayer
{
    private const double OfferSeconds = 20, LineSeconds = 5, OverviewSeconds = 15;

    private sealed class Offer
    {
        public required string Text;
        public required Func<ICommand> Yes;
        public ICommand? No;
        public double Left;
    }

    private readonly LanGame _lan;
    private readonly Texts _texts;
    private readonly Func<AudioDirector?> _audio;
    private readonly List<Offer> _offers = [];
    private PanelContainer _card = null!;
    private Label _question = null!, _line = null!;
    private double _lineLeft;
    // "Jullie avond" as it was last seen, for after the session
    private List<string> _overview = [];
    private double _collect;
    // the station as it was last seen, so only a change of this player's own is sent
    private string _channel = "";
    // what the vehicle plays, until this player picks something else
    private bool _riding;

    public TogetherPanel(LanGame lan, Texts texts, Func<AudioDirector?> audio) => (_lan, _texts, _audio) = (lan, texts, audio);

    public override void _Ready()
    {
        Layer = 9;
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        root.SetAnchorsAndOffsetsPreset(Control.LayoutPreset.FullRect);
        AddChild(root);
        _line = UiTheme.Label("", UiTheme.ButtonSize, true);
        _line.HorizontalAlignment = HorizontalAlignment.Center;
        (_line.AnchorLeft, _line.AnchorRight, _line.AnchorTop, _line.AnchorBottom) = (0.5f, 0.5f, 0.16f, 0.16f);
        _line.GrowHorizontal = Control.GrowDirection.Both;
        root.AddChild(_line);
        var row = UiTheme.Row(24);
        _question = UiTheme.Label("", 36, true);
        _question.VerticalAlignment = VerticalAlignment.Center;
        row.AddChild(_question);
        foreach (var (action, key, answer) in new[] { ("activity_yes", "J", "multiplayer.vote.yes"), ("activity_no", "N", "multiplayer.vote.no") })
        {
            row.AddChild(UiTheme.KeyCap(GameInput.Shared is { } own && own.Glyphs.Of(action) is { } glyph ? Glyphs.Word(glyph, T) : key));
            var word = UiTheme.Label(T(answer), UiTheme.TileSize, true);
            word.VerticalAlignment = VerticalAlignment.Center;
            row.AddChild(word);
        }
        _card = UiTheme.Card(row);
        (_card.AnchorLeft, _card.AnchorRight, _card.AnchorTop, _card.AnchorBottom) = (0.5f, 0.5f, 1, 1);
        (_card.OffsetTop, _card.OffsetBottom) = (-320, -320);
        _card.GrowHorizontal = Control.GrowDirection.Both;
        _card.GrowVertical = Control.GrowDirection.Begin;
        _card.Visible = false;
        root.AddChild(_card);
        _lan.Happened += Observe;
    }

    public override void _ExitTree() => _lan.Happened -= Observe;

    private string T(string key) => _texts[new TextKey(key)];

    private string NameOf(PlayerId player) => _lan.NameOf(player) is { Length: > 0 } name ? name : T("multiplayer.anonymous");

    private bool Heard(PlayerId from) => _lan.Inbox.Sees(from, _lan.NameOf(from));

    private void Say(string text, double seconds = LineSeconds)
    {
        _line.Text = text;
        _lineLeft = seconds;
    }

    private void Observe(IEvent happened)
    {
        var me = _lan.Me;
        switch (happened)
        {
            case GoalOffered goal when goal.Player == me && Heard(goal.From):
                _offers.Add(new Offer
                {
                    Text = string.Format(T("together.goal.ask"), NameOf(goal.From)),
                    Yes = () => new SetWaypoint(_lan.Me, goal.X, goal.Y), Left = OfferSeconds,
                });
                break;
            case ClubProposed club when club.Player == me:
                var no = new AnswerClubCommand(me, club.Proposal, false);
                // somebody blocked gets their no without a question
                if (!Heard(club.From))
                {
                    _lan.Submit(no);
                    break;
                }
                var key = club.Kind == ClubProposalKind.Gift ? "together.club.ask_gift" : "together.club.ask_friendly";
                _offers.Add(new Offer
                {
                    Text = string.Format(T(key), NameOf(club.From), club.Amount),
                    Yes = () => new AnswerClubCommand(_lan.Me, club.Proposal, true), No = no, Left = TogetherSystem.ProposalSeconds,
                });
                break;
            case ClubAnswered answer when answer.Player == me:
                Say(string.Format(T(answer.Yes ? "together.club.yes" : "together.club.no"), NameOf(answer.From)));
                break;
            case FriendlyPlayed match when match.Home == me || match.Away == me:
                var home = match.Home == me;
                Say(string.Format(T("together.club.result"), NameOf(home ? match.Away : match.Home), home ? match.For : match.Against,
                    home ? match.Against : match.For));
                break;
            case RadioShared radio when radio.Player == me && Heard(radio.From):
                if (radio.Wish)
                {
                    if (_lan.Inbox.Phrases && ChannelName(radio.Channel) is { } wished) Say(string.Format(T("together.radio.wish"), NameOf(radio.From), wished));
                    break;
                }
                // a station this player does not have (a secret one) keeps their own
                if (_audio() is not { } audio || !audio.SelectChannel(radio.Channel)) break;
                (_channel, _riding) = (audio.Channel, true);
                if (_lan.Inbox.Phrases && ChannelName(radio.Channel) is { } name) Say(string.Format(T("together.radio.set"), NameOf(radio.From), name));
                break;
            case TogetherRefused refused when refused.Player == me:
                Say(T(refused.Why));
                break;
        }
    }

    private string? ChannelName(string id)
    {
        foreach (var (channel, name, _) in _audio()?.Channels ?? [])
            if (channel == id) return _texts[name];
        return null;
    }

    public override void _Process(double delta)
    {
        if (_lan.Role is LanRole.Hosting or LanRole.Guest)
        {
            if ((_collect -= delta) <= 0)
            {
                _collect = 1;
                _overview = _lan.Session.Evening.Lines(T, Title);
            }
        }
        else if (_lan.Role == LanRole.Offline)
        {
            _offers.Clear();
            (_riding, _channel) = (false, "");
            if (_overview.Count > 0) Say(string.Join('\n', _overview), OverviewSeconds);
            _overview = [];
        }
        ShareRadio();
        for (var i = _offers.Count - 1; i >= 0; i--)
            if ((_offers[i].Left -= delta) <= 0) _offers.RemoveAt(i);
        _card.Visible = _offers.Count > 0;
        if (_offers.Count > 0 && _question.Text != _offers[0].Text) _question.Text = _offers[0].Text;
        if (_lineLeft > 0 && (_lineLeft -= delta) <= 0) _line.Text = "";
    }

    private string Title(string entry) => entry switch
    {
        "job" => T("town.evening.job"),
        "step" => T("town.evening.step"),
        "friendly" => T("together.evening.friendly"),
        _ => _lan.Session.Activities.Data.Find(entry["activity:".Length..]) is { } found ? _texts[found.Title] : entry["activity:".Length..],
    };

    private void ShareRadio()
    {
        if (_audio() is not { } audio) return;
        if (!_lan.Online || !_lan.InVehicle(_lan.Me))
        {
            (_channel, _riding) = ("", false);
            return;
        }
        if (audio.Channel == _channel) return;
        // getting in is no pick; the driver's own station is, so the others hear the same
        var picked = _channel.Length > 0;
        _channel = audio.Channel;
        var passenger = _lan.Guest?.TryGetMyVehicle(out var mine) == true ? mine.Seat != 0
            : _lan.Session.Vehicles.VehicleOf(_lan.Me) is { } car && car.Driver != _lan.Me;
        if (passenger && !picked) return;
        if (passenger && _riding) _riding = false;
        _lan.Submit(new TuneRadioCommand(_lan.Me, _channel));
    }

    public override void _Input(InputEvent happened)
    {
        if (_offers.Count == 0 || GameInput.Shared is not { } input || GetViewport().GuiGetFocusOwner() is LineEdit) return;
        var yes = input.Pressed(happened, "activity_yes");
        if (!yes && !input.Pressed(happened, "activity_no")) return;
        Answer(yes);
        GetViewport().SetInputAsHandled();
    }

    /// <summary>Answers the offer on screen; also for touch buttons.</summary>
    public void Answer(bool yes)
    {
        if (_offers.Count == 0) return;
        var offer = _offers[0];
        _offers.RemoveAt(0);
        if (yes) _lan.Submit(offer.Yes());
        else if (offer.No is { } no) _lan.Submit(no);
    }
}
