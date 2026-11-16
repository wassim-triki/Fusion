using System.Text.Json.Nodes;
using EY.HRPlatform.Assistant.Answers;

namespace EY.HRPlatform.Assistant.Lookups;

/// <summary>
/// B-147 build 2b: what people wrote, found by meaning. Performance ranks only what the asker may read, with its own
/// rules, and returns the words; the model reads them as data and the window shows them as quotes with a way in.
/// </summary>
public sealed partial class AssistantLookups
{
    private static JsonObject TextTool() =>
        Tool("search_text", "Search what people wrote in Performance, by meaning and in any language: goal descriptions, goal updates, feedback, praise, 1:1 topics and the asker's own 1:1 notes. For questions like what was said about something, what someone's feedback says, or what a 1:1 covered. Returns only what the asker may read, with who wrote it, who or what it is about, and the date.",
            Props(("query", Str("What to look for, in a few words in the question's language (a topic, not a name)."))), "query");

    private async Task<LookupResult> SearchTextAsync(string id, string? query, CancellationToken ct)
    {
        query = query?.Trim();
        if (string.IsNullOrEmpty(query) || query.Length > 200) return Ended(id, "texts", "empty", query);
        var response = await gateway.GetAsync($"api/performance/search/text?q={Uri.EscapeDataString(query)}", ct);
        if (response.Status != LookupStatus.Ok) return Failed(id, "texts", response.Status, query);
        var data = response.Data!;
        if (data["available"]?.GetValue<bool>() != true)
            return new LookupResult { Id = id, Kind = "texts", Subject = query, State = "empty", Model = new JsonObject { ["search_off"] = true } };
        var quotes = Items(data["hits"]).Select(hit => new QuoteRow(S(hit, "kind") ?? "", S(hit, "text") ?? "", S(hit, "who"), S(hit, "about"),
            Day(S(hit, "at")), Href(hit))).Where(quote => quote.Text.Length > 0).ToList();
        return new LookupResult
        {
            Id = id, Kind = "texts", Subject = query, State = quotes.Count == 0 ? "empty" : "done", Count = quotes.Count,
            Quotes = quotes.Count == 0 ? null : new QuotesBlock(quotes),
            Model = new JsonObject
            {
                ["texts"] = new JsonArray(quotes.Select(quote => (JsonNode)new JsonObject
                    { ["kind"] = quote.Kind, ["text"] = quote.Text, ["by"] = quote.Who, ["about"] = quote.About, ["date"] = quote.Date }).ToArray()),
            },
        };
    }

    /// <summary>Where the quote lives in Performance; ids come from Performance's answer and are checked as GUIDs.</summary>
    private static string Href(JsonNode? hit)
    {
        static string? Id(JsonNode? node, string name) => Guid.TryParse(S(node, name), out var value) ? value.ToString() : null;
        return S(hit, "kind") switch
        {
            "goal" or "update" when Id(hit, "cycleId") is { } cycle && Id(hit, "objectiveId") is { } objective
                => $"/performance/cycles/{cycle}/objectives/{objective}",
            "agenda" or "note" when Id(hit, "seriesId") is { } series => $"/performance/one-on-ones/{series}",
            _ => "/performance/feedback",
        };
    }
}
