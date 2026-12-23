using EY.HRPlatform.CoreHR.Domain.Entities;
using EY.HRPlatform.CoreHR.Infrastructure.Imports;
using EY.HRPlatform.SharedKernel.Imports;

namespace EY.HRPlatform.CoreHR.Features.CompanyImport;

/// <summary>A sheet of a dropped file as Fusion read it, before it joins an import.</summary>
public sealed record CompanyImportReadSheet(
    string SheetName, CompanyImportKind Kind, IReadOnlyList<CompanyImportColumnReading> Readings,
    IReadOnlyList<IReadOnlyList<string?>> Rows);

/// <summary>A dropped file as read; Problem says why Fusion couldn't use it at all (then it has no sheets).</summary>
public sealed record CompanyImportReadFile(
    string FileName, string Format, string Sha256, long ByteLength, IReadOnlyList<CompanyImportReadSheet> Sheets, string? Problem = null);

/// <summary>
/// Reads one dropped file: every usable sheet, recognised by what its headers hold, each column read by the rules
/// and, for headers the rules don't know, by the AI within its budget. A step opens only once this is done (D-23).
/// </summary>
public sealed class CompanyImportReader(ISafeTabularSourceReader reader, ICompanyImportAi ai)
{
    public async Task<CompanyImportReadFile> ReadAsync(Stream stream, string fileName, string? contentType, CancellationToken cancellationToken)
    {
        TabularSourceInspection inspection;
        try { inspection = await reader.InspectAsync(stream, fileName, contentType, null, cancellationToken); }
        catch (TabularSourceException exception) { return Unusable(fileName, Problem(exception.Code)); }

        var sheets = new List<CompanyImportReadSheet>();
        foreach (var sheet in inspection.UsableSheets)
        {
            var headers = sheet.Table.Columns.Select(column => column.Label).ToList();
            var kind = CompanyImportFields.Recognise(headers);
            var readings = kind == CompanyImportKind.Unknown
                ? ReadByRules(CompanyImportKind.People, sheet.Table, out _)
                : await ReadAsync(kind, sheet.Table, cancellationToken);
            sheets.Add(new CompanyImportReadSheet(sheet.Name, kind, readings, sheet.Table.Rows));
        }
        if (sheets.Count == 0) return Unusable(inspection.FileName, "empty");
        return new CompanyImportReadFile(inspection.FileName, inspection.Format, inspection.Sha256, inspection.ByteLength, sheets);
    }

    /// <summary>Job families for titles the files give none (B-245), by the AI within its budget; empty when it has nothing.</summary>
    public Task<IReadOnlyDictionary<string, string>> SuggestFamiliesAsync(IReadOnlyList<string> titles, CancellationToken cancellationToken)
        => ai.SuggestFamiliesAsync(titles, cancellationToken);

    /// <summary>What's wrong with a file, in one of the few ways the person can act on.</summary>
    public static string Problem(string code) => code switch
    {
        "UnsupportedFormat" or "SignatureMismatch" => "format",
        "Empty" or "NoUsableTable" => "empty",
        "FileTooLarge" or "RowLimitExceeded" or "ColumnLimitExceeded" or "TextLimitExceeded" or "CellLimitExceeded" => "tooBig",
        _ => "unreadable",
    };

    private static CompanyImportReadFile Unusable(string fileName, string problem)
    {
        var name = Path.GetFileName(fileName.Trim());
        return new(name.Length is > 0 and <= 255 ? name : "file", string.Empty, string.Empty, 0, [], problem);
    }

    private async Task<IReadOnlyList<CompanyImportColumnReading>> ReadAsync(CompanyImportKind kind, TabularSourceTable table, CancellationToken cancellationToken)
    {
        var readings = ReadByRules(kind, table, out var unknown).ToList();
        if (unknown.Count == 0) return readings;
        var taken = readings.Where(reading => reading.Field is not null).Select(reading => reading.Field!).ToHashSet(StringComparer.Ordinal);
        if (kind == CompanyImportKind.People && !taken.Contains(CompanyImportFields.Manager) && ManagerByValues(readings, unknown, table) is { } managerColumn)
        {
            readings[managerColumn] = readings[managerColumn] with { Field = CompanyImportFields.Manager, Origin = CompanyImportReadingOrigin.Weak };
            unknown.Remove(managerColumn);
            taken.Add(CompanyImportFields.Manager);
            if (unknown.Count == 0) return readings;
        }
        var columns = unknown.Select(index => Evidence(index, readings[index].Header ?? string.Empty, table)).ToList();
        var answers = await ai.ReadColumnsAsync(kind, columns, taken, cancellationToken);
        // The AI's meaning is a guess: the person confirms it as a question, Fusion's lean first (B-756). Leaving a column out needs no question.
        foreach (var (index, field) in answers)
            if (field == CompanyImportFields.Out || taken.Add(field))
                readings[index] = readings[index] with { Field = field, Origin = field == CompanyImportFields.Out ? CompanyImportReadingOrigin.Ai : CompanyImportReadingOrigin.Weak };
        return readings;
    }

