using System.Text.Json.Nodes;
using static EY.HRPlatform.SharedKernel.Assistant.SkillJson;
using static EY.HRPlatform.SharedKernel.Assistant.SkillSchema;

namespace EY.HRPlatform.SharedKernel.Assistant;

/// <summary>
/// What people wrote, found by meaning (B-504): one skill every module with text offers under the same name. Each module
/// ranks only what the asker may read in its own index; the Assistant asks every module offering it and keeps the
/// closest quotes (<see cref="Merge"/>). Each module's guidance says what its share covers.
/// </summary>
public abstract class SearchTextSkill(FusionGateway gateway) : AssistantSkill
{
    public const string SkillName = "search_text";
    public const int Take = 6;

    public sealed override string Name => SkillName;
    public sealed override string Kind => "texts";
    public sealed override string? Subject => "query";
    public sealed override string Description => "Search what people wrote in Fusion, by meaning and in any language. For questions like what was said about something, what someone wrote, or why something changed. Returns only what the asker may read, with what each text is, who wrote it, who or what it is about, and the date.";
    public sealed override JsonObject Parameters => Object([("query", Str("What to look for, in a few words in the question's language (a topic, not a name)."))], "query");

    /// <summary>The module's search endpoint through the Gateway, answering <c>{ available, hits: [{ kind, text, who, about, at, similarity, … }] }</c>.</summary>
    protected abstract string Endpoint { get; }

    /// <summary>Where the hit lives in the module; ids from the answer are checked before they go in a link.</summary>
    protected abstract string Href(JsonNode? hit);

    public sealed override async Task<SkillResultDto> RunAsync(JsonObject arguments, CancellationToken ct)
    {
        var query = Arg(arguments, "query");
        if (query is null || query.Length > 200) return SkillResultDto.Ended(SkillStates.Empty, query);
        var response = await gateway.GetAsync($"{Endpoint}?q={Uri.EscapeDataString(query)}", ct);
        if (response.Status != GatewayStatus.Ok) return SkillResultDto.Failed(response.Status, query);
        var data = response.Data!;
        if (data["available"]?.GetValue<bool>() != true) return Off(query);
        return Found(query, Items(data["hits"]).Select(hit => new QuoteRow(S(hit, "kind") ?? "", S(hit, "text") ?? "", S(hit, "who"), S(hit, "about"),
            Day(S(hit, "at")), Href(hit), D(hit, "similarity"))));
    }

    private static SkillResultDto Off(string? query) => new() { State = SkillStates.Empty, Subject = query, Model = new JsonObject { ["search_off"] = true } };

    private static SkillResultDto Found(string? query, IEnumerable<QuoteRow> found)
    {
        var quotes = found.Where(quote => quote.Text.Length > 0).Take(Take).ToList();
        return new SkillResultDto
        {
            State = quotes.Count == 0 ? SkillStates.Empty : SkillStates.Done, Subject = query, Count = quotes.Count,
            Block = quotes.Count == 0 ? null : new QuotesBlock(quotes),
            Model = new JsonObject
            {
                ["texts"] = new JsonArray(quotes.Select(quote => (JsonNode)new JsonObject
                    { ["kind"] = quote.Kind, ["text"] = quote.Text, ["by"] = quote.Who, ["about"] = quote.About, ["date"] = quote.Date }).ToArray()),
            },
        };
    }

    /// <summary>
    /// One answer from every module's: the closest quotes across them. Search is off only when it is off everywhere that
    /// answered; a module that refused or failed adds nothing, and it fails only when every module did.
    /// </summary>
    public static SkillResultDto Merge(string? query, IReadOnlyList<SkillResultDto> answers)
    {
        var quotes = answers.Where(answer => answer.State == SkillStates.Done && answer.Block is QuotesBlock)
            .SelectMany(answer => ((QuotesBlock)answer.Block!).Quotes)
            .OrderByDescending(quote => quote.Similarity ?? 0)
            .ToList();
        if (quotes.Count > 0) return Found(query, quotes);
        var answered = answers.Where(answer => answer.State is SkillStates.Done or SkillStates.Empty).ToList();
        if (answered.Count == 0)
            return SkillResultDto.Ended(answers.Any(answer => answer.State == SkillStates.Refused) ? SkillStates.Refused : SkillStates.Failed, query);
        return answered.All(answer => answer.Model?["search_off"] is not null) ? Off(query) : SkillResultDto.Ended(SkillStates.Empty, query);
    }
}
