using Gde.Core;
using Gde.Traffic;
using Gde.World;
using Rules = Gde.Police.TrafficLaw;

namespace Gde.Police;

/// <summary>The numbers of trafficlaw.js, offences.js, raamboete.js and zichtkegel.js.</summary>
public static class TrafficLaw
{
    public const long RedLightFine = 50, WrongWayFine = 60, SpeedingFine = 45, NoLightFine = 25, PhoneBikeFine = 45, PhoneCarFine = 100;
    public const double RedLightPause = 20, WrongWayPause = 45, SpeedingPause = 60;
    public const double WatchRange = 45, StarWatchRange = 80, NoLightWatchRange = WatchRange * 0.7;
    public const double MovingSpeed = 2, OffenceSpeed = 3, WrongWaySeconds = 2, SpeedingSeconds = 1.5;
    public const double GraceSeconds = 12, GapSeconds = 3, RearmSeconds = 25, ScanEvery = 0.25;
    public const double NightFrom = 0.5, NoLightSeconds = 3, NoLightPause = 120;
    // the fine at the window
    public const double TicketAgentRange = 15, TicketWait = 12, TicketStop = 1.2, TicketRefuse = 11, TicketGone = 45;
    public const int TicketMaxStars = 1;
    public const long TicketRedLight = 45, TicketSpeeding = 60;
}

public enum RideMode { None, Walk, Bike, Car }

/// <summary>How somebody travels right now. Speed in m/s, negative backwards; heading atan2(dy, dx).</summary>
public readonly record struct Ride(RideMode Mode, double Speed, double Heading, bool Light = false);

/// <summary>What the traffic rules need to know about the rest of the game. Called every tick: must not allocate.</summary>
public interface ILawSurroundings
{
    Ride RideOf(PlayerId player);
    /// <summary>A mission, a side job, a siren, a game or a ride on rails: the rules leave you alone.</summary>
    bool Exempt(PlayerId player);
    bool RoadAt(WorldPos where, double heading, out RoadUnder road);
    bool RanRed(WorldPos from, WorldPos to, double heading, VehicleKind kind);
    bool DarkOut { get; }
    /// <summary>The speed on the matrix sign last passed, or 0.</summary>
    double SignLimitKmh(WorldPos where, double heading) => 0;
    /// <summary>The turn indicator of the car the player drives: -1, 0 or 1.</summary>
    int Indicator(PlayerId player) => 0;
    /// <summary>Is a car or bike crossing close by, one that has to brake for you?</summary>
    bool CrossTraffic(WorldPos where, double heading) => false;
}

/// <summary>The telephone came out; a fine when an officer sees it while riding or driving.</summary>
public sealed record PhoneRaised(PlayerId Player) : ICommand;

/// <summary>
/// The rules of the road for each player (trafficlaw.js, offences.js): red lights, one way, speed, the phone, a
/// bike without light and roads that are not for you. Only what an officer sees counts. A small offence with an
/// officer close by is a fine at the window: stop and pay, or drive on and get a star. Fines and cooldowns are
/// each player's own.
/// </summary>
/// <summary>Through a red light. Line picks what the crossing traffic has to say; -1 when nobody was there.</summary>
public sealed record RedLightRun(PlayerId Player, int Line) : IEvent;

public sealed class TrafficLawSystem(IWallet wallet, PoliceSystem police, ILawSurroundings surroundings) : ISystem
{
    private sealed class File(PlayerId player)
    {
        public readonly PlayerId Player = player;
        public WorldPos Previous;
        public double ShoutedAt = double.NegativeInfinity;
        public double Heading, Turned, SignalledAt = double.NegativeInfinity;
        public bool HasPrevious;
        public double RedAt, WrongAt, SpeedAt, Wrong, Fast, ScanAt, On, Off, Rearm, Watched, LightAt;
        public RoadUnder Road;
        public bool HasRoad, Fined;
        public Offence? Kind;
        public long Ticket;
        public double TicketUntil;
        public TextKey TicketReason;
    }

    private readonly List<File> _files = [];

    public string Key => "trafficlaw";

    /// <summary>The fine an officer is writing at this player's window, or 0.</summary>
    public long Ticket(PlayerId player)
    {
        for (var i = 0; i < _files.Count; i++)
            if (_files[i].Player == player) return _files[i].Ticket;
        return 0;
    }

    private File FileOf(PlayerId player)
    {
        for (var i = 0; i < _files.Count; i++)
            if (_files[i].Player == player) return _files[i];
        var file = new File(player);
        _files.Add(file);
        return file;
    }

