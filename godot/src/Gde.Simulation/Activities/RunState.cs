using System.Collections;
using System.Collections.Concurrent;
using System.Reflection;
using System.Runtime.CompilerServices;

namespace Gde.Activities;

/// <summary>
/// The fields of a running turn as bytes, so a guest can show and play what the host runs. Both sides are the same
/// build. What both sides make from the same setup (data, random, world) is left as it is.
/// </summary>
public static class RunState
{
    private const int MaxItems = 4096, MaxDepth = 6;

    private static readonly ConcurrentDictionary<Type, FieldInfo[]> Cache = new();

    public static void Write(BinaryWriter writer, ActivityRun run)
    {
        foreach (var field in FieldsOf(run.GetType())) WriteValue(writer, field.FieldType, field.GetValue(run), 0);
    }

    /// <summary>False when the bytes are not those of this kind of run.</summary>
    public static bool Read(BinaryReader reader, ActivityRun run)
    {
        try
        {
            foreach (var field in FieldsOf(run.GetType()))
            {
                var value = ReadValue(reader, field.FieldType, field.GetValue(run), 0);
                field.SetValue(run, value);
            }
            return true;
        }
        catch (Exception e) when (e is IOException or ArgumentException or FormatException or OverflowException) { return false; }
    }

    private static FieldInfo[] FieldsOf(Type type) => Cache.GetOrAdd(type, static t =>
    {
        var fields = new List<FieldInfo>();
        for (var level = t; level is not null && level != typeof(object); level = level.BaseType)
            fields.AddRange(level.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly)
                .Where(f => f.Name != "_cues" && Sent(f.FieldType, 0))
                .OrderBy(f => f.Name, StringComparer.Ordinal));
        return [.. fields];
    });

    private static bool Sent(Type type, int depth)
    {
        if (depth > MaxDepth) return false;
        if (type.IsPrimitive || type.IsEnum || type == typeof(string)) return true;
        if (Nullable.GetUnderlyingType(type) is { } inner) return Sent(inner, depth + 1);
        if (type.IsInterface || type.IsAbstract || typeof(Delegate).IsAssignableFrom(type)) return false;
        if (type == typeof(Random) || type.Name is "DeterministicRandom" or nameof(RunSetup) or nameof(ActivityData) or nameof(ActivityDefinition)) return false;
        if (type.IsArray) return type.GetArrayRank() == 1 && Sent(type.GetElementType()!, depth + 1);
        if (type.IsGenericType && type.GetGenericTypeDefinition() is var g && (g == typeof(List<>) || g == typeof(Queue<>) || g == typeof(HashSet<>)))
            return Sent(type.GetGenericArguments()[0], depth + 1);
        // our own small types and tuples; anything else from the framework stays
        return type.Namespace?.StartsWith("Gde.", StringComparison.Ordinal) == true || type.FullName?.StartsWith("System.ValueTuple", StringComparison.Ordinal) == true;
    }

    private static FieldInfo[] Members(Type type) => Cache.GetOrAdd(type, static t =>
    {
        var fields = new List<FieldInfo>();
        for (var level = t; level is not null && level != typeof(object) && level != typeof(ValueType); level = level.BaseType)
            fields.AddRange(level.GetFields(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly)
                .Where(f => Sent(f.FieldType, 1))
                .OrderBy(f => f.Name, StringComparer.Ordinal));
        return [.. fields];
    });

    private static void WriteValue(BinaryWriter w, Type type, object? value, int depth)
    {
        if (!type.IsValueType)
        {
            w.Write(value is not null);
            if (value is null) return;
        }
        else if (Nullable.GetUnderlyingType(type) is { } inner)
        {
            w.Write(value is not null);
            if (value is null) return;
            type = inner;
        }
        if (type == typeof(string)) w.Write((string)value!);
        else if (type.IsEnum) w.Write(Convert.ToInt64(value));
        else if (type == typeof(bool)) w.Write((bool)value!);
        else if (type == typeof(double)) w.Write((double)value!);
        else if (type == typeof(float)) w.Write((float)value!);
        else if (type.IsPrimitive) w.Write(Convert.ToInt64(value));
        else if (depth >= MaxDepth) return;
        else if (type.IsArray || type.IsGenericType && value is IEnumerable)
        {
            var element = type.IsArray ? type.GetElementType()! : type.GetGenericArguments()[0];
            var count = 0;
            foreach (var _ in (IEnumerable)value!) count++;
            w.Write(Math.Min(count, MaxItems));
            var written = 0;
            foreach (var item in (IEnumerable)value)
            {
                if (written++ >= MaxItems) break;
                WriteValue(w, element, item, depth + 1);
            }
        }
        else
            foreach (var field in Members(type)) WriteValue(w, field.FieldType, field.GetValue(value), depth + 1);
    }

    private static object? ReadValue(BinaryReader r, Type type, object? current, int depth)
    {
        if (!type.IsValueType)
        {
            if (!r.ReadBoolean()) return null;
        }
        else if (Nullable.GetUnderlyingType(type) is { } inner)
        {
            if (!r.ReadBoolean()) return null;
            type = inner;
        }
        if (type == typeof(string)) return r.ReadString();
        if (type.IsEnum) return Enum.ToObject(type, r.ReadInt64());
        if (type == typeof(bool)) return r.ReadBoolean();
        if (type == typeof(double)) return r.ReadDouble();
        if (type == typeof(float)) return r.ReadSingle();
        if (type.IsPrimitive) return Convert.ChangeType(r.ReadInt64(), type);
        if (depth >= MaxDepth) return current;
        if (type.IsArray || type.IsGenericType && typeof(IEnumerable).IsAssignableFrom(type))
        {
            var count = r.ReadInt32();
            if (count is < 0 or > MaxItems) throw new FormatException("too many items");
            var element = type.IsArray ? type.GetElementType()! : type.GetGenericArguments()[0];
            var old = (current as IEnumerable)?.Cast<object?>().ToArray() ?? [];
            var items = new object?[count];
            for (var i = 0; i < count; i++) items[i] = ReadValue(r, element, i < old.Length ? old[i] : null, depth + 1);
            if (type.IsArray)
            {
                var array = current is Array a && a.Length == count ? a : Array.CreateInstance(element, count);
                for (var i = 0; i < count; i++) array.SetValue(items[i], i);
                return array;
            }
            var collection = current ?? Activator.CreateInstance(type)!;
            type.GetMethod("Clear")!.Invoke(collection, null);
            var add = type.GetMethod(type.GetGenericTypeDefinition() == typeof(Queue<>) ? "Enqueue" : "Add")!;
            foreach (var item in items) add.Invoke(collection, [item]);
            return collection;
        }
        var target = current ?? RuntimeHelpers.GetUninitializedObject(type);
        foreach (var field in Members(type)) field.SetValue(target, ReadValue(r, field.FieldType, field.GetValue(target), depth + 1));
        return target;
    }
}
