using Gde.Core;
using Gde.Economy;
using Gde.Game.Feedback;
using Gde.Game.Menu;
using Gde.Game.Ui;
using Gde.Game.VehicleModels;
using Gde.Wardrobe;
using Godot;

namespace Gde.Game;

/// <summary>
/// The small things that came over later: streken on this screen, first times, the career card, the help page and the
/// summer programme.
/// </summary>
public partial class Main
{
    private CareerCardPages _careerCard = null!;
    private Business.ContestPages? _contests;
    private HelpPages _helpPages = null!;
    private PlaylistPages _playlistPages = null!;
    private CheatPages _cheatPages = null!;
    private OverviewPages _overview = null!;
    private readonly Queue<string> _careerCards = new();
    private readonly Queue<CareerLevelUp> _rankMoments = new();
    private DiscoLights? _disco;
    private readonly Queue<string> _rankTalk = new();
    private double _rankTalkWait;
    private Business.ServiceCardPages _serviceCard = null!;
    private CanvasLayer? _mirror;
    private bool _slowed;

    private void SetupKlein(Hud hud)
    {
        var me = Me;
        var session = _session;
        _helpPages = new HelpScreenPages(Translate)
        {
            Me = me,
            Unlocks = () => [.. session.Gate.Table(Me).Select(r => (T("unlock.name." + r.World), r.Open ? null : T("unlock." + r.World)))],
        };
        _cheatPages = new CheatPages(session.Cheating, session.Economy.Catalog, session.Economy.Garage, Translate) { Me = me };
        _playlistPages = new PlaylistPages(session.Playlists, session.Progress.IsUnlocked,
            id => session.ProgressCatalog.Find(id) is { } a ? T(a.Title) : null, Translate) { Me = me };
        _overview = new OverviewPages(session, Translate) { Me = me };
        hud.AddMenu("overview.title", () => Open(_overview));
        hud.AddMenu("help.title", () => Open(_helpPages));
        _serviceCard = new Business.ServiceCardPages(session.Economy.Career, Translate) { Me = me };
        _rankTalk.Clear();
        hud.AddMenu("vervoer.open", () => Open(_serviceCard));
        var contests = _contests = new Business.ContestPages(Translate) { Me = me };
        hud.AddMenu("contest.open", () => Open(contests));
        hud.AddMenu("playlist.title", () => Open(_playlistPages));
        _careerCard = new CareerCardPages(session.Economy.Catalog, session.Economy.Choices, Translate, () => _sheet?.Close()) { Me = me };
        _careerCards.Clear();
        _rankMoments.Clear();
        SetupTown(hud);
        _dialogue.Restyle = text => session.Cheating.IsOn(me, Cheats.Dialect) ? CheatList.Grunnify(text) : text;
    }

    private City.SecretRoom? _secretRoom;
    private string? _museumRoom;

