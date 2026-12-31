using Gde.Game.Controls;
using Gde.Combat;
using Gde.Core;
using Gde.Game.Ui;
using Godot;

namespace Gde.Game.Combat;

/// <summary>
/// Combat on screen and on the controls for the local player. Wiring: add it as a child of the game scene,
/// pass <see cref="Command"/> to the simulation, give every event of a tick to <see cref="Handle"/>, call
/// <see cref="Refresh"/> at the end of every frame and move the player on <see cref="Relocate"/>.
/// </summary>
public partial class CombatView : Node
{
    private sealed record Drop(int Id, string Weapon, WorldPos Where, double Until, Node3D Model);

    private const double WheelCooldown = 0.12;
    private const float ScopeFov = 18;

    /// <summary>The field of view and how much the view kicks, from the settings.</summary>
    public float Fov { get; set; } = 70;
    public float Shake { get; set; } = 1;

    private readonly CombatSystem _combat;
    private readonly CombatCatalog _catalog;
    private readonly CombatSurroundings _around;
    private readonly Texts _texts;
    private readonly PlayerId _me;
    private readonly Node3D _walker;
    private readonly Camera3D _camera;
    private FirstPersonHands? _hands;
    public bool ThroughOwnEyes { get; set; }
    private readonly CombatOptions _options = CombatOptions.Shared;
    private readonly List<Drop> _drops = [];
    private CombatEffects _effects = null!;
    private CombatHud _hud = null!;
    private Node3D _hand = null!;
    private Node3D? _model;
    private double _recoil = 1;
    private int _barrel;
    // the new weapon comes up from the hip
    private double _raise;
    private const double RaiseSeconds = 0.22;
    private string _shown = "fists";
    private IReadOnlyList<Player> _players = [];
    private bool _attack, _block, _blockSent, _blocked = true, _driving, _sendSettings = true;
    private double _originX, _originY, _yaw, _swing, _kick, _wheelWait, _now, _speed, _turnPending;
    private WorldPos _at;

    public event Action<ICommand>? Command;
    /// <summary>The player comes round somewhere else (hospital): move the walker there, out of any car.</summary>
    public event Action<WorldPos>? Relocate;

    public CombatView(CombatSystem combat, CombatCatalog catalog, CombatSurroundings around, Texts texts, PlayerId me, Node3D walker, Camera3D camera)
    {
        (_combat, _catalog, _around, _texts, _me, _walker, _camera) = (combat, catalog, around, texts, me, walker, camera);
    }

    /// <summary>No walking while down.</summary>
    public bool Downed => _combat.IsDowned(_me);

    /// <summary>Health and armour as a share of the most there is, and the weapon that is no bare hand.</summary>
    public int HealthPercent => (int)Math.Ceiling(100 * _combat.View(_me).Health / _catalog.Rules.MaxHealth);
    public int ArmorPercent => (int)Math.Ceiling(100 * _combat.View(_me).Armor / _catalog.Rules.MaxArmor);
    public (string Name, int Rounds)? Held => Weapon is { Kind: not WeaponKind.Melee } gun ? (_texts[gun.Name], _combat.View(_me).Rounds) : null;

    /// <summary>Multiply the walking pace by this: hurt and hungry players are slower.</summary>
    public double WalkFactor => _combat.View(_me).WalkFactor;

    /// <summary>Set to false while the number keys mean something else (a story choice).</summary>
    public bool SlotKeys { get; set; } = true;

    /// <summary>A guest does not run the fight: the flights are drawn from the word of the throw.</summary>
    public Func<bool>? Watching { get; init; }

    private readonly List<(double X, double Y, double Height, double VelX, double VelY, double VelUp, bool Rocket, double Age)> _flights = [];

    private void Fly(double delta)
    {
        for (var i = _flights.Count - 1; i >= 0; i--)
        {
            var f = _flights[i];
            f.Age += delta;
            f.VelUp -= (f.Rocket ? f.Age < 0.5 ? 2 : 5.9 : 9.81) * delta;
            f.X += f.VelX * delta;
            f.Y += f.VelY * delta;
            f.Height += f.VelUp * delta;
            // a can lies fizzing until its fuse is through
            if (f.Height <= 0) (f.Height, f.VelX, f.VelY, f.VelUp) = (0, 0, 0, 0);
            if (f.Age >= (f.Rocket ? 1.7 : 2.4)) _flights.RemoveAt(i);
            else _flights[i] = f;
        }
    }

