using Gde.Game.Activities;
using Gde.Game.Characters;
using Gde.Game.Controls;
using Gde.Pedestrians;
using Gde.Core;
using Gde.SideJobs;
using Gde.Game.VehicleModels;
using Gde.Vehicles;
using Gde.Game.Ui;
using Gde.Game.Nature;
using Gde.World;
using Godot;

namespace Gde.Game.SideJobs;

/// <summary>Start points, goal markers and the screen layer of the side jobs.</summary>
public sealed partial class SideJobsView : Node3D
{
    private const double SpotRange = 400, MarkerRange = 1500;
    private const int DotCount = 24, PropCount = 32;

    private readonly SideJobController _controller;
    private readonly Func<TextKey, string> _translate;
    private readonly List<(SideJobDef Job, Node3D Node)> _spots = [];
    private readonly Node3D[] _dots = new Node3D[DotCount];
    private Node3D _goal = null!;
    private readonly MeshInstance3D[] _props = new MeshInstance3D[PropCount];
    private readonly (Mesh Mesh, float Lift)[] _propMeshes = new (Mesh, float)[7];
    private readonly Carried _atMarker = new(), _aboard = new();
    private CharacterRenderer? _people;
    private readonly Node3D[] _apples = new Node3D[PropCount];
    private Label _prompt = null!, _message = null!;
    private JobCard _card = null!;
    private readonly JobCard.Neighbours _hud = new();
    private MeterBar _meter = null!;
    private double _textWait;

    public SideJobController Controller => _controller;

    /// <summary>What the player drives, for the passenger getting in.</summary>
    public Func<BoardVehicle?>? Car { get; set; }

    /// <summary>Where a vehicle is now, so a door does not stay behind when it drives off.</summary>
    public Func<long, WorldPos?>? VehicleAt { get; set; }

    public SideJobsView() => throw new NotSupportedException();

    public SideJobsView(SideJobController controller, Func<TextKey, string> translate) => (_controller, _translate) = (controller, translate);

