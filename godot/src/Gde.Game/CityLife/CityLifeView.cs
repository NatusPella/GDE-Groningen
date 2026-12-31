using Gde.CityLife;
using Gde.Core;
using Gde.Game.Business;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Game.Map;
using Godot;

namespace Gde.Game.CityLife;

/// <summary>What the view of the village outings needs from the screen of the local player.</summary>
public sealed record CityLifeScreen(
    Func<TextKey, string> Text, Action<ICommand> Send, Action<string> Say, Action<string> Subtitle, Action<Pages> Open, Action CloseSheet,
    Func<WorldPos> Focus, Func<(double X, double Y)> Origin, Func<bool> OnFoot, Func<bool> Filming, Camera3D Camera);

/// <summary>
/// The villages as the local player sees and hears them: signposts, the places of the outings and their hosts, the
/// egg, the views, the lesson, the lines spoken, the music at the café and the word on a shut door. It learns
/// everything from events, so it is the same for the host and for a guest.
/// </summary>
public sealed partial class CityLifeView : Node3D
{
    private const double BuildAt = 320, DropAt = 440, UseReach = 2.6, TeaseReach = 40;
    private const long Hosts = 9_300_000_000;

    private readonly GameSession _session;
    private readonly PlayerId _me;
    private readonly CityLifeScreen _screen;
    private readonly Gde.Game.Audio.AudioDirector _audio;
    private readonly CityLifeData _data;
    private readonly Dictionary<string, Node3D> _built = [];
    private readonly Dictionary<string, Node3D> _eggs = [];
    private readonly HashSet<string> _teased = [], _outings = [], _eggsFound = [], _finds = [], _seen = [];
    private readonly Queue<(string Speaker, string Line)> _lines = new();
    private CharacterRenderer? _people;
    private TennisLesson? _lesson;
    private Label? _panel;
    private string _lessonAt = "";
    private readonly Camera3D _view = new() { Fov = 55, Near = 0.2f, Far = 4000 };
    private VillageDef? _shown;
    private double _shownFor, _shownLength, _lineLeft, _scan, _time;
    private bool _asked;

    public CityLifeView() => throw new NotSupportedException();

    public CityLifeView(GameSession session, PlayerId me, Gde.Game.Audio.AudioDirector audio, CityLifeScreen screen)
    {
        (_session, _me, _audio, _screen, _data) = (session, me, audio, screen, session.CityLifeData);
    }

    public PassportSets Sets => new(_outings, _eggsFound, _finds, _seen);

    private string T(string key) => _screen.Text(new TextKey(key));
    private string F(string key, params object[] args) => string.Format(Gde.Core.DutchCulture.Culture, T(key), args);

    public override void _Ready()
    {
        AddChild(_view);
        var layer = new CanvasLayer { Layer = 3 };
        AddChild(layer);
        _panel = new Label
        {
            AnchorLeft = 0, AnchorRight = 1, AnchorTop = 0.86f, AnchorBottom = 0.86f, OffsetBottom = 90, Visible = false,
            HorizontalAlignment = HorizontalAlignment.Center, ThemeTypeVariation = "WorldLabel",
        };
        layer.AddChild(_panel);
    }

    public override void _Process(double delta)
    {
        _time += delta;
        if (!_asked)
        {
            _asked = true;
            _screen.Send(new AskPassportCommand(_me));
        }
        var focus = _screen.Focus();
        var (ox, oy) = _screen.Origin();
        if ((_scan -= delta) <= 0)
        {
            _scan = 0.5;
            Stream(focus);
            Venue(focus);
        }
        foreach (var (key, node) in _built) Place(node, key, ox, oy);
        foreach (var (name, egg) in _eggs)
        {
            var at = _data.Spots[name].Egg;
            egg.Position = new Vector3((float)(at.X - ox), (float)Ground(at.X, at.Y) + 0.55f + 0.08f * MathF.Sin((float)_time * 2.2f), (float)(at.Y - oy));
            egg.RotateY((float)delta * 1.4f);
        }
        DrawHosts(delta, focus, ox, oy);
        Speak(delta);
        Lesson(delta, focus);
        Show(delta, ox, oy);
        Door(delta, focus);
        Music(delta, focus);
    }

    private double Ground(double x, double y) => _session.World.Terrain!.TerrainHeight(x, y);

    private void Place(Node3D node, string key, double ox, double oy)
    {
        var (name, part) = Split(key);
        var spots = _data.Spots[name];
        double x, y, angle = 0;
        if (part == "post") (x, y) = (spots.Post.X, spots.Post.Y);
        else
        {
            var at = part == "special" ? spots.Special : spots.Amenity;
            (x, y, angle) = (at.X, at.Y, at.Angle);
        }
        // +x of the prop is the heading of the spot; the world's y is the scene's z
        node.Position = new Vector3((float)(x - ox), (float)Ground(x, y), (float)(y - oy));
        node.Rotation = new Vector3(0, (float)-angle, 0);
    }