    // the can and the rocket themselves (game/js/throwables.js)
    private readonly List<MeshInstance3D> _thrown = [];
    private CylinderMesh? _can, _rocket;

    private void ShowThrown()
    {
        var count = _combat.ThrownCount + _flights.Count;
        while (_thrown.Count < count)
        {
            var node = new MeshInstance3D();
            _thrown.Add(node);
            AddChild(node);
        }
        for (var i = 0; i < _thrown.Count; i++)
        {
            var node = _thrown[i];
            node.Visible = i < count;
            if (!node.Visible) continue;
            var (x, y, height, rocket, age) = i < _combat.ThrownCount ? _combat.InFlight(i)
                : _flights[i - _combat.ThrownCount] is var f ? (f.X, f.Y, f.Height, f.Rocket, f.Age) : default;
            node.Mesh = rocket
                ? _rocket ??= new CylinderMesh { TopRadius = 0, BottomRadius = 0.07f, Height = 0.45f, Material = new StandardMaterial3D { AlbedoColor = new Color("d63a2a"), EmissionEnabled = true, Emission = new Color("ff8a30") } }
                : _can ??= new CylinderMesh { TopRadius = 0.16f, BottomRadius = 0.16f, Height = 0.42f, Material = new StandardMaterial3D { AlbedoColor = new Color("8f969c"), Metallic = 0.6f, Roughness = 0.45f } };
            node.Position = new Vector3((float)(x - _originX), (float)height + 0.16f, (float)(y - _originY));
            // the can tumbles while it flies
            node.Rotation = new Vector3(rocket ? 0 : height > 0 ? (float)age * 7 : Mathf.Pi / 2, 0, 0);
        }
    }

    public override void _Ready()
    {
        AddChild(_effects = new CombatEffects());
        AddChild(_hud = new CombatHud(_texts));
        _hud.Chosen(_options);
        _hud.Cue += (key, gain) => Cue?.Invoke(key, gain);
        _hud.NoFlashes = NoFlashes;
        _hud.DifficultyChosen += difficulty =>
        {
            _options.Difficulty = difficulty;
            ChangedSettings();
        };
        // the right hand of a walker that faces +Z
        _walker.AddChild(_hand = new Node3D { Position = new Vector3(-0.36f, 1.0f, 0.1f) });
    }

    // the hands and the weapon hang on the walker and the camera, which stay when this view goes
    public override void _ExitTree()
    {
        if (IsInstanceValid(_hand)) _hand.QueueFree();
        if (_hands is { } hands && IsInstanceValid(hands)) hands.QueueFree();
    }

    /// <summary>The difficulty chosen for a new game.</summary>
    public Gde.Combat.Difficulty Difficulty => _options.Difficulty;

    public void Choose(Gde.Combat.Difficulty difficulty)
    {
        _options.Difficulty = difficulty;
        _hud.Chosen(_options);
        ChangedSettings();
    }

    public event Action<string, double>? Cue;

    public bool NoFlashes
    {
        get;
        set
        {
            field = value;
            if (_hud is not null) _hud.NoFlashes = value;
        }
    }

    private void ChangedSettings()
    {
        _options.Save();
        _sendSettings = true;
    }

    private void Send(ICommand command) => Command?.Invoke(command);

    private bool Scoped => _block && !_driving && !Downed && Weapon.Scope;

    private WeaponDef Weapon => _catalog.Find(_shown) ?? _catalog.Fists;

    private double Aim => Math.PI / 2 - _yaw;

    /// <summary>Distance to where the middle of the screen meets the ground, for throwing.</summary>
    private double AimDistance()
    {
        var forward = -_camera.GlobalBasis.Z;
        if (forward.Y > -0.02f) return 0;
        var hit = _camera.GlobalPosition + forward * ((_camera.GlobalPosition.Y - (float)_at.Height) / -forward.Y);
        return new Vector2(hit.X - (float)(_at.X - _originX), hit.Z - (float)(_at.Y - _originY)).Length();
    }

    private void SendAttack() => Send(new AttackCommand(_me, _attack, FireAim(), false, _speed, Assist.LockedDistance(_at) ?? AimDistance()));

    /// <summary>Releasing always counts, also when a menu or a game opened in between.</summary>
    public void Release(InputEvent happened)
    {
        if (!_attack || !GameInput.Shared.Released(happened, "foot_attack")) return;
        _attack = false;
        SendAttack();
    }

