using System.Globalization;
using System.Text.Json;
using Gde.Environment;
using Gde.World;
using Godot;

namespace Gde.Game;

/// <summary>
/// The fixed camera points of the image regression: --points=file.json with --shots=dir saves one picture per point,
/// named after it, when the world round it is in; --shot-size=WxH scales the picture down, so a baseline stays small.
/// The world does not run (no traffic, no walkers) except for a point inside a building.
/// </summary>
public partial class Main
{
    private sealed record CameraPoint(string Id, double[] At, double[]? Cam, string? Inside, double? Hour);
    private sealed record CameraPoints(int Day, double Hour, string Weather, CameraPoint[] Points);

    // drawn frames before the picture, for shadows, lamps and what is streamed in after the tiles
    private const int PointFrames = 150;

    private CameraPoints? _points;
    private Vector2I _shotSize;
    private int _point = -1, _pointFrame;

    private bool PointsHold => _points is not null && (_point < 0 || _points.Points[_point].Inside is null);

    private void ReadPointArguments(Dictionary<string, string> args)
    {
        if (args.TryGetValue("--shot-size", out var size))
        {
            var parts = size.Split('x').Select(p => int.Parse(p, CultureInfo.InvariantCulture)).ToArray();
            _shotSize = new Vector2I(parts[0], parts[1]);
        }
        if (args.TryGetValue("--points", out var file))
            _points = JsonSerializer.Deserialize<CameraPoints>(File.ReadAllText(file), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
    }

    private void RunPoints()
    {
        // every frame: the screen shows itself again, and its minimap is not what these pictures compare
        foreach (var layer in FindChildren("*", "CanvasLayer", true, false)) ((CanvasLayer)layer).Visible = false;
        if (_point >= 0)
        {
            if (++_pointFrame < PointFrames) return;
            var id = _points!.Points[_point].Id;
            SavePicture(Path.Combine(_shots!, id + ".png"));
            GD.Print($"point {id} at {_elapsed:0} s");
        }
        if (++_point >= _points!.Points.Length)
        {
            Quit();
            return;
        }
        var point = _points.Points[_point];
        _pointFrame = 0;
        _session.Clock.ImportDay(_points.Day, new Gde.Core.SimContext(_session.Simulation));
        _session.Clock.StageHour(point.Hour ?? _points.Hour);
        _session.Weather.Forced = Enum.Parse<WeatherKind>(_points.Weather, true);
        _cam = point.Cam;
        Relocate(new Gde.Core.WorldPos(point.At[0], point.At[1], 0));
        if (point.Inside is { } kind) GoInside(kind);
    }

    private void SavePicture(string file)
    {
        Directory.CreateDirectory(_shots!);
        var image = GetViewport().GetTexture().GetImage();
        if (_shotSize != default) image.Resize(_shotSize.X, _shotSize.Y, Image.Interpolation.Lanczos);
        image.SavePng(file);
        if (_skyCheck) GD.Print(string.Create(System.Globalization.CultureInfo.InvariantCulture, $"sky brightness {TopBrightness(image):0.00}"));
    }

    // mean brightness of the upper eighth of a picture that looks up: a sky that does not draw is black (shots.sh)
    private static double TopBrightness(Image image)
    {
        double sum = 0;
        var count = 0;
        for (var y = 0; y < image.GetHeight() / 8; y += 4)
        for (var x = 0; x < image.GetWidth(); x += 8, count++)
            sum += image.GetPixel(x, y).Luminance;
        return sum / Math.Max(1, count);
    }
}