    private void KleinEvent(IEvent happened)
    {
        TownEvent(happened);
        if (happened is Gde.Activities.ItemDiscovered { Set: "geheimen", Item: "kamer" } found && found.Player == Me)
        {
            if (_secretRoom is null) AddChild(_secretRoom = new City.SecretRoom());
            _secretRoom.Show(T(new TextKey("klein.kamer.plaque")));
            _hud?.SayText(T(new TextKey("klein.kamer.found")));
        }
        switch (happened)
        {
            case CheatChanged changed when Guest:
                _session.Cheating.Mirror(changed);
                break;
            case CareerChoiceOffered offered when offered.Player == Me:
                _careerCards.Enqueue(offered.Choice);
                break;
            case ItemBought e when e.Player == Me: FirstTime(FirstTimes.Purchase); break;
            case Gde.Business.ContestStanding c when c.Player == Me:
                var standing = string.Format(T(new TextKey(c.League ? "contest.standing.league" : "contest.standing.harvest")),
                    c.Place == 0 ? "-" : c.Place.ToString(Gde.Core.DutchCulture.Culture), c.Score,
                    _session.Simulation.Find(new PlayerId(c.Leader))?.Name ?? "-", c.Best, (c.SecondsLeft + 59) / 60);
                if (_contests is not null) _contests.Standing = standing;
                _hud?.SayText(standing);
                break;
            case Gde.Business.ContestStarted c: _hud?.SayText(T(new TextKey(c.League ? "contest.started.league" : "contest.started.harvest"))); break;
            case Gde.Business.ContestRefused c when c.Player == Me: _hud?.SayText(T(c.Reason)); break;
            case Gde.Business.ContestEnded c when c.Player == Me:
                if (_contests is not null) _contests.Standing = null;
                _hud?.SayText(c.Place == 0 ? T(new TextKey("contest.over.none"))
                    : string.Format(T(new TextKey(c.League ? "contest.over.league" : "contest.over.harvest")), c.Place, c.Score));
                break;
            // once, when there is somebody to do things with (game/js/samenplan.js)
            case PlayerJoined when _session.Simulation.Players.Count(p => p.Connected) > 1: FirstTime("samen"); break;
            case Gde.Activities.ActivityFinished e: SharedReward(e); break;
            case Gde.Pedestrians.RegionFound e when e.Player == Me:
                if (_nav is not null) _nav.Overlay.DiscoveredUntil = Time.GetTicksMsec() + 4000;
                FirstTime("kaartsignaal-streek");
                break;
            // on the way the step is told again (game/js/reisview.js)
            case Gde.Transit.JourneyStarted e when e.Player == Me && _session.Story.CurrentStep(Me) is { Lead: { } lead }:
                _hud?.SayText(string.Format(T(new TextKey("klein.travel.brief")), T(new TextKey(lead))));
                break;
            case ClothesBought e when e.Player == Me: FirstTime(FirstTimes.Purchase); break;
            case CareerLevelUp e when e.Player == Me: _rankMoments.Enqueue(e); break;
        }
    }

    private void KleinFrame()
    {
        DrawTown(GetProcessDeltaTime());
        _stance.GravityFactor = _session.Cheating.Active(Me, Cheats.Gravity) ? 0.35 : 1;
        CheatLooks(GetProcessDeltaTime());
        // a new rank is told once it is quiet: no film, no screen, standing still (game/js/rankmomentsrun.js)
        if (_rankMoments.Count > 0 && !(_director?.Playing ?? false) && !(_sheet?.Visible ?? false) && !(_hud?.MenuOpen ?? true) && Math.Abs(_speed) < 2)
        {
            var up = _rankMoments.Dequeue();
            if (Business.ServiceCardPages.Trades.Contains(up.Trade))
                foreach (var line in Business.ServiceCardPages.Talk(up.Trade, up.Level, _session.Story.IsDone(Me, "D2"), Translate))
                    _rankTalk.Enqueue(line);
            _hud.SayText(string.Format(T(new TextKey("klein.rank.moment")), T(up.Title), up.Level));
        }
        // the room of the museum you walk into (game/js/museumplan.js)
        var room = Gde.Story.HeistPlan.Rooms.FirstOrDefault(r => Gde.Story.HeistPlan.Inside(r, FocusX, FocusY)).Id is { } id && !id.StartsWith("deur", StringComparison.Ordinal) ? id : null;
        if (room != _museumRoom && (_museumRoom = room) is not null) _hud?.SayText(T(new TextKey("klein.museum." + (room == "atriumW" ? "atrium" : room == "zuid" ? "noord" : room))));
        // what rings, glows or draws on the map is explained once (game/js/mapsignals.js)
        if ((_hud?.Settings.Lessons ?? false) && !(_director?.Playing ?? false))
        {
            if (!Guest && _session.Police.Status(Me).Stars > 0) FirstTime("kaartsignaal-wanted");
            else if (_session.Map.Waypoint(Me) is not null) FirstTime("kaartsignaal-route");
        }
        // the conversation of a rank, one line after the other
        if (_rankTalk.Count > 0 && (_rankTalkWait -= GetProcessDeltaTime()) <= 0 && !(_director?.Playing ?? false))
        {
            var line = _rankTalk.Dequeue();
            _rankTalkWait = 2.5 + line.Length * 0.05;
            _hud?.SayText(line);
        }
        // the card waits for films, other screens and the menu
        if (_careerCards.Count == 0 || (_director?.Playing ?? false) || (_sheet?.Visible ?? false) || (_hud?.MenuOpen ?? true)) return;
        _careerCard.Choice = _careerCards.Dequeue();
        if (_session.Economy.Choices.Open(Me).Any(c => c.Id == _careerCard.Choice)) Open(_careerCard);
    }