    /// <summary>
    /// The weapon keys. The game calls this only on foot and when nothing else wants the key, so it is no input
    /// callback of its own: a child node would take the keys before the game sees them.
    /// </summary>
    public bool Press(InputEvent happened)
    {
        var input = GameInput.Shared;
        bool Is(string action) => input.Pressed(happened, action);
        if (_blocked || Downed || (happened is InputEventMouseButton && !MouseGrab.Looking)) return false;
        if (Is("foot_attack") && !_driving)
        {
            _attack = true;
            TurnToSwing();
            SendAttack();
        }
        else if (Is("foot_aim_next") && _block) _nextTarget = true;
        else if (Is("foot_weapon_next") || Is("foot_weapon_prev"))
        {
            if (_wheelWait > 0) return true;
            _wheelWait = WheelCooldown;
            Send(new CycleWeaponCommand(_me, Is("foot_weapon_next") ? 1 : -1));
        }
        else if (Is("foot_passive")) Send(new PassiveCommand(_me, !_combat.View(_me).Passive));
        else if (Is("foot_interact") && !_driving && Reachable() is not null) Send(new PickupWeaponCommand(_me));
        else
        {
            var slot = 0;
            while (slot < 4 && !Is("foot_weapon_" + (slot + 1))) slot++;
            if (slot == 4 || !SlotKeys) return false;
            Send(new WeaponSlotCommand(_me, slot + 1));
        }
        return true;
    }

    /// <summary>A saved game was loaded: what lay on the street and what was held down belong to the old one.</summary>
    public void Reset()
    {
        foreach (var drop in _drops) drop.Model.QueueFree();
        _drops.Clear();
        _attack = _block = _blockSent = false;
        _sendSettings = true;
        _dead.Clear();
        _barrel = 0;
        _assist?.Clear();
    }

    /// <summary>The weapon within reach, for the prompt in the world.</summary>
    public (string Prompt, double X, double Y)? Lying { get; private set; }

    private Drop? Reachable()
    {
        foreach (var drop in _drops)
            if (drop.Where.DistanceTo(_at) <= _catalog.Rules.Drops.Reach) return drop;
        return null;
    }

    private string PlayerName(PlayerId? id)
    {
        foreach (var player in _players)
            if (player.Id == id) return player.Name;
        return "";
    }

    private WorldPos? PositionOf(PlayerId id)
    {
        foreach (var player in _players)
            if (player.Id == id) return player.Position;
        return null;
    }

    /// <summary>For the settings page of the menu.</summary>
    public Control Settings() => _hud.Settings();

    /// <summary>The gore setting of this player, also for what is drawn elsewhere.</summary>
    public bool ShowGore
    {
        get => _options.ShowGore;
        set
        {
            if (value == _options.ShowGore) return;
            _options.ShowGore = value;
            if (!value) _effects.ClearBlood();
            ChangedSettings();
        }
    }

