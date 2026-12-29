using System.Diagnostics;
using Gde.Core;
using Gde.Game.Characters;
using Gde.Game.Countryside;
using Gde.Game.Police;
using Gde.Game.VehicleModels;
using Gde.Wardrobe;
using Godot;

namespace Gde.Game;

/// <summary>
/// The riders on screen (--riders=dir): a sheet of every two wheeler and the police horse with its rider from the side
/// and from the front quarter, a sheet of the horses in their coats and gaits, a sheet of the beards, and the frame time of a crowd of cyclists, drawn as people and as
/// the baked riders of the vehicle models.
/// </summary>
public partial class Main
{
    private static readonly string[] RiderModels =
    [
        "stadsfiets", "omafiets", "transportfiets", "herenfiets", "racefiets", "mtb", "fatbike", "bakfiets", "bezorgfiets", "deelstep",
        "snorscooter", "pruttelaar", "stormvogel", "knetter", "klassieker", "landloper", "politiepaard",
    ];
    private static readonly string[] Beards = ["volbaard", "snor", "sik", "stoppels"];
    private const int CellWide = 420, CellHigh = 360, Crowd = 150, BenchFrames = 240;

    private string? _riderDir;
    private SubViewport? _riderView;
    private VehicleFleet? _riderFleet;
    private CharacterRenderer? _riderPeople;
    private Camera3D? _riderCamera;
    private Image? _riderImage;
    private int _riderStep, _riderCell, _riderFrames;
    private float _riderSpin;
    private readonly Stopwatch _riderWatch = new();
    private double _riderCpu, _riderGpu;
    private MountedHorses? _riderHorses;
    private readonly List<Node3D> _riderStable = [];

    private void ShootRiders()
    {
        if (_elapsed < 2) return;
        if (_riderView is null) SetupRiderSheet();
        switch (_riderStep)
        {
            case 0: RiderCell(); break;
            case 1: HorseCell(); break;
            case 2: BeardCell(); break;
            case 3: Bench(people: true); break;
            case 4: Bench(people: false); break;
            default:
                _riderDir = null;
                Quit();
                break;
        }
    }

