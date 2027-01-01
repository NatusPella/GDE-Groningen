using System.Text.Json;

namespace Gde.Launcher;

/// <summary>A rectangle of pixels: a screen without its task bar, or a window.</summary>
public readonly record struct Area(int X, int Y, int Width, int Height);

/// <summary>Where the window of the launcher was, so that it opens there again, and never out of reach.</summary>
public sealed record WindowPlace(int X, int Y, int Width, int Height, bool Maximized = false)
{
    // as much of the top of the window as has to be on a screen to drag it back
    private const int Grab = 100, TitleBar = 40;

    /// <param name="screens">The usable areas, the main one first.</param>
    /// <param name="width">The size of a first start.</param>
    /// <param name="height">The size of a first start.</param>
    public static WindowPlace Fit(WindowPlace? saved, IReadOnlyList<Area> screens, int width, int height, int minWidth, int minHeight)
    {
        if (saved is not null)
            foreach (var screen in screens)
            {
                var across = Math.Min(saved.X + saved.Width, screen.X + screen.Width) - Math.Max(saved.X, screen.X);
                if (across < Grab || saved.Y < screen.Y - TitleBar || saved.Y > screen.Y + screen.Height - TitleBar) continue;
                return saved with
                {
                    Y = Math.Max(saved.Y, screen.Y),
                    Width = Size(saved.Width, minWidth, screen.Width),
                    Height = Size(saved.Height, minHeight, screen.Height),
                };
            }
        var main = screens[0];
        // room for the title bar above the content
        var (w, h) = (Size(width, minWidth, main.Width), Size(height, minHeight, main.Height - TitleBar));
        return new WindowPlace(main.X + (main.Width - w) / 2, main.Y + Math.Max(TitleBar, (main.Height - h) / 2), w, h, saved?.Maximized == true);
    }

    // a screen smaller than the minimum wins
    private static int Size(int wanted, int min, int max) => Math.Min(Math.Max(wanted, min), Math.Max(max, 1));

    public static WindowPlace? Load(string file)
    {
        try
        {
            return File.Exists(file) && JsonSerializer.Deserialize<WindowPlace>(File.ReadAllText(file)) is { Width: > 0, Height: > 0 } read ? read : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or JsonException)
        {
            return null;
        }
    }

    public void Save(string file)
    {
        try
        {
            File.WriteAllText(file, JsonSerializer.Serialize(this));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // only the place of the window is lost
        }
    }
}