    /// <summary>The rules' reading. A field goes to one column only: the fullest; empty columns take none.</summary>
    public static IReadOnlyList<CompanyImportColumnReading> ReadByRules(CompanyImportKind kind, TabularSourceTable table, out List<int> unknown)
    {
        var readings = new List<CompanyImportColumnReading>();
        unknown = [];
        foreach (var column in table.Columns)
        {
            var filled = table.Rows.Count(row => !string.IsNullOrWhiteSpace(Cell(row, column.Index)));
            if (filled == 0)
            {
                readings.Add(new(column.Index, column.Label, null, CompanyImportReadingOrigin.Empty));
                continue;
            }
            var read = CompanyImportFields.Read(kind, column.Label);
            if (read is null)
            {
                readings.Add(new(column.Index, column.Label, null, CompanyImportReadingOrigin.Unknown));
                unknown.Add(column.Index);
            }
            else readings.Add(new(column.Index, column.Label, read.Value.Field, read.Value.Origin));
        }
        // Strong readings win a field over weak ones, then the fuller column.
        var shared = readings.Where(reading => reading.Field is not null and not CompanyImportFields.Out)
            .GroupBy(reading => reading.Field).Where(group => group.Count() > 1).Select(group => group.ToList()).ToList();
        foreach (var group in shared)
        {
            var keep = group.OrderBy(reading => reading.Origin == CompanyImportReadingOrigin.Rules ? 0 : 1)
                .ThenByDescending(reading => table.Rows.Count(row => !string.IsNullOrWhiteSpace(Cell(row, reading.Index)))).First();
            foreach (var other in group.Where(reading => reading != keep))
            {
                var at = readings.IndexOf(other);
                readings[at] = other with { Field = null, Origin = CompanyImportReadingOrigin.Unknown };
                unknown.Add(other.Index);
            }
        }
        return readings;
    }

    /// <summary>
    /// A column the header doesn't explain but whose values are the sheet's own people (their names, emails or numbers),
    /// like "N+1": most likely the manager, so Fusion asks with that lean (B-756). Read from the file, not the AI.
    /// </summary>
    private static int? ManagerByValues(IReadOnlyList<CompanyImportColumnReading> readings, IReadOnlyList<int> unknown, TabularSourceTable table)
    {
        int? Column(string field) => readings.FirstOrDefault(reading => reading.Field == field)?.Index;
        var (first, last, full) = (Column(CompanyImportFields.FirstName), Column(CompanyImportFields.LastName), Column(CompanyImportFields.FullName));
        var people = new HashSet<string>(StringComparer.Ordinal);
        foreach (var row in table.Rows)
        {
            if (first is { } f && last is { } l) people.Add(CatalogName.Normalize($"{Cell(row, f)} {Cell(row, l)}"));
            if (full is { } n && Cell(row, n) is { } name) people.Add(CatalogName.Normalize(name));
            foreach (var field in new[] { CompanyImportFields.WorkEmail, CompanyImportFields.EmployeeNumber })
                if (Column(field) is { } c && Cell(row, c) is { } value) people.Add(CatalogName.Normalize(value));
        }
        people.Remove(string.Empty);
        if (people.Count == 0) return null;
        foreach (var index in unknown)
        {
            var values = table.Rows.Select(row => Cell(row, index)).Where(value => !string.IsNullOrWhiteSpace(value)).Select(value => CatalogName.Normalize(value!)).ToList();
            if (values.Count < table.Rows.Count / 2 || values.Distinct(StringComparer.Ordinal).Count() < 2) continue;
            if (values.Count(people.Contains) >= values.Count * 0.8) return index;
        }
        return null;
    }

    private static CompanyImportAiColumn Evidence(int index, string header, TabularSourceTable table)
    {
        var values = table.Rows.Select(row => Cell(row, index)).Where(value => !string.IsNullOrWhiteSpace(value)).Select(value => value!.Trim()).ToList();
        var fill = table.Rows.Count == 0 ? 0 : (double)values.Count / table.Rows.Count;
        var distinct = values.Count == 0 ? 0 : (double)values.Distinct(StringComparer.OrdinalIgnoreCase).Count() / values.Count;
        var shapes = values.Select(CompanyImportAi.Shape).Distinct(StringComparer.Ordinal).Take(4).ToList();
        return new CompanyImportAiColumn(index, header, fill, distinct, shapes);
    }

    public static string? Cell(IReadOnlyList<string?> row, int index) => index < row.Count ? row[index] : null;
}
