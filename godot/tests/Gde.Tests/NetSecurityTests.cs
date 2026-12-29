using System.Text.Json.Nodes;
using Gde.Net;

namespace Gde.Tests;

public static class NetSecurityTests
{
    [Test]
    public static void RoomCodeEncryptsSignalling()
    {
        var code = RoomCipher.NewCode();
        Check.Equal(code, RoomCipher.Parse(RoomCipher.Format(code).ToLowerInvariant()));
        Check.Equal<string?>(null, RoomCipher.Parse("kort"));
        var mine = new RoomCipher(code);
        var blob = mine.Encrypt("aanbod met adressen");
        Check.That(!blob.Contains("aanbod"), "plain text in blob");
        Check.Equal("aanbod met adressen", new RoomCipher(code).Decrypt(blob));
        Check.Equal<string?>(null, new RoomCipher(RoomCipher.NewCode()).Decrypt(blob));
        var tampered = (blob[0] == 'A' ? "B" : "A") + blob[1..];
        Check.Equal<string?>(null, mine.Decrypt(tampered));
        Check.Equal<string?>(null, mine.Decrypt(new string('A', 100_000)));
        Check.That(RoomCipher.Topic(code).Length == 40 && !RoomCipher.Topic(code).Contains(code), "topic");
    }

    [Test]
    public static void JoinReplyIsOnlyReadableByThatGuest()
    {
        using var host = new KeyExchange();
        using var guest = new KeyExchange();
        using var reader = new KeyExchange();
        var blob = host.EncryptFor(guest.PublicKey, "KAMERCODE2", "nonce-1")!;
        Check.Equal("KAMERCODE2", guest.DecryptFrom(host.PublicKey, blob, "nonce-1"));
        Check.Equal<string?>(null, guest.DecryptFrom(host.PublicKey, blob, "nonce-2"));
        Check.Equal<string?>(null, reader.DecryptFrom(host.PublicKey, blob, "nonce-1"));
        Check.Equal<string?>(null, guest.DecryptFrom("geen sleutel", blob, "nonce-1"));
        Check.Equal(87, guest.PublicKey.Length);
    }

    [Test]
    public static void NameFilterRefusesAbuseBrandsAndAddresses()
    {
        foreach (var bad in new[] { "k u t", "Kaaanker", "G00gle", "p.u.t.i.n", "zie www.iets", "bel 0612345678", "<b>", new string('a', 25) })
            Check.That(!NameFilter.Session(bad).Ok, $"allowed: {bad}");
        foreach (var good in new[] { "Open spel", "Kutter van Zoutkamp", "Ploeg 2", "Fietsclub (Stad)", "" })
            Check.That(NameFilter.Session(good).Ok, $"refused: {good}");
        Check.That(!NameFilter.Player("Tessa").Ok && NameFilter.Session("Tessa en ik").Ok, "story names only block players");
    }

    [Test]
    public static void EveryNetworkTextKeyHasDutchText()
    {
        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (root is not null && !File.Exists(Path.Combine(root.FullName, "Directory.Build.props"))) root = root.Parent;
        var texts = JsonNode.Parse(File.ReadAllText(Path.Combine(root!.FullName, "text", "net.nl.json")))!.AsObject();
        var keys = Enum.GetValues<RejectReason>().Where(r => r != RejectReason.None).Select(r => Protocol.Text(r).Id)
            .Concat(new[] { "tooLong", "characters", "address", "forbidden", "story" }.Select(k => "net.name." + k))
            .Concat(new[] { "busy", "self", "gone", "wait", "cooldown" }.Select(k => "net.vote." + k));
        foreach (var key in keys) Check.That(texts.ContainsKey(key), $"missing text {key}");
    }
}
