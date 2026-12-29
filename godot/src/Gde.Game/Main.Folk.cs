using Gde.Game.Audio;
using Gde.Game.Characters;
using Gde.Core;
using Gde.Folk;
using Gde.Pedestrians;
using Gde.Game.Folk;
using Gde.Game.Map;
using Gde.Game.Transit;
using Gde.Shipping;
using Gde.Traffic;
using Gde.Transit;
using Godot;

namespace Gde.Game;

/// <summary>The inside of the train, the people of the squares, the ships, the birds and the entries on this screen.</summary>
public partial class Main
{
    private TrainRideView? _rideView;

    // what of the rides is drawn between two ticks
    private void TickRides()
    {
        _rideView?.Tick();
        _transport?.TickRides();
        _craft?.Tick();
    }
    private FolkView? _folk;
    private ShippingView? _shipping;
    private BirdView? _meadowBirds;
    private ParadeFilm? _parade;

    private void SetupFolk()
    {
        if (_transit is not null && _session.Trains is not null) AddChild(_rideView = new TrainRideView(_session, _transit, Me, Translate));
        AddChild(_folk = new FolkView(_session, Me, Translate, Grounded, Open, Send));
        var network = Path.Combine(_session.GameDirectory, "vaarnet.json");
        AddChild(_shipping = new ShippingView(_session, File.Exists(network) ? SeaShips.Load(network, GamePaths.DataSource("shipping", "ways.json")) : null, Translate, text => _hud?.SayText(text)));
        AddChild(_meadowBirds = new BirdView(_session));
        AddChild(_parade = new ParadeFilm(Translate, (x, y) => _session.World.Terrain!.TerrainHeight(x, y)));
    }

    /// <summary>What E does with the folk of this folder; before getting off a train and before anything else.</summary>
    private (string Prompt, Action Do)? FolkAction()
    {
        if (_parade is { Playing: true }) return (T("folk.parade.skip"), _parade.Stop);
        if (_rideView?.CheckAction() is { } check) return (check.Prompt, () => Send(check.Command));
        return _driving || Carried ? null : _folk?.Action(Focus);
    }

    private bool PressFolk(InputEvent happened)
    {
        if (OnTrain && _session.Trains!.Driving(Me) is not null && _input.Pressed(happened, "foot_vigilance"))
        {
            Send(new AcknowledgeCabCommand(Me));
            return true;
        }
        if (OnTrain && _input.Pressed(happened, "foot_camera"))
        {
            _rideView?.Toggle();
            return true;
        }
        return false;
    }

    private void DrawFolk(double delta, bool blocked)
    {
        // a film of the story has the camera and the picture
        var filming = _director?.Filming ?? false;
        _rideView?.Update(_camera, ref _cameraYaw, _cameraPitch, blocked || filming, _originX, _originY, delta, _accumulator / Gde.Core.Simulation.TickSeconds);
        if (_rideView is { Inside: true }) _people.Hide(Me);
        _folk!.Update(_camera, Focus, _originX, _originY, delta);
        _shipping!.Update(Focus, _originX, _originY);
        _meadowBirds!.Update(Focus, _originX, _originY, delta);
        if (filming) _parade!.Stop();
        _parade!.Update(_camera, _originX, _originY, delta);
        if (!_driving && !Carried && _shipping.Wave(Focus) is var (x, y) && (x != 0 || y != 0))
        {
            var (nx, ny) = (_walkX + x * delta, _walkY + y * delta);
            if (_session.World.Terrain!.CanStand(nx, ny, _walkZ)) (_walkX, _walkY) = (nx, ny);
        }
    }

    private void HandleFolk(IEvent happened)
    {
        switch (happened)
        {
            case TicketTrip trip when trip.Player == Me:
                Relocate(trip.To);
                _transport?.Handle(new Travelled(Me, trip.To, trip.From, "Train", trip.Seconds));
                break;
            case TicketChecked c when c.Player == Me:
                _hud?.SayText(T($"folk.conductor.{c.Answer.ToString().ToLowerInvariant()}"));
                break;
            case PlatformChecked c when c.Player == Me:
                _hud?.SayText(T($"transit.platform.{c.Answer}") + (c.Paid > 0 ? "\n" + string.Format(T("transit.platform.done"), c.Paid) : $" ({c.Done}/{c.Goal})"));
                break;
            case TicketRoundPaid p when p.Player == Me:
                _hud?.SayText(string.Format(T("folk.conductor.paid"), p.Euro));
                break;
            case VigilanceAsked v when v.Player == Me:
                _audio?.PlaySfx("phone_ringtone");
                _hud?.SayText(T("folk.cab.asked"));
                break;
            case VigilanceBraked b when b.Player == Me:
                _hud?.SayText(T("folk.cab.braked"));
                break;
            case Gde.Vehicles.HitchSaid hitch when hitch.Player == Me:
                _hud?.Subtitle(string.Format(T(hitch.Line.Id), hitch.Place));
                // a sentence with the name of a place is not recorded; the voice fits the figure that was picked up
                ShownText.Say(SpokenPart(T(hitch.Line.Id)), SpeechClass.Job,
                    female: StreetOutfits.Choose(_session.Hitchhiker?.Seed ?? 0, AgeGroup.Adult).Female);
                break;
            case Gde.Vehicles.HitchRide ride when ride.Player == Me:
                Send(new Gde.Atlas.SetWaypoint(Me, ride.X, ride.Y));
                break;
            case FolkSaid said when said.Player == Me:
                _hud?.Subtitle(T(said.Line));
                ShownText.Say(T(said.Line));
                break;
            case ParadeStarted film when film.Player == Me && !_noFilms:
                _parade?.Start(film);
                if (_folk is not null) _folk.Cheering = film.Stops.Length * 5 + 6;
                break;
            case TrafficReacted r:
                // everybody near hears the horn; the words are for the eyes of whoever stands by
                if (r.Honk > 0) _audio?.PlayFx("horn", r.Where);
                if (r.Line is { } line) _folk?.Shout(r.Car, T(line), Math.Max(2, r.Gesture));
                break;
        }
    }

    private static string SpokenPart(string line) =>
        string.Join(' ', System.Text.RegularExpressions.Regex.Split(line, "(?<=[.?!]) +").Where(s => !s.Contains('{')));
}