    // what the streken do to the picture and the pace of this screen
    private void CheatLooks(double delta)
    {
        var cheats = _session.Cheating;
        TrafficRigDraw.Look = cheats.TrafficLookFor(Me);
        _people.HeadScale = cheats.Shows(Me, Cheats.BigHeads) ? 2.1f : 1;
        _people.WalkerScale = cheats.Shows(Me, Cheats.SmallPeople) ? 0.5f : 1;
        _explore?.PigeonStreken(cheats.Shows(Me, Cheats.GiantPigeon), cheats.Shows(Me, Cheats.PigeonStorm));
        if (cheats.Shows(Me, Cheats.Disco))
        {
            _disco ??= new DiscoLights(this);
            _disco.Begin(delta, _originX, _originY);
            _fleet.Watch(_disco, Guest ? 1 : (float)(_accumulator / Gde.Core.Simulation.TickSeconds));
            _disco.End();
        }
        else _disco?.Hide();
        var mirrored = cheats.Shows(Me, Cheats.Mirror);
        if (mirrored && _mirror is null) AddChild(_mirror = Mirrored());
        if (_mirror is not null) _mirror.Visible = mirrored;
        // the game that runs the world slows down; a guest follows it
        var pace = Guest ? 1 : cheats.Pace;
        if (pace < 1 || _slowed) Engine.TimeScale = pace;
        _slowed = pace < 1;
    }

    // under the HUD: only the city is mirrored
    private static CanvasLayer Mirrored()
    {
        var layer = new CanvasLayer { Layer = -1 };
        var picture = new ColorRect
        {
            MouseFilter = Control.MouseFilterEnum.Ignore,
            Material = new ShaderMaterial
            {
                Shader = new Shader
                {
                    Code = """
                        shader_type canvas_item;
                        uniform sampler2D screen : hint_screen_texture, filter_linear;
                        void fragment() {
                            COLOR = vec4(texture(screen, vec2(1.0 - SCREEN_UV.x, SCREEN_UV.y)).rgb, 1.0);
                        }
                        """,
                },
            },
        };
        picture.SetAnchorsPreset(Control.LayoutPreset.FullRect);
        layer.AddChild(picture);
        return layer;
    }

    private readonly List<(Gde.Activities.ActivityFinished Done, long Tick)> _finished = [];

    // who got what, when more than one of us finished the same thing (game/js/samenbeloning.js)
    private void SharedReward(Gde.Activities.ActivityFinished done)
    {
        var tick = _session.Simulation.TickCount;
        _finished.RemoveAll(f => tick - f.Tick > 150 || f.Done.Activity != done.Activity || f.Done.Player == done.Player);
        _finished.Add((done, tick));
        if (_finished.Count < 2 || !_finished.Any(f => f.Done.Player == Me)) return;
        var names = _finished.Select(f => string.Format(System.Globalization.CultureInfo.GetCultureInfo("nl-NL"), T(new TextKey("klein.shared.part")),
            _session.Simulation.Players.FirstOrDefault(p => p.Id == f.Done.Player)?.Name ?? "?", f.Done.Reward));
        _hud?.SayText(string.Format(T(new TextKey("klein.shared")), string.Join(" · ", names)));
    }

    private void FirstTime(string id)
    {
        if (_hud is null || !_hud.Settings.Lessons || !FirstTimes.Take(id, _hud.Settings.SeenLessons, out var seen)) return;
        _hud.Change(s => s with { SeenLessons = seen });
        _hud.Say(FirstTimes.TextId(id));
    }
}