    public void Handle(IEvent happened)
    {
        switch (happened)
        {
            case WeaponFired fired when _catalog.Find(fired.Weapon) is { } w:
                if (fired.Player == _me)
                {
                    (_kick, _swing) = (w.Kind == WeaponKind.Water ? _kick : 1, 0);
                    _recoil = CombatMath.Recoil(w);
                    // two barrels, then they break open
                    if (w.Pair > 0 && ++_barrel % w.Pair == 0) Cue?.Invoke("synth_reload", 1);
                }
                if (w.Kind == WeaponKind.Gun) _effects.Muzzle(fired.From, fired.Aim);
                if (w.Kind == WeaponKind.Throw) _effects.Lob(fired.Player, fired.From, fired.Aim, w.Speed, 3.6, false);
                else if (w.Kind == WeaponKind.Rocket) _effects.Lob(fired.Player, fired.From, fired.Aim, w.Speed, 4.2, true);
                else
                    for (var i = 0; i < w.Pellets; i++)
                        _effects.Shot(fired.Player, w.Index, fired.From, fired.Aim + (GD.Randf() - 0.5) * w.Spread, w.Speed, w.Range, w.Kind == WeaponKind.Water);
                break;
            case MeleeSwung swung when swung.Player == _me:
                _swing = 1;
                break;
            case WeaponHit hit when _catalog.Find(hit.Weapon) is { } w:
                if (w.Kind != WeaponKind.Melee) _effects.EndShot(hit.Attacker, w.Index);
                if (w.Kind == WeaponKind.Water) _effects.Splash(hit.Where);
                else if (hit.Surface == HitSurface.Wall) _effects.WallHit(hit.Where);
                else if (hit.Surface is HitSurface.Vehicle or HitSurface.Block) _effects.MetalHit(hit.Where);
                if (hit.Attacker == _me && hit.Surface is HitSurface.Body or HitSurface.Vehicle && w.Kind != WeaponKind.Water)
                {
                    _hud.HitMark();
                    if (w.Kind != WeaponKind.Melee) Cue?.Invoke("synth_hit_mark", 1);
                }
                break;
            case NpcHit npc:
                if (npc.Lethal)
                {
                    _dead[npc.Target] = _now + _catalog.Rules.NpcForgetSeconds;
                    if (npc.Attacker == _me)
                    {
                        _hud.HitMark(kill: true);
                        Cue?.Invoke("synth_kill", 1);
                    }
                }
                if (_around.TryLocate(npc.Target, out var where)) _effects.BodyHit(where, npc.DirX, npc.DirY, _options.ShowGore, npc.Lethal);
                break;
            case Gde.Wildlife.AnimalRunOver { Again: false } animal:
                _effects.BodyHit(animal.Where, Math.Cos(animal.Heading), Math.Sin(animal.Heading), _options.ShowGore, animal.Small);
                break;
            case Gde.Pedestrians.PedestrianRunOver run:
                _effects.BodyHit(run.Where, run.DirX, run.DirY, _options.ShowGore && run.Speed >= Gde.Pedestrians.PedestrianSystem.FlingSpeed, run.Dead);
                break;
            case PlayerHurt { Blocked: false, Kind: DamageKind.Melee or DamageKind.Bullet or DamageKind.Vehicle or DamageKind.Blast } hurt
                when PositionOf(hurt.Player) is { } body:
                // a police bullet (nobody's, hence By is null) never draws blood
                _effects.BodyHit(body, hurt.DirX, hurt.DirY, _options.ShowGore && (hurt.By is not null || hurt.Kind != DamageKind.Bullet), false);
                break;
            case Lobbed thrown when Watching?.Invoke() ?? false:
                _flights.Add((thrown.X, thrown.Y, 1.4, thrown.VelX, thrown.VelY, thrown.VelUp, thrown.Rocket, 0));
                break;
            case Explosion blast:
                // the one that went off is the flight nearest the bang
                if (_flights.Count > 0) _flights.RemoveAt(Enumerable.Range(0, _flights.Count).MinBy(i => Math.Pow(_flights[i].X - blast.Where.X, 2) + Math.Pow(_flights[i].Y - blast.Where.Y, 2)));
                _effects.Explosion(blast.Where, blast.Carbid);
                break;
            case PlayerKnockedDown { ByPlayer: null } down when down.Player == _me:
                _attack = _block = false;
                _hud.Down(_catalog.Rules.DownedSeconds, down.Free);
                break;
            case MoneyChanged money when money.Player == _me && money.Delta < 0 && _hud.HospitalVisible && Downed:
                _hud.Bill(-money.Delta);
                break;
            case PlayerRevived revived when revived.Player == _me:
                _hud.Revived();
                if (revived.Move) Relocate?.Invoke(revived.Where);
                break;
            case CombatNotice notice when notice.Player == _me:
                _hud.Notice(_texts[notice.Text].Replace("{naam}", PlayerName(notice.Other)).Replace("{doel}", PlayerName(notice.Target)));
                break;
            case WeaponDropped dropped:
                var model = WeaponModels.Build(dropped.Weapon);
                AddChild(model);
                _drops.Add(new Drop(dropped.Drop, dropped.Weapon, dropped.Where, _now + _catalog.Rules.Drops.LifeSeconds, model));
                // the simulation keeps six; the oldest goes
                if (_drops.Count > 6) Remove(0);
                break;
            case WeaponPickedUp picked:
                var index = _drops.FindIndex(d => d.Id == picked.Drop);
                if (index >= 0) Remove(index);
                if (picked.Player == _me) _hud.Notice(_texts[CombatText.PickupDone]);
                break;
        }
    }

    private void Remove(int index)
    {
        _drops[index].Model.QueueFree();
        _drops.RemoveAt(index);
    }