    public void Tick(SimContext context)
    {
        var players = context.Players;
        var now = context.Tick * context.Delta;
        for (var i = 0; i < players.Count; i++)
        {
            var player = players[i];
            var file = FileOf(player.Id);
            if (!player.Connected)
            {
                file.HasPrevious = false;
                file.Ticket = 0;
                continue;
            }
            var ride = surroundings.RideOf(player.Id);
            if (file.Ticket > 0) Window(file, player, ride, now, context);
            if (ride.Mode == RideMode.None || surroundings.Exempt(player.Id))
            {
                (file.On, file.Wrong, file.Fast, file.Watched, file.Kind, file.HasPrevious, file.HasRoad) = (0, 0, 0, 0, null, false, false);
                continue;
            }
            Watch(file, player, ride, now, context);
            (file.Previous, file.HasPrevious) = (player.Position, true);
        }
    }

    // a sharp turn without a signal gets a word from an officer who sees it, no fine (game/js/signalcheck.js)
    private void Signals(File file, Player player, Ride ride, double speed, double now, SimContext context)
    {
        var turn = Math.IEEERemainder(ride.Heading - file.Heading, Math.Tau);
        file.Heading = ride.Heading;
        if (ride.Mode != RideMode.Car || !file.HasPrevious)
        {
            file.Turned = 0;
            return;
        }
        if (surroundings.Indicator(player.Id) != 0) file.SignalledAt = now;
        file.Turned = file.Turned * Math.Exp(-context.Delta / 2.5) + turn;
        if (Math.Abs(file.Turned) < 0.9 || speed < 2.5) return;
        file.Turned = 0;
        if (now - file.SignalledAt > 4 && police.UnitWithin(player.Position, Rules.WatchRange))
            context.Publish(new PoliceNotice(player.Id, PoliceText.NoSignal));
    }

    private void Watch(File file, Player player, Ride ride, double now, SimContext context)
    {
        var speed = Math.Abs(ride.Speed);
        var driving = ride.Mode is RideMode.Car or RideMode.Bike;
        Signals(file, player, ride, speed, now, context);
        var kind = ride.Mode == RideMode.Car ? VehicleKind.Car : VehicleKind.Bike;

        var red = driving && file.HasPrevious && speed > Rules.OffenceSpeed && file.Previous.DistanceTo(player.Position) < 10
            && surroundings.RanRed(file.Previous, player.Position, ride.Heading, kind);
        // the street answers whether or not an officer saw it (game/js/roodgevolg.js)
        if (red && now >= file.ShoutedAt + 5)
        {
            file.ShoutedAt = now;
            context.Publish(new RedLightRun(player.Id, surroundings.CrossTraffic(player.Position, ride.Heading) ? (int)(context.Tick % 4) : -1));
        }
        if (red && now >= file.RedAt && police.UnitWithin(player.Position, Rules.WatchRange))
        {
            file.RedAt = now + Rules.RedLightPause;
            Fine(file, player, Rules.RedLightFine, Rules.TicketRedLight, PoliceText.FineRedLight, now, context);
        }

        file.ScanAt -= context.Delta;
        if (file.ScanAt <= 0)
        {
            file.ScanAt = Rules.ScanEvery;
            file.HasRoad = surroundings.RoadAt(player.Position, ride.Heading, out file.Road);
            var found = file.HasRoad ? NotFor(file.Road, ride.Mode) : null;
            if (found is not null) (file.Off, file.Kind) = (0, found);
            else if ((file.Off += Rules.ScanEvery) > Rules.GapSeconds) file.Kind = null;
        }

        // against the one way: cars, and it takes two seconds of it
        if (ride.Mode == RideMode.Car && file.HasRoad && ride.Speed > Rules.OffenceSpeed && file.Road.AgainstOneWay) file.Wrong += context.Delta;
        else file.Wrong = 0;
        if (file.Wrong >= Rules.WrongWaySeconds)
        {
            file.Wrong = 0;
            if (now >= file.WrongAt && police.UnitWithin(player.Position, Rules.WatchRange))
            {
                file.WrongAt = now + Rules.WrongWayPause;
                Fine(file, player, Rules.WrongWayFine, 0, PoliceText.FineWrongWay, now, context);
            }
        }

        // a matrix sign is binding on a fast road: it replaces the limit of the board beside it
        var limit = file.HasRoad ? file.Road.LimitKmh : 0;
        if (limit >= 70 && surroundings.SignLimitKmh(player.Position, ride.Heading) is > 0 and var shown) limit = shown;
        if (ride.Mode == RideMode.Car && limit > 0 && speed * 3.6 > limit + PoliceRules.SpeedMarginKmh) file.Fast += context.Delta;
        else file.Fast = 0;
        if (file.Fast >= Rules.SpeedingSeconds)
        {
            file.Fast = 0;
            if (now >= file.SpeedAt && police.UnitWithin(player.Position, Rules.WatchRange))
            {
                file.SpeedAt = now + Rules.SpeedingPause;
                Fine(file, player, Rules.SpeedingFine, Rules.TicketSpeeding, PoliceText.FineSpeeding, now, context);
            }
        }

        Trespass(file, player, context);
        BikeLight(file, player, ride, now, context);
    }