    private static (string Name, string Part) Split(string key)
    {
        var at = key.IndexOf('/');
        return (key[..at], key[(at + 1)..]);
    }

    private void Stream(WorldPos focus)
    {
        foreach (var village in _data.Villages)
        {
            if (!_data.Spots.TryGetValue(village.Name, out var spots)) continue;
            Keep($"{village.Name}/post", spots.Post.X, spots.Post.Y, focus, () => OutingProps.Signpost(Blades(village), spots.Post));
            Keep($"{village.Name}/special", spots.Special.X, spots.Special.Y, focus, () => OutingProps.Build(village.Special.Kind, _screen.Text(village.Special.Name)));
            Keep($"{village.Name}/amenity", spots.Amenity.X, spots.Amenity.Y, focus, () => OutingProps.Build(village.Amenity.Kind, _screen.Text(village.Amenity.Name)));
            var egg = !_eggsFound.Contains(village.Name) && Far(spots.Egg.X, spots.Egg.Y, focus) < 220;
            if (egg && !_eggs.ContainsKey(village.Name)) AddChild(_eggs[village.Name] = OutingProps.Egg());
            else if (!egg && _eggs.Remove(village.Name, out var gone)) gone.QueueFree();

            // once per village and run: what there is to do
            var station = new WorldPos(spots.Post.X, spots.Post.Y);
            if (focus.DistanceTo(station with { Height = focus.Height }) < TeaseReach && _teased.Add(village.Name))
                _screen.Say(F(_eggsFound.Contains(village.Name) ? "citylife.teaser" : "citylife.teaser.egg", village.Name, _screen.Text(village.Teaser)));
        }
    }

    private static double Far(double x, double y, WorldPos from) => Math.Sqrt((x - from.X) * (x - from.X) + (y - from.Y) * (y - from.Y));

    private void Keep(string key, double x, double y, WorldPos focus, Func<Node3D> build)
    {
        var far = Far(x, y, focus);
        if (far < BuildAt && !_built.ContainsKey(key)) AddChild(_built[key] = build());
        else if (far > DropAt && _built.Remove(key, out var gone)) gone.QueueFree();
    }

    private static readonly bool[] Both = [true, false];

    private IEnumerable<(string Text, double Angle)> Blades(VillageDef village)
    {
        var post = _data.Spots[village.Name].Post;
        foreach (var special in Both)
        {
            var at = _data.UseSpot(village.Name, special);
            var name = _screen.Text(special ? village.Special.Name : village.Amenity.Name);
            yield return (F("citylife.signpost", name, Math.Round(Far(at.X, at.Y, post) / 10) * 10), Math.Atan2(at.Y - post.Y, at.X - post.X));
        }
    }

    private void DrawHosts(double delta, WorldPos focus, double ox, double oy)
    {
        if (_people is null) AddChild(_people = CharacterRenderer.CreateStreet(Characters.StreetChannel.CityLife));
        _people.Begin();
        var n = 0;
        foreach (var village in _data.Villages)
        foreach (var special in (ReadOnlySpan<bool>)[true, false])
        {
            n++;
            var outing = special ? village.Special : village.Amenity;
            if (outing.Speaker is null || CityLifeData.HostOffset(outing.Kind) is not { } host) continue;
            if (!_data.Spots.TryGetValue(village.Name, out var spots)) continue;
            var placed = special ? spots.Special : spots.Amenity;
            if (Far(placed.X, placed.Y, focus) > 120) continue;
            var at = placed.At(host.X, host.Y);
            _people.Set(Hosts + n, new WorldPos(at.X, at.Y, Ground(at.X, at.Y) + 0.02), placed.Angle + host.Facing, 0, n * 977, action: CharacterAction.Move);
        }
        if (GetViewport().GetCamera3D() is { } camera) _people.Draw(1, ox, oy, camera, delta);
    }

    private string Prompt(string what) => string.Format(T("ui.shop.open"), what);

