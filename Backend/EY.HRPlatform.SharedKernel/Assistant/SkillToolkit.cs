using System.Globalization;
using System.Text.Json.Nodes;

namespace EY.HRPlatform.SharedKernel.Assistant;

/// <summary>JSON schema pieces for a skill's arguments, in the shape tool-calling models read.</summary>
public static class SkillSchema
{
    public static JsonObject Object(params (string Name, JsonObject Schema)[] properties) => Object(properties, []);

    public static JsonObject Object((string Name, JsonObject Schema)[] properties, params string[] required)
    {
        var props = new JsonObject();
        foreach (var (name, schema) in properties) props[name] = schema;
        return new JsonObject
        {
            ["type"] = "object",
            ["properties"] = props,
            ["required"] = new JsonArray(required.Select(item => (JsonNode)item).ToArray()),
            ["additionalProperties"] = false,
        };
    }

    public static JsonObject Str(string description) => new() { ["type"] = "string", ["description"] = description };

    public static JsonObject Int(string description, int min, int max)
        => new() { ["type"] = "integer", ["description"] = description, ["minimum"] = min, ["maximum"] = max };

    public static JsonObject Enum(string description, IEnumerable<string> values)
        => new() { ["type"] = "string", ["description"] = description, ["enum"] = new JsonArray(values.Select(value => (JsonNode)value).ToArray()) };

    public static JsonObject Strings(string description, int maxItems)
        => new() { ["type"] = "array", ["items"] = new JsonObject { ["type"] = "string" }, ["maxItems"] = maxItems, ["description"] = description };
}

/// <summary>Reading a module's JSON answer and a model's arguments without guessing: anything unexpected reads as nothing.</summary>
public static class SkillJson
{
    public const int MaxRows = 12;
    public const int MaxModelRows = 40;

    /// <summary>
    /// An employee key as Core HR makes them (letters, digits, dashes). Keys come from the model and the page path, so
    /// anything else (a dot segment such as "..") is refused before it becomes part of an address.
    /// </summary>
    public static bool IsEmployeeKey(string? value)
        => value is { Length: > 0 and <= 80 } && value.All(c => char.IsAsciiLetterOrDigit(c) || c is '-' or '_');

    /// <summary>A person's employee key from their employee id, as Core HR makes it, for a module that holds only the id.</summary>
    public static string EmployeeKeyOf(Guid employeeId) => $"E-{employeeId:N}".ToUpperInvariant();

    public static bool IsDate(string? value)
        => value is not null && DateOnly.TryParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _);

    public static string Today(TimeProvider clock)
        => DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    public static IEnumerable<JsonNode?> Items(JsonNode? node) => node as JsonArray ?? [];

    public static string? S(JsonNode? node, string name)
        => node?[name] is JsonValue value && value.TryGetValue<string>(out var text) ? text : node?[name] is JsonValue other ? other.ToString() : null;

    public static int? I(JsonNode? node, string name) => node?[name] is JsonValue value && value.TryGetValue<int>(out var number) ? number : null;

    public static decimal? Dec(JsonNode? node) => node is JsonValue value && value.TryGetValue<decimal>(out var number) ? number : null;

    public static double? D(JsonNode? node, string name) => node?[name] is JsonValue value && value.TryGetValue<double>(out var number) ? number : null;

    /// <summary>The date part of an ISO date or date-time.</summary>
    public static string? Day(string? value) => value is { Length: >= 10 } && IsDate(value[..10]) ? value[..10] : null;

    public static string? Arg(JsonObject args, string name)
        => args[name] is JsonValue value && value.TryGetValue<string>(out var text) && !string.IsNullOrWhiteSpace(text) ? text.Trim() : null;

    public static IEnumerable<string> Strings(JsonNode? node)
        => (node as JsonArray ?? []).Select(item => (item as JsonValue)?.TryGetValue<string>(out var text) == true ? text : null).OfType<string>();

    public static JsonArray PeopleModel(IEnumerable<PersonRow> people)
        => new(people.Take(MaxModelRows).Select(person => (JsonNode)new JsonObject
        {
            ["employee_key"] = person.EmployeeKey, ["name"] = person.Name, ["job"] = person.JobTitle, ["team"] = person.Unit, ["relation"] = person.Relation,
        }).ToArray());
}