    private static Offence? NotFor(RoadUnder road, RideMode mode) => mode switch
    {
        RideMode.Car when (road.Access & Access.Car) == 0 => road.CyclePathOnly ? Offence.CyclePath : Offence.FootwayCar,
        RideMode.Bike when (road.Access & Access.Bike) == 0 => (road.Access & Access.Foot) != 0 ? Offence.FootwayBike : Offence.Motorway,
        RideMode.Walk when (road.Access & Access.Foot) == 0 && (road.Access & Access.Car) != 0 => Offence.Motorway,
        _ => null,
    };

    private void Trespass(File file, Player player, SimContext context)
    {
        if (file.Rearm > 0) file.Rearm -= context.Delta;
        if (file.Kind is not { } kind)
        {
            file.On = 0;
            if (file.Fined && file.Off > Rules.RearmSeconds) file.Fined = false;
            return;
        }
        file.On += context.Delta;
        if (file.Fined || file.Rearm > 0 || file.On < Rules.GraceSeconds || !police.UnitWithin(player.Position, Rules.StarWatchRange)) return;
        file.Fined = true;
        file.Rearm = Rules.RearmSeconds;
        context.Publish(new PoliceOffence(player.Id, kind, player.Position));
    }

    private void BikeLight(File file, Player player, Ride ride, double now, SimContext context)
    {
        if (ride.Mode != RideMode.Bike || ride.Light || !surroundings.DarkOut || now < file.LightAt
            || Math.Abs(ride.Speed) < Rules.MovingSpeed || !police.UnitWithin(player.Position, Rules.NoLightWatchRange))
        {
            file.Watched = 0;
            return;
        }
        file.Watched += context.Delta;
        if (file.Watched < Rules.NoLightSeconds) return;
        (file.Watched, file.LightAt) = (0, now + Rules.NoLightPause);
        Charge(file.Player, Rules.NoLightFine, PoliceText.FineNoLight, context);
    }

    public void Handle(ICommand command, SimContext context)
    {
        if (command is not PhoneRaised phone || context.Find(phone.Player) is not { } player || surroundings.Exempt(player.Id)) return;
        var ride = surroundings.RideOf(player.Id);
        var fine = ride.Mode switch { RideMode.Car => Rules.PhoneCarFine, RideMode.Bike => Rules.PhoneBikeFine, _ => 0 };
        if (fine > 0 && Math.Abs(ride.Speed) >= Rules.MovingSpeed && police.UnitWithin(player.Position, Rules.WatchRange))
            Charge(player.Id, fine, PoliceText.FinePhone, context);
    }

    /// <summary>A fine at the window when the officer is near enough and you are not already wanted; else at once.</summary>
    private void Fine(File file, Player player, long amount, long atWindow, TextKey reason, double now, SimContext context)
    {
        if (file.Ticket == 0 && atWindow > 0 && police.Status(player.Id).Stars <= Rules.TicketMaxStars
            && police.UnitWithin(player.Position, Rules.TicketAgentRange) && wallet.Balance(player.Id) >= atWindow)
        {
            (file.Ticket, file.TicketUntil, file.TicketReason) = (atWindow, now + Rules.TicketWait, reason);
            context.Publish(new PoliceNotice(player.Id, PoliceText.TicketOffer));
            return;
        }
        Charge(player.Id, amount, reason, context);
    }

    private void Window(File file, Player player, Ride ride, double now, SimContext context)
    {
        var speed = ride.Mode is RideMode.Car or RideMode.Bike ? Math.Abs(ride.Speed) : 0;
        var refused = speed >= Rules.TicketRefuse || police.NearestUnit(player.Position) > Rules.TicketGone;
        if (!refused && speed > Rules.TicketStop && now < file.TicketUntil) return;
        var amount = file.Ticket;
        file.Ticket = 0;
        if (refused)
        {
            context.Publish(new PoliceNotice(player.Id, PoliceText.TicketRefused));
            context.Publish(new PoliceOffence(player.Id, Offence.RefusedFine, player.Position));
        }
        // paid now, or later by post: the same amount, no star
        else Charge(player.Id, amount, file.TicketReason, context);
    }

    private void Charge(PlayerId player, long amount, TextKey reason, SimContext context)
    {
        var fine = Math.Min(amount, wallet.Balance(player));
        if (fine <= 0 || !wallet.TrySpend(player, fine, reason, context)) return;
        context.Publish(new PlayerFined(player, fine, reason));
    }
}