    public override void _Ready()
    {
        // jobs that share a start spot share the marker
        foreach (var spot in _controller.Jobs.Data.Jobs.Values.GroupBy(j => j.Start))
        {
            var node = SpotMarker(string.Join('\n', spot.Select(j => _controller.NameOf(j.Id))));
            var job = spot.First();
            _spots.Add((job, node));
            AddChild(node);
        }
        var goal = Unshaded(new Color(1f, 0.55f, 0.05f, 0.4f));
        _goal = new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 1.6f, BottomRadius = 1.6f, Height = 50, RadialSegments = 12 }, MaterialOverride = goal, Visible = false };
        AddChild(_goal);
        var dot = new CylinderMesh { TopRadius = 0.5f, BottomRadius = 0.5f, Height = 5, RadialSegments = 8 };
        var dotMaterial = Unshaded(new Color(1f, 0.85f, 0.2f, 0.6f));
        for (var i = 0; i < DotCount; i++) AddChild(_dots[i] = new MeshInstance3D { Mesh = dot, MaterialOverride = dotMaterial, Visible = false });
        PropMeshes();
        for (var i = 0; i < PropCount; i++)
        {
            AddChild(_props[i] = new MeshInstance3D { Visible = false });
            // only the trailer reads this: white paint, parked
            Models.Apply(_props[i], Models.DefaultPaint(ModelRegister.Spec("koeloplegger")), VehicleLights.Off);
            _props[i].AddChild(_apples[i] = ModelRegister.Node(ModelRegister.Apples));
        }
        Screen();
    }

    // simple blocks in the low-poly style; the length runs along x, like a heading of zero
    private void PropMeshes()
    {
        void Make(SideJobPropKind kind, Vector3 size, Color colour, float lift) =>
            _propMeshes[(int)kind] = (new BoxMesh { Size = size, Material = new StandardMaterial3D { AlbedoColor = colour } }, lift);
        // a bicycle is the fleet's own, painted by where it stands (below)
        _propMeshes[(int)SideJobPropKind.Bike] = (BikeModels.Mesh("stadsfiets", BikeDetail.Near), 0);
        _propMeshes[(int)SideJobPropKind.Trailer] = (Models.Mesh(ModelRegister.Spec("koeloplegger")), 0);
        Make(SideJobPropKind.Thing, new Vector3(0.55f, 0.55f, 0.55f), new Color(0.72f, 0.57f, 0.37f), 0.28f);
        Make(SideJobPropKind.Letterbox, new Vector3(0.3f, 1.1f, 0.4f), new Color(0.8f, 0.3f, 0.1f), 0.55f);
        Make(SideJobPropKind.PaperBin, new Vector3(1.4f, 1.4f, 1.4f), new Color(0.15f, 0.35f, 0.6f), 0.7f);
        var fruit = TreeMeshes.Get(TreeSpecies.Of(InstanceKind.FruitTree)!, true);
        _propMeshes[(int)SideJobPropKind.Tree] = (fruit, 0);
        _propMeshes[(int)SideJobPropKind.RipeTree] = (fruit, 0);
    }

    private static StandardMaterial3D Unshaded(Color colour) =>
        new() { AlbedoColor = colour, Transparency = BaseMaterial3D.TransparencyEnum.Alpha, ShadingMode = BaseMaterial3D.ShadingModeEnum.Unshaded };

    private static Node3D SpotMarker(string title)
    {
        var node = new Node3D { Visible = false };
        var material = Unshaded(new Color(Map.MapStyle.Job, 0.85f));
        node.AddChild(new MeshInstance3D { Mesh = new TorusMesh { InnerRadius = 1.8f, OuterRadius = 2.2f }, Position = new Vector3(0, 0.15f, 0), MaterialOverride = material });
        node.AddChild(new MeshInstance3D { Mesh = new CylinderMesh { TopRadius = 0.08f, BottomRadius = 0.08f, Height = 3 }, Position = new Vector3(0, 1.5f, 0), MaterialOverride = material });
        node.AddChild(Ui.WorldText.Marker(title, 3.6f));
        return node;
    }

    private void Screen()
    {
        var layer = new CanvasLayer();
        AddChild(layer);
        var root = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        layer.AddChild(root);
        SafeArea.Keep(root, Inset.Hud);

        // not in the zones of the HUD: route B puts those top left, and this card stands top right
        var corner = new Control { MouseFilter = Control.MouseFilterEnum.Ignore };
        layer.AddChild(corner);
        SafeArea.Keep(corner, Inset.Hud);
        _meter = new MeterBar { CustomMinimumSize = new Vector2(237, 27), Visible = false };
        _card = new JobCard(_meter);
        _card.Hang(corner);
        JobCard.Words(key => _translate(new TextKey(key)));

        _message = Centred(root, 30, 0.2f, 0.18f, 0.8f, 0.3f);
        _prompt = Centred(root, 22, 0.2f, 0.56f, 0.8f, 0.76f);
        UiZones.Adopt(_message, UiZone.Top, UiTheme.ButtonSize);
        UiZones.Adopt(_prompt, UiZone.Bottom);
    }

    private static void Place(Control root, Control child, float left, float top, float right, float bottom)
    {
        child.MouseFilter = Control.MouseFilterEnum.Ignore;
        root.AddChild(child);
        (child.AnchorLeft, child.AnchorTop, child.AnchorRight, child.AnchorBottom) = (left, top, right, bottom);
    }

    private static Label Centred(Control root, int size, float left, float top, float right, float bottom)
    {
        var label = new Label { HorizontalAlignment = HorizontalAlignment.Center, AutowrapMode = TextServer.AutowrapMode.WordSmart };
        UiTheme.SetSize(label, size);
        label.ThemeTypeVariation = "WorldLabel";
        Place(root, label, left, top, right, bottom);
        return label;
    }

    /// <summary>Call once per frame after the camera and player have been placed. Coordinates are world metres.</summary>
    private Node3D? _soupPot, _baleWagon;

    // what the rides carry behind them (game/js/sidejobprops3d.js): the soup on the bike, the bales behind the tractor
    private void RideProps(string job, double? quality, double originX, double originY)
    {
        if (job == "fietssoep" && _soupPot is null)
        {
            AddChild(_soupPot = new Node3D());
            Part(_soupPot, new CylinderMesh { TopRadius = 0.24f, BottomRadius = 0.2f, Height = 0.32f }, new Color("b23b30"), Vector3.Zero);
            Part(_soupPot, new CylinderMesh { TopRadius = 0.26f, BottomRadius = 0.26f, Height = 0.05f }, new Color("c8c8c8"), new Vector3(0, 0.19f, 0));
        }
        if (job == "balenrit" && _baleWagon is null)
        {
            AddChild(_baleWagon = new Node3D());
            Part(_baleWagon, new BoxMesh { Size = new Vector3(4.2f, 0.18f, 2.2f) }, new Color("5b4330"), new Vector3(0, 0.8f, 0));
            foreach (var side in (ReadOnlySpan<float>)[-1.15f, 1.15f])
                Part(_baleWagon, new CylinderMesh { TopRadius = 0.45f, BottomRadius = 0.45f, Height = 0.25f }, new Color("1f2226"), new Vector3(0, 0.45f, side), alongZ: true);
            for (var i = 0; i < 10; i++)
                Part(_baleWagon, new CylinderMesh { TopRadius = 0.5f, BottomRadius = 0.5f, Height = 0.95f }, new Color("d8b24a"), new Vector3(-1.6f + i % 5 * 0.8f, i < 5 ? 1.35f : 2.2f, 0), alongZ: true).Name = "Bale" + i;
        }
        var (at, heading) = _controller.Pose;
        Vector3 Behind(double metres, double lift) => new((float)(at.X - Math.Cos(heading) * metres - originX), (float)(at.Height + lift), (float)(at.Y - Math.Sin(heading) * metres - originY));
        if (_soupPot is not null && (_soupPot.Visible = job == "fietssoep")) _soupPot.Position = Behind(0.75, 0.95);
        if (_baleWagon is null || !(_baleWagon.Visible = job == "balenrit")) return;
        _baleWagon.Position = Behind(5.2, 0);
        _baleWagon.Rotation = new Vector3(0, (float)-heading, 0);
        // a bale that slid off is gone from the wagon
        for (var i = 0; i < 10; i++) _baleWagon.GetNode<Node3D>("Bale" + i).Visible = i < (quality ?? 1) * 10;
    }

    private Node3D? _ship, _quay;
    private string _shipJob = "";

    // the barge "De Drie Zusters" and the coaster around the boat one steers, and the quay one is heading for (game/js/sidejob_binnenvaart.js, sidejob_zeeschip.js)
    private void ShipProps(string job, WorldPos? goal, double originX, double originY)
    {
        var barge = job == "binnenvaart";
        var sails = barge || job.StartsWith("zeeschip", StringComparison.Ordinal);
        if (sails && _shipJob != job)
        {
            _ship?.QueueFree();
            AddChild(_ship = new Node3D());
            _shipJob = job;
            float length = barge ? 38 : 60, width = barge ? 5.2f : 10;
            var key = barge ? "boot-kempenaar" : "boot-zeeVracht";
            var box = Models.Extra(key).GetAabb().Size;
            var hull = ModelRegister.Extra(key, new Color(barge ? "1f4f3a" : "6b2a24"));
            var across = width / box.X;
            hull.Transform = new Transform3D(ModelRegister.AlongX * Basis.FromScale(new Vector3(across, across, length / box.Z)), Vector3.Zero);
            _ship.AddChild(hull);
        }
        if (_ship is not null && (_ship.Visible = sails))
        {
            var (at, heading) = _controller.Pose;
            _ship.Position = new Vector3((float)(at.X - originX), (float)at.Height, (float)(at.Y - originY));
            _ship.Rotation = new Vector3(0, (float)-heading, 0);
        }
        if (sails && _quay is null)
        {
            AddChild(_quay = new Node3D());
            Part(_quay, new BoxMesh { Size = new Vector3(18, 0.6f, 3) }, new Color("7a6a56"), new Vector3(0, 0.3f, 0));
            for (var i = -2; i <= 2; i++) Part(_quay, new CylinderMesh { TopRadius = 0.16f, BottomRadius = 0.2f, Height = 0.6f }, new Color("2c3036"), new Vector3(i * 3.8f, 0.9f, 1.2f));
        }
        if (_quay is null || !(_quay.Visible = sails && goal is not null)) return;
        _quay.Position = new Vector3((float)(goal!.Value.X - originX), (float)goal.Value.Height, (float)(goal.Value.Y - originY));
    }

    private static MeshInstance3D Part(Node3D parent, Mesh mesh, Color colour, Vector3 at, bool alongZ = false)
    {
        var part = new MeshInstance3D { Mesh = mesh, MaterialOverride = new StandardMaterial3D { AlbedoColor = colour }, Position = at };
        if (alongZ) part.Rotation = new Vector3(Mathf.Pi / 2, 0, 0);
        parent.AddChild(part);
        return part;
    }

    public void UpdateFrame(double delta, double originX, double originY, double focusX, double focusY)
    {
        _controller.Update(delta);
        var view = _controller.View;
        var working = _controller.Working;
        foreach (var (job, node) in _spots)
            Put(node, !working && Math.Abs(job.Spot[0] - focusX) < SpotRange && Math.Abs(job.Spot[1] - focusY) < SpotRange, job.Spot[0], job.Spot[1], 0);
        var goal = working ? view.Marker : null;
        // a far goal stands at the edge of what is drawn, in its own direction
        if (goal is { } g)
        {
            var (dx, dy) = (g.X - focusX, g.Y - focusY);
            var k = Math.Min(1, MarkerRange / Math.Max(1, Math.Sqrt(dx * dx + dy * dy)));
            Put(_goal, true, focusX + dx * k, focusY + dy * k, 25);
        }
        else _goal.Visible = false;
        for (var i = 0; i < DotCount; i++)
        {
            var on = working && i < view.Dots.Count;
            Put(_dots[i], on, on ? view.Dots[i].Where.X : 0, on ? view.Dots[i].Where.Y : 0, 2.5f);
        }

        for (var i = 0; i < PropCount; i++)
        {
            var on = working && i < view.Props.Count;
            _props[i].Visible = on;
            if (!on) continue;
            var prop = view.Props[i];
            var (mesh, lift) = _propMeshes[(int)prop.Kind];
            if (prop.Kind != SideJobPropKind.Bike && _props[i].Mesh != mesh) _props[i].Mesh = mesh;
            // without a height of its own a prop stands on the ground the player is on
            var ground = prop.Where.Height != 0 ? prop.Where.Height : _controller.Pose.Position.Height;
            Put(_props[i], true, prop.Where.X, prop.Where.Y, (float)ground + lift);
            // the trailer looks along +Z, a heading of zero along +X
            _props[i].Rotation = new Vector3(0, (float)-prop.Heading + (prop.Kind == SideJobPropKind.Trailer ? Mathf.Pi / 2 : 0), 0);
            _apples[i].Visible = prop.Kind == SideJobPropKind.RipeTree;
            if (prop.Kind != SideJobPropKind.Bike) continue;
            var bike = StandingBikes.At(prop.Where.X, prop.Where.Y);
            _props[i].Mesh = BikeModels.Mesh(bike.Model, BikeDetail.Near);
            Models.Apply(_props[i], BikeModels.Paint(bike.Paint), VehicleLights.Off);
            _props[i].Rotation += new Vector3(0, Mathf.Pi / 2, 0);
        }

        RideProps(working ? view.Job : "", view.Quality, originX, originY);
        ShipProps(working ? view.Job : "", goal, originX, originY);
        // the soup has somebody waiting for it at every door
        var waiting = working && goal is not null ? view.Job == "fietssoep" ? SideJobLoad.Person : view.AtMarker : SideJobLoad.None;
        var riding = working ? view.Aboard : SideJobLoad.None;
        _atMarker.Show(this, waiting);
        if (goal is { } load) Put(_atMarker.Node, _atMarker.Node.Visible, load.X, load.Y, (float)load.Height);
        _aboard.Show(this, riding);
        if (_aboard.Node.Visible)
        {
            // behind the driver, riding along: on the back of a bike it shows, in a closed cab it does not
            var (at, heading) = _controller.Pose;
            Put(_aboard.Node, true, at.X - Math.Cos(heading) * 0.8, at.Y - Math.Sin(heading) * 0.8, (float)at.Height + 0.55f);
            _aboard.Node.Rotation = new Vector3(0, (float)(Math.PI / 2 - heading), 0);
        }
        Passengers(delta, originX, originY, focusX, focusY, waiting == SideJobLoad.Person ? goal : null, riding == SideJobLoad.Person);

        _meter.Show(working ? view.Meter : null, view.MeterFrom, view.MeterTo);
        _message.Text = _controller.Message;
        var invitation = _controller.Invitation;
        // the texts are built a few times a second; the markers and the bar move every frame
        if ((_textWait -= delta) <= 0)
        {
            _textWait = 0.1;
            var spot = invitation.Length > 0 ? "" : _controller.Prompt();
            Offer = spot;
            // a closed job says why without a key and stays where it was
            var inWorld = Gde.Game.Interaction.PromptStyle.InWorld && Gde.Ui.PromptParts.Parse(spot).Keys.Count > 0;
            _prompt.Text = invitation.Length > 0 ? invitation : inWorld ? "" : spot;
            _card.Below(_hud.Corner(this));
            _card.Show(_controller.Card(_controller.Goal is not { } aim || _hud.BarSays(this, aim.Title)));
        }

        void Put(Node3D node, bool visible, double x, double y, float height)
        {
            node.Visible = visible;
            if (visible) node.Position = new Vector3((float)(x - originX), height, (float)(y - originY));
        }
    }

    /// <summary>The words at a start spot, for the prompt in the world.</summary>
    public string Offer { get; private set; } = "";

    public void Handle(IEvent happened) => _controller.Handle(happened);

    /// <summary>Give the job the input first; false means the game may use it.</summary>
    public bool HandleInput(InputEvent happened)
    {
        var input = GameInput.Shared;
        bool Is(string action) => input.Pressed(happened, action);
        var used = Is("foot_interact") || Is("vehicle_interact") ? _controller.Input(SideJobInput.Use)
            : Is("activity_yes") ? _controller.Input(SideJobInput.Yes)
            : Is("activity_no") ? _controller.Input(SideJobInput.No)
            : Is("menu_up") ? _controller.Input(SideJobInput.Up)
            : Is("menu_down") ? _controller.Input(SideJobInput.Down)
            : Is("menu_left") ? _controller.Input(SideJobInput.Other, -1)
            : Is("menu_right") ? _controller.Input(SideJobInput.Other, 1)
            : Is("minigame_quit") ? _controller.Input(SideJobInput.Quit)
            : happened is InputEventKey { Pressed: true, PhysicalKeycode: >= Key.Key1 and <= Key.Key5 } key
                && _controller.Input(SideJobInput.Choice, (int)(key.PhysicalKeycode - Key.Key1) + 1);
        if (used) _textWait = 0;
        return used;
    }

    private const long Waiting = 1, Riding = 2;
    private readonly BoardingWatch _fare = new();
    private WorldPos _fareAt;
    private const int Passenger = 4127;

    // the passenger of a job: a real figure, waiting at the marker or on the seat behind the driver
    private void Passengers(double delta, double originX, double originY, double focusX, double focusY, WorldPos? waiting, bool riding)
    {
        if (_people is null)
        {
            if (waiting is null && !riding) return;
            AddChild(_people = CharacterRenderer.CreateStreet(Characters.StreetChannel.SideJobs));
        }
        _people.Begin();
        _fare.Where ??= id => VehicleAt?.Invoke(id);
        var now = Time.GetTicksMsec() / 1000.0;
        var (car, angle) = _controller.Pose;
        // the passenger uses the right rear door of whatever the player drives, when the job has a vehicle
        var sat = riding ? Car?.Invoke() : null;
        if (waiting is { } stood) _fareAt = stood;
        // after the ride they step out beside the car
        else if (!riding) _fareAt = new WorldPos(car.X - Math.Sin(angle) * 3, car.Y + Math.Cos(angle) * 3, car.Height);
        _fare.Observe(Riding, sat, 1, _fareAt, now);
        if (_fare.TryPose(Riding, now, out var pose))
        {
            var (action, pace) = VehicleDoorView.ActionOf(pose);
            _people.Set(Riding, pose.At, pose.Heading, pace, Passenger, AgeGroup.Adult, action);
            _people.Limbs(Riding, pose.Body);
            _people.Draw(1, originX, originY, GetViewport().GetCamera3D(), (float)delta);
            return;
        }
        if (waiting is { } at)
            _people.Set(Waiting, at, Math.Atan2(focusY - at.Y, focusX - at.X), 0, Passenger, AgeGroup.Adult, CharacterAction.Wave);
        if (riding)
        {
            var seat = new WorldPos(car.X - Math.Cos(angle) * 0.6, car.Y - Math.Sin(angle) * 0.6, car.Height + 0.85 - _people.SeatContact(Passenger));
            _people.Set(Riding, seat, angle, 0, Passenger, AgeGroup.Adult, CharacterAction.Passenger);
        }
        _people.Draw(1, originX, originY, GetViewport().GetCamera3D(), (float)delta);
    }

    /// <summary>The cargo of a job as a model, built when the kind changes.</summary>
    private sealed class Carried
    {
        private SideJobLoad _kind;
        public Node3D Node { get; } = new() { Visible = false };

        public void Show(Node parent, SideJobLoad kind)
        {
            if (Node.GetParent() is null) parent.AddChild(Node);
            Node.Visible = kind is not (SideJobLoad.None or SideJobLoad.Person);
            if (kind == _kind) return;
            _kind = kind;
            foreach (var child in Node.GetChildren()) child.QueueFree();
            if (!Node.Visible) return;
            var colour = new StandardMaterial3D { AlbedoColor = kind == SideJobLoad.Parcels ? new Color(0.65f, 0.5f, 0.3f) : new Color(0.4f, 0.3f, 0.18f) };
            var size = kind == SideJobLoad.Parcels ? 0.35f : 0.6f;
            foreach (var at in new[] { new Vector3(0, size / 2, 0), new Vector3(size, size / 2, 0), new Vector3(size / 2, size * 1.5f, 0) })
                Node.AddChild(new MeshInstance3D { Mesh = new BoxMesh { Size = Vector3.One * (size * 0.95f) }, MaterialOverride = colour, Position = at - new Vector3(size / 2, 0, 0) });
        }
    }

    private sealed partial class MeterBar : Control
    {
        private double _value, _from, _to;

        public void Show(double? value, double from, double to)
        {
            Visible = value is not null;
            (_value, _from, _to) = (value ?? 0, from, to);
            if (Visible) QueueRedraw();
        }

        public override void _Draw()
        {
            var size = Size;
            DrawRect(new Rect2(Vector2.Zero, size), new Color(0.1f, 0.1f, 0.12f));
            if (_to > _from) DrawRect(new Rect2((float)_from * size.X, 0, (float)(_to - _from) * size.X, size.Y), new Color(0.15f, 0.65f, 0.25f));
            DrawRect(new Rect2((float)Math.Clamp(_value, 0, 1) * size.X - 2, -2, 4, size.Y + 4), Colors.White);
        }
    }

    /// <summary>The marker labels for a map: the goal of the running shift, or the start points.</summary>
    /// <summary>A job is running.</summary>
    public bool Working => _controller.Working;

    public void CopyMapMarkers(List<(WorldPos Where, string Label)> into)
    {
        into.Clear();
        if (!_controller.Working)
        {
            foreach (var job in _controller.Jobs.Data.Jobs.Values) into.Add((job.Start, _controller.NameOf(job.Id)));
            return;
        }
        var view = _controller.View;
        if (view.Marker is { } marker) into.Add((marker, _translate(view.Goal)));
        foreach (var dot in view.Dots) into.Add((dot.Where, _translate(dot.Label)));
    }
}