    private void SetupRiderSheet()
    {
        Directory.CreateDirectory(_riderDir!);
        _riderView = new SubViewport { OwnWorld3D = true, Msaa3D = Viewport.Msaa.Msaa4X, Size = new Vector2I(CellWide, CellHigh), RenderTargetUpdateMode = SubViewport.UpdateMode.Always };
        AddChild(_riderView);
        _riderView.AddChild(new WorldEnvironment
        {
            Environment = new Godot.Environment
            {
                BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.55f, 0.66f, 0.78f),
                AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.62f, 0.68f, 0.8f), AmbientLightEnergy = 0.7f,
                TonemapMode = Godot.Environment.ToneMapper.Filmic,
            },
        });
        _riderView.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.75f, 0.6f, 0), LightEnergy = 1.2f, ShadowEnabled = true });
        _riderView.AddChild(new MeshInstance3D { Mesh = new PlaneMesh { Size = new Vector2(400, 400) }, MaterialOverride = new StandardMaterial3D { AlbedoColor = new Color(0.35f, 0.36f, 0.37f) } });
        _riderCamera = new Camera3D { Current = true };
        _riderView.AddChild(_riderCamera);
        _riderView.AddChild(_riderPeople = CharacterRenderer.Create());
        var holder = new Node3D();
        _riderView.AddChild(holder);
        _riderFleet = new VehicleFleet(holder, _session.VehicleCatalog) { Riders = _riderPeople };
        _riderView.AddChild(_riderHorses = new MountedHorses(GamePaths.Asset("models", "dieren")));
        _riderImage = Image.CreateEmpty(CellWide * 6, CellHigh * ((RiderModels.Length * 2 + 5) / 6), false, Image.Format.Rgb8);
        RenderingServer.ViewportSetMeasureRenderTime(_riderView.GetViewportRid(), true);
    }

    private void Shoot(Image sheet, int cell, int wide)
    {
        var shot = _riderView!.GetTexture().GetImage();
        shot.Convert(Image.Format.Rgb8);
        sheet.BlitRect(shot, new Rect2I(0, 0, CellWide, CellHigh), new Vector2I(cell % wide * CellWide, cell / wide * CellHigh));
        _riderFrames = 0;
    }

    private void RiderCell()
    {
        var model = RiderModels[_riderCell / 2];
        var side = _riderCell % 2 == 0;
        var horse = model == "politiepaard";
        _riderPeople!.Begin();
        _riderFleet!.Begin();
        // heading east (+x of the scene)
        if (!horse) _riderFleet.Set(1000 + _riderCell / 2, model, new WorldPos(0, 0), 0, Models.PaintColor(3 + _riderCell / 2 % 6), rider: true, who: new RiderWho(_riderCell / 2 * 977 + 5));
        _riderCamera!.Position = Vector3.Zero;
        _riderHorses!.Begin();
        if (horse) _riderHorses.Set(0, Vector3.Zero, 0, 0, Vector3.Zero, _riderPeople);
        _riderHorses.End();
        var far = horse ? 5.4f : 3.9f;
        _riderCamera!.Fov = 34;
        _riderCamera.Position = side ? new Vector3(0, 1.1f, far) : new Vector3(far * 0.75f, 1.7f, far * 0.68f);
        _riderCamera.LookAt(new Vector3(0, horse ? 1.35f : 0.9f, 0));
        _riderFleet.Draw(1, 0, 0, 0, _riderCamera.Position, -_riderCamera.Basis.Z, 100);
        _riderPeople.Draw(1, 0, 0, _riderCamera, 1.0 / 60);
        if (++_riderFrames < 20) return;
        Shoot(_riderImage!, _riderCell, 6);
        if (++_riderCell < RiderModels.Length * 2) return;
        _riderImage!.SavePng(Path.Combine(_riderDir!, "rijders.png"));
        (_riderStep, _riderCell) = (1, 0);
        _riderImage = Image.CreateEmpty(CellWide * 4, CellHigh * 4, false, Image.Format.Rgb8);
        _riderHorses.Begin();
        _riderHorses.End();
        _riderFleet.Begin();
        _riderFleet.Draw(1, 0, 0, 0, _riderCamera.Position, -_riderCamera.Basis.Z, 100);
    }

    // the field horses grazing and moving, and the police horse in its gaits: two rows of each
    private void HorseCell()
    {
        var police = _riderCell >= 8;
        if (_riderFrames == 0)
        {
            foreach (var old in _riderStable) old.QueueFree();
            _riderStable.Clear();
            var meshes = new AnimalMeshes(GamePaths.Asset("models", "dieren"));
            if (!police && meshes.HorseOf(_riderCell) is { } field)
            {
                (var root, _, var player) = AnimalMeshes.Figure(field.Rig);
                _riderView!.AddChild(root);
                _riderStable.Add(root);
                var (clip, at) = (ReadOnlySpan<(string, double)>)[("idle", 0.3), ("idle2", 1.0), ("idle", 1.2), ("low", 0.8), ("eat", 1.6), ("walk", 0.4), ("trot", 0.3), ("run", 0.2)] is var poses ? poses[_riderCell] : default;
                player.Play(clip);
                player.Seek(at, true);
                player.Pause();
            }
        }
        // the officer at a standstill, walking, trotting and galloping, from the side and from the front quarter
        var speed = (_riderCell % 4) switch { 1 => 1.2, 2 => 3.0, 3 => 7.0, _ => 0.0 };
        var front = _riderCell >= 12 || (!police && _riderCell % 4 == 1);
        _riderPeople!.Begin();
        _riderHorses!.Begin();
        if (police) _riderHorses.Set(1 + _riderCell / 12, Vector3.Zero, 0, speed, Vector3.Zero, _riderPeople);
        _riderHorses.End();
        _riderCamera!.Position = front ? new Vector3(4.2f, 1.8f, 3.8f) : new Vector3(0, 1.3f, 5.6f);
        _riderCamera.LookAt(new Vector3(0, 1.2f, 0));
        _riderPeople.Draw(1, 0, 0, _riderCamera, 1.0 / 60);
        if (++_riderFrames < 24) return;
        Shoot(_riderImage!, _riderCell, 4);
        if (++_riderCell < 16) return;
        _riderImage!.SavePng(Path.Combine(_riderDir!, "paarden.png"));
        foreach (var old in _riderStable) old.QueueFree();
        _riderHorses.Begin();
        _riderHorses.End();
        (_riderStep, _riderCell) = (2, 0);
        _riderImage = Image.CreateEmpty(CellWide * 4, CellHigh * 2, false, Image.Format.Rgb8);
    }

    private void BeardCell()
    {
        var catalog = _session.Wardrobe.Catalog;
        var beard = Beards[_riderCell % 4];
        var worn = new Dictionary<string, string>(catalog.Data.DefaultWorn[Hero.Tammo.Id()]);
        worn.Remove("hat");
        worn["face"] = beard + "." + catalog.Data.Items.First(i => i.Id == beard).Colors[0];
        var style = PersonStyle.From(catalog, Hero.Tammo, worn, null);
        _riderPeople!.Begin();
        _riderPeople.Show(new PlayerId(1), new WorldPos(0, 0), (_riderCell < 4 ? 90 : 45) * Math.PI / 180, 0, style);
        _riderCamera!.Fov = 24;
        _riderCamera.Position = new Vector3(0, 1.62f * style.Height, 1.0f);
        _riderCamera.Basis = Basis.Identity;
        _riderPeople.Draw(1, 0, 0, _riderCamera, 1.0 / 60);
        if (++_riderFrames < 30) return;
        Shoot(_riderImage!, _riderCell, 4);
        if (++_riderCell < 8) return;
        _riderImage!.SavePng(Path.Combine(_riderDir!, "baarden.png"));
        _riderPeople.Hide(new PlayerId(1));
        (_riderStep, _riderCell) = (3, 0);
        _riderView!.Size = new Vector2I(1920, 1080);
        _riderView.Msaa3D = Viewport.Msaa.Msaa2X;
    }

    private void Bench(bool people)
    {
        _riderFleet!.Riders = people ? _riderPeople : null;
        _riderCamera!.Fov = 70;
        _riderCamera.Position = new Vector3(-6, 5, 14);
        _riderCamera.LookAt(new Vector3(14, 0, -6));
        _riderSpin += 1f / 60;
        _riderWatch.Restart();
        _riderPeople!.Begin();
        _riderFleet.Begin();
        for (var i = 0; i < Crowd; i++)
        {
            var model = RiderModels[i % 9];
            _riderFleet.Set(5000 + i, model, new WorldPos(i % 15 * 2.6 + _riderSpin % 1, -(i / 15) * 2.4 + 6), 0, Models.PaintColor(1 + i % 8),
                speed: 4, rider: true, who: new RiderWho(i * 977 + 5));
        }
        _riderFleet.Draw(1, 1.0 / 60, 0, 0, _riderCamera.Position, -_riderCamera.Basis.Z, 100);
        _riderPeople.Draw(1, 0, 0, _riderCamera, 1.0 / 60);
        var cpu = _riderWatch.Elapsed.TotalMilliseconds;
        // the first frames build meshes
        if (++_riderFrames > 60)
        {
            _riderCpu += cpu;
            _riderGpu += RenderingServer.ViewportGetMeasuredRenderTimeGpu(_riderView!.GetViewportRid());
        }
        if (_riderFrames < 60 + BenchFrames) return;
        var line = $"{Crowd} cyclists as {(people ? "people" : "baked riders")}: fill {_riderCpu / BenchFrames:0.00} ms cpu, render {_riderGpu / BenchFrames:0.00} ms gpu, {_riderView!.GetRenderInfo(Viewport.RenderInfoType.Visible, Viewport.RenderInfo.DrawCallsInFrame)} draw calls";
        GD.Print(line);
        File.AppendAllText(Path.Combine(_riderDir!, "meting.txt"), line + "\n");
        _riderView.GetTexture().GetImage().SavePng(Path.Combine(_riderDir!, people ? "menigte.png" : "menigte-oud.png"));
        (_riderStep, _riderFrames, _riderCpu, _riderGpu) = (_riderStep + 1, 0, 0, 0);
    }
}
