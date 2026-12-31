using Gde.Atlas;
using Gde.Core;
using Gde.Game.Audio;
using Gde.Game.Map;
using Gde.Game.Phone;
using Gde.Game.Ui;
using Gde.Story;
using Gde.Transit;
using Godot;

namespace Gde.Game.Transit;

/// <summary>
/// The transport extras around the local player: departure boards and the live feeds. Only the machine that
/// simulates (solo or whoever hosts) asks the public source.
/// </summary>
public sealed partial class TransportHub : Node
{
    private readonly GameSession _session;
    private readonly BoardPanel? _board;
    private readonly LiveTransit? _live;
    private readonly PlayViews _play;

    /// <summary>At a glider or a pigeon.</summary>
    public bool Flying => _play.Flying;

    /// <summary>In the cab of a train, or on a service.</summary>
    public bool Cab => _play.Cab;

    /// <summary>The spot of a glider, a pigeon, the tower or a cab here.</summary>
    public string? Offer => _play.Offer;
    private readonly RideCard _ride;
    private readonly NavigationUi _nav;
    private readonly AudioDirector _audio;
    private readonly Func<PlayerId> _me;
    private readonly Action<ICommand> _send;
    private readonly Action<string> _say;
    private readonly Texts _texts;
    // story messages wait for a quiet moment to be read out
    private readonly Queue<(TextKey From, TextKey Text, double Until)> _voices = new();
    private readonly TransitScene? _scene;
    private readonly BoardingView? _boarding;
    private double _clock;

    /// <summary>The journey the local player is on, also on a guest's machine.</summary>
    public RideMode? Journey { get; private set; }

    /// <param name="source">Null in test and screenshot runs: nothing goes to the outside world there.</param>
    public TransportHub(GameSession session, Texts texts, TransitScene? scene, ILiveSource? source,
        NavigationUi nav, AudioDirector audio, Func<PlayerId> me, Action<ICommand> send, Action<string> say)
    {
        (_session, _texts, _nav, _audio, _me, _send, _say) = (session, texts, nav, audio, me, send, say);
        nav.Map.Rides = (from, to) => session.Map.RidesFor(me(), from, to) ?? [];
        nav.Show(session.PlaceCatalog.Sites, new MapLayers(ProjectSettings.GlobalizePath("user://map-layers.json")));
        nav.Phone.Service = new PhoneDesk(session, texts, me).Answer;
        nav.Phone.Known = contact => session.Story.IsDone(me(), "M03");
        nav.Phone.Tessa = () => session.Story.IsTessa(me());
        AddChild(_ride = new RideCard(texts));
        AddChild(_play = new PlayViews(session, texts, me, send));
        if (source is not null && session is { Transit: { } data, Buses: { } buses })
        {
            _live = new LiveTransit(source, data.Buses, data.Timetable.Stations.Select(s => s.Code),
                () => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds());
            buses.Live = _live.Buses;
            session.LiveFeeds = _live;
        }
        if (scene is null) return;
        _scene = scene;
        scene.Players = session.Simulation.Players;
        // the departure board on the platform itself (game/js/stationbord3d.js), the same timetable for everyone
        scene.BoardText = station =>
        {
            var rows = new Departure[4];
            var count = scene.Board(station, session.Clock, rows);
            var lines = station.Name;
            for (var i = 0; i < count; i++)
            {
                var (call, time) = rows[i];
                lines += "\n" + string.Format(texts[new TextKey("transit.board.train")], $"{time / 3600 % 24:00}:{time / 60 % 60:00}", call.Destination,
                    string.Format(texts[new TextKey("transit.board.platform")], call.Platform));
            }
            return count == 0 ? lines + "\n" + texts[new TextKey("transit.board.none")] : lines;
        };
        // and beside the station shelters, with the rows of the departure panel
        var stops = new List<int>();
        var departures = new RealDeparture[4];
        scene.StopBoardText = board =>
        {
            if (scene.Real is not { } real) return board.Stop;
            StationBoards.Stops(real, board, stops);
            var count = real.Departures(stops, session.Clock.Day, session.Clock.Hour, departures);
            var lines = board.Stop;
            for (var i = 0; i < count; i++)
            {
                var (line, train, destination, time) = departures[i];
                lines += "\n" + string.Format(texts[new TextKey(train ? "transit.board.real_train" : "transit.board.real_bus")],
                    $"{time / 3600 % 24:00}:{time / 60 % 60:00}", line, destination);
                if (time >= 86400) lines += " " + texts[new TextKey("transit.board.tomorrow")];
            }
            return count == 0 ? lines + "\n" + texts[new TextKey("transit.board.none")] : lines;
        };
        AddChild(_board = new BoardPanel(session, scene, texts, _live));
        AddChild(_boarding = new BoardingView(session, scene));
    }

    /// <summary>Call every frame. <paramref name="live"/>: the setting is on and this machine simulates.</summary>
    public void Update(WorldPos at, bool onFoot, bool blocked, (bool Buses, bool Trains) live, double originX, double originY, double delta, double blend)
    {
        _play.Update(at, onFoot, blocked, originX, originY, delta, blend);
        _clock += delta;
        Read();
        _live?.Tick(live.Buses, live.Trains);
        _board?.Update(at, onFoot && !blocked, delta);
        _boarding?.Update(at, originX, originY, delta);
    }

    /// <summary>A glider or a pigeon moves the player.</summary>
    public bool Carries => _play.Flying;

    /// <summary>After every tick.</summary>
    public void TickRides() => _play.Tick();

    /// <summary>What happens after a tick, for the local player.</summary>
    public void Handle(IEvent happened)
    {
        var me = _me();
        _play.Handle(happened);
        switch (happened)
        {
            case JourneyStarted t:
                _scene?.Journeys.TryAdd(t.Player, t.Mode);
                if (t.Player != me) break;
                Journey = t.Mode;
                _say(_texts[new TextKey("transit.journey.started")]);
                break;
            case JourneyEnded t:
                _scene?.Journeys.Remove(t.Player);
                if (t.Player == me) Journey = null;
                break;
            case TrainTaken t when t.Player == me:
                _say(_texts[new TextKey("transit.train.taken")]);
                break;
            case Travelled t when t.Player == me && t.Mode.Length > 0:
                _ride.Start(t);
                break;
            case StoryMessage m when m.Player == me:
                _voices.Enqueue((m.From, m.Text, _clock + 30));
                break;
            case TaxiArrived t when t.Player == me:
                _say(_texts[new TextKey("phone.taxi.arrived")]);
                _nav.OpenMap();
                break;
            case WatchSpot w when w.Player == me:
                _send(new SetWaypoint(me, w.X, w.Y));
                _say(string.Format(_texts[new TextKey("phone.watch.spot")], w.Number));
                break;
            case PhoneNotice n when n.Player == me:
                _say(string.Format(_texts[n.Text], n.Value));
                break;
        }
    }

    private void Read()
    {
        if (!_voices.TryPeek(out var next)) return;
        if (_audio.SpeakLine(next.From, next.Text) || _clock > next.Until) _voices.Dequeue();
    }
}
