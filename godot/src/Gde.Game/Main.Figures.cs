using Gde.Core;
using Gde.Game.Characters;
using Gde.Wardrobe;
using Godot;

namespace Gde.Game;

/// <summary>
/// The figure sheet of Tammo and Tessa (--figures=file.png): front, side, face, walking, talking and waving in
/// daylight, to judge the characters on screen without playing up to them; the last column is from 20 m (the middle
/// level of detail), and two more rows show the faces of passers-by near and from there.
/// </summary>
public partial class Main
{
    private const int SheetWide = 420, SheetHigh = 560;

    // heading of the simulation (90 degrees looks at the camera), speed, action, camera height, distance, field of view
    private static readonly (double Heading, double Speed, CharacterAction Action, float Eye, float Far, float Fov)[] SheetPoses =
    [
        (90, 0, CharacterAction.Move, 0.95f, 3.6f, 30),
        (0, 0, CharacterAction.Move, 0.95f, 3.6f, 30),
        (90, 0, CharacterAction.Move, 1.62f, 1.25f, 26),
        (60, 0, CharacterAction.Move, 1.62f, 1.25f, 26),
        (150, 0, CharacterAction.Move, 1.45f, 2.2f, 26),
        (35, 1.4, CharacterAction.Move, 0.95f, 3.6f, 30),
        (75, 0, CharacterAction.Talk, 1.3f, 2.2f, 30),
        (100, 0, CharacterAction.Wave, 1.15f, 2.9f, 30),
        (75, 0, CharacterAction.Move, 1.55f, 20, 2.3f),
    ];

    private string? _figureSheet;
    private SubViewport? _sheetView;
    private CharacterRenderer? _sheetPeople;
    private Camera3D? _sheetCamera;
    private Image? _sheetImage;
    private int _sheetCell, _sheetFrames;

    private void ShootFigures()
    {
        if (_elapsed < 2) return;
        if (_sheetView is null)
        {
            _sheetView = new SubViewport { OwnWorld3D = true, Msaa3D = Viewport.Msaa.Msaa4X, Size = new Vector2I(SheetWide, SheetHigh), RenderTargetUpdateMode = SubViewport.UpdateMode.Always };
            AddChild(_sheetView);
            _sheetView.AddChild(new WorldEnvironment
            {
                Environment = new Godot.Environment
                {
                    BackgroundMode = Godot.Environment.BGMode.Color, BackgroundColor = new Color(0.55f, 0.66f, 0.78f),
                    AmbientLightSource = Godot.Environment.AmbientSource.Color, AmbientLightColor = new Color(0.62f, 0.68f, 0.8f), AmbientLightEnergy = 0.7f,
                    TonemapMode = Godot.Environment.ToneMapper.Filmic,
                },
            });
            _sheetView.AddChild(new DirectionalLight3D { Rotation = new Vector3(-0.75f, 0.6f, 0), LightEnergy = 1.2f, ShadowEnabled = true });
            _sheetCamera = new Camera3D { Current = true };
            _sheetView.AddChild(_sheetCamera);
            _sheetView.AddChild(_sheetPeople = CharacterRenderer.Create());
            _sheetImage = Image.CreateEmpty(SheetWide * SheetPoses.Length, SheetHigh * 4, false, Image.Format.Rgb8);
        }
        var row = _sheetCell / SheetPoses.Length;
        var column = _sheetCell % SheetPoses.Length;
        var pose = row < 2 ? SheetPoses[column] : SheetPoses[row == 2 ? 2 + column % 2 : SheetPoses.Length - 1];
        var hero = row == 0 ? Hero.Tammo : Hero.Anita;
        var catalog = _session.Wardrobe.Catalog;
        var style = PersonStyle.From(catalog, hero, catalog.Data.DefaultWorn[hero.Id()], null);
        _sheetCamera!.Position = new Vector3(0, pose.Eye * (pose.Eye > 1.5f && row < 2 ? style.Height : 1), pose.Far);
        _sheetCamera.Fov = pose.Fov;
        _sheetPeople!.Begin();
        if (row < 2)
        {
            _sheetPeople.Show(new PlayerId(row + 1), new WorldPos(0, 0), pose.Heading * Math.PI / 180, pose.Speed, style, pose.Action);
            _sheetPeople.Hide(new PlayerId(2 - row));
        }
        else
        {
            _sheetPeople.Hide(new PlayerId(1));
            _sheetPeople.Hide(new PlayerId(2));
            _sheetPeople.Set(100 + _sheetCell, new WorldPos(0, 0), pose.Heading * Math.PI / 180, 0, column * 7919 + 13);
        }
        _sheetPeople.Draw(1, 0, 0, _sheetCamera, 1.0 / 60);
        if (++_sheetFrames < 70) return;
        var shot = _sheetView.GetTexture().GetImage();
        shot.Convert(Image.Format.Rgb8);
        _sheetImage!.BlitRect(shot, new Rect2I(0, 0, SheetWide, SheetHigh), new Vector2I(_sheetCell % SheetPoses.Length * SheetWide, row * SheetHigh));
        _sheetFrames = 0;
        if (++_sheetCell < SheetPoses.Length * 4) return;
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(_figureSheet!))!);
        _sheetImage.SavePng(_figureSheet);
        GD.Print($"figure sheet {_figureSheet}");
        _figureSheet = null;
        Quit();
    }
}