    /// <summary>
    /// Call every frame after the camera and the walker are placed. <paramref name="blocked"/> is true while a menu,
    /// the map, the phone or loading has the controls; <paramref name="paused"/> hides the combat HUD.
    /// </summary>
    public void Refresh(IReadOnlyList<Player> players, WorldPos at, double originX, double originY, double cameraYaw, bool driving, bool blocked, bool paused, double delta)
    {
        Fly(delta);
        _speed = delta > 0 ? Math.Min(10, at.DistanceTo(_at) / delta) : 0;
        (_players, _at, _originX, _originY, _yaw, _driving, _blocked) = (players, at, originX, originY, cameraYaw, driving, blocked);
        if (!paused)
        {
            _now += delta;
            _wheelWait -= delta;
        }
        if (_sendSettings)
        {
            _sendSettings = false;
            Send(new CombatSettingsCommand(_me, _options.Difficulty, 1, _options.ShowGore));
        }
        if (blocked && _attack)
        {
            _attack = false;
            SendAttack();
        }
        _block = !blocked && GameInput.Shared.Held("foot_block");

        var view = _combat.View(_me);
        if (view.Weapon != _shown)
        {
            _shown = view.Weapon;
            _raise = 1;
            _model?.QueueFree();
            _hand.AddChild(_model = WeaponModels.Build(_shown));
        }
        var weapon = Weapon;
        TrackAim(weapon, paused ? 0 : delta);
        CameraPull += _turnPending;
        _yaw += _turnPending;
        _turnPending = 0;
        if (_attack) SendAttack();
        var blocking = _block && !driving && weapon.Kind == WeaponKind.Melee;
        if (blocking != _blockSent) Send(new BlockCommand(_me, _blockSent = blocking));

        Body(view, weapon, paused ? 0 : delta);
        Place(paused ? 0 : delta);
        var scoped = Scoped;
        _camera.Fov = scoped ? ScopeFov : Fov;
        if (scoped)
        {
            _walker.Visible = false;
            var eye = new Vector3((float)(at.X - originX), (float)at.Height + 1.6f, (float)(at.Y - originY));
            var pitch = _camera.Basis.GetEuler().X * 0.3f;
            _camera.Position = eye;
            _camera.Rotation = new Vector3(pitch, (float)cameraYaw + Mathf.Pi, 0);
        }
        if (_kick > 0) _camera.RotateObjectLocal(Vector3.Right, (float)(_kick * 0.02 * _recoil) * Shake);

        var others = 0;
        for (var i = 0; i < _players.Count; i++)
            if (_players[i].Connected) others++;
        _hud.InSession = others > 1;
        _hud.Show(view, weapon.Kind != WeaponKind.Melee, scoped, !blocked || paused, delta);
        var near = driving || blocked ? null : Reachable();
        var words = near is null ? null : string.Format(_texts[new TextKey("combatui.pickup")], _texts[_catalog.Find(near.Weapon)!.Name]);
        Lying = near is null ? null : (words!, near.Where.X, near.Where.Y);
        _hud.Pickup(Gde.Game.Interaction.PromptStyle.InWorld ? null : words);
        _hud.Visible = !paused;
        DrawLock(!paused && !blocked);
    }

    private void Body(in FighterView view, WeaponDef weapon, double delta)
    {
        _swing = Math.Max(0, _swing - delta / Math.Max(0.25, weapon.Windup * 2));
        _kick = Math.Max(0, _kick - delta * 8);
        _raise = Math.Max(0, _raise - delta / RaiseSeconds);
        if (_hands is null) _camera.AddChild(_hands = new FirstPersonHands());
        _hands.Pose(ThroughOwnEyes && !_driving && !Downed, weapon.Kind != WeaponKind.Melee, _kick, _swing, _raise);
        // whoever attacks, aims or blocks turns to where the camera looks
        if (!_driving && !view.Downed && (_attack || _block || _swing > 0 || _kick > 0))
            _walker.Rotation = new Vector3(0, (float)_yaw, 0);
        _walker.Rotation = new Vector3(view.Downed ? -Mathf.Pi / 2 : 0, _walker.Rotation.Y, 0);
        _hand.Visible = !view.Downed;
        var pitch = view.Blocking ? -1.2 : weapon.Kind == WeaponKind.Melee ? -0.5 + Math.Sin(_swing * Math.PI) * 1.7 : -_kick * 0.3 * _recoil;
        pitch += _raise * 1.1;
        _hand.Rotation = new Vector3((float)pitch, view.Blocking ? -1.0f : 0, 0);
    }

    private void Place(double delta)
    {
        for (var i = _drops.Count - 1; i >= 0; i--)
        {
            if (_now >= _drops[i].Until)
            {
                Remove(i);
                continue;
            }
            var where = _drops[i].Where;
            _drops[i].Model.Position = new Vector3((float)(where.X - _originX), (float)where.Height + 0.35f, (float)(where.Y - _originY));
            _drops[i].Model.RotateY((float)delta * 2);
        }
        _effects.Advance(delta, _originX, _originY);
        ShowThrown();
    }
}