    /// <summary>What E does here, or null when no outing is at hand.</summary>
    /// <returns>Own: about the player's own lesson or show, not about a spot.</returns>
    public (string Prompt, Action Do, WorldPos At, bool Own)? Action(WorldPos at)
    {
        if (_shown is not null) return (Prompt(T("citylife.view.stop")), EndShow, at, true);
        if (_lesson is { } lesson) return (Prompt(T("citylife.tennis.swing")), () => lesson.Swung(GameInput.Shared?.Held("foot_run") ?? false), at, true);
        foreach (var village in _data.Villages)
        {
            if (!_data.Spots.ContainsKey(village.Name)) continue;
            var use = _data.UseSpot(village.Name, true);
            if (Far(use.X, use.Y, at) <= UseReach)
                return (Prompt(_screen.Text(village.Special.Label ?? village.Special.Name)), () => _screen.Send(new UseVillageCommand(_me, village.Name)), new WorldPos(use.X, use.Y), false);
            use = _data.UseSpot(village.Name, false);
            if (Far(use.X, use.Y, at) <= UseReach)
                return (Prompt($"{T("citylife.act." + village.Amenity.Kind.ToString().ToLowerInvariant())} ({_screen.Text(village.Amenity.Name)})"),
                    () => _screen.Open(new VillageShopPages(_session, village, _screen.Text, _screen.Send) { Me = _me }), new WorldPos(use.X, use.Y), false);
        }
        return null;
    }

    public void Pins(List<MapPin> pins)
    {
        foreach (var village in _data.Villages)
        {
            if (!_data.Spots.ContainsKey(village.Name)) continue;
            foreach (var special in (ReadOnlySpan<bool>)[true, false])
            {
                var at = _data.UseSpot(village.Name, special);
                var name = _screen.Text(special ? village.Special.Name : village.Amenity.Name);
                pins.Add(new MapPin("uitkijkpunt", at.X, at.Y, $"{name} · {village.Name}"));
            }
        }
    }

    public void Handle(IEvent happened)
    {
        switch (happened)
        {
            case PassportState s when s.Player == _me:
                Replace(_outings, s.Outings);
                Replace(_eggsFound, s.Eggs);
                Replace(_finds, s.Finds);
                Replace(_seen, s.Seen);
                break;
            case VillageSaid s when s.Player == _me: _lines.Enqueue((s.Speaker, s.Line)); break;
            case VillageNotice n when n.Player == _me: _screen.Say(_screen.Text(n.Text)); break;
            case OutingShown s when s.Player == _me && _data.Village(s.Village) is { } village: Begin(village); break;
            case QuizAsked q when q.Player == _me: _screen.Open(new QuizPages(_data, q, _screen.Text, _screen.CloseSheet) { Me = _me }); break;
            case QuizEnded q when q.Player == _me:
                _screen.Say(q.Earned > 0 ? F("citylife.quiz.earned", q.Right, q.Earned) : F("citylife.quiz.result", q.Right));
                break;
            case TennisStarted t when t.Player == _me: (_lesson, _lessonAt) = (new TennisLesson(), t.Village); break;
            case TennisEnded t when t.Player == _me:
                _screen.Say(F(t.Hits >= TennisLesson.Good ? "citylife.tennis.fit" : "citylife.tennis.result", t.Hits, TennisLesson.Balls));
                break;
            case EggFound e when e.Player == _me:
                _eggsFound.Add(e.Village);
                _screen.Say(F("citylife.egg", e.Count, e.Total, e.Pay));
                _audio.PlaySfx("shop_door_chime");
                break;
            case OutingDone d when d.Player == _me:
                _outings.Add(d.Village);
                _screen.Say($"{T("citylife.done.title")}: {F("citylife.done", _screen.Text(_data.Village(d.Village)!.Special.Name), d.Count, d.Total)}");
                break;
        }
    }

    private static void Replace(HashSet<string> set, string[] with)
    {
        set.Clear();
        set.UnionWith(with);
    }

    // one line at a time under the screen, spoken when there is a recording of it
    private void Speak(double delta)
    {
        if ((_lineLeft -= delta) > 0 || _screen.Filming()) return;
        if (_lines.TryDequeue(out var next))
        {
            var text = _screen.Text(new TextKey(next.Line));
            _screen.Subtitle($"{T(next.Speaker)}: {text}");
            _audio.SpeakLine(new TextKey(next.Speaker), new TextKey(next.Line), over: true);
            // a recorded line is answered when it is said; a line that is only read gets time to be read
            var speech = _audio.SpeechSeconds(new TextKey(next.Speaker), new TextKey(next.Line), null, 0);
            _lineLeft = speech > 0 ? speech + (_lines.TryPeek(out var then) ? Gde.Story.TalkTiming.Gap((next.Speaker, text), (then.Speaker, _screen.Text(new TextKey(then.Line))), null, then.Line) : 0.25)
                : 1.6 + text.Length * 0.06;
        }
        else if (_lineLeft > -1)
        {
            _screen.Subtitle("");
            _lineLeft = -2;
        }
    }

