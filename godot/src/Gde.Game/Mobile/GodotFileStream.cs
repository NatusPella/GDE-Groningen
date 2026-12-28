using Godot;
using FileAccess = Godot.FileAccess;

namespace Gde.Game.Mobile;

/// <summary>
/// A Godot file as a seekable stream: a file in the APK (res://) or one the player picked on Android (content://),
/// which System.IO cannot open. Without this a data zip of 2 GB would have to be copied before unpacking it.
/// </summary>
public sealed class GodotFileStream : Stream
{
    private readonly FileAccess _file;

    private GodotFileStream(FileAccess file) => _file = file;

    public static GodotFileStream Open(string path) =>
        new(FileAccess.Open(path, FileAccess.ModeFlags.Read) ?? throw new IOException($"cannot open {path}: {FileAccess.GetOpenError()}"));

    public override bool CanRead => true;
    public override bool CanSeek => true;
    public override bool CanWrite => false;
    public override long Length => (long)_file.GetLength();
    public override long Position { get => (long)_file.GetPosition(); set => _file.Seek((ulong)value); }

    public override int Read(byte[] buffer, int offset, int count)
    {
        var got = _file.GetBuffer(Math.Min(count, Math.Max(0, Length - Position)));
        got.CopyTo(buffer, offset);
        return got.Length;
    }

    public override long Seek(long offset, SeekOrigin origin) =>
        Position = origin switch { SeekOrigin.Begin => offset, SeekOrigin.Current => Position + offset, _ => Length + offset };

    public override void Flush() { }
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();

    protected override void Dispose(bool disposing)
    {
        if (disposing) _file.Dispose();
        base.Dispose(disposing);
    }
}
