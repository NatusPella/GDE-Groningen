using System.Reflection;

namespace Gde.Tests;

/// <summary>Minimal test runner without packages: static methods marked [Test]. Argument: substring filter.</summary>
[AttributeUsage(AttributeTargets.Method)]
public sealed class TestAttribute : Attribute;

public sealed class Skip(string why) : Exception(why);

public static class Check
{
    public static void That(bool condition, string message)
    {
        if (!condition) throw new InvalidOperationException(message);
    }

    public static void Equal<T>(T expected, T actual, string message = "")
    {
        if (!EqualityComparer<T>.Default.Equals(expected, actual)) throw new InvalidOperationException($"{message} expected {expected}, got {actual}");
    }

    /// <summary>Path of a built world (directory with index.json), from GDE_WORLD.</summary>
    public static string World() => Environment.GetEnvironmentVariable("GDE_WORLD") is { Length: > 0 } dir ? dir : throw new Skip("GDE_WORLD not set");

    /// <summary>Bytes allocated on this thread by the action, after one warm-up call.</summary>
    public static long Allocated(Action action)
    {
        action();
        var before = GC.GetAllocatedBytesForCurrentThread();
        action();
        return GC.GetAllocatedBytesForCurrentThread() - before;
    }
}

public static class Program
{
    public static int Main(string[] args)
    {
        var filter = args.Length > 0 ? args[0] : "";
        if (!CanWriteTemp()) return 2;
        int passed = 0, failed = 0, skipped = 0;
        var all = Assembly.GetExecutingAssembly().GetTypes()
            .SelectMany(t => t.GetMethods(BindingFlags.Public | BindingFlags.Static))
            .Where(m => m.GetCustomAttribute<TestAttribute>() is not null)
            .Select(m => (Name: $"{m.DeclaringType!.Name}.{m.Name}", Method: m))
            .Where(t => t.Name.Contains(filter, StringComparison.OrdinalIgnoreCase))
            .OrderBy(t => t.Name, StringComparer.Ordinal);
        // GDE_TEST_SHARD=i/n: every n-th test, so CI can spread the suite over n runners
        var shard = Environment.GetEnvironmentVariable("GDE_TEST_SHARD") is { Length: > 0 } set ? set.Split('/').Select(int.Parse).ToArray() : [1, 1];
        var tests = all.Where((_, index) => index % shard[1] == shard[0] - 1);
        foreach (var (name, method) in tests)
        {
            try
            {
                method.Invoke(null, null);
                passed++;
            }
            catch (TargetInvocationException e) when (e.InnerException is Skip skip)
            {
                skipped++;
                Console.WriteLine($"SKIP {name}: {skip.Message}");
            }
            catch (TargetInvocationException e)
            {
                failed++;
                Console.WriteLine($"FAIL {name}: {e.InnerException!.Message}");
            }
        }
        Console.WriteLine($"{passed} passed, {failed} failed, {skipped} skipped");
        return failed > 0 || passed + skipped == 0 ? 1 : 0;
    }

    // A folder with a low integrity label (a sandboxed checkout on Windows) gives that level to Gde.Tests.exe, which then
    // cannot write %TEMP% or open a local server: many tests fail for that reason alone.
    private static bool CanWriteTemp()
    {
        try
        {
            Directory.CreateTempSubdirectory("gde-probe-").Delete();
            return true;
        }
        catch (UnauthorizedAccessException)
        {
            Console.WriteLine("Cannot write the temp folder. On Windows, check `icacls Gde.Tests.exe` for a low integrity label and run `dotnet Gde.Tests.dll` instead.");
            return false;
        }
    }
}