    private void Lesson(double delta, WorldPos focus)
    {
        if (_lesson is not { } lesson)
        {
            _panel!.Visible = false;
            return;
        }
        var use = _data.UseSpot(_lessonAt, true);
        if (!_screen.OnFoot() || Far(use.X, use.Y, focus) > 8)
        {
            _screen.Send(new TennisDoneCommand(_me, -1));
            _lesson = null;
            return;
        }
        lesson.Tick(delta);
        if (lesson.Done)
        {
            _screen.Send(new TennisDoneCommand(_me, lesson.Hits));
            _lesson = null;
            return;
        }
        var k = lesson.Progress;
        // the strip: the ball runs to the player, the brackets are the green zone
        var strip = new char[25];
        for (var i = 0; i < strip.Length; i++)
        {
            var at = i / (double)(strip.Length - 1);
            strip[i] = at is >= TennisLesson.ZoneFrom and <= TennisLesson.ZoneTo ? '=' : '-';
        }
        if (k >= 0) strip[(int)Math.Clamp(k * (strip.Length - 1), 0, strip.Length - 1)] = 'O';
        var said = lesson.Last switch
        {
            Swing.Hit => T("citylife.tennis.hit"), Swing.Early => T("citylife.tennis.early"), Swing.Late => T("citylife.tennis.late"),
            Swing.Wrong => T("citylife.tennis.wrong"), _ => "",
        };
        _panel!.Visible = true;
        _panel.Modulate = k is >= TennisLesson.ZoneFrom and <= TennisLesson.ZoneTo ? new Color(0.6f, 1, 0.6f) : Colors.White;
        _panel.Text = $"{F("citylife.tennis.ball", lesson.Ball + 1, TennisLesson.Balls, lesson.Hits)}\n{new string(strip)}\n"
            + (k < 0 && lesson.Lob ? T("citylife.tennis.lob") : k < 0 ? said : T("citylife.tennis.press"));
    }

    private void Begin(VillageDef village)
    {
        (_shown, _shownFor) = (village, 0);
        _shownLength = village.Special.Kind switch { OutingKind.Boat => 14, OutingKind.Bell => 4, OutingKind.Tower => 7.5, _ => 11 };
        if (village.Special.Kind != OutingKind.Bell)
            foreach (var line in village.Special.Lines.OrderBy(l => l.Key, StringComparer.Ordinal))
                if (village.Special.Speaker is { } who) _lines.Enqueue((who, line.Value.Id));
        _audio.PlaySfx(village.Special.Kind == OutingKind.Bell ? "bell" : "shop_door_chime", _data.UseSpot(village.Name, true));
    }

    private void EndShow()
    {
        if (_shown is null) return;
        if (_shown.Special.Kind == OutingKind.Tower) _screen.Say(T("citylife.tower.photo"));
        _shown = null;
        _screen.Camera.MakeCurrent();
    }

    // the camera of the views and the boat trip: round the prop, or out over the water
    private void Show(double delta, double ox, double oy)
    {
        if (_shown is not { } village) return;
        _shownFor += delta;
        if (_shownFor >= _shownLength || _screen.Filming() || !_screen.OnFoot())
        {
            EndShow();
            return;
        }
        var u = _shownFor / _shownLength;
        var at = _data.Spots[village.Name].Special;
        var ground = Ground(at.X, at.Y);
        Vector3 Scene(WorldPos p, double height) => new((float)(p.X - ox), (float)(ground + height), (float)(p.Y - oy));
        var (from, to) = village.Special.Kind switch
        {
            OutingKind.Boat => (Scene(at.At(4 + u * 120, 9), 4.2), Scene(at.At(20 + u * 130, 0), 0.4)),
            OutingKind.Mill => (Scene(at.At(Math.Cos(0.4 + u * 1.3) * 5.5, Math.Sin(0.4 + u * 1.3) * 5.5), 7.4),
                Scene(at.At(Math.Cos(0.4 + u * 1.3) * 60, Math.Sin(0.4 + u * 1.3) * 60), 2.5)),
            OutingKind.Tower => (Scene(at.At(23, 0.8), 1.7), Scene(at.At(4, 0), 6.5)),
            OutingKind.Bell => (Scene(at.At(7, 4), 2.4), Scene(at.At(0, 0), 2.2)),
            _ => (Scene(at.At(Math.Cos(Math.PI + u * 1.1) * (8 + u * 30), Math.Sin(Math.PI + u * 1.1) * (8 + u * 30)), 3 + u * 32), Scene(at.At(0, 0), 1.5)),
        };
        _view.LookAtFromPosition(from, to, Vector3.Up);
        if (!_view.Current) _view.MakeCurrent();
    }

    public void Clear() => EndShow();
}
